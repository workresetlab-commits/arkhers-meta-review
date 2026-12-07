import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLoginUrl,
  createStateStore,
  exchangeCodeForUserToken
} from '../src/meta/oauth.js';
import {
  filterAuthorizedPages,
  listAuthorizedPages
} from '../src/meta/pages.js';
import { createApp } from '../src/server.js';

const config = {
  appId: '123456',
  redirectUri: 'https://demo.example/auth/callback',
  graphApiVersion: 'v27.0'
};

test('buildLoginUrl includes exact callback and minimum permissions', () => {
  const url = new URL(buildLoginUrl({ config, state: 'state-1' }));
  assert.equal(url.origin, 'https://www.facebook.com');
  assert.equal(url.pathname, '/v27.0/dialog/oauth');
  assert.equal(url.searchParams.get('client_id'), '123456');
  assert.equal(url.searchParams.get('redirect_uri'), config.redirectUri);
  assert.equal(url.searchParams.get('state'), 'state-1');
  assert.equal(url.searchParams.get('scope'), 'pages_show_list,pages_read_engagement,pages_manage_posts,public_profile');
});

test('state store consumes a state only once', () => {
  const store = createStateStore({ ttlMs: 60_000, now: () => 1000 });
  const state = store.issue();
  assert.equal(store.consume(state), true);
  assert.equal(store.consume(state), false);
});

test('exchangeCodeForUserToken rejects Graph errors', async () => {
  const fetchImpl = async () => new Response(JSON.stringify({ error: { message: 'bad code' } }), {
    status: 400,
    headers: { 'content-type': 'application/json' }
  });
  await assert.rejects(
    exchangeCodeForUserToken({ config: { ...config, appSecret: 'secret' }, code: 'bad', fetchImpl }),
    /bad code/
  );
});

test('filterAuthorizedPages excludes protected and non-content pages', () => {
  const result = filterAuthorizedPages([
    { id: '1', name: 'Target', tasks: ['CREATE_CONTENT'] },
    { id: '2', name: 'No content', tasks: ['ANALYZE'] },
    { id: '1901807103402660', name: 'Satun', tasks: ['CREATE_CONTENT'] }
  ], '1901807103402660');
  assert.deepEqual(result, [{ id: '1', name: 'Target', tasks: ['CREATE_CONTENT'] }]);
});

test('listAuthorizedPages requests only safe page fields and returns summaries', async () => {
  let requested;
  const fetchImpl = async (url) => {
    requested = new URL(url);
    return new Response(JSON.stringify({
      data: [
        { id: '1', name: 'Target', tasks: ['CREATE_CONTENT'] },
        { id: '2', name: 'No content', tasks: ['ANALYZE'] }
      ]
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const pages = await listAuthorizedPages({
    userToken: 'secret-user-token',
    graphApiVersion: 'v27.0',
    protectedPageId: '1901807103402660',
    fetchImpl
  });
  assert.equal(requested.pathname, '/v27.0/me/accounts');
  assert.equal(requested.searchParams.get('fields'), 'id,name,tasks');
  assert.deepEqual(pages, [{ id: '1', name: 'Target', tasks: ['CREATE_CONTENT'] }]);
});

test('login route redirects and pages route requires a session', async () => {
  const app = createApp({
    ...config,
    appSecret: 'secret',
    protectedPageId: '1901807103402660',
    sessionSecret: 'session'
  }, { fetchImpl: async () => { throw new Error('not called'); } });
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const login = await fetch(`http://127.0.0.1:${port}/auth/login`, { redirect: 'manual' });
    assert.equal(login.status, 302);
    assert.match(login.headers.get('location'), /dialog\/oauth/);
    const pages = await fetch(`http://127.0.0.1:${port}/api/pages`);
    assert.equal(pages.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
