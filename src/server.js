import 'dotenv/config';
import crypto from 'node:crypto';
import fsSync from 'node:fs/promises';
import express from 'express';
import multer from 'multer';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig, redactSecrets } from './config.js';
import { buildLoginUrl, createStateStore, exchangeCodeForUserToken } from './meta/oauth.js';
import { listAuthorizedPages } from './meta/pages.js';
import { getPageToken } from './meta/tokens.js';
import {
  startReelUpload,
  uploadReel,
  finishReel,
  readReel,
  isPubliclyPublished
} from './meta/reels.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readCookie(request, name) {
  const header = request.headers.cookie ?? '';
  const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

async function publishSelectedReel({ config, session, pageId, description, file, fetchImpl }) {
  const pageToken = await getPageToken({
    userToken: session.userToken,
    pageId,
    graphApiVersion: config.graphApiVersion,
    protectedPageId: config.protectedPageId,
    fetchImpl
  });
  const started = await startReelUpload({
    pageId,
    pageToken,
    graphApiVersion: config.graphApiVersion,
    protectedPageId: config.protectedPageId,
    fetchImpl
  });
  await uploadReel({
    uploadUrl: started.uploadUrl,
    pageToken,
    filePath: file.originalname,
    readFileImpl: async () => file.buffer,
    fetchImpl
  });
  await finishReel({
    pageId,
    pageToken,
    videoId: started.videoId,
    description,
    graphApiVersion: config.graphApiVersion,
    protectedPageId: config.protectedPageId,
    fetchImpl
  });
  let readBack = null;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    readBack = await readReel({
      pageToken,
      reelId: started.videoId,
      graphApiVersion: config.graphApiVersion,
      fetchImpl
    });
    console.log('reel read-back:', redactSecrets(JSON.stringify({
      attempt,
      id: readBack.id,
      published: readBack.published,
      privacy: readBack.privacy,
      permalink_url: readBack.permalink_url,
      status: readBack.status
    })));
    if (isPubliclyPublished(readBack)) break;
    const videoStatus = readBack?.status?.video_status;
    if (['error', 'failed'].includes(videoStatus)) break;
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  if (!isPubliclyPublished(readBack)) throw new Error('Reel was not verified as publicly published');
  return {
    id: readBack.id,
    status: readBack.status?.video_status ?? 'published',
    permalink_url: readBack.permalink_url
  };
}

export function createApp(config = loadConfig(), {
  fetchImpl = fetch,
  stateStore = createStateStore(),
  sessions = new Map(),
  sessionFile = null,
  publishReel = (input) => publishSelectedReel({ config, fetchImpl, ...input })
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  if (sessionFile) {
    fsSync.readFile(sessionFile, 'utf8')
      .then((raw) => {
        for (const [id, session] of Object.entries(JSON.parse(raw))) sessions.set(id, session);
      })
      .catch(() => {});
  }
  const persistSessions = () => {
    if (!sessionFile) return;
    const snapshot = JSON.stringify(Object.fromEntries(sessions));
    fsSync.writeFile(sessionFile, snapshot).catch(() => {});
  };
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 100 * 1024 * 1024 }
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/auth/login', (_req, res) => {
    const state = stateStore.issue();
    res.redirect(buildLoginUrl({ config, state }));
  });

  app.get('/auth/callback', async (req, res) => {
    if (!stateStore.consume(String(req.query.state ?? ''))) {
      return res.status(400).send('Invalid or expired OAuth state');
    }
    try {
      const token = await exchangeCodeForUserToken({
        config,
        code: String(req.query.code ?? ''),
        fetchImpl
      });
      const sessionId = crypto.randomBytes(32).toString('hex');
      sessions.set(sessionId, { userToken: token.access_token, createdAt: Date.now() });
      persistSessions();
      res.setHeader('Set-Cookie', `arkhers_session=${encodeURIComponent(sessionId)}; HttpOnly; SameSite=Lax; Path=/`);
      return res.redirect('/');
    } catch {
      return res.status(502).send('Facebook authorization failed');
    }
  });

  app.get('/auth/logout', (req, res) => {
    const sessionId = readCookie(req, 'arkhers_session');
    if (sessionId) sessions.delete(sessionId);
    persistSessions();
    res.setHeader('Set-Cookie', 'arkhers_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    return res.redirect('/');
  });

  app.get('/api/session', (req, res) => {
    const session = sessions.get(readCookie(req, 'arkhers_session'));
    res.json({ authenticated: Boolean(session) });
  });

  app.get('/api/pages', async (req, res) => {
    const session = sessions.get(readCookie(req, 'arkhers_session'));
    if (!session) return res.status(401).json({ error: 'authentication_required' });
    try {
      const pages = await listAuthorizedPages({
        userToken: session.userToken,
        graphApiVersion: config.graphApiVersion,
        protectedPageId: config.protectedPageId,
        fetchImpl
      });
      return res.json({ pages });
    } catch {
      return res.status(502).json({ error: 'page_discovery_failed' });
    }
  });

  const jobs = new Map();

  app.post('/api/publish', upload.single('video'), (req, res) => {
    const session = sessions.get(readCookie(req, 'arkhers_session'));
    if (!session) return res.status(401).json({ error: 'authentication_required' });
    if (!req.body.pageId || !req.file) return res.status(400).json({ error: 'page_and_video_required' });
    const jobId = crypto.randomBytes(12).toString('hex');
    jobs.set(jobId, { state: 'running', createdAt: Date.now() });
    Promise.resolve()
      .then(() => publishReel({
        session,
        pageId: String(req.body.pageId),
        description: String(req.body.description ?? ''),
        file: req.file
      }))
      .then((result) => {
        jobs.set(jobId, { state: 'done', result: {
          id: result.id,
          status: result.status,
          permalink_url: result.permalink_url
        } });
      })
      .catch((error) => {
        const detail = redactSecrets(error?.message ?? 'publish_failed');
        console.error(`publish job ${jobId} failed: ${detail}`);
        jobs.set(jobId, { state: 'error', detail });
      });
    return res.status(202).json({ jobId });
  });

  app.get('/api/publish-status/:jobId', (req, res) => {
    const job = jobs.get(String(req.params.jobId));
    if (!job) return res.status(404).json({ error: 'job_not_found' });
    if (job.state === 'done') return res.json({ state: 'done', ...job.result });
    if (job.state === 'error') return res.json({ state: 'error', error: 'publish_failed', detail: job.detail });
    return res.json({ state: 'running' });
  });

  app.use((error, _req, res, _next) => {
    const detail = redactSecrets(error?.message ?? 'request_failed');
    console.error(detail);
    if (res.headersSent) return;
    const status = error?.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    res.status(status).json({ error: 'request_failed', detail });
  });

  app.use(express.static(path.join(__dirname, '..', 'public')));
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = loadConfig();
  const sessionFile =
    process.env.SESSION_FILE || path.join(os.tmpdir(), 'arkhers-sessions.json');
  createApp(config, { sessionFile }).listen(config.port, () => {
    console.log(
      `ArkHers demo listening on port ${config.port} (session file: ${sessionFile})`
    );
  });
}
