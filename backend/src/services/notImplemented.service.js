import AppError from '../utils/AppError.js';

export function createNotImplementedService(domain) {
  return function notImplemented() {
    throw new AppError({
      statusCode: 501,
      code: 'NOT_IMPLEMENTED',
      message: `${domain} endpoints are not implemented yet.`,
    });
  };
}
