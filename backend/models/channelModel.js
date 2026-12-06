const mongoose = require('mongoose');

const channelSchema = new mongoose.Schema({
  server: { type: mongoose.Schema.Types.ObjectId, ref: 'Server', required: true },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  overrides: [{
    role: { type: String, required: true },
    canRead: { type: Boolean },
    canSend: { type: Boolean }
  }]
}, { timestamps: true });

module.exports = mongoose.model('Channel', channelSchema);
