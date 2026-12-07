import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startReelUpload,
  uploadReel,
  finishReel,
  readReel,
  isPubliclyPublished
} from '../src/meta/reels.js';

const base = {
  pageId: 'page-1',
  pageToken: 'page-token',
  graphApiVersion: 'v27.0'
};

test('startReelUpload initializes the official Page Reels endpoint', async () => {
  let request;
  const result = await startReelUpload({
    ...base,
    fetchImpl: async (url, options) => {
      request = { url: new URL(url), options };
      return new Response(JSON.stringify({ video_id: 'video-1', upload_url: 'https://rupload.facebook.com/video-upload/video-1' }), { status: 200 });
    }
  });
  assert.equal(request.url.pathname, '/v27.0/page-1/video_reels');
  assert.equal(request.options.method, 'POST');
  assert.deepEqual(JSON.parse(request.options.body), { upload_phase: 'start', access_token: 'page-token' });
  assert.deepEqual(result, { videoId: 'video-1', uploadUrl: 'https://rupload.facebook.com/video-upload/video-1' });
});

test('uploadReel sends local bytes with resumable upload headers', async () => {
  let request;
  await uploadReel({
    uploadUrl: 'https://rupload.facebook.com/video-upload/v27.0/video-1',
    pageToken: 'page-token',
    filePath: 'demo.mp4',
    readFileImpl: async () => Buffer.from('abc'),
    fetchImpl: async (url, options) => {
      request = { url, options };
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
  });
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers.Authorization, 'OAuth page-token');
  assert.equal(request.options.headers.offset, '0');
  assert.equal(request.options.headers.file_size, '3');
  assert.deepEqual(Buffer.from(await request.options.body.arrayBuffer()), Buffer.from('abc'));
});

test('finishReel publishes with explicit public state', async () => {
  let request;
  const result = await finishReel({
    ...base,
    videoId: 'video-1',
    description: 'Review demo',
    fetchImpl: async (url, options) => {
      request = { url: new URL(url), options };
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
  });
  assert.equal(request.url.pathname, '/v27.0/page-1/video_reels');
  assert.equal(request.url.searchParams.get('video_id'), 'video-1');
  assert.equal(request.url.searchParams.get('upload_phase'), 'finish');
  assert.equal(request.url.searchParams.get('video_state'), 'PUBLISHED');
  assert.equal(request.url.searchParams.get('description'), 'Review demo');
  assert.deepEqual(result, { id: 'video-1' });
});

test('readReel and public verification require exact read-back fields', async () => {
  const reel = await readReel({
    ...base,
    reelId: 'video-1',
    fetchImpl: async (url) => {
      const parsed = new URL(url);
      assert.equal(parsed.pathname, '/v27.0/video-1');
      assert.equal(parsed.searchParams.get('fields'), 'id,status,published,privacy,permalink_url,from');
      return new Response(JSON.stringify({
        id: 'video-1',
        status: { video_status: 'ready' },
        published: true,
        privacy: { value: 'EVERYONE' },
        permalink_url: 'https://facebook.com/reel/video-1',
        from: { id: 'page-1' }
      }), { status: 200 });
    }
  });
  assert.equal(isPubliclyPublished(reel), true);
});
