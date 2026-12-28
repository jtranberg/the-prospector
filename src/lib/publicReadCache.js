// Only public aggregate endpoints may use this cache. No player records,
// tokens, account data or notes belong here.
const TTL = 5 * 60_000;
const entries = new Map();
const pending = new Map();

export function peekPublicRead(key) {
  const entry = entries.get(key);
  if (!entry || Date.now() < entry.time || Date.now() - entry.time >= TTL) {
    entries.delete(key);
    return null;
  }
  return entry.value;
}

export function publicReadTime(key) {
  return peekPublicRead(key) !== null ? entries.get(key).time : null;
}

export function clearPublicReads() {
  entries.clear();
  pending.clear();
}

export function readPublic(key, load) {
  const cached = peekPublicRead(key);
  if (cached !== null) return Promise.resolve(cached);
  if (pending.has(key)) return pending.get(key);

  const request = Promise.resolve().then(load).then(value => {
    if (pending.get(key) === request && value != null) {
      entries.set(key, { value, time: Date.now() });
    }
    return value;
  }).finally(() => {
    if (pending.get(key) === request) pending.delete(key);
  });
  pending.set(key, request);
  return request;
}
