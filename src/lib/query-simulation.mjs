export const FRESH_FOR_MS = 30_000;
export const MAX_ATTEMPTS = 3;

export function parseDemoUserId(value) {
  const text = String(value).trim();
  const number = Number(text);
  if (!/^\d+$/.test(text) || !Number.isInteger(number) || number < 1 || number > 999) {
    throw new RangeError('Enter a user ID from 1 to 999.');
  }
  return String(number);
}

const cancelled = () => new DOMException('Simulation cancelled.', 'AbortError');

export function waitForDemo(ms, signal) {
  if (signal?.aborted) return Promise.reject(cancelled());
  return new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(cancelled()); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve(); }, ms);
    signal?.addEventListener('abort', abort, { once: true });
  });
}

// A small teaching model of the documented Observe flow, not an Unreal VM or HTTP client.
export function createQuerySimulation({ now = () => performance.now(), sleep = waitForDemo, latencyMs = 450, stepMs = 160 } = {}) {
  const cache = new Map();
  let requests = 0;
  let generation = 0;
  const reset = () => { generation++; cache.clear(); requests = 0; };

  async function run({ userId = '1', response = 'success', force = false, signal, onEvent = () => {} } = {}) {
    const id = parseDemoUserId(userId);
    if (!['success', 'failure'].includes(response)) throw new TypeError('Unknown demo response.');
    const runGeneration = generation;
    const key = `Users/${id}`;
    const entry = cache.get(key);
    const data = entry?.data ?? null;
    const fresh = Boolean(entry && now() - entry.updatedAt < FRESH_FOR_MS);
    let lastEvent;
    const guard = () => { if (signal?.aborted || generation !== runGeneration) throw cancelled(); };
    const emit = (type, fields = {}) => {
      guard();
      lastEvent = { type, key, userId: id, requests, data: data ? { ...data } : null, ...fields };
      if (lastEvent.error) lastEvent.error = { ...lastEvent.error };
      onEvent({ ...lastEvent, data: lastEvent.data ? { ...lastEvent.data } : null, ...(lastEvent.error ? { error: { ...lastEvent.error } } : {}) });
      return lastEvent;
    };
    const wait = async (ms) => { await sleep(ms, signal); guard(); };

    guard();
    if (!force || !entry) {
      emit('construct');
      await wait(stepMs);
    }
    emit('observe', { refreshing: force && Boolean(data) });
    await wait(stepMs);

    if (data && !force) {
      emit('data', { data: { ...data }, fromCache: true, stale: !fresh });
      if (entry.error) emit('error', { data: { ...data }, fromCache: true, previousFailure: true, error: { ...entry.error } });
      if (fresh) return lastEvent;
    }

    emit(data ? 'refreshing' : 'loading');
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      guard();
      requests++;
      emit('request', { attempt });
      await wait(latencyMs);
      if (response === 'success') {
        const nextData = { id: Number(id), name: `Demo player ${id}` };
        cache.set(key, { data: nextData, updatedAt: now(), error: null });
        return emit('data', { data: { ...nextData }, fromCache: false, stale: false });
      }
      if (attempt < MAX_ATTEMPTS) {
        emit('retry', { attempt, nextAttempt: attempt + 1 });
        await wait(120 * attempt);
      }
    }

    const error = { status: 503, message: 'Simulated request failure.' };
    if (entry) cache.set(key, { ...entry, error });
    return emit('error', { error, fromCache: false });
  }

  return { run, reset, getRequestCount: () => requests };
}

export function fitGraph({ width, height, worldWidth, worldHeight, padding = 16 }) {
  if ([width, height, worldWidth, worldHeight].some(value => !Number.isFinite(value) || value <= 0)) {
    return { scale: 1, x: 0, y: 0 };
  }
  const scale = Math.max(.2, Math.min(1.25, (width - padding * 2) / worldWidth, (height - padding * 2) / worldHeight));
  return { scale, x: (width - worldWidth * scale) / 2, y: (height - worldHeight * scale) / 2 };
}
