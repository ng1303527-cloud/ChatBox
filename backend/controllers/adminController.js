const mongoose = require('mongoose');
const User = require('../models/userModel');
const Chat = require('../models/chatModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const Report = require('../models/reportModel');

const userFields = 'name username email pic isBanned permissions';

exports.listUsers = catchAsync(async (req, res) => {
  const users = await User.find({ username: { $ne: 'grr' } })
    .select(userFields)
    .sort({ username: 1 });

  res.status(200).json({ status: 'success', users });
});

exports.updateUser = catchAsync(async (req, res, next) => {
  const { userId } = req.params;
  const { isBanned, permissions } = req.body;
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return next(new AppError('Invalid user.', 400));
  }
  if (typeof isBanned !== 'undefined' && typeof isBanned !== 'boolean') {
    return next(new AppError('Ban status must be true or false.', 400));
  }
  if (typeof permissions !== 'undefined' &&
      (!permissions || typeof permissions !== 'object' || Array.isArray(permissions))) {
    return next(new AppError('Permissions must be an object.', 400));
  }

  const allowedPermissions = ['canSendMessages', 'canCreateChats', 'canUpdateProfile'];
  const updates = {};
  if (typeof isBanned === 'boolean') updates.isBanned = isBanned;
  if (permissions) {
    for (const [permission, value] of Object.entries(permissions)) {
      if (!allowedPermissions.includes(permission) || typeof value !== 'boolean') {
        return next(new AppError('Invalid account restriction.', 400));
      }
      updates[`permissions.${permission}`] = value;
    }
  }
  if (Object.keys(updates).length === 0) {
    return next(new AppError('Choose a ban status or account restriction to update.', 400));
  }

  const user = await User.findOneAndUpdate(
    { _id: userId, username: { $ne: 'grr' } },
    { $set: updates },
    { new: true, runValidators: true }
  ).select(userFields);

  if (!user) return next(new AppError('User not found.', 404));
  if (typeof isBanned === 'boolean' && isBanned) {
    req.app.get('io')?.in(String(user._id)).disconnectSockets(true);
  }
  res.status(200).json({ status: 'success', user });
});

exports.listChats = catchAsync(async (req, res) => {
  const chats = await Chat.find({})
    .select('chatName isGroupChat users bannedUsers mutedUsers updatedAt')
    .populate('users', 'name username')
    .sort({ updatedAt: -1 })
    .limit(200);

  res.status(200).json({ status: 'success', chats });
});

exports.updateChatMember = catchAsync(async (req, res, next) => {
  const { chatId, userId } = req.params;
  const { banned, muted } = req.body;
  if (!mongoose.Types.ObjectId.isValid(chatId) || !mongoose.Types.ObjectId.isValid(userId)) {
    return next(new AppError('Invalid chat or user.', 400));
  }
  if (typeof banned !== 'undefined' && typeof banned !== 'boolean') {
    return next(new AppError('Chat ban status must be true or false.', 400));
  }
  if (typeof muted !== 'undefined' && typeof muted !== 'boolean') {
    return next(new AppError('Chat mute status must be true or false.', 400));
  }
  if (typeof banned === 'undefined' && typeof muted === 'undefined') {
    return next(new AppError('Choose a chat restriction to update.', 400));
  }

  const chat = await Chat.findById(chatId);
  if (!chat || !chat.users.some((memberId) => memberId.equals(userId))) {
    return next(new AppError('Chat member not found.', 404));
  }
  const targetUser = await User.findById(userId).select('username');
  if (!targetUser || targetUser.username === 'grr') {
    return next(new AppError('The administrator account cannot be moderated.', 403));
  }

  const updates = {};
  if (typeof banned === 'boolean') {
    updates[banned ? '$addToSet' : '$pull'] = { bannedUsers: userId };
  }
  if (typeof muted === 'boolean') {
    updates[muted ? '$addToSet' : '$pull'] = {
      ...updates[muted ? '$addToSet' : '$pull'],
      mutedUsers: userId
    };
  }

  await Chat.updateOne({ _id: chatId }, updates);
  if (banned === true) {
    req.app.get('io')?.in(String(userId)).socketsLeave(String(chatId));
  }
  const updatedChat = await Chat.findById(chatId)
    .select('chatName isGroupChat users bannedUsers mutedUsers')
    .populate('users', 'name username');
  res.status(200).json({ status: 'success', chat: updatedChat });
});

exports.listReports = catchAsync(async (req, res) => {
  const reports = await Report.find({})
    .populate('reporter', 'username name')
    .populate({ path: 'message', populate: [{ path: 'sender', select: 'username name' }, { path: 'chat', select: 'chatName' }, { path: 'channel', select: 'name' }] })
    .sort({ createdAt: -1 })
    .limit(250);
  res.status(200).json({ status: 'success', reports });
});

exports.updateReport = catchAsync(async (req, res, next) => {
  const { status } = req.body;
  if (!['reviewed', 'dismissed'].includes(status)) {
    return next(new AppError('Choose reviewed or dismissed.', 400));
  }
  const report = await Report.findByIdAndUpdate(req.params.reportId, {
    status,
    reviewedBy: req.user._id
  }, { new: true })
    .populate('reporter', 'username name')
    .populate('message');
  if (!report) return next(new AppError('Report not found.', 404));
  res.status(200).json({ status: 'success', report });
});
