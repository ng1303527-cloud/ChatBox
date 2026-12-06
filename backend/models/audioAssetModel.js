const mongoose = require('mongoose');

const audioAssetSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  contentType: { type: String, required: true },
  data: { type: Buffer, required: true },
  size: { type: Number, required: true }
}, { timestamps: true });

module.exports = mongoose.model('AudioAsset', audioAssetSchema);
