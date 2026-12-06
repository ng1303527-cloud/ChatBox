const mongoose = require('mongoose');
const multer = require('multer');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const Message = require('../models/messageModel');
const User = require('../models/userModel');
const Chat = require('../models/chatModel');
const Channel = require('../models/channelModel');
const Server = require('../models/serverModel');
const AudioAsset = require('../models/audioAssetModel');
const Report = require('../models/reportModel');

const audioTypes = new Set(['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav', 'audio/mpeg']);
const isSupportedAudio = (type) => audioTypes.has(type.split(';')[0].trim().toLowerCase());
const uploadAudio = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!isSupportedAudio(file.mimetype)) {
      return callback(new AppError('Use a supported audio format (WebM, Ogg, MP4, WAV, or MP3).', 400));
    }
    callback(null, true);
  }
}).single('audio');

async function getDestination(user, { chatId, channelId }, action) {
  if (user.permissions?.canSendMessages === false && action === 'send') {
    throw new AppError('Your account is restricted from sending messages.', 403);
  }

  if (chatId && mongoose.Types.ObjectId.isValid(chatId)) {
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.users.some((id) => id.equals(user._id)) ||
        chat.bannedUsers.some((id) => id.equals(user._id))) {
      throw new AppError('You do not have access to this chat.', 403);
    }
    if (action === 'send' && chat.mutedUsers.some((id) => id.equals(user._id))) {
      throw new AppError('You are restricted from sending messages in this chat.', 403);
    }
    if (!chat.isGroupChat) {
      const otherId = chat.users.find((id) => !id.equals(user._id));
      const other = otherId && await User.findById(otherId).select('blockedUsers');
      if ((user.blockedUsers || []).some((id) => otherId && id.equals(otherId)) ||
          (other?.blockedUsers || []).some((id) => id.equals(user._id))) {
        throw new AppError('This direct chat is unavailable because one member has blocked the other.', 403);
      }
    }
    return { type: 'chat', value: chat };
  }

  if (channelId && mongoose.Types.ObjectId.isValid(channelId)) {
    const channel = await Channel.findById(channelId);
    if (!channel) throw new AppError('Channel not found.', 404);
    const server = await Server.findById(channel.server);
    const membership = server?.members.find((entry) => entry.user.equals(user._id));
    if (!server || !membership) throw new AppError('You are not a member of this server.', 403);
    const role = membership.role;
    const override = channel.overrides.find((item) => item.role === role);
    const isOwner = server.owner.equals(user._id);
    if (action === 'read' && !isOwner && override?.canRead === false) {
      throw new AppError('You do not have permission to view this channel.', 403);
    }
    if (action === 'send' &&
        ((!isOwner && override?.canSend === false) ||
         (role === 'member' && override?.canSend === undefined && user.permissions?.canSendMessages === false))) {
      throw new AppError('You do not have permission to send messages in this channel.', 403);
    }
    return { type: 'channel', value: channel, server, membership };
  }

  throw new AppError('A valid chat or channel is required.', 400);
}

async function populateMessage(message) {
  await message.populate('sender', 'name username pic');
  await message.populate({ path: 'replyTo', populate: { path: 'sender', select: 'name username' } });
  return message;
}

function emitMessage(req, message, destination) {
  const io = req.app.get('io');
  if (!io) return;
  if (destination.type === 'chat') {
    const senderId = String(message.sender._id);
    destination.value.users.forEach((member) => {
      const memberId = String(member._id || member);
      if (memberId !== senderId) io.to(memberId).emit('message recieved', message);
    });
    return;
  }
  const senderId = String(message.sender._id);
  const recipients = destination.server.members.filter((member) => {
    const memberId = String(member.user);
    if (memberId === senderId) return false;
    if (destination.server.owner.equals(member.user)) return true;
    const override = destination.value.overrides.find((item) => item.role === member.role);
    return override?.canRead !== false;
  });
  if (!destination.server.members.some((member) => destination.server.owner.equals(member.user)) &&
      String(destination.server.owner) !== senderId) {
    io.to(String(destination.server.owner)).emit('channel message received', message);
  }
  recipients.forEach((member) => {
    io.to(String(member.user)).emit('channel message received', message);
  });
}

