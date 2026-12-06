const mongoose = require('mongoose');
const Server = require('../models/serverModel');
const Channel = require('../models/channelModel');
const User = require('../models/userModel');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

async function getMembership(serverId, user, next) {
  if (!mongoose.Types.ObjectId.isValid(serverId)) throw new AppError('Invalid server.', 400);
  const server = await Server.findById(serverId).populate('members.user', 'name username pic');
  if (!server) throw new AppError('Server not found.', 404);
  const isOwner = server.owner.equals(user._id);
  const member = server.members.find((entry) => entry.user?._id.equals(user._id));
  if (!isOwner && !member) throw new AppError('You are not a member of this server.', 403);
  const roleName = isOwner ? 'owner' : member.role;
  const role = server.roles.find((entry) => entry.name === roleName);
  return { server, member, roleName, role, isOwner };
}

function requireCapability(access, capability) {
  if (!access.isOwner && access.role?.[capability] !== true) {
    throw new AppError('Your server role does not allow this action.', 403);
  }
}

exports.listServers = catchAsync(async (req, res) => {
  const servers = await Server.find({ 'members.user': req.user._id })
    .select('name owner members roles updatedAt')
    .sort({ updatedAt: -1 });
  res.status(200).json({ status: 'success', servers });
});

exports.createServer = catchAsync(async (req, res, next) => {
  if (req.user.permissions?.canCreateChats === false) {
    return next(new AppError('Your account is restricted from creating servers.', 403));
  }
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (!name || name.length > 60) return next(new AppError('Server names must be 1-60 characters.', 400));
  const server = await Server.create({
    name,
    owner: req.user._id,
    members: [{ user: req.user._id, role: 'owner' }]
  });
  res.status(201).json({ status: 'success', server });
});

exports.joinServer = catchAsync(async (req, res, next) => {
  if (req.user.isBanned) return next(new AppError('This account has been banned.', 403));
  const inviteCode = typeof req.body.inviteCode === 'string' ? req.body.inviteCode.trim() : '';
  if (!inviteCode) return next(new AppError('Enter a server invite code.', 400));
  const server = await Server.findOneAndUpdate(
    { inviteCode, 'members.user': { $ne: req.user._id } },
    { $push: { members: { user: req.user._id, role: 'member' } } },
    { new: true }
  );
  if (!server) {
    const existing = await Server.findOne({ inviteCode, 'members.user': req.user._id });
    if (existing) return res.status(200).json({ status: 'success', server: existing });
    return next(new AppError('Invite not found.', 404));
  }
  res.status(200).json({ status: 'success', server });
});

exports.listChannels = catchAsync(async (req, res) => {
  const access = await getMembership(req.params.serverId, req.user);
  const channels = await Channel.find({ server: access.server._id }).sort({ name: 1 });
  const visibleChannels = access.isOwner
    ? channels
    : channels.filter((channel) => channel.overrides.find((item) => item.role === access.roleName)?.canRead !== false);
  res.status(200).json({
    status: 'success',
    server: {
      _id: access.server._id,
      name: access.server.name,
      owner: access.server.owner,
      inviteCode: access.isOwner ? access.server.inviteCode : undefined,
      members: access.server.members,
      roles: access.server.roles,
      currentRole: access.roleName,
      canManageChannels: access.isOwner || access.role?.canManageChannels === true,
      canManageMembers: access.isOwner || access.role?.canManageMembers === true
    },
    channels: visibleChannels
  });
});

exports.createChannel = catchAsync(async (req, res, next) => {
  const access = await getMembership(req.params.serverId, req.user);
  requireCapability(access, 'canManageChannels');
  const name = typeof req.body.name === 'string' ? req.body.name.trim().toLowerCase().replace(/\s+/g, '-') : '';
  if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(name)) {
    return next(new AppError('Channel names must use letters, numbers, and hyphens.', 400));
  }
  const channel = await Channel.create({ server: access.server._id, name });
  res.status(201).json({ status: 'success', channel });
});

exports.createRole = catchAsync(async (req, res, next) => {
  const access = await getMembership(req.params.serverId, req.user);
  requireCapability(access, 'canManageMembers');
  if (!access.isOwner &&
      ((req.body.canManageChannels === true && access.role?.canManageChannels !== true) ||
       (req.body.canManageMembers === true && access.role?.canManageMembers !== true))) {
    return next(new AppError('You cannot grant permissions your role does not have.', 403));
  }
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (!/^[a-zA-Z0-9_-]{2,30}$/.test(name) ||
      ['owner', 'member', 'admin'].includes(name.toLowerCase()) ||
      access.server.roles.some((role) => role.name.toLowerCase() === name.toLowerCase())) {
    return next(new AppError('Choose a unique role name (2-30 letters, numbers, _ or -).', 400));
  }
  access.server.roles.push({
    name,
    canManageChannels: req.body.canManageChannels === true,
    canManageMembers: req.body.canManageMembers === true
  });
  await access.server.save();
  res.status(201).json({ status: 'success', roles: access.server.roles });
});

exports.assignRole = catchAsync(async (req, res, next) => {
  const access = await getMembership(req.params.serverId, req.user);
  requireCapability(access, 'canManageMembers');
  const { userId } = req.params;
  const role = typeof req.body.role === 'string' ? req.body.role : '';
  if (!mongoose.Types.ObjectId.isValid(userId) ||
      !access.server.roles.some((entry) => entry.name === role) ||
      role === 'owner') {
    return next(new AppError('Choose a valid member and role.', 400));
  }
  const member = access.server.members.find((entry) => entry.user._id.equals(userId));
  if (!member) return next(new AppError('Member not found in this server.', 404));
  const assignedRole = access.server.roles.find((entry) => entry.name === role);
  if (!access.isOwner &&
      ((assignedRole.canManageChannels && access.role?.canManageChannels !== true) ||
       (assignedRole.canManageMembers && access.role?.canManageMembers !== true))) {
    return next(new AppError('You cannot grant permissions your role does not have.', 403));
  }
  member.role = role;
  await access.server.save();
  res.status(200).json({ status: 'success', server: access.server });
});

exports.setChannelPermissions = catchAsync(async (req, res, next) => {
  const access = await getMembership(req.params.serverId, req.user);
  requireCapability(access, 'canManageChannels');
  const { channelId } = req.params;
  const { role, canRead, canSend } = req.body;
  if (typeof role !== 'string' || !access.server.roles.some((entry) => entry.name === role) ||
      (typeof canRead !== 'undefined' && typeof canRead !== 'boolean') ||
      (typeof canSend !== 'undefined' && typeof canSend !== 'boolean') ||
      (typeof canRead === 'undefined' && typeof canSend === 'undefined')) {
    return next(new AppError('Provide a server role and channel permissions.', 400));
  }
  const channel = await Channel.findOne({ _id: channelId, server: access.server._id });
  if (!channel) return next(new AppError('Channel not found.', 404));
  let override = channel.overrides.find((item) => item.role === role);
  if (!override) {
    channel.overrides.push({ role, canRead, canSend });
    override = channel.overrides[channel.overrides.length - 1];
  } else {
    if (typeof canRead === 'boolean') override.canRead = canRead;
    if (typeof canSend === 'boolean') override.canSend = canSend;
  }
  await channel.save();
  res.status(200).json({ status: 'success', channel });
});

exports.listMembers = catchAsync(async (req, res) => {
  const access = await getMembership(req.params.serverId, req.user);
  const members = await User.find({
    _id: { $in: access.server.members.map((entry) => entry.user._id) }
  }).select('name username pic');
  res.status(200).json({ status: 'success', members });
});
