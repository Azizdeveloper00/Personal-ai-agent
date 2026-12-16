import mongoose from 'mongoose';
import { env } from './env.js';
import AppError from '../utils/AppError.js';

mongoose.set('bufferCommands', false);

export async function connectDatabase() {
  if (!env.mongodbUri) {
    throw new AppError({
      statusCode: 503,
      code: 'DATABASE_NOT_CONFIGURED',
      message: 'MongoDB is not configured. Set MONGODB_URI in the backend environment.',
    });
  }

  if (mongoose.connection.readyState === 1) return mongoose.connection;

  try {
    // Fail startup promptly when this long-running API cannot select a MongoDB server.
    await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 5000 });
    return mongoose.connection;
  } catch {
    throw new AppError({
      statusCode: 503,
      code: 'DATABASE_CONNECTION_FAILED',
      message: 'Unable to connect to MongoDB. Check MONGODB_URI and database network access.',
    });
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
