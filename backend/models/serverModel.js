const mongoose = require('mongoose');
const crypto = require('crypto');

const serverSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  inviteCode: { type: String, required: true, unique: true, default: () => crypto.randomBytes(9).toString('hex') },
  members: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, default: 'member' }
  }],
  roles: {
    type: [{
      name: { type: String, required: true, trim: true, maxlength: 30 },
      canManageChannels: { type: Boolean, default: false },
      canManageMembers: { type: Boolean, default: false }
    }],
    default: () => [
      { name: 'admin', canManageChannels: true, canManageMembers: true },
      { name: 'member', canManageChannels: false, canManageMembers: false }
    ]
  }
}, { timestamps: true });

module.exports = mongoose.model('Server', serverSchema);
