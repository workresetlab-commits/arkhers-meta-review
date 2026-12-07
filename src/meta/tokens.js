import { redactSecrets } from '../config.js';

export function assertAllowedPage(pageId, protectedPageId) {
  if (String(pageId) === String(protectedPageId)) {
    throw new Error('The requested Page is protected and cannot be used');
  }
}

export async function getPageToken({
  userToken,
  pageId,
  graphApiVersion = 'v27.0',
  protectedPageId,
  fetchImpl = fetch
}) {
  assertAllowedPage(pageId, protectedPageId);
  const url = new URL(`https://graph.facebook.com/${graphApiVersion}/me/accounts`);
  url.searchParams.set('fields', 'id,name,tasks,access_token');
  url.searchParams.set('access_token', userToken);
  const response = await fetchImpl(url);
  const body = await response.json();
  if (!response.ok || body.error) {
    throw new Error(redactSecrets(body.error?.message ?? `Graph Page token request failed (${response.status})`));
  }
  const page = (body.data ?? []).find((candidate) => (
    String(candidate.id) === String(pageId)
    && Array.isArray(candidate.tasks)
    && candidate.tasks.includes('CREATE_CONTENT')
    && typeof candidate.access_token === 'string'
    && candidate.access_token.length > 0
  ));
  if (!page) throw new Error('Page is not authorized for CREATE_CONTENT');
  return page.access_token;
}
