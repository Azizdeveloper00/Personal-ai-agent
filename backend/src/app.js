import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import errorHandler from './middleware/errorHandler.js';
import notFound from './middleware/notFound.js';
import rateLimit from './middleware/rateLimit.js';
import requestLogger from './middleware/requestLogger.js';
import securityHeaders from './middleware/securityHeaders.js';
import apiRouter from './routes/index.js';

const app = express();

app.disable('x-powered-by');
app.set('query parser', 'simple');
app.use(securityHeaders);
app.use(requestLogger);
app.use(cors({ origin: env.corsOrigin }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/chat', rateLimit({ maxRequests: 10, windowMs: 60_000 }));
app.use('/api/approvals', rateLimit({ maxRequests: 30, windowMs: 60_000 }));
app.use('/api', apiRouter);
app.use(notFound);
app.use(errorHandler);

export default app;
