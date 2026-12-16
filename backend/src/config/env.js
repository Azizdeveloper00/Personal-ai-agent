import 'dotenv/config';
import { isIP } from 'node:net';

const allowedNodeEnvironments = new Set(['development', 'test', 'production']);

function parseHost(value) {
  const host = value?.trim() || '127.0.0.1';
  const isHostname = /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)(?:\.(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?))*\.?$/.test(host);
  if (!isIP(host) && !isHostname) {
    throw new Error('HOST must be a valid IP address or hostname.');
  }

  return host;
}

function parsePort(value) {
  if (value === undefined || value.trim() === '') return 5000;

  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  return port;
}

function parseNodeEnvironment(value) {
  const nodeEnv = value?.trim() || 'development';
  if (!allowedNodeEnvironments.has(nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production.');
  }

  return nodeEnv;
}

function parseCorsOrigin(value) {
  const configuredOrigin = (value?.trim() || 'http://localhost:5173').replace(/\/+$/, '');

  let url;
  try {
    url = new URL(configuredOrigin);
  } catch {
    throw new Error('CORS_ORIGIN must be a valid HTTP or HTTPS origin.');
  }

  if (
    !['http:', 'https:'].includes(url.protocol)
    || url.username
    || url.password
    || (url.pathname !== '/' && url.pathname !== '')
    || url.search
    || url.hash
  ) {
    throw new Error('CORS_ORIGIN must be a valid HTTP or HTTPS origin.');
  }

  return url.origin;
}

export const env = Object.freeze({
  port: parsePort(process.env.PORT),
  host: parseHost(process.env.HOST),
  nodeEnv: parseNodeEnvironment(process.env.NODE_ENV),
  corsOrigin: parseCorsOrigin(process.env.CORS_ORIGIN),
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || undefined,
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
  searchApiKey: process.env.SEARCH_API_KEY?.trim() || undefined,
  mongodbUri: process.env.MONGODB_URI?.trim() || undefined,
});
