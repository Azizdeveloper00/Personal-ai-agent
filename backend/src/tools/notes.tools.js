import { objectSchema, requiredString } from '../middleware/validate.js';
import AppError from '../utils/AppError.js';
import {
  createNote,
  createNoteSchema,
  deleteNote,
  getNote,
  listNotes,
  updateNote,
} from '../services/notes.service.js';
import { optionalNonEmptyString, stringArray } from '../utils/validation.js';
import { validateToolArguments } from './validation.js';

const searchNotesToolSchema = objectSchema({
  query: requiredString({ maxLength: 200 }),
});
const noteUpdateToolSchema = objectSchema({
  id: requiredString({ maxLength: 100 }),
  title: optionalNonEmptyString({ maxLength: 200 }),
  content: optionalNonEmptyString({ maxLength: 20000 }),
  tags: stringArray({ maxItems: 20, maxItemLength: 40 }),
});
const noteIdToolSchema = objectSchema({ id: requiredString({ maxLength: 100 }) });

function validateCreateNote(args) {
  return validateToolArguments('create_note', args, ['title', 'content', 'tags'], createNoteSchema);
}

function validateNoteUpdate(args) {
  validateToolArguments(
    'update_note',
    args,
    ['id', 'title', 'content', 'tags'],
    noteUpdateToolSchema,
  );
  if (!Object.keys(args).some((key) => key !== 'id')) {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_TOOL_ARGUMENTS',
      message: 'Arguments for update_note must include at least one field to update.',
    });
  }
  return args;
}

function validateNoteId(args, toolName) {
  return validateToolArguments(toolName, args, ['id'], noteIdToolSchema);
}

function summarizeChanges(changes) {
  return Object.entries(changes)
    .map(([key, value]) => `${key}: ${JSON.stringify(value).slice(0, 100)}`)
    .join(', ');
}

export const createNoteTool = {
  declaration: {
    name: 'create_note',
    description: 'Create a note with a title, content, and optional tags.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        content: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['title', 'content'],
      additionalProperties: false,
    },
  },
  validate: validateCreateNote,
  explain(args) {
    return `Create the note "${args.title.trim()}" with content: ${JSON.stringify(args.content).slice(0, 140)}.`;
  },
  execute(args) {
    validateCreateNote(args);
    return createNote(args);
  },
  summarize(note) {
    return `Created note "${note.title}".`;
  },
};

export const searchNotesTool = {
  declaration: {
    name: 'search_notes',
    description: 'Search saved notes by words in the title or content.',
    parametersJsonSchema: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
      additionalProperties: false,
    },
  },
  validate(args) {
    return validateToolArguments('search_notes', args, ['query'], searchNotesToolSchema);
  },
  async execute(args) {
    validateToolArguments('search_notes', args, ['query'], searchNotesToolSchema);
    return { notes: await listNotes({ q: args.query }) };
  },
  summarize(result) {
    return `Found ${result.notes.length} matching note${result.notes.length === 1 ? '' : 's'}.`;
  },
};

export const updateNoteTool = {
  declaration: {
    name: 'update_note',
    description: 'Update a saved note by ID.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        content: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  validate: validateNoteUpdate,
  async explain(args) {
    const note = await getNote(args.id);
    const { id, ...changes } = args;
    return `Update the note "${note.title}": ${summarizeChanges(changes)}.`;
  },
  execute(args) {
    validateNoteUpdate(args);
    const { id, ...changes } = args;
    return updateNote(id, changes);
  },
  summarize(note) {
    return `Updated note "${note.title}".`;
  },
};

export const deleteNoteTool = {
  declaration: {
    name: 'delete_note',
    description: 'Delete a saved note by ID.',
    parametersJsonSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  validate(args) {
    return validateNoteArguments(args, 'delete_note');
  },
  async explain(args) {
    const note = await getNote(args.id);
    return `Delete the note "${note.title}".`;
  },
  async execute(args) {
    validateNoteArguments(args, 'delete_note');
    const note = await deleteNote(args.id);
    return { id: note.id, title: note.title, deleted: true };
  },
  summarize(result) {
    return `Deleted note "${result.title}".`;
  },
};

function validateNoteArguments(args, toolName) {
  return validateToolArguments(toolName, args, ['id'], noteIdToolSchema);
}
