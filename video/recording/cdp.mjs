// Minimal Chrome DevTools Protocol helper over Node's built-in WebSocket (Node 22+).
export async function getBrowserWs(port = 9222) {
  const r = await fetch(`http://127.0.0.1:${port}/json/version`);
  const j = await r.json();
  return j.webSocketDebuggerUrl;
}

export class CDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }
  async open() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        const key = msg.sessionId ? `${msg.sessionId}|${msg.method}` : msg.method;
        const cbs = this.listeners.get(key);
        if (cbs) cbs.forEach((cb) => cb(msg.params));
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }
  on(event, cb, sessionId) {
    const key = sessionId ? `${sessionId}|${event}` : event;
    if (!this.listeners.has(key)) this.listeners.set(key, []);
    this.listeners.get(key).push(cb);
  }
  close() {
    try { this.ws.close(); } catch (e) {}
  }
}

export async function evalJS(cdp, sessionId, expression, { awaitPromise = true, returnByValue = true } = {}) {
  const r = await cdp.send('Runtime.evaluate', {
    expression, awaitPromise, returnByValue, userGesture: true
  }, sessionId);
  if (r.exceptionDetails) throw new Error('JS exception: ' + JSON.stringify(r.exceptionDetails).slice(0, 1500));
  return r.result ? r.result.value : undefined;
}

// Opens a fresh 1920x1080 page for the game and waits until the loader has finished.
export async function openGame({ port = 9222, url = 'http://127.0.0.1:8123/game/index.html' } = {}) {
  const cdp = new CDP(await getBrowserWs(port));
  await cdp.open();
  // Close previous page targets so orphan game tabs don't hog GPU/CPU.
  try {
    const { targetInfos } = await cdp.send('Target.getTargets');
    for (const t of targetInfos) {
      if (t.type === 'page') {
        try { await cdp.send('Target.closeTarget', { targetId: t.targetId }); } catch (e) {}
      }
    }
  } catch (e) {}
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false
  }, sessionId);
  await cdp.send('Page.navigate', { url }, sessionId);

  const t0 = Date.now();
  let ready = false;
  while (Date.now() - t0 < 90000) {
    await new Promise((r) => setTimeout(r, 500));
    try {
      ready = await evalJS(cdp, sessionId, '!!window.__GAME_READY');
      if (ready) break;
    } catch (e) {}
  }
  if (!ready) throw new Error('game not ready in 90s');
  for (let i = 0; i < 40; i++) {
    const done = await evalJS(cdp, sessionId, `(() => { const l = document.getElementById('loadingScreen'); return !!l && l.classList.contains('done'); })()`);
    if (done) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  return { cdp, sessionId, targetId };
}
