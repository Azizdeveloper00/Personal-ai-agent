import mongoose from 'mongoose';
import { jsonSchemaOptions, stringId } from './schemaOptions.js';

const activitySchema = new mongoose.Schema({
  ...stringId,
  toolName: { type: String, required: true },
  arguments: { type: mongoose.Schema.Types.Mixed, default: {} },
  status: {
    type: String,
    enum: ['pending_approval', 'succeeded', 'failed', 'rejected'],
    required: true,
  },
  resultSummary: { type: String, required: true, maxlength: 500 },
  approvalId: String,
  timestamp: { type: Date, default: Date.now },
}, {
  ...jsonSchemaOptions,
  timestamps: false,
});

activitySchema.index({ timestamp: -1 });
activitySchema.index({ status: 1, timestamp: -1 });
activitySchema.index({ approvalId: 1 }, { unique: true, sparse: true });

export default mongoose.models.Activity || mongoose.model('Activity', activitySchema);
