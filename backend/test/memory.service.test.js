import assert from 'node:assert/strict';
import test from 'node:test';
import Memory from '../src/models/Memory.model.js';
import { rankRelevantMemories } from '../src/services/memory.service.js';

test('ranks relevant memories while excluding unrelated entries', () => {
  const relevant = {
    id: 'memory-dbms',
    content: 'Prefers studying DBMS in the evening from 7 PM to 9 PM',
    category: 'preference',
    tags: ['study schedule'],
    updatedAt: '2026-01-02T00:00:00.000Z',
  };
  const unrelated = {
    id: 'memory-art',
    content: 'The user likes watercolor painting',
    category: 'fact',
    tags: ['art'],
    updatedAt: '2026-01-03T00:00:00.000Z',
  };

  assert.deepEqual(
    rankRelevantMemories('When do I prefer to study DBMS?', [unrelated, relevant])
      .map(({ id }) => id),
    [relevant.id],
  );
  assert.deepEqual(
    rankRelevantMemories('What is my favorite color?', [unrelated, relevant]),
    [],
  );
  assert.deepEqual(rankRelevantMemories('', [relevant, unrelated]), []);
  assert.deepEqual(rankRelevantMemories('the and what', [relevant, unrelated]), []);
});

test('uses tag overlap, category signal, and recency for retrieval', () => {
  const olderPreference = {
    id: 'older-preference',
    content: 'Studying regularly',
    category: 'preference',
    tags: ['DBMS study plan'],
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const newerPreference = {
    ...olderPreference,
    id: 'newer-preference',
    updatedAt: '2026-01-02T00:00:00.000Z',
  };

  assert.deepEqual(
    rankRelevantMemories('DBMS study preference', [olderPreference, newerPreference], { limit: 1 })
      .map(({ id }) => id),
    [newerPreference.id],
  );
});

test('Mongoose memory JSON preserves the public string ID and source fields', () => {
  const memory = new Memory({
    _id: 'memory-uuid',
    content: 'Target graduation year is 2027',
    category: 'goal',
    tags: ['graduation'],
    source: 'agent',
  });
  memory.tags = ['graduation', 'education'];

  const serialized = memory.toJSON();
  assert.equal(serialized.id, 'memory-uuid');
  assert.equal(serialized.source, 'agent');
  assert.deepEqual(serialized.tags, ['graduation', 'education']);
  assert.equal(Object.hasOwn(serialized, '_id'), false);
  assert.equal(Object.hasOwn(serialized, '__v'), false);
});
