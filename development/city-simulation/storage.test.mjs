import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreStorageBundle, serializeStorageBundle, STORAGE_BUNDLE_SCHEMA, STORAGE_BUNDLE_VERSION } from '../../site/city-lab-storage.mjs';

test('storage bundle round-trips all city lab domains atomically', () => {
  const input = {
    city: JSON.stringify({ cityId: 'ginkgo-lab', lastWorldMs: 123 }),
    history: JSON.stringify({ cityId: 'ginkgo-lab', snapshots: [] }),
    property: JSON.stringify({ cityId: 'ginkgo-lab', properties: [] }),
    transport: JSON.stringify({ cityId: 'ginkgo-lab', trips: [] })
  };
  const serialized = serializeStorageBundle(input);
  const envelope = JSON.parse(serialized);
  assert.equal(envelope.schema, STORAGE_BUNDLE_SCHEMA);
  assert.equal(envelope.schemaVersion, STORAGE_BUNDLE_VERSION);
  assert.deepEqual(restoreStorageBundle(serialized), input);
});

test('storage bundle encodes object values and rejects partial or unknown saves', () => {
  const serialized = serializeStorageBundle({ city: { cityId: 'ginkgo-lab' }, history: {}, property: {}, transport: {} });
  const restored = restoreStorageBundle(serialized);
  assert.deepEqual(JSON.parse(restored.city), { cityId: 'ginkgo-lab' });
  assert.throws(() => restoreStorageBundle(JSON.stringify({ schema: STORAGE_BUNDLE_SCHEMA, schemaVersion: STORAGE_BUNDLE_VERSION, city: '{}' })), /missing/);
  assert.throws(() => restoreStorageBundle(JSON.stringify({ schema: 'legacy', schemaVersion: 1, city: '{}', history: '{}', property: '{}', transport: '{}' })), /schema/);
  assert.throws(() => restoreStorageBundle('{bad'), /valid JSON/);
});
