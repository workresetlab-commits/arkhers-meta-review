import fs from 'node:fs/promises';
import { redactSecrets } from '../config.js';
import { assertAllowedPage } from './tokens.js';

async function parseGraphResponse(response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.error) {
    throw new Error(redactSecrets(body.error?.message ?? `Graph request failed (${response.status})`));
  }
  return body;
}

export async function startReelUpload({
  pageId,
  pageToken,
  graphApiVersion = 'v27.0',
  protectedPageId,
  fetchImpl = fetch
}) {
  assertAllowedPage(pageId, protectedPageId);
  const response = await fetchImpl(`https://graph.facebook.com/${graphApiVersion}/${pageId}/video_reels`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ upload_phase: 'start', access_token: pageToken })
  });
  const body = await parseGraphResponse(response);
  if (!body.video_id || !body.upload_url) throw new Error('Graph upload initialization returned incomplete data');
  return { videoId: body.video_id, uploadUrl: body.upload_url };
}

export async function uploadReel({
  uploadUrl,
  pageToken,
  filePath,
  readFileImpl = fs.readFile,
  fetchImpl = fetch
}) {
  const bytes = await readFileImpl(filePath);
  const response = await fetchImpl(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `OAuth ${pageToken}`,
      'Content-Type': 'application/octet-stream',
      offset: '0',
      file_size: String(bytes.byteLength)
    },
    body: new Blob([bytes])
  });
  const body = await parseGraphResponse(response);
  if (body.success !== true) throw new Error('Graph video upload did not return success');
}

export async function finishReel({
  pageId,
  pageToken,
  videoId,
  description = '',
  graphApiVersion = 'v27.0',
  protectedPageId,
  fetchImpl = fetch
}) {
  assertAllowedPage(pageId, protectedPageId);
  const url = new URL(`https://graph.facebook.com/${graphApiVersion}/${pageId}/video_reels`);
  url.searchParams.set('access_token', pageToken);
  url.searchParams.set('video_id', videoId);
  url.searchParams.set('upload_phase', 'finish');
  url.searchParams.set('video_state', 'PUBLISHED');
  if (description) url.searchParams.set('description', description);
  const response = await fetchImpl(url, { method: 'POST' });
  const body = await parseGraphResponse(response);
  if (body.success !== true) throw new Error('Graph Reel publication did not return success');
  return { id: videoId };
}

export async function readReel({
  pageToken,
  reelId,
  graphApiVersion = 'v27.0',
  fetchImpl = fetch
}) {
  const url = new URL(`https://graph.facebook.com/${graphApiVersion}/${reelId}`);
  url.searchParams.set('fields', 'id,status,published,privacy,permalink_url,from');
  url.searchParams.set('access_token', pageToken);
  const response = await fetchImpl(url);
  return parseGraphResponse(response);
}

export function isPubliclyPublished(reel) {
  const videoStatus = reel?.status?.video_status;
  return Boolean(
    reel?.id
    && reel.published === true
    && reel.privacy?.value === 'EVERYONE'
    && typeof reel.permalink_url === 'string'
    && reel.permalink_url.length > 0
    && ['ready', 'complete', 'published'].includes(videoStatus)
  );
}
