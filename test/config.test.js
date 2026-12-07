import test from 'node:test';
import assert from 'node:assert/strict';

const moduleUrl = new URL('../src/config.js', import.meta.url);

test('config requires production secrets', async () => {
  const { loadConfig } = await import(moduleUrl);
  assert.throws(
    () => loadConfig({ NODE_ENV: 'production' }),
    /META_APP_ID.*META_APP_SECRET.*META_REDIRECT_URI.*SESSION_SECRET/
  );
});

test('config exposes protected page and redacts token-shaped strings', async () => {
  const { loadConfig, redactSecrets } = await import(moduleUrl);
  const config = loadConfig({
    NODE_ENV: 'test',
    META_APP_ID: '123',
    META_APP_SECRET: 'secret',
    META_REDIRECT_URI: 'http://localhost/callback',
    SESSION_SECRET: 'session'
  });
  assert.equal(config.protectedPageId, '1901807103402660');
  assert.match(redactSecrets('access_token=abc123XYZ'), /REDACTED/);
  assert.doesNotMatch(redactSecrets('access_token=abc123XYZ'), /abc123XYZ/);
});
