import { objectSchema, requiredString } from '../middleware/validate.js';
import {
  createMemory,
  createMemorySchema,
  deleteMemory,
  getMemory,
  listMemories,
  retrieveRelevantMemories,
} from '../services/memory.service.js';
import { optionalEnum } from '../utils/validation.js';
import { validateToolArguments } from './validation.js';

const categories = ['preference', 'fact', 'goal', 'context', 'other'];

const searchMemoriesSchema = objectSchema({
  query: requiredString({ maxLength: 200 }),
  category: optionalEnum(categories),
});
const memoryDeleteToolSchema = objectSchema({
  id: requiredString({ maxLength: 100 }),
});

function validateSaveMemory(args) {
  return validateToolArguments('save_memory', args, ['content', 'category', 'tags'], createMemorySchema);
}

function validateMemoryDelete(args) {
  return validateToolArguments('delete_memory', args, ['id'], memoryDeleteToolSchema);
}

export const saveMemoryTool = {
  declaration: {
    name: 'save_memory',
    description: 'Save a concise personal fact, preference, goal, or context the user asks you to remember.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        content: { type: 'string', description: 'One concise personal memory, at most 1000 characters.' },
        category: { type: 'string', enum: categories },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['content'],
      additionalProperties: false,
    },
  },
  validate: validateSaveMemory,
  explain(args) {
    return `Save this ${args.category ?? 'other'} memory: ${JSON.stringify(args.content.trim()).slice(0, 160)}.`;
  },
  execute(args) {
    validateSaveMemory(args);
    return createMemory(args, { source: 'agent' });
  },
  summarize(memory) {
    return `Saved a ${memory.category} memory.`;
  },
};

export const searchMemoriesTool = {
  declaration: {
    name: 'search_memories',
    description: 'Search saved personal memories by words and optionally filter by category.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search terms for saved memory content or tags.' },
        category: { type: 'string', enum: categories },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  validate(args) {
    return validateToolArguments(
      'search_memories',
      args,
      ['query', 'category'],
      searchMemoriesSchema,
    );
  },
  async execute(args) {
    validateToolArguments(
      'search_memories',
      args,
      ['query', 'category'],
      searchMemoriesSchema,
    );
    const exactMatches = await listMemories({ q: args.query, category: args.category });
    const relevantMemories = await retrieveRelevantMemories(args.query, { limit: 20 });
    const relevantMatches = relevantMemories
      .filter((memory) => !args.category || memory.category === args.category);
    const memoriesById = new Map(
      [...exactMatches, ...relevantMatches].map((memory) => [memory.id, memory]),
    );
    return { memories: [...memoriesById.values()] };
  },
  summarize(result) {
    return `Found ${result.memories.length} matching memor${result.memories.length === 1 ? 'y' : 'ies'}.`;
  },
};

export const deleteMemoryTool = {
  declaration: {
    name: 'delete_memory',
    description: 'Delete a saved personal memory by its ID when the user asks you to forget it.',
    parametersJsonSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  validate: validateMemoryDelete,
  async explain(args) {
    const memory = await getMemory(args.id);
    return `Delete this saved ${memory.category} memory: ${JSON.stringify(memory.content).slice(0, 160)}.`;
  },
  async execute(args) {
    validateMemoryDelete(args);
    const memory = await deleteMemory(args.id);
    return { id: memory.id, category: memory.category, deleted: true };
  },
  summarize(result) {
    return `Deleted a ${result.category} memory.`;
  },
};
