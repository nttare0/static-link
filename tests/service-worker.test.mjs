import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

test('service worker precaches built app assets on first install', async () => {
  const handlers = {};
  let added = [], skipped = false;
  const self = { location: { origin: 'https://example.com' }, addEventListener: (event, handler) => { handlers[event] = handler; }, skipWaiting: async () => { skipped = true; }, clients: { claim: async () => {} } };
  const caches = { open: async () => ({ addAll: async entries => { added = entries; } }) };
  const fetch = async () => ({ ok: true, text: async () => `<script type="module" src="/assets/app-123.js"></script><link rel="stylesheet" href="/assets/app-123.css"><script src="https://other.example/evil.js"></script>` });
  vm.runInNewContext(await readFile('public/service-worker.js', 'utf8'), { self, caches, fetch, URL });
  let installation;
  handlers.install({ waitUntil: promise => installation = promise });
  await installation;
  assert.deepEqual(Array.from(added), ['/', '/index.html', '/manifest.json', '/assets/app-123.js', '/assets/app-123.css']);
  assert.equal(skipped, true);
});