function emitChannelUpdate(io, channel, server, senderId, payload) {
  const recipients = server.members.filter((member) => {
    const memberId = String(member.user);
    if (memberId === String(senderId)) return false;
    if (server.owner.equals(member.user)) return true;
    const override = channel.overrides.find((item) => item.role === member.role);
    return override?.canRead !== false;
  });
  recipients.forEach((member) => io?.to(String(member.user)).emit('channel message updated', payload));
  if (!server.members.some((member) => server.owner.equals(member.user)) &&
      String(server.owner) !== String(senderId)) {
    io?.to(String(server.owner)).emit('channel message updated', payload);
  }
}

exports.uploadAudio = uploadAudio;

exports.sendMessage = catchAsync(async (req, res, next) => {
  const { content, chatId, replyTo } = req.body;
  const channelId = req.body.channelId || req.params.channelId;
  if (typeof content !== 'string' || !content.trim()) {
    return next(new AppError('Message text is required.', 400));
  }
  const destination = await getDestination(req.user, { chatId, channelId }, 'send');
  if (replyTo && !mongoose.Types.ObjectId.isValid(replyTo)) {
    return next(new AppError('Invalid reply target.', 400));
  }
  if (replyTo) {
    const sameDestination = destination.type === 'chat'
      ? { _id: replyTo, chat: destination.value._id }
      : { _id: replyTo, channel: destination.value._id };
    if (!await Message.exists(sameDestination)) {
      return next(new AppError('Reply target must be a message in this conversation.', 400));
    }
  }

  const message = await Message.create({
    sender: req.user._id,
    content: content.trim(),
    chat: destination.type === 'chat' ? destination.value._id : undefined,
    channel: destination.type === 'channel' ? destination.value._id : undefined,
    replyTo: replyTo || undefined
  });
  await populateMessage(message);
  if (destination.type === 'chat') {
    await message.populate({ path: 'chat', populate: { path: 'users', select: 'name username pic' } });
    await Chat.findByIdAndUpdate(destination.value._id, { latestMessage: message._id });
  } else {
    await message.populate({ path: 'channel', populate: { path: 'server', select: 'name' } });
  }
  emitMessage(req, message, destination);
  res.status(201).json({ status: 'success', data: message });
});

exports.sendAudioMessage = catchAsync(async (req, res, next) => {
  if (!req.file) return next(new AppError('Record a voice note before sending.', 400));
  if (!isSupportedAudio(req.file.mimetype)) return next(new AppError('Unsupported audio format.', 400));
  const destination = await getDestination(req.user, req.body, 'send');
  const { replyTo } = req.body;
  if (replyTo && !mongoose.Types.ObjectId.isValid(replyTo)) {
    return next(new AppError('Invalid reply target.', 400));
  }
  if (replyTo) {
    const sameDestination = destination.type === 'chat'
      ? { _id: replyTo, chat: destination.value._id }
      : { _id: replyTo, channel: destination.value._id };
    if (!await Message.exists(sameDestination)) {
      return next(new AppError('Reply target must be a message in this conversation.', 400));
    }
  }
  const audio = await AudioAsset.create({
    owner: req.user._id,
    contentType: req.file.mimetype.split(';')[0].trim().toLowerCase(),
    data: req.file.buffer,
    size: req.file.size
  });

  try {
    const message = await Message.create({
      sender: req.user._id,
      content: '',
      audio: audio._id,
      replyTo: replyTo || undefined,
      chat: destination.type === 'chat' ? destination.value._id : undefined,
      channel: destination.type === 'channel' ? destination.value._id : undefined
    });
    await populateMessage(message);
    if (destination.type === 'chat') {
      await message.populate({ path: 'chat', populate: { path: 'users', select: 'name username pic' } });
      await Chat.findByIdAndUpdate(destination.value._id, { latestMessage: message._id });
    } else {
      await message.populate({ path: 'channel', populate: { path: 'server', select: 'name' } });
    }
    emitMessage(req, message, destination);
    return res.status(201).json({ status: 'success', data: message });
  } catch (error) {
    await AudioAsset.findByIdAndDelete(audio._id);
    throw error;
  }
});

