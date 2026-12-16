import { env } from '../config/env.js';
import AppError from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';

function validStatusCode(value) {
  return Number.isInteger(value) && value >= 400 && value <= 599;
}

function operationalErrorFor(error) {
  if (error instanceof AppError) return error;
  if (error?.type === 'entity.parse.failed') {
    return new AppError({
      statusCode: 400,
      code: 'MALFORMED_JSON',
      message: 'Request body must contain valid JSON.',
    });
  }
  if (error?.type === 'entity.too.large') {
    return new AppError({
      statusCode: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request body is too large.',
    });
  }
  if (error?.name === 'CastError') {
    return new AppError({
      statusCode: 400,
      code: 'INVALID_ID',
      message: 'The requested ID is invalid.',
    });
  }
  if (error?.name === 'ValidationError') {
    return new AppError({
      statusCode: 400,
      code: 'DATABASE_VALIDATION_ERROR',
      message: 'The request could not be saved because its data is invalid.',
    });
  }
  if (error?.code === 11000) {
    return new AppError({
      statusCode: 409,
      code: 'DUPLICATE_RECORD',
      message: 'A record with the same identifier already exists.',
    });
  }
  if (
    error?.name?.startsWith('Mongo')
    || error?.name?.startsWith('Mongoose')
  ) {
    return new AppError({
      statusCode: 503,
      code: 'DATABASE_UNAVAILABLE',
      message: 'MongoDB is currently unavailable. Try again after the database connection is restored.',
    });
  }
  return null;
}

export function createErrorHandler({
  nodeEnv = env.nodeEnv,
  logError = (...args) => console.error(...args),
  secrets = [env.geminiApiKey, env.mongodbUri, env.searchApiKey],
} = {}) {
  function safeErrorLog(error) {
    let output = error?.stack || error?.message || 'Unhandled API error.';
    for (const secret of secrets) {
      if (typeof secret === 'string' && secret.length > 0) {
        output = output.replaceAll(secret, '[REDACTED]');
      }
    }
    return output;
  }

  return function errorHandler(error, _request, response, next) {
    if (response.headersSent) {
      next(error);
      return;
    }

    const mappedError = operationalErrorFor(error);
    const isOperationalError = mappedError !== null;
    const handledError = mappedError ?? error;
    const candidateStatus = handledError.statusCode ?? handledError.status;
    const statusCode = validStatusCode(candidateStatus) ? candidateStatus : 500;
    const code = isOperationalError
      ? handledError.code
      : statusCode === 400
        ? 'BAD_REQUEST'
        : statusCode === 413
          ? 'PAYLOAD_TOO_LARGE'
          : 'INTERNAL_SERVER_ERROR';
    const isProduction = nodeEnv === 'production';
    const message = isProduction && !isOperationalError
      ? statusCode >= 500
        ? 'Internal server error.'
        : 'The request could not be processed.'
      : handledError.message || 'Internal server error.';
    const details = isOperationalError
      ? handledError.details
      : isProduction
        ? null
        : { stack: error.stack };

    if (!isOperationalError && statusCode >= 500) {
      logError(isProduction ? 'Unhandled API error.' : safeErrorLog(error));
    }

    sendError(response, { statusCode, code, message, details });
  };
}

export default createErrorHandler();
