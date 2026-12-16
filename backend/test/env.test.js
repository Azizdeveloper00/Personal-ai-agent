import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const envModule = fileURLToPath(new URL('../src/config/env.js', import.meta.url));

function loadConfig(overrides) {
  const script = `import { env } from ${JSON.stringify(pathToFileURL(envModule).href)}; console.log(JSON.stringify({ host: env.host, corsOrigin: env.corsOrigin }));`;
  return spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    encoding: 'utf8',
    env: {
      ...process.env,
      HOST: '',
      PORT: '5000',
      NODE_ENV: 'test',
      CORS_ORIGIN: 'http://localhost:5173',
      ...overrides,
    },
  });
}

test('host defaults to loopback and CORS removes trailing slashes', () => {
  const result = loadConfig({ CORS_ORIGIN: 'https://app.example.test///' });

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout.trim()), {
    host: '127.0.0.1',
    corsOrigin: 'https://app.example.test',
  });
});

test('host accepts a cloud bind address and rejects invalid values', () => {
  const cloudHost = loadConfig({ HOST: '0.0.0.0' });
  assert.equal(cloudHost.status, 0, cloudHost.stderr);
  assert.equal(JSON.parse(cloudHost.stdout.trim()).host, '0.0.0.0');

  const invalidHost = loadConfig({ HOST: '0.0.0.0; malicious' });
  assert.notEqual(invalidHost.status, 0);
  assert.match(invalidHost.stderr, /HOST must be a valid IP address or hostname/);
});
