export function liveBlueprintMarkup({ id = 'query-demo' } = {}) {
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(id)) throw new TypeError('Invalid demo identifier.');
  return `<section class="live-blueprint-demo" data-live-blueprint aria-labelledby="${id}-title">
  <div class="live-demo-heading"><h3 id="${id}-title">Try the query</h3><span>Browser simulation · local sample data</span></div>
  <form class="live-demo-controls" data-demo-form>
    <label for="${id}-user">User Id <input id="${id}-user" name="userId" type="number" min="1" max="999" step="1" value="1" required inputmode="numeric" aria-describedby="${id}-input-help" data-demo-user disabled /></label>
    <button type="submit" class="live-demo-run" data-demo-run disabled>Run simulation</button>
    <p id="${id}-input-help">The definition is already selected. Supply a user ID.</p>
  </form>
  <p class="live-demo-status" role="status" aria-live="polite" aria-atomic="true" data-demo-status>Loading the local simulation controls...</p>
  <div class="live-demo-graph-tools" role="group" aria-label="Blueprint view controls">
    <button type="button" data-demo-zoom="in" aria-label="Zoom in" disabled>+</button>
    <button type="button" data-demo-zoom="out" aria-label="Zoom out" disabled>−</button>
    <button type="button" data-demo-fit disabled>Fit view</button>
    <span>Drag to pan. Arrow keys move the view.</span>
  </div>
  <div class="live-demo-canvas" tabindex="0" role="region" aria-label="Interactive Blueprint model. Use arrow keys to pan, plus or minus to zoom, and Home to fit." data-demo-canvas>
    <div class="live-demo-world" data-demo-world>
      <svg class="live-demo-wires live-demo-wires-wide" viewBox="0 0 980 420" aria-hidden="true">
        <path data-wire="entry" d="M194 144 C225 144 229 106 260 106" />
        <path data-wire="loading" d="M620 210 C673 210 667 174 720 174" />
        <path data-wire="data" d="M620 254 C674 254 666 220 720 220" />
        <path data-wire="error" d="M620 298 C675 298 665 266 720 266" />
        <path class="live-demo-value-wire" data-wire="value" d="M620 342 C676 342 664 310 720 310" />
      </svg>
      <svg class="live-demo-wires live-demo-wires-stacked" viewBox="0 0 360 720" aria-hidden="true">
        <path data-wire="entry" d="M190 80 C330 80 8 150 20 196" />
        <path data-wire="loading" d="M340 300 C355 300 355 535 20 550" />
        <path data-wire="data" d="M340 344 C350 344 350 580 20 596" />
        <path data-wire="error" d="M340 388 C345 388 345 625 20 642" />
        <path class="live-demo-value-wire" data-wire="value" d="M340 432 C340 475 40 470 20 686" />
      </svg>
      <article class="live-demo-node live-demo-event" data-demo-node="event">
        <h4>Event Construct</h4><p>Widget created</p><i class="live-demo-exec event-out" aria-hidden="true"></i>
      </article>
      <article class="live-demo-node live-demo-query" data-demo-node="query">
        <h4>Observe Query (MQ_GetUser)</h4><i class="live-demo-exec query-in" aria-hidden="true"></i>
        <div class="live-demo-definition"><span>Definition</span><strong>MQ_GetUser</strong></div>
        <div class="live-demo-param"><span>User Id</span><strong data-demo-pin-user>1</strong></div>
        <div class="live-demo-port port-loading" data-demo-port="loading">On Loading<i aria-hidden="true"></i></div>
        <div class="live-demo-port port-data" data-demo-port="data">On Data<i aria-hidden="true"></i></div>
        <div class="live-demo-port port-error" data-demo-port="error">On Error<i aria-hidden="true"></i></div>
        <div class="live-demo-port port-state">State<i aria-hidden="true"></i></div>
      </article>
      <article class="live-demo-node live-demo-widget" data-demo-node="widget">
        <h4>Sample widget</h4><p class="live-demo-name-label">NameText</p><strong data-demo-name>No data yet</strong><p data-demo-widget-status>Run the simulation.</p>
        <i class="live-demo-widget-pin widget-loading" aria-hidden="true"></i><i class="live-demo-widget-pin widget-data" aria-hidden="true"></i><i class="live-demo-widget-pin widget-error" aria-hidden="true"></i><i class="live-demo-widget-pin widget-state" aria-hidden="true"></i>
      </article>
    </div>
  </div>
  <div class="live-demo-metrics"><span>Query key: <code data-demo-key>Users/1</code></span><span>Simulated requests: <strong data-demo-requests>0</strong></span></div>
  <details class="live-demo-options"><summary>Try a refresh or failure</summary>
    <div class="live-demo-options-body"><label for="${id}-response">Simulated response <select id="${id}-response" data-demo-response disabled><option value="success">Success</option><option value="failure">Request failure</option></select></label><button type="button" data-demo-refresh disabled>Refresh query</button><button type="button" data-demo-reset disabled>Reset demo</button></div>
    <p>The response choice applies when a simulated request is sent. A fresh cache hit skips the request.</p>
  </details>
  <details class="live-demo-output"><summary>Sample JSON and execution trace</summary><pre data-demo-json>Run the simulation to see its local sample data.</pre><ol data-demo-trace><li>No run yet.</li></ol></details>
  <p class="live-demo-note">Runs locally with sample data. The demo uses a 30-second fresh window and up to two retries, with condensed timing. It illustrates this query flow; it does not execute arbitrary Unreal graphs.</p>
  <noscript><p>JavaScript is required for this simulation. The guide and real editor captures remain available.</p></noscript>
</section>`;
}
