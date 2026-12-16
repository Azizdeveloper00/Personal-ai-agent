import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';

let server;
let isShuttingDown = false;

async function start() {
  try {
    await connectDatabase();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  server = app.listen(env.port, env.host, () => {
    console.log(`Backend server listening on ${env.host}:${env.port}`);
  });
  server.on('error', () => {
    console.error(`Backend server could not listen on ${env.host}:${env.port}.`);
    process.exitCode = 1;
    void disconnectDatabase().catch(() => {
      console.error('The MongoDB connection could not be closed.');
    });
  });
}

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received; closing HTTP server.`);

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await disconnectDatabase();
    console.log('HTTP server and MongoDB connection closed.');
  } catch {
    console.error('The backend could not shut down cleanly.');
    process.exitCode = 1;
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

void start();
