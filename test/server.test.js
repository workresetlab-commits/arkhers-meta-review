import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';

const config = loadConfig({
  NODE_ENV: 'test',
  META_APP_ID: '123',
  META_APP_SECRET: 'secret',
  META_REDIRECT_URI: 'http://localhost/callback',
  SESSION_SECRET: 'session'
});

test('health endpoint reports readiness without secrets', async () => {
  const { createApp } = await import('../src/server.js');
  const server = createApp(config).listen(0);
  try {
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('publish route requires a session and never returns token fields', async () => {
  const { createApp } = await import('../src/server.js');
  const sessions = new Map([['session-1', { userToken: 'secret-user-token' }]]);
  let received;
  const app = createApp({ ...config, protectedPageId: '1901807103402660' }, {
    sessions,
    publishReel: async (input) => {
      received = input;
      return { id: 'reel-1', status: 'ready', permalink_url: 'https://facebook.com/reel/reel-1' };
    }
  });
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const form = new FormData();
    form.set('pageId', 'page-1');
    form.set('description', 'Demo');
    form.set('video', new Blob(['video-bytes'], { type: 'video/mp4' }), 'demo.mp4');
    const response = await fetch(`http://127.0.0.1:${port}/api/publish`, {
      method: 'POST',
      headers: { Cookie: 'arkhers_session=session-1' },
      body: form
    });
    assert.equal(response.status, 202);
    const { jobId } = await response.json();
    assert.ok(jobId);
    let status;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 40));
      status = await (await fetch(`http://127.0.0.1:${port}/api/publish-status/${jobId}`)).json();
      if (status.state !== 'running') break;
    }
    assert.equal(status.state, 'done');
    assert.deepEqual(
      { id: status.id, status: status.status, permalink_url: status.permalink_url },
      { id: 'reel-1', status: 'ready', permalink_url: 'https://facebook.com/reel/reel-1' }
    );
    assert.equal(received.pageId, 'page-1');
    assert.equal(received.userToken, undefined);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
