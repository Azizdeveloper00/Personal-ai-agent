import { randomUUID } from 'node:crypto';
import { objectSchema, optionalString, requiredString } from '../middleware/validate.js';
import Note from '../models/Note.model.js';
import AppError from '../utils/AppError.js';
import {
  assertValidInput,
  optionalNonEmptyString,
  stringArray,
} from '../utils/validation.js';
import { escapeRegex } from '../utils/safeRegex.js';

export const noteIdSchema = objectSchema({
  id: requiredString({ maxLength: 100 }),
});

export const noteListQuerySchema = objectSchema({
  q: optionalString({ maxLength: 200 }),
});

export const createNoteSchema = objectSchema({
  title: requiredString({ maxLength: 200 }),
  content: requiredString({ maxLength: 20000 }),
  tags: stringArray({ maxItems: 20, maxItemLength: 40 }),
});

export const updateNoteSchema = objectSchema({
  title: optionalNonEmptyString({ maxLength: 200 }),
  content: optionalNonEmptyString({ maxLength: 20000 }),
  tags: stringArray({ maxItems: 20, maxItemLength: 40 }),
});

function noteNotFound() {
  return new AppError({
    statusCode: 404,
    code: 'NOTE_NOT_FOUND',
    message: 'The requested note was not found.',
  });
}

export async function getNote(id) {
  assertValidInput(noteIdSchema, { id });
  const note = await Note.findById(id);
  if (!note) throw noteNotFound();
  return note.toJSON();
}

export async function listNotes({ q = '' } = {}) {
  assertValidInput(noteListQuerySchema, { q });
  const query = q.trim();
  const filter = query
    ? {
      $or: [
        { title: { $regex: escapeRegex(query), $options: 'i' } },
        { content: { $regex: escapeRegex(query), $options: 'i' } },
      ],
    }
    : {};
  const notes = await Note.find(filter).sort({ updatedAt: -1 });
  return notes.map((note) => note.toJSON());
}

export async function createNote(input) {
  assertValidInput(createNoteSchema, input);
  const note = await Note.create({
    _id: randomUUID(),
    title: input.title.trim(),
    content: input.content.trim(),
    tags: (input.tags ?? []).map((tag) => tag.trim()),
  });
  return note.toJSON();
}

export async function updateNote(id, changes) {
  assertValidInput(noteIdSchema, { id });
  assertValidInput(updateNoteSchema, changes);
  const fields = ['title', 'content', 'tags'];
  if (!fields.some((field) => Object.hasOwn(changes, field))) {
    throw new AppError({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'At least one note field must be provided.',
    });
  }

  const updates = {};
  for (const field of fields) {
    if (!Object.hasOwn(changes, field)) continue;
    updates[field] = field === 'tags'
      ? (changes.tags ?? []).map((tag) => tag.trim())
      : changes[field].trim();
  }

  const note = await Note.findByIdAndUpdate(
    id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  );
  if (!note) throw noteNotFound();
  return note.toJSON();
}

export async function deleteNote(id) {
  assertValidInput(noteIdSchema, { id });
  const note = await Note.findByIdAndDelete(id);
  if (!note) throw noteNotFound();
  return note.toJSON();
}
