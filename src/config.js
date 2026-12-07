const REQUIRED_KEYS = [
  'META_APP_ID',
  'META_APP_SECRET',
  'META_REDIRECT_URI',
  'SESSION_SECRET'
];

export const PROTECTED_PAGE_ID = '1901807103402660';

export function loadConfig(env = process.env) {
  const publicBase = String(env.RENDER_EXTERNAL_URL ?? '')
    .trim()
    .replace(/\/+$/, '');
  const redirectUri =
    String(env.META_REDIRECT_URI ?? '').trim() ||
    (publicBase ? `${publicBase}/auth/callback` : '');
  const resolved = { ...env, META_REDIRECT_URI: redirectUri };

  const requiredMissing = REQUIRED_KEYS.filter((key) => !String(resolved[key] ?? '').trim());
  const isProduction = String(env.NODE_ENV ?? 'development') === 'production';
  if (isProduction && requiredMissing.length) {
    throw new Error(`Missing required configuration: ${requiredMissing.join(', ')}`);
  }

  return Object.freeze({
    nodeEnv: String(env.NODE_ENV ?? 'development'),
    port: Number(env.PORT ?? 3000),
    appId: String(env.META_APP_ID ?? ''),
    appSecret: String(env.META_APP_SECRET ?? ''),
    redirectUri,
    sessionSecret: String(env.SESSION_SECRET ?? ''),
    graphApiVersion: String(env.GRAPH_API_VERSION ?? 'v27.0'),
    protectedPageId: PROTECTED_PAGE_ID
  });
}

export function redactSecrets(value) {
  return String(value)
    .replace(/(access_token|app_secret|META_APP_SECRET|SESSION_SECRET)(\s*[=:]\s*)[^&\s,;"']+/gi, '$1$2[REDACTED]')
    .replace(/EA[A-Za-z0-9_-]{20,}/g, '[REDACTED_TOKEN]');
}
