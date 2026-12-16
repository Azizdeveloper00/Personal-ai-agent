import { randomUUID } from 'node:crypto';
import { objectSchema, optionalString, requiredString } from '../middleware/validate.js';
import Memory from '../models/Memory.model.js';
import AppError from '../utils/AppError.js';
import {
  assertValidInput,
  optionalEnum,
  optionalNonEmptyString,
  stringArray,
} from '../utils/validation.js';
import { escapeRegex } from '../utils/safeRegex.js';

const categories = ['preference', 'fact', 'goal', 'context', 'other'];
const sources = ['user', 'agent'];
const retrievalQuerySchema = objectSchema({
  query(value) {
    if (typeof value !== 'string') return 'must be a string';
    if (value.length > 4000) return 'must be no longer than 4000 characters';
    return null;
  },
});
const nonInflectedIngWords = new Set([
  'building', 'evening', 'king', 'meeting', 'morning', 'nothing', 'something',
  'string', 'thing',
]);
const stopWords = new Set([
  'a', 'about', 'after', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'before',
  'being', 'but', 'by', 'can', 'could', 'did', 'do', 'does', 'for', 'from', 'had',
  'has', 'have', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'me', 'my', 'of',
  'on', 'or', 'please', 'remember', 'should', 'tell', 'that', 'the', 'their',
  'them', 'there', 'this', 'to', 'was', 'were', 'what', 'when', 'where', 'which',
  'who', 'why', 'will', 'with', 'would', 'you', 'your',
]);

export const memoryIdSchema = objectSchema({
  id: requiredString({ maxLength: 100 }),
});

export const memoryListQuerySchema = objectSchema({
  q: optionalString({ maxLength: 200 }),
  category: optionalEnum(categories),
});

export const createMemorySchema = objectSchema({
  content: requiredString({ maxLength: 1000 }),
  category: optionalEnum(categories),
  tags: stringArray({ maxItems: 20, maxItemLength: 40 }),
});

export const updateMemorySchema = objectSchema({
  content: optionalNonEmptyString({ maxLength: 1000 }),
  category: optionalEnum(categories),
  tags: stringArray({ maxItems: 20, maxItemLength: 40 }),
});

function memoryNotFound() {
  return new AppError({
    statusCode: 404,
    code: 'MEMORY_NOT_FOUND',
    message: 'The requested memory was not found.',
  });
}

export async function getMemory(id) {
  assertValidInput(memoryIdSchema, { id });
  const memory = await Memory.findById(id);
  if (!memory) throw memoryNotFound();
  return memory.toJSON();
}

export async function listMemories({ q = '', category } = {}) {
  assertValidInput(memoryListQuerySchema, { q, category });
  const filter = {};
  if (category !== undefined) filter.category = category;
  const query = q.trim();
  if (query) {
    filter.$or = [
      { content: { $regex: escapeRegex(query), $options: 'i' } },
      { tags: { $regex: escapeRegex(query), $options: 'i' } },
    ];
  }
  const memories = await Memory.find(filter).sort({ updatedAt: -1 });
  return memories.map((memory) => memory.toJSON());
}

export async function createMemory(input, { source = 'user' } = {}) {
  assertValidInput(createMemorySchema, input);
  if (!sources.includes(source)) {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_MEMORY_SOURCE',
      message: 'Memory source must be user or agent.',
    });
  }

  const memory = await Memory.create({
    _id: randomUUID(),
    content: input.content.trim(),
    category: input.category ?? 'other',
    tags: (input.tags ?? []).map((tag) => tag.trim()),
    source,
  });
  return memory.toJSON();
}

