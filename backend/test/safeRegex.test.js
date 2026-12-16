import assert from 'node:assert/strict';
import test from 'node:test';
import { escapeRegex } from '../src/utils/safeRegex.js';

test('search metacharacters are escaped and match only literally', () => {
  const query = '.*+?^${}()|[]\\';
  const expression = new RegExp(escapeRegex(query), 'i');

  assert.equal(expression.test(query), true);
  assert.equal(expression.test('unrelated text'), false);
});
