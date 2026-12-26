/**
 * Atomic browser-save envelope for the isolated city lab.
 *
 * The page keeps the city, history, property registry and transit network as
 * one JSON value so a quota error or interrupted write cannot leave a mixed
 * world state. Legacy four-key saves remain handled by the page as a fallback.
 */

export const STORAGE_BUNDLE_SCHEMA = 'xile-city-lab-storage-v1';
export const STORAGE_BUNDLE_VERSION = 1;

const encode = value => typeof value === 'string' ? value : JSON.stringify(value);
const decode = (value, name) => {
  if (typeof value !== 'string' || !value) throw new Error(`storage bundle field is missing: ${name}`);
  return value;
};

export function serializeStorageBundle(input = {}) {
  const bundle = {
    schema: STORAGE_BUNDLE_SCHEMA,
    schemaVersion: STORAGE_BUNDLE_VERSION,
    city: encode(input.city),
    history: encode(input.history),
    property: encode(input.property),
    transport: encode(input.transport)
  };
  return JSON.stringify(bundle);
}

export function restoreStorageBundle(serialized) {
  let bundle;
  try {
    bundle = typeof serialized === 'string' ? JSON.parse(serialized) : serialized;
  } catch {
    throw new Error('storage bundle is not valid JSON');
  }
  if (!bundle || bundle.schema !== STORAGE_BUNDLE_SCHEMA || bundle.schemaVersion !== STORAGE_BUNDLE_VERSION) {
    throw new Error('unsupported storage bundle schema');
  }
  return {
    city: decode(bundle.city, 'city'),
    history: decode(bundle.history, 'history'),
    property: decode(bundle.property, 'property'),
    transport: decode(bundle.transport, 'transport')
  };
}
