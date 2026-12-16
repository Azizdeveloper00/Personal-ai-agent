export function sendSuccess(response, data, statusCode = 200) {
  return response.status(statusCode).json({
    success: true,
    data,
  });
}

export function sendError(
  response,
  {
    statusCode = 500,
    code = 'INTERNAL_SERVER_ERROR',
    message = 'Internal server error.',
    details = null,
  } = {},
) {
  return response.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      details,
    },
  });
}
