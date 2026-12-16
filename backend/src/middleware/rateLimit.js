import { sendError } from '../utils/apiResponse.js';

export default function rateLimit({ maxRequests, windowMs, maxClients = 10000 }) {
  if (
    !Number.isInteger(maxRequests)
    || maxRequests < 1
    || !Number.isInteger(windowMs)
    || windowMs < 1
    || !Number.isInteger(maxClients)
    || maxClients < 1
  ) {
    throw new TypeError('Rate limit settings must be positive integers.');
  }

  const clients = new Map();

  return function rateLimitRequest(request, response, next) {
    const now = Date.now();
    const clientId = request.ip || request.socket.remoteAddress || 'unknown';
    let client = clients.get(clientId);

    if (!client || client.resetAt <= now) {
      if (clients.size >= maxClients) {
        for (const [id, entry] of clients) {
          if (entry.resetAt <= now) clients.delete(id);
        }
        if (clients.size >= maxClients) {
          response.setHeader('Retry-After', String(Math.max(1, Math.ceil(windowMs / 1000))));
          return sendError(response, {
            statusCode: 429,
            code: 'RATE_LIMITED',
            message: 'Too many requests. Please try again later.',
          });
        }
      }

      client = { count: 0, resetAt: now + windowMs };
      clients.set(clientId, client);
    }

    if (client.count >= maxRequests) {
      response.setHeader(
        'Retry-After',
        String(Math.max(1, Math.ceil((client.resetAt - now) / 1000))),
      );
      return sendError(response, {
        statusCode: 429,
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
      });
    }

    client.count += 1;
    return next();
  };
}