export async function updateMemory(id, changes) {
  assertValidInput(memoryIdSchema, { id });
  assertValidInput(updateMemorySchema, changes);
  const fields = ['content', 'category', 'tags'];
  if (!fields.some((field) => Object.hasOwn(changes, field))) {
    throw new AppError({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'At least one memory field must be provided.',
    });
  }

  const updates = {};
  for (const field of fields) {
    if (!Object.hasOwn(changes, field)) continue;
    updates[field] = field === 'tags'
      ? (changes.tags ?? []).map((tag) => tag.trim())
      : field === 'content'
        ? changes.content.trim()
        : changes.category;
  }

  const memory = await Memory.findByIdAndUpdate(
    id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  );
  if (!memory) throw memoryNotFound();
  return memory.toJSON();
}

export async function deleteMemory(id) {
  assertValidInput(memoryIdSchema, { id });
  const memory = await Memory.findByIdAndDelete(id);
  if (!memory) throw memoryNotFound();
  return memory.toJSON();
}

function getTokenVariants(value) {
  const token = value.toLocaleLowerCase('en');
  const variants = new Set([token]);

  if (/^[\p{L}]+ies$/u.test(token) && token.length > 5) {
    variants.add(`${token.slice(0, -3)}y`);
  } else if (token.endsWith('ing') && token.length > 6 && !nonInflectedIngWords.has(token)) {
    let stem = token.slice(0, -3);
    if (stem.length > 3 && stem.at(-1) === stem.at(-2)) stem = stem.slice(0, -1);
    variants.add(stem);
  } else if (token.endsWith('ed') && token.length > 5) {
    variants.add(token.slice(0, -2));
  } else if (token.endsWith('s') && token.length > 4) {
    variants.add(token.slice(0, -1));
  }

  return variants;
}

function tokenize(value) {
  const words = value.normalize('NFKC').toLocaleLowerCase('en').match(/[\p{L}\p{N}]+/gu) ?? [];
  const tokens = new Set();
  for (const word of words) {
    if (stopWords.has(word) || (word.length < 2 && !/^\d+$/.test(word))) continue;
    for (const variant of getTokenVariants(word)) tokens.add(variant);
  }
  return tokens;
}

function overlapCount(queryTokens, memoryTokens) {
  let matches = 0;
  for (const token of queryTokens) {
    if (memoryTokens.has(token)) matches += 1;
  }
  return matches;
}

export function rankRelevantMemories(query, memories, { limit = 5 } = {}) {
  assertValidInput(retrievalQuerySchema, { query });
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_MEMORY_LIMIT',
      message: 'Memory retrieval limit must be an integer between 1 and 20.',
    });
  }

  if (!query.trim()) return [];
  const queryTokens = tokenize(query);
  if (queryTokens.size === 0) return [];

  return memories
    .map((memory) => {
      const contentMatches = overlapCount(queryTokens, tokenize(memory.content));
      const tagMatches = overlapCount(queryTokens, tokenize(memory.tags.join(' ')));
      const categoryMatches = overlapCount(queryTokens, tokenize(memory.category));
      const score = (contentMatches * 3)
        + (tagMatches * 2)
        + categoryMatches
        + (memory.category === 'preference' && (contentMatches || tagMatches) ? 0.5 : 0);

      return { memory, score };
    })
    .filter(({ score }) => score > 0)
    .sort((first, second) => (
      second.score - first.score
      || Date.parse(second.memory.updatedAt) - Date.parse(first.memory.updatedAt)
      || first.memory.id.localeCompare(second.memory.id)
    ))
    .slice(0, limit)
    .map(({ memory }) => ({ ...memory, tags: [...memory.tags] }));
}

export async function retrieveRelevantMemories(query, { limit = 5 } = {}) {
  assertValidInput(retrievalQuerySchema, { query });
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_MEMORY_LIMIT',
      message: 'Memory retrieval limit must be an integer between 1 and 20.',
    });
  }

  if (!query.trim()) return [];
  const memories = await Memory.find().sort({ updatedAt: -1 });
  return rankRelevantMemories(
    query,
    memories.map((memory) => memory.toJSON()),
    { limit },
  );
}
