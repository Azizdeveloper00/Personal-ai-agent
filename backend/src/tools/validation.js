import AppError from '../utils/AppError.js';
import { assertKnownToolArguments } from '../utils/validation.js';

export function validateToolArguments(name, args, allowedKeys, schema) {
  assertKnownToolArguments(name, args, allowedKeys);
  const issues = schema(args);
  if (issues.length) {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_TOOL_ARGUMENTS',
      message: `Arguments for ${name} are invalid.`,
      details: issues,
    });
  }

  return args;
}
