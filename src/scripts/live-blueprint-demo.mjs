import { createQuerySimulation, fitGraph, parseDemoUserId } from '../lib/query-simulation.mjs';

export function mountLiveBlueprintDemo(root, { simulation = createQuerySimulation() } = {}) {
  if (root.dataset.demoMounted) return null;
  root.dataset.demoMounted = 'true';
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const find = selector => root.querySelector(selector);
  const input = find('[data-demo-user]');
  const response = find('[data-demo-response]');
  const canvas = find('[data-demo-canvas]');
  const world = find('[data-demo-world]');
  const status = find('[data-demo-status]');
  const trace = find('[data-demo-trace]');
  const life = new AbortController();
  const options = { signal: life.signal };
  let pending = null;
  let transform = { scale: 1, x: 0, y: 0 };
  let drag = null;

  const setBusy = busy => {
    root.dataset.busy = String(busy);
    canvas.setAttribute('aria-busy', String(busy));
    for (const control of [input, response, find('[data-demo-run]'), find('[data-demo-refresh]')]) control.disabled = busy;
    find('[data-demo-run]').textContent = busy ? 'Running...' : 'Run simulation';
  };
  const highlight = node => root.querySelectorAll('[data-demo-node]').forEach(item => item.classList.toggle('is-executing', item.dataset.demoNode === node));
  const wire = (name, active = true) => root.querySelectorAll(`[data-wire="${name}"]`).forEach(item => item.classList.toggle('is-firing', active));
  const branch = name => {
    for (const key of ['loading', 'data', 'error']) wire(key, key === name);
    root.querySelectorAll('[data-demo-port]').forEach(item => item.classList.toggle('is-firing', item.dataset.demoPort === name));
  };
  const log = text => {
    const item = doc.createElement('li'); item.textContent = text; trace.append(item);
    while (trace.children.length > 20) trace.firstElementChild.remove();
  };
  const showData = data => {
    find('[data-demo-name]').textContent = data?.name ?? 'No data yet';
    if (data) find('[data-demo-json]').textContent = JSON.stringify(data, null, 2);
    else find('[data-demo-json]').textContent = 'Waiting for local sample data.';
  };

  const render = event => {
    find('[data-demo-key]').textContent = event.key;
    find('[data-demo-pin-user]').textContent = event.userId;
    find('[data-demo-requests]').textContent = String(event.requests);
    if (event.type === 'construct' || (event.type === 'observe' && !event.refreshing)) showData(null);
    else showData(event.data);
    root.dataset.phase = event.type;
    if (event.type === 'construct') {
      find('[data-demo-widget-status]').textContent = 'Starting example...';
      highlight('event'); status.textContent = 'Event Construct: starting the example widget.'; log('Event Construct');
    } else if (event.type === 'observe') {
      highlight('query'); if (!event.refreshing) wire('entry');
      status.textContent = event.refreshing ? 'Refreshing the query.' : 'Observe Query: checking the local cache.';
      log(event.refreshing ? 'Refresh query' : `Observe Query: ${event.key}`);
    } else if (event.type === 'loading') {
      branch('loading'); find('[data-demo-widget-status]').textContent = 'Loading...';
      status.textContent = 'On Loading: waiting for local sample data.'; log('On Loading');
    } else if (event.type === 'refreshing') {
      branch(null); highlight('query'); find('[data-demo-widget-status]').textContent = 'Refreshing; cached value stays visible.';
      status.textContent = 'Refreshing local sample data. The cached value stays visible.'; log('Background refresh (no On Loading)');
    } else if (event.type === 'request') {
      highlight('query'); log(`Simulated request ${event.attempt} of 3`);
    } else if (event.type === 'retry') {
      status.textContent = `The simulated request failed. Retrying (${event.nextAttempt} of 3).`;
      log(`Retry ${event.nextAttempt - 1} of 2`);
    } else if (event.type === 'data') {
      highlight('widget'); branch('data'); wire('value');
      const source = event.fromCache ? 'local cache' : 'local sample response';
      find('[data-demo-widget-status]').textContent = event.fromCache ? 'From cache' : 'Up to date';
      status.textContent = `On Data: ${event.data.name}, from the ${source}.${event.stale ? ' A refresh follows.' : ''}`;
      log(`On Data (${source})`);
    } else if (event.type === 'error') {
      highlight('widget'); branch('error');
      find('[data-demo-widget-status]').textContent = event.data ? 'Refresh failed; cached value kept.' : 'Request failed.';
      status.textContent = event.previousFailure
        ? 'On Error: the last refresh failed. The cached sample is still available.'
        : `On Error: simulated failure after two retries.${event.data ? ' Cached data is kept.' : ''}`;
      if (!event.data) find('[data-demo-json]').textContent = JSON.stringify(event.error, null, 2);
      log('On Error (simulated 503)');
    }
  };

  const idle = () => {
    root.dataset.phase = 'idle'; highlight(null); branch(null);
    root.querySelectorAll('[data-wire]').forEach(item => item.classList.remove('is-firing'));
    find('[data-demo-requests]').textContent = String(simulation.getRequestCount());
    find('[data-demo-name]').textContent = 'No data yet';
    find('[data-demo-widget-status]').textContent = 'Run the simulation.';
    find('[data-demo-json]').textContent = 'Run the simulation to see its local sample data.';
    trace.replaceChildren(); log('No run yet.');
    status.textContent = 'Ready. Run the example, then run it again to see a cache hit.';
  };
  const run = async force => {
    let userId;
    try { userId = parseDemoUserId(input.value); }
    catch (error) { input.setAttribute('aria-invalid', 'true'); status.textContent = error.message; input.focus(); return; }
    input.removeAttribute('aria-invalid');
    pending?.abort();
    const abort = new AbortController(); pending = abort;
    trace.replaceChildren(); highlight(null); branch(null);
    root.querySelectorAll('[data-wire]').forEach(item => item.classList.remove('is-firing'));
    setBusy(true);
    try { await simulation.run({ userId, response: response.value, force, signal: abort.signal, onEvent: render }); }
    catch (error) { if (error.name !== 'AbortError') { root.dataset.phase = 'error'; status.textContent = 'The demo could not run. Reset it and try again.'; log(error.message); } }
    finally { if (pending === abort) { pending = null; setBusy(false); } }
  };
  find('[data-demo-form]').addEventListener('submit', event => { event.preventDefault(); void run(false); }, options);
  find('[data-demo-refresh]').addEventListener('click', () => void run(true), options);
  find('[data-demo-reset]').addEventListener('click', () => { pending?.abort(); pending = null; simulation.reset(); setBusy(false); idle(); }, options);
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    if (input.validity.valid) {
      try {
        const id = parseDemoUserId(input.value);
        find('[data-demo-pin-user]').textContent = id; find('[data-demo-key]').textContent = `Users/${id}`;
      } catch { input.setAttribute('aria-invalid', 'true'); }
    }
  }, options);
  input.addEventListener('invalid', () => { input.setAttribute('aria-invalid', 'true'); status.textContent = 'Enter a user ID from 1 to 999.'; }, options);

  const paint = () => {
    world.style.transform = `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`;
    canvas.style.backgroundSize = `${24 * transform.scale}px ${24 * transform.scale}px`;
    canvas.style.backgroundPosition = `${transform.x}px ${transform.y}px`;
    find('[data-demo-zoom="in"]').disabled = transform.scale >= 2;
    find('[data-demo-zoom="out"]').disabled = transform.scale <= .2;
  };
  const fit = () => {
    if (!canvas.clientWidth) return;
    transform = fitGraph({ width: canvas.clientWidth, height: canvas.clientHeight, worldWidth: world.offsetWidth, worldHeight: world.offsetHeight }); paint();
  };
  const zoom = factor => {
    const scale = Math.max(.2, Math.min(2, transform.scale * factor));
    const cx = canvas.clientWidth / 2, cy = canvas.clientHeight / 2;
    const ratio = scale / transform.scale;
    transform = { scale, x: cx - (cx - transform.x) * ratio, y: cy - (cy - transform.y) * ratio }; paint();
  };
  find('[data-demo-zoom="in"]').addEventListener('click', () => zoom(1.2), options);
  find('[data-demo-zoom="out"]').addEventListener('click', () => zoom(1 / 1.2), options);
  find('[data-demo-fit]').addEventListener('click', fit, options);
  canvas.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const delta = { ArrowLeft: [32, 0], ArrowRight: [-32, 0], ArrowUp: [0, 32], ArrowDown: [0, -32] }[event.key];
    if (delta) { event.preventDefault(); transform.x += delta[0]; transform.y += delta[1]; paint(); }
    else if (event.key === '+' || event.key === '=') { event.preventDefault(); zoom(1.2); }
    else if (event.key === '-') { event.preventDefault(); zoom(1 / 1.2); }
    else if (event.key === 'Home') { event.preventDefault(); fit(); }
  }, options);
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, panX: transform.x, panY: transform.y, touch: event.pointerType === 'touch' };
    canvas.setPointerCapture?.(event.pointerId);
    if (!drag.touch) event.preventDefault();
  }, options);
  canvas.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (drag.touch && Math.abs(dy) > Math.abs(dx)) return;
    transform.x = drag.panX + dx;
    transform.y = drag.touch ? drag.panY : drag.panY + dy;
    paint();
  }, options);
  const stopDrag = () => { drag = null; };
  canvas.addEventListener('pointerup', stopDrag, options);
  canvas.addEventListener('pointercancel', stopDrag, options);

  root.querySelectorAll('button').forEach(button => { button.disabled = false; });
  setBusy(false); idle(); fit();
  const resize = view.ResizeObserver ? new view.ResizeObserver(fit) : null;
  resize?.observe(canvas);
  view.addEventListener('resize', fit, options);
  return { run, fit, dispose() { pending?.abort(); life.abort(); resize?.disconnect(); delete root.dataset.demoMounted; } };
}

if (typeof document !== 'undefined') {
  const mounted = [...document.querySelectorAll('[data-live-blueprint]')].map(root => mountLiveBlueprintDemo(root)).filter(Boolean);
  if (import.meta.hot) import.meta.hot.dispose(() => mounted.forEach(controller => controller.dispose()));
}
