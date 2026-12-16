import { objectSchema, requiredString } from '../middleware/validate.js';
import AppError from '../utils/AppError.js';
import { validateToolArguments } from './validation.js';

const expressionSchema = objectSchema({
  expression: requiredString({ maxLength: 256 }),
});

class ExpressionParser {
  constructor(expression) {
    this.expression = expression;
    this.position = 0;
    this.depth = 0;
  }

  parse() {
    const result = this.parseExpression();
    this.skipWhitespace();
    if (this.position !== this.expression.length) this.invalidExpression();
    return this.ensureFinite(result);
  }

  parseExpression() {
    let value = this.parseTerm();
    while (true) {
      this.skipWhitespace();
      const operator = this.expression[this.position];
      if (operator !== '+' && operator !== '-') return value;
      this.position += 1;
      const right = this.parseTerm();
      value = this.ensureFinite(operator === '+' ? value + right : value - right);
    }
  }

  parseTerm() {
    let value = this.parseUnary();
    while (true) {
      this.skipWhitespace();
      const operator = this.expression[this.position];
      if (!['*', '/', '%'].includes(operator)) return value;
      this.position += 1;
      const right = this.parseUnary();
      if ((operator === '/' || operator === '%') && right === 0) this.invalidExpression();
      if (operator === '*') value *= right;
      if (operator === '/') value /= right;
      if (operator === '%') value %= right;
      value = this.ensureFinite(value);
    }
  }

  parseUnary() {
    this.skipWhitespace();
    const operator = this.expression[this.position];
    if (operator !== '+' && operator !== '-') return this.parsePower();
    this.position += 1;
    return this.withinDepth(() => {
      const value = this.parseUnary();
      return this.ensureFinite(operator === '-' ? -value : value);
    });
  }

  parsePower() {
    let value = this.parsePrimary();
    this.skipWhitespace();
    if (this.expression[this.position] !== '^') return value;
    this.position += 1;
    const exponent = this.withinDepth(() => this.parseUnary());
    if (Math.abs(exponent) > 1000) this.invalidExpression();
    value = this.ensureFinite(value ** exponent);
    return value;
  }

  parsePrimary() {
    this.skipWhitespace();
    const current = this.expression[this.position];
    if (current === '(') {
      this.position += 1;
      const value = this.withinDepth(() => this.parseExpression());
      this.skipWhitespace();
      if (this.expression[this.position] !== ')') this.invalidExpression();
      this.position += 1;
      return value;
    }

    const match = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/
      .exec(this.expression.slice(this.position));
    if (!match) this.invalidExpression();
    this.position += match[0].length;
    return this.ensureFinite(Number(match[0]));
  }

  withinDepth(callback) {
    this.depth += 1;
    if (this.depth > 64) this.invalidExpression();
    try {
      return callback();
    } finally {
      this.depth -= 1;
    }
  }

  skipWhitespace() {
    while (/\s/.test(this.expression[this.position] ?? '')) this.position += 1;
  }

  ensureFinite(value) {
    if (!Number.isFinite(value)) this.invalidExpression();
    return value;
  }

  invalidExpression() {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_CALCULATOR_EXPRESSION',
      message: 'Expression is invalid or unsupported.',
    });
  }
}

export function calculateExpression(expression) {
  if (typeof expression !== 'string' || expression.trim().length === 0 || expression.length > 256) {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_CALCULATOR_EXPRESSION',
      message: 'Expression is invalid or unsupported.',
    });
  }

  return new ExpressionParser(expression).parse();
}

export const calculatorTool = {
  declaration: {
    name: 'calculator',
    description: 'Evaluate a basic arithmetic expression safely.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        expression: { type: 'string', description: 'Arithmetic expression to evaluate.' },
      },
      required: ['expression'],
      additionalProperties: false,
    },
  },
  execute(args) {
    validateToolArguments('calculator', args, ['expression'], expressionSchema);
    return { expression: args.expression, result: calculateExpression(args.expression) };
  },
  summarize(result) {
    return `Calculated ${result.expression} = ${result.result}.`;
  },
};
