import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { createQuerySimulation, FRESH_FOR_MS, fitGraph, parseDemoUserId } from '../../src/lib/query-simulation.mjs';
import { liveBlueprintMarkup } from '../../src/lib/live-blueprint-markup.mjs';
import remarkQueryDemo from '../../src/plugins/remark-query-demo.mjs';

function harness() {
  let time = 0;
  const simulation = createQuerySimulation({ now: () => time, sleep: async ms => { time += ms; } });
  return { simulation, advance(ms) { time += ms; } };
}

test('first load follows Construct -> Observe -> Loading -> Data', async () => {
  const { simulation } = harness(); const events = [];
  const result = await simulation.run({ onEvent: event => events.push(event) });
  assert.deepEqual(events.map(event => event.type), ['construct', 'observe', 'loading', 'request', 'data']);
  assert.deepEqual(result.data, { id: 1, name: 'Demo player 1' });
  assert.equal(result.fromCache, false); assert.equal(result.requests, 1);
});

test('a fresh repeated observer gets data without loading or a new request', async () => {
  const { simulation } = harness(); await simulation.run(); const events = [];
  const result = await simulation.run({ onEvent: event => events.push(event.type) });
  assert.deepEqual(events, ['construct', 'observe', 'data']);
  assert.equal(result.fromCache, true); assert.equal(result.requests, 1);
});

test('query keys keep different user IDs separate', async () => {
  const { simulation } = harness(); await simulation.run({ userId: '1' });
  const second = await simulation.run({ userId: '2' });
  assert.equal(second.key, 'Users/2'); assert.equal(second.data.id, 2); assert.equal(second.requests, 2);
  const firstAgain = await simulation.run({ userId: '1' });
  assert.equal(firstAgain.data.id, 1); assert.equal(firstAgain.requests, 2); assert.equal(firstAgain.fromCache, true);
});

test('stale cached data is delivered before a background refresh, without On Loading', async () => {
  const h = harness(); await h.simulation.run(); h.advance(FRESH_FOR_MS); const events = [];
  await h.simulation.run({ onEvent: event => events.push(event) });
  assert.deepEqual(events.map(event => event.type), ['construct', 'observe', 'data', 'refreshing', 'request', 'data']);
  assert.equal(events[2].fromCache, true); assert.equal(events[2].stale, true);
  assert.equal(events.at(-1).fromCache, false);
});

test('an explicit refresh sends again while retaining the previous value', async () => {
  const { simulation } = harness(); await simulation.run(); const events = [];
  const result = await simulation.run({ force: true, onEvent: event => events.push(event) });
  assert.deepEqual(events.map(event => event.type), ['observe', 'refreshing', 'request', 'data']);
  assert.equal(events[1].data.name, 'Demo player 1'); assert.equal(result.requests, 2);
});

test('a failure retries twice and fires On Error once after the last attempt', async () => {
  const { simulation } = harness(); const events = [];
  const result = await simulation.run({ response: 'failure', onEvent: event => events.push(event) });
  assert.equal(result.type, 'error'); assert.equal(result.error.status, 503); assert.equal(result.data, null);
  assert.equal(events.filter(event => event.type === 'loading').length, 1);
  assert.equal(events.filter(event => event.type === 'retry').length, 2);
  assert.equal(events.filter(event => event.type === 'error').length, 1);
  assert.equal(result.requests, 3);
});

test('a failed refresh keeps data and does not fire On Loading', async () => {
  const { simulation } = harness(); await simulation.run(); const events = [];
  const result = await simulation.run({ force: true, response: 'failure', onEvent: event => events.push(event.type) });
  assert.equal(result.type, 'error'); assert.equal(result.data.name, 'Demo player 1'); assert.equal(result.requests, 4);
  assert.ok(!events.includes('loading'));
});

test('a fresh cached observer can receive data and the previous refresh error', async () => {
  const { simulation } = harness(); await simulation.run(); await simulation.run({ force: true, response: 'failure' });
  const events = []; const result = await simulation.run({ onEvent: event => events.push(event.type) });
  assert.deepEqual(events, ['construct', 'observe', 'data', 'error']);
  assert.equal(result.previousFailure, true); assert.equal(result.requests, 4);
});

test('a successful refresh clears the previous error', async () => {
  const { simulation } = harness(); await simulation.run(); await simulation.run({ force: true, response: 'failure' });
  await simulation.run({ force: true, response: 'success' });
  const result = await simulation.run(); assert.equal(result.type, 'data'); assert.equal(result.fromCache, true);
});

