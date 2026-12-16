import mongoose from 'mongoose';
import { jsonSchemaOptions, stringId } from './schemaOptions.js';

const noteSchema = new mongoose.Schema({
  ...stringId,
  title: { type: String, required: true, trim: true, maxlength: 200 },
  content: { type: String, required: true, trim: true, maxlength: 20000 },
  tags: { type: [String], default: [] },
}, {
  ...jsonSchemaOptions,
  timestamps: true,
});

noteSchema.index({ title: 'text', content: 'text' });
noteSchema.index({ updatedAt: -1 });

export default mongoose.models.Note || mongoose.model('Note', noteSchema);
