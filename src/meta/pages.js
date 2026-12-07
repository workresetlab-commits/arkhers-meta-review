import { redactSecrets } from '../config.js';

export function filterAuthorizedPages(accounts, protectedPageId) {
  return accounts
    .filter((page) => page?.id && page.id !== protectedPageId)
    .filter((page) => Array.isArray(page.tasks) && page.tasks.includes('CREATE_CONTENT'))
    .map((page) => ({ id: String(page.id), name: String(page.name ?? ''), tasks: [...page.tasks] }));
}

export async function listAuthorizedPages({
  userToken,
  graphApiVersion = 'v27.0',
  protectedPageId,
  fetchImpl = fetch
}) {
  const url = new URL(`https://graph.facebook.com/${graphApiVersion}/me/accounts`);
  url.searchParams.set('fields', 'id,name,tasks');
  url.searchParams.set('access_token', userToken);
  const response = await fetchImpl(url);
  const body = await response.json();
  if (!response.ok || body.error) {
    throw new Error(redactSecrets(body.error?.message ?? `Graph page discovery failed (${response.status})`));
  }
  return filterAuthorizedPages(body.data ?? [], protectedPageId);
}