exports.getAudio = catchAsync(async (req, res, next) => {
  const audio = await AudioAsset.findById(req.params.audioId);
  if (!audio) return next(new AppError('Voice note not found.', 404));
  const message = await Message.findOne({ audio: audio._id });
  if (!message) return next(new AppError('Voice note not found.', 404));
  const destination = message.chat
    ? await getDestination(req.user, { chatId: message.chat }, 'read')
    : await getDestination(req.user, { channelId: message.channel }, 'read');
  res.set('Content-Type', audio.contentType);
  res.set('Content-Length', String(audio.size));
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cache-Control', 'private, no-store');
  res.send(audio.data);
});

async function listMessages(query) {
  const messages = await Message.find(query).sort({ createdAt: 1 }).limit(500)
    .populate('sender', 'name username pic')
    .populate({ path: 'replyTo', populate: { path: 'sender', select: 'name username' } });
  return messages.map((message) => {
    if (message.isDeleted) {
      message.content = 'Message deleted';
      message.audio = undefined;
    }
    return message;
  });
}

exports.getAllMessages = catchAsync(async (req, res) => {
  await getDestination(req.user, { chatId: req.params.chatId }, 'read');
  const message = await listMessages({ chat: req.params.chatId }, req.user);
  res.status(200).json({ status: 'success', message });
});

exports.getChannelMessages = catchAsync(async (req, res) => {
  await getDestination(req.user, { channelId: req.params.channelId }, 'read');
  const message = await listMessages({ channel: req.params.channelId }, req.user);
  res.status(200).json({ status: 'success', message });
});

exports.deleteMessage = catchAsync(async (req, res, next) => {
  const message = await Message.findById(req.params.messageId);
  if (!message) return next(new AppError('Message not found.', 404));
  if (!message.sender.equals(req.user._id)) {
    return next(new AppError('You can only delete your own messages.', 403));
  }
  if (message.audio) await AudioAsset.findByIdAndDelete(message.audio);
  message.content = '';
  message.audio = undefined;
  message.isDeleted = true;
  await message.save();
  const io = req.app.get('io');
  if (message.chat) {
    const chat = await Chat.findById(message.chat).select('users');
    chat?.users.forEach((memberId) => io?.to(String(memberId)).emit('message updated', {
      messageId: message._id,
      content: 'Message deleted',
      isDeleted: true
    }));
  } else if (message.channel) {
    const destination = await getDestination(req.user, { channelId: message.channel }, 'read');
    emitChannelUpdate(io, destination.value, destination.server, req.user._id, {
      messageId: message._id,
      content: 'Message deleted',
      isDeleted: true
    });
  }
  res.status(200).json({ status: 'success', message });
});

exports.reportMessage = catchAsync(async (req, res, next) => {
  const message = await Message.findById(req.params.messageId);
  if (!message || message.sender.equals(req.user._id) || message.isDeleted) {
    return next(new AppError('This message cannot be reported.', 400));
  }
  await getDestination(req.user, message.chat
    ? { chatId: message.chat }
    : { channelId: message.channel }, 'read');
  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
  if (!reason || reason.length > 500) return next(new AppError('Provide a report reason up to 500 characters.', 400));
  const report = await Report.findOneAndUpdate(
    { reporter: req.user._id, message: message._id },
    { $setOnInsert: { reporter: req.user._id, message: message._id, reason } },
    { upsert: true, new: true, runValidators: true }
  );
  res.status(201).json({ status: 'success', report: { id: report._id } });
});
