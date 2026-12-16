import mongoose from 'mongoose';
import { jsonSchemaOptions, stringId } from './schemaOptions.js';

const approvalSchema = new mongoose.Schema({
  ...stringId,
  conversationId: { type: String, required: true },
  toolName: { type: String, required: true },
  arguments: { type: mongoose.Schema.Types.Mixed, required: true },
  explanation: { type: String, required: true, maxlength: 500 },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'failed'],
    default: 'pending',
    required: true,
  },
  resultSummary: { type: String, default: null },
  activityId: { type: String, required: true },
  resolutionToken: { type: String, default: null, select: false },
  resolvedAt: { type: Date, default: null },
}, {
  ...jsonSchemaOptions,
  timestamps: { createdAt: true, updatedAt: false },
});

approvalSchema.index({ status: 1, createdAt: -1 });
approvalSchema.index({ conversationId: 1, createdAt: -1 });

export default mongoose.models.Approval || mongoose.model('Approval', approvalSchema);
