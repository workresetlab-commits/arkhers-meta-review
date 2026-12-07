import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('reviewer UI contains the required end-to-end labels and controls', async () => {
  const html = await fs.readFile(path.join(root, 'public', 'index.html'), 'utf8');
  const script = await fs.readFile(path.join(root, 'public', 'app.js'), 'utf8');
  for (const label of ['ArkHers', 'Facebook Login', 'authorized Pages', 'Select a Page', 'Choose Reel video', 'Publish Reel', 'permalink']) {
    assert.match(html + script, new RegExp(label, 'i'));
  }
  assert.match(html, /type="file"/i);
  assert.match(html, /id="publish-form"/i);
});
