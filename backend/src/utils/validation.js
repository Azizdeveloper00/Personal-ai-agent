import AppError from './AppError.js';

export function optionalEnum(values) {
  return (value) => {
    if (value === undefined) return null;
    return values.includes(value) ? null : `must be one of: ${values.join(', ')}`;
  };
}

export function optionalBoolean() {
  return (value) => {
    if (value === undefined) return null;
    return typeof value === 'boolean' ? null : 'must be a boolean';
  };
}

export function optionalNonEmptyString({ maxLength } = {}) {
  return (value) => {
    if (value === undefined) return null;
    if (typeof value !== 'string' || value.trim().length === 0) {
      return 'must be a non-empty string';
    }
    if (maxLength !== undefined && value.length > maxLength) {
      return `must be no longer than ${maxLength} characters`;
    }

    return null;
  };
}

export function optionalDateString() {
  return (value) => {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string' || !value.trim() || Number.isNaN(Date.parse(value))) {
      return 'must be a valid date string';
    }

    return null;
  };
}

export function stringArray({ maxItems = 20, maxItemLength = 40 } = {}) {
  return (value) => {
    if (value === undefined || value === null) return null;
    if (!Array.isArray(value)) return 'must be an array of strings';
    if (value.length > maxItems) return `must contain no more than ${maxItems} items`;
    if (value.some((item) => (
      typeof item !== 'string'
      || item.trim().length === 0
      || item.length > maxItemLength
    ))) {
      return `each item must be a non-empty string of at most ${maxItemLength} characters`;
    }

    return null;
  };
}

export function assertValidInput(
  schema,
  value,
  {
    code = 'VALIDATION_ERROR',
    message = 'Request validation failed.',
  } = {},
) {
  const issues = schema(value);
  if (issues.length) {
    throw new AppError({
      statusCode: 400,
      code,
      message,
      details: issues,
    });
  }

  return value;
}

export function assertKnownToolArguments(name, args, allowedKeys) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_TOOL_ARGUMENTS',
      message: `Arguments for ${name} must be an object.`,
    });
  }

  const unknownKeys = Object.keys(args).filter((key) => !allowedKeys.includes(key));
  if (unknownKeys.length) {
    throw new AppError({
      statusCode: 400,
      code: 'INVALID_TOOL_ARGUMENTS',
      message: `Arguments for ${name} contain unsupported fields.`,
      details: unknownKeys.map((field) => ({ field, message: 'is not supported' })),
    });
  }

  return args;
}
