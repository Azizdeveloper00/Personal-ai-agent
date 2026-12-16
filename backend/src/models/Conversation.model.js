import mongoose from 'mongoose';
import { jsonSchemaOptions, stringId } from './schemaOptions.js';

const toolCallSchema = new mongoose.Schema({
  id: String,
  activityId: String,
  approvalId: String,
  toolName: { type: String, required: true },
  arguments: { type: mongoose.Schema.Types.Mixed, default: {} },
  status: { type: String, enum: ['pending_approval', 'succeeded', 'failed', 'rejected'] },
  resultSummary: String,
  timestamp: Date,
}, { _id: false });

const pendingApprovalSchema = new mongoose.Schema({
  id: { type: String, required: true },
  conversationId: { type: String, required: true },
  toolName: { type: String, required: true },
  arguments: { type: mongoose.Schema.Types.Mixed, required: true },
  explanation: { type: String, required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'failed'], required: true },
  resultSummary: { type: String, default: null },
  createdAt: { type: Date, required: true },
  resolvedAt: { type: Date, default: null },
  activityId: String,
}, { _id: false });

const messageSchema = new mongoose.Schema({
  id: { type: String, required: true },
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  toolCalls: { type: [toolCallSchema], default: undefined },
  pendingApprovals: { type: [pendingApprovalSchema], default: undefined },
  createdAt: { type: Date, required: true },
}, { _id: false });

const conversationSchema = new mongoose.Schema({
  ...stringId,
  title: { type: String, required: true, maxlength: 120 },
  pinned: { type: Boolean, default: false },
  messages: { type: [messageSchema], default: [] },
}, {
  ...jsonSchemaOptions,
  timestamps: true,
});

conversationSchema.index({ updatedAt: -1 });

export default mongoose.models.Conversation
  || mongoose.model('Conversation', conversationSchema);
