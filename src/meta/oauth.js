import crypto from 'node:crypto';

const DEFAULT_SCOPES = [
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_posts',
  'public_profile'
];

export function buildLoginUrl({ config, state, scopes = DEFAULT_SCOPES }) {
  const url = new URL(`https://www.facebook.com/${config.graphApiVersion}/dialog/oauth`);
  url.searchParams.set('client_id', config.appId);
  url.searchParams.set('redirect_uri', config.redirectUri);
  url.searchParams.set('state', state);
  url.searchParams.set('scope', scopes.join(','));
  return url.toString();
}

export function createStateStore({ ttlMs = 10 * 60 * 1000, now = () => Date.now() } = {}) {
  const states = new Map();
  return {
    issue() {
      const state = crypto.randomBytes(24).toString('hex');
      states.set(state, now() + ttlMs);
      return state;
    },
    consume(state) {
      const expiresAt = states.get(state);
      states.delete(state);
      return Boolean(expiresAt && expiresAt >= now());
    }
  };
}

export async function exchangeCodeForUserToken({ config, code, fetchImpl = fetch }) {
  const url = new URL(`https://graph.facebook.com/${config.graphApiVersion}/oauth/access_token`);
  url.searchParams.set('client_id', config.appId);
  url.searchParams.set('client_secret', config.appSecret);
  url.searchParams.set('redirect_uri', config.redirectUri);
  url.searchParams.set('code', code);
  const response = await fetchImpl(url);
  const body = await response.json();
  if (!response.ok || body.error) {
    throw new Error(body.error?.message ?? `Graph token exchange failed (${response.status})`);
  }
  if (!body.access_token) throw new Error('Graph token exchange returned no access token');
  return { access_token: body.access_token, token_type: body.token_type ?? 'bearer' };
}
