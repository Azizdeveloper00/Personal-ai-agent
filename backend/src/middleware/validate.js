import AppError from '../utils/AppError.js';

const requestLocations = ['body', 'params', 'query'];

export function objectSchema(fields = {}) {
  return (value) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return [{ field: '', message: 'must be an object' }];
    }

    const issues = [];
    const allowedFields = new Set(Object.keys(fields));

    for (const field of Object.keys(value)) {
      if (!allowedFields.has(field)) {
        issues.push({ field, message: 'is not supported' });
      }
    }

    for (const [field, fieldRules] of Object.entries(fields)) {
      const rules = Array.isArray(fieldRules) ? fieldRules : [fieldRules];

      for (const rule of rules) {
        const message = rule(value[field], value);
        if (message) issues.push({ field, message });
      }
    }

    return issues;
  };
}

export function requiredString({ minLength = 1, maxLength } = {}) {
  return (value) => {
    if (typeof value !== 'string' || value.trim().length < minLength) {
      return 'must be a non-empty string';
    }
    if (maxLength !== undefined && value.length > maxLength) {
      return `must be no longer than ${maxLength} characters`;
    }

    return null;
  };
}

export function optionalString({ maxLength } = {}) {
  return (value) => {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') return 'must be a string';
    if (maxLength !== undefined && value.length > maxLength) {
      return `must be no longer than ${maxLength} characters`;
    }

    return null;
  };
}

export default function validateRequest(schemas = {}) {
  for (const [location, schema] of Object.entries(schemas)) {
    if (!requestLocations.includes(location)) {
      throw new TypeError(`Unsupported request validation location: ${location}`);
    }
    if (typeof schema !== 'function') {
      throw new TypeError(`The ${location} schema must be a function.`);
    }
  }

  return function requestValidation(request, _response, next) {
    const issues = [];

    for (const [location, schema] of Object.entries(schemas)) {
      const validationIssues = schema(request[location]);

      if (!Array.isArray(validationIssues)) {
        return next(new TypeError(`The ${location} schema must return an array.`));
      }

      issues.push(
        ...validationIssues.map((issue) => ({
          location,
          field: issue.field,
          message: issue.message,
        })),
      );
    }

    if (issues.length) {
      return next(new AppError({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: issues,
      }));
    }

    return next();
  };
}
