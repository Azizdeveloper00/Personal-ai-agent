import mongoose from 'mongoose';
import { jsonSchemaOptions, stringId } from './schemaOptions.js';

const memorySchema = new mongoose.Schema({
  ...stringId,
  content: { type: String, required: true, trim: true, maxlength: 1000 },
  category: {
    type: String,
    enum: ['preference', 'fact', 'goal', 'context', 'other'],
    default: 'other',
  },
  tags: { type: [String], default: [] },
  source: { type: String, enum: ['user', 'agent'], required: true },
}, {
  ...jsonSchemaOptions,
  timestamps: true,
});

memorySchema.index({ content: 'text', tags: 'text' });
memorySchema.index({ category: 1, updatedAt: -1 });

export default mongoose.models.Memory || mongoose.model('Memory', memorySchema);
