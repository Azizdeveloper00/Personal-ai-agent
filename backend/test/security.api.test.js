import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import test, { after, before } from 'node:test';
import app from '../src/app.js';
import { createErrorHandler } from '../src/middleware/errorHandler.js';

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
  }
});

test('security headers are applied to API responses', async () => {
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-site');
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(response.headers.get('x-powered-by'), null);
});

test('API errors are standardized and request objects reject injection fields', async () => {
  const missing = await fetch(`${baseUrl}/api/no-such-route`);
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error.code, 'NOT_FOUND');

  const toolExecution = await fetch(`${baseUrl}/api/tools/execute`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ toolName: 'delete_task', arguments: { id: 'any' } }),
  });
  assert.equal(toolExecution.status, 404);

  const malformed = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"title":',
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, 'MALFORMED_JSON');

  const injectedBody = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'ignored', $ne: '' }),
  });
  assert.equal(injectedBody.status, 400);
  assert.equal((await injectedBody.json()).error.code, 'VALIDATION_ERROR');

  const injectedField = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: { $ne: '' } }),
  });
  assert.equal(injectedField.status, 400);

  const injectedQuery = await fetch(`${baseUrl}/api/tasks?status%5B%24ne%5D=pending`);
  assert.equal(injectedQuery.status, 400);
  assert.equal((await injectedQuery.json()).error.code, 'VALIDATION_ERROR');
});

test('chat and approval routes return the standard rate-limit response', async () => {
  const originalLog = console.log;
  console.log = () => {};

  try {
    for (let requestNumber = 1; requestNumber <= 11; requestNumber += 1) {
      const response = await fetch(`${baseUrl}/api/chat/`);
      assert.equal(response.status, requestNumber <= 10 ? 501 : 429);
      if (requestNumber === 11) {
        assert.equal(response.headers.get('retry-after') !== null, true);
        assert.equal((await response.json()).error.code, 'RATE_LIMITED');
      }
    }

    for (let requestNumber = 1; requestNumber <= 31; requestNumber += 1) {
      const response = await fetch(`${baseUrl}/api/approvals/`, { method: 'POST' });
      assert.equal(response.status, requestNumber <= 30 ? 501 : 429);
      if (requestNumber === 31) {
        assert.equal(response.headers.get('retry-after') !== null, true);
        assert.equal((await response.json()).error.code, 'RATE_LIMITED');
      }
    }
  } finally {
    console.log = originalLog;
  }
});

test('production errors omit stack traces and do not log error contents', async () => {
  const logs = [];
  const productionApp = express();
  productionApp.get('/failure', () => {
    throw new Error('PRIVATE_SECRET_SENTINEL');
  });
  productionApp.get('/bad-request', () => {
    const error = new Error('PRIVATE_SECRET_SENTINEL');
    error.status = 400;
    throw error;
  });
  productionApp.use(createErrorHandler({
    nodeEnv: 'production',
    logError: (message) => logs.push(message),
    secrets: ['PRIVATE_SECRET_SENTINEL'],
  }));

  const productionServer = productionApp.listen(0, '127.0.0.1');
  await once(productionServer, 'listening');

  try {
    const response = await fetch(
      `http://127.0.0.1:${productionServer.address().port}/failure`,
    );
    const responseText = await response.text();

    assert.equal(response.status, 500);
    assert.equal(responseText.includes('PRIVATE_SECRET_SENTINEL'), false);
    assert.equal(responseText.includes('stack'), false);
    assert.deepEqual(logs, ['Unhandled API error.']);

    const badRequest = await fetch(
      `http://127.0.0.1:${productionServer.address().port}/bad-request`,
    );
    const badRequestText = await badRequest.text();
    assert.equal(badRequest.status, 400);
    assert.equal(badRequestText.includes('PRIVATE_SECRET_SENTINEL'), false);
  } finally {
    await new Promise((resolve, reject) => {
      productionServer.close((error) => (error ? reject(error) : resolve()));
      productionServer.closeAllConnections();
    });
  }
});

test('development error logs redact configured secrets', async () => {
  const logs = [];
  const developmentApp = express();
  developmentApp.get('/failure', () => {
    throw new Error('PRIVATE_SECRET_SENTINEL');
  });
  developmentApp.use(createErrorHandler({
    nodeEnv: 'development',
    logError: (message) => logs.push(message),
    secrets: ['PRIVATE_SECRET_SENTINEL'],
  }));
  const developmentServer = developmentApp.listen(0, '127.0.0.1');
  await once(developmentServer, 'listening');

  try {
    const response = await fetch(
      `http://127.0.0.1:${developmentServer.address().port}/failure`,
    );
    assert.equal(response.status, 500);
    assert.equal(logs.length, 1);
    assert.equal(logs[0].includes('PRIVATE_SECRET_SENTINEL'), false);
    assert.equal(logs[0].includes('[REDACTED]'), true);
  } finally {
    await new Promise((resolve, reject) => {
      developmentServer.close((error) => (error ? reject(error) : resolve()));
      developmentServer.closeAllConnections();
    });
  }
});
