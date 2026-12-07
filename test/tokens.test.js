import test from 'node:test';
import assert from 'node:assert/strict';
import { assertAllowedPage, getPageToken } from '../src/meta/tokens.js';

const base = {
  userToken: 'user-token',
  graphApiVersion: 'v27.0',
  protectedPageId: '1901807103402660'
};

test('assertAllowedPage rejects the protected Satun Page', () => {
  assert.throws(
    () => assertAllowedPage('1901807103402660', base.protectedPageId),
    /protected/i
  );
});

test('getPageToken returns only the selected authorized Page token', async () => {
  const fetchImpl = async (url) => {
    const parsed = new URL(url);
    assert.equal(parsed.searchParams.get('fields'), 'id,name,tasks,access_token');
    return new Response(JSON.stringify({
      data: [
        { id: 'target', name: 'Target', tasks: ['CREATE_CONTENT'], access_token: 'page-secret' }
      ]
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const token = await getPageToken({ ...base, pageId: 'target', fetchImpl });
  assert.equal(token, 'page-secret');
});

test('getPageToken rejects an unknown or unauthorized Page', async () => {
  const fetchImpl = async () => new Response(JSON.stringify({
    data: [{ id: 'other', name: 'Other', tasks: ['ANALYZE'], access_token: 'other-secret' }]
  }), { status: 200, headers: { 'content-type': 'application/json' } });
  await assert.rejects(
    getPageToken({ ...base, pageId: 'target', fetchImpl }),
    /not authorized/i
  );
});
