import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../site/_worker.js';

const assetPaths = [
  '/city-lab.html',
  '/city-lab.js?v=city-v1',
  '/city-lab-engine.mjs',
  '/city-lab-history.mjs',
  '/city-lab-interactions.mjs',
  '/city-lab-property.mjs',
  '/city-lab-scenario.mjs',
  '/city-lab-scenery.mjs',
  '/city-lab-transport.mjs',
  '/city-lab-storage.mjs',
  '/city-lab-three.js',
  '/city2d-art.js?v=m44',
  '/city2d'
];

test('Cloudflare Pages asset fallback exposes dynamic city and Ginkgo entry files', async () => {
  const requested = [];
  const env = {
    ASSETS: {
      fetch: async request => {
        requested.push(new URL(request.url).pathname);
        return new Response('asset', { status: 200 });
      }
    }
  };
  for (const path of assetPaths) {
    const response = await worker.fetch(new Request(`https://xile.example${path}`), env, { waitUntil() {} });
    assert.equal(response.status, 200, path);
  }
  assert.deepEqual(requested, assetPaths.map(path => new URL(path, 'https://xile.example').pathname));
});
