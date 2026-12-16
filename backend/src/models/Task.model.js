import mongoose from 'mongoose';
import { jsonSchemaOptions, stringId } from './schemaOptions.js';

const taskSchema = new mongoose.Schema({
  ...stringId,
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, default: '', maxlength: 4000 },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  dueDate: { type: String, default: null },
  completed: { type: Boolean, default: false },
}, {
  ...jsonSchemaOptions,
  timestamps: true,
});

taskSchema.index({ completed: 1, updatedAt: -1 });

export default mongoose.models.Task || mongoose.model('Task', taskSchema);
