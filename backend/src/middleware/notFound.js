import AppError from '../utils/AppError.js';

export default function notFound(_request, _response, next) {
  next(new AppError({
    statusCode: 404,
    code: 'NOT_FOUND',
    message: 'The requested endpoint was not found.',
  }));
}