test('response choices do not override a fresh cache hit', async () => {
  const { simulation } = harness(); await simulation.run();
  const result = await simulation.run({ response: 'failure' });
  assert.equal(result.type, 'data'); assert.equal(result.requests, 1);
});

test('invalid input is rejected before any events or requests', async () => {
  const { simulation } = harness();
  for (const userId of ['', '0', '-1', '1000', '1.2', 'x', '1/2', ' ']) {
    const events = []; await assert.rejects(simulation.run({ userId, onEvent: event => events.push(event) }), RangeError);
    assert.equal(events.length, 0);
  }
  assert.equal(simulation.getRequestCount(), 0); assert.equal(parseDemoUserId(' 42 '), '42');
  await assert.rejects(simulation.run({ response: 'unknown' }), TypeError);
});

test('an aborted run cannot emit a simulated error or store a response', async () => {
  const simulation = createQuerySimulation({ stepMs: 0, latencyMs: 10 });
  const abort = new AbortController(); const events = [];
  await assert.rejects(simulation.run({ signal: abort.signal, onEvent: event => { events.push(event.type); if (event.type === 'request') abort.abort(); } }), { name: 'AbortError' });
  assert.ok(!events.includes('data')); assert.ok(!events.includes('error'));
});

test('reset prevents a pending completion from repopulating the cache', async () => {
  let release; let hold = true;
  const simulation = createQuerySimulation({ sleep: ms => ms === 450 && hold ? new Promise(resolve => { release = resolve; }) : Promise.resolve() });
  const pending = simulation.run(); const rejected = assert.rejects(pending, { name: 'AbortError' });
  await setImmediate(); assert.equal(typeof release, 'function');
  simulation.reset(); release(); await rejected; assert.equal(simulation.getRequestCount(), 0);
  hold = false; const result = await simulation.run(); assert.equal(result.fromCache, false); assert.equal(result.requests, 1);
});

test('callbacks and callers cannot mutate cached data or its saved error', async () => {
  const { simulation } = harness();
  const result = await simulation.run({ onEvent: event => { if (event.data) event.data.name = 'changed'; } });
  result.data.name = 'also changed'; assert.equal((await simulation.run()).data.name, 'Demo player 1');
  await simulation.run({ force: true, response: 'failure', onEvent: event => { if (event.error) event.error.status = 999; } });
  assert.equal((await simulation.run()).error.status, 503);
});

test('the simulation does not call the network', async () => {
  const original = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('Network forbidden in this demo.'); };
  try { const { simulation } = harness(); await simulation.run(); await simulation.run({ force: true, response: 'failure' }); assert.equal(calls, 0); }
  finally { globalThis.fetch = original; }
});

test('fit keeps wide and stacked graph bounds inside their viewport', () => {
  for (const size of [{ width: 1240, height: 430, worldWidth: 980, worldHeight: 420 }, { width: 290, height: 720, worldWidth: 360, worldHeight: 720 }]) {
    const result = fitGraph(size);
    assert.ok(result.x >= 15); assert.ok(result.y >= 15);
    assert.ok(result.x + size.worldWidth * result.scale <= size.width - 15);
    assert.ok(result.y + size.worldHeight * result.scale <= size.height - 15);
  }
  assert.deepEqual(fitGraph({ width: 0, height: 0, worldWidth: 0, worldHeight: 0 }), { scale: 1, x: 0, y: 0 });
});

test('server markup uses unique native controls and labels its simulation honestly', () => {
  const html = liveBlueprintMarkup({ id: 'test-demo' });
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(html.includes('for="test-demo-user"')); assert.ok(html.includes('role="status"'));
  assert.ok(html.includes('local sample data')); assert.ok(html.includes('does not execute arbitrary Unreal graphs'));
  assert.ok(!html.includes('onclick=')); assert.throws(() => liveBlueprintMarkup({ id: '"><script>' }), TypeError);
});

test('the guide marker expands into the same server-rendered demo', () => {
  const tree = { children: [{ type: 'html', value: '<modular-query-demo>\n<p>Fallback</p>\n</modular-query-demo>' }, { type: 'html', value: '<p>Unrelated content</p>' }] };
  remarkQueryDemo()(tree);
  assert.ok(tree.children[0].value.includes('data-live-blueprint'));
  assert.ok(tree.children[0].value.includes('guide-query-demo-0-title'));
  assert.equal(tree.children[1].value, '<p>Unrelated content</p>');
});
