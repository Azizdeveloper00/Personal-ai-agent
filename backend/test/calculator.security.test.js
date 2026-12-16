import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateExpression } from '../src/tools/calculator.tool.js';

test('calculator safely evaluates supported arithmetic', () => {
  assert.equal(calculateExpression('(15 + 25) * 3 / 2'), 60);
  assert.equal(calculateExpression('-2^2'), -4);
  assert.equal(calculateExpression('2^-3'), 0.125);
});

test('calculator rejects division by zero and code-like input', () => {
  assert.throws(
    () => calculateExpression('1 / 0'),
    (error) => error.code === 'INVALID_CALCULATOR_EXPRESSION',
  );
  assert.throws(
    () => calculateExpression('process.exit(1)'),
    (error) => error.code === 'INVALID_CALCULATOR_EXPRESSION',
  );
});
