// One-command recorder for the full game demo (1920x1080, 60fps CFR, game audio).
// Usage:  node video/recording/record.mjs [--keep-temp]
// Requires: Node 22+, Python (http.server + imageio-ffmpeg), Edge/Chrome.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import { openGame, evalJS } from './cdp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VIDEO_DIR = path.resolve(HERE, '..');
const ROOT = path.resolve(VIDEO_DIR, '..');
const TMP = path.join(VIDEO_DIR, '.rec-tmp');
const OUT = path.join(VIDEO_DIR, '完整演示-1080p60.mp4');
const CDP_PORT = Number(process.env.CDP_PORT || 9222);
const HTTP_PORT = Number(process.env.GAME_PORT || 8123);
const KEEP = process.argv.includes('--keep-temp');
const PYTHON = process.env.PYTHON || 'python';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findFfmpeg() {
  if (process.env.FFMPEG_PATH) {
    if (!fs.existsSync(process.env.FFMPEG_PATH)) throw new Error('FFMPEG_PATH not found: ' + process.env.FFMPEG_PATH);
    return process.env.FFMPEG_PATH;
  }
  const r = spawnSync(PYTHON, ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], { encoding: 'utf8' });
  if (r.status === 0) {
    const p = (r.stdout || '').trim();
    if (p && fs.existsSync(p)) return p;
  }
  const r2 = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (r2.status === 0) return 'ffmpeg';
  throw new Error('ffmpeg not found: set FFMPEG_PATH or "pip install imageio-ffmpeg"');
}
const FFMPEG = findFfmpeg();
const EDGE = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
].filter(Boolean).find((p) => fs.existsSync(p));
if (!EDGE) throw new Error('Edge/Chrome not found: set EDGE_PATH');

function killTree(proc) {
  if (!proc || proc.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
  else proc.kill('SIGKILL');
}
function httpOk(url) {
  return fetch(url, { signal: AbortSignal.timeout(1200) }).then((r) => r.ok).catch(() => false);
}

fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
console.log('project root:', ROOT);
console.log('browser:', EDGE);
console.log('ffmpeg:', FFMPEG);

let cdp = null, sessionId = null, serverProc = null, edgeProc = null, uploadSrv = null;
let ok = false;
try {
  // 1. local static server for the game
  if (await httpOk(`http://127.0.0.1:${HTTP_PORT}/game/index.html`)) {
    console.log('reusing server on port', HTTP_PORT);
  } else {
    serverProc = spawn(PYTHON, ['-m', 'http.server', String(HTTP_PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
    let up = false;
    for (let i = 0; i < 40 && !up; i++) { await sleep(250); up = await httpOk(`http://127.0.0.1:${HTTP_PORT}/game/index.html`); }
    if (!up) throw new Error('local http server did not start on port ' + HTTP_PORT);
    console.log('local server started on port', HTTP_PORT);
  }

  // 2. headless browser with CDP
  edgeProc = spawn(EDGE, [
    '--headless=new', `--remote-debugging-port=${CDP_PORT}`, '--remote-allow-origins=*',
    `--user-data-dir=${path.join(TMP, 'edge-profile')}`,
    '--window-size=1920,1080', '--force-device-scale-factor=1',
    '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
    '--disable-features=CalculateNativeWinOcclusion', '--no-first-run', '--no-default-browser-check',
    '--disable-sync', '--disable-extensions', '--hide-scrollbars', 'about:blank'
  ], { stdio: 'ignore' });
  let cdpUp = false;
  for (let i = 0; i < 60 && !cdpUp; i++) { await sleep(250); cdpUp = await httpOk(`http://127.0.0.1:${CDP_PORT}/json/version`); }
  if (!cdpUp) throw new Error('browser CDP port not ready: ' + CDP_PORT);

  const game = await openGame({ port: CDP_PORT, url: `http://127.0.0.1:${HTTP_PORT}/game/index.html` });
  cdp = game.cdp;
  sessionId = game.sessionId;
  console.log('game loaded');
  await evalJS(cdp, sessionId, fs.readFileSync(path.join(HERE, 'hook_audio.js'), 'utf8'));
  await evalJS(cdp, sessionId, fs.readFileSync(path.join(HERE, 'aud_rec.js'), 'utf8'));
  await evalJS(cdp, sessionId, fs.readFileSync(path.join(HERE, 'bot_src.js'), 'utf8'));
  console.log('audio hook + autopilot injected');

  // 3. frame sink: pick screencast frames at 60 fps slots and append them to one MJPEG file
  const FRAMES = path.join(TMP, 'frames.mjpeg');
  const framesFd = fs.openSync(FRAMES, 'w');
  const STEP = 1 / 60, HALF = 0.5 / 60;
  let started = false, nextSlot = 0, framesIn = 0, framesOut = 0, firstTs = 0, lastBuf = null;
  cdp.on('Page.screencastFrame', (p) => {
    cdp.send('Page.screencastFrameAck', { sessionId: p.sessionId }, sessionId).catch(() => {});
    framesIn++;
    if (!p.data || p.data.length < 1000) return;
    const ts = p.metadata.timestamp;
    const buf = Buffer.from(p.data, 'base64');
    lastBuf = buf;
    if (!started) { started = true; firstTs = ts; nextSlot = ts; }
    while (nextSlot <= ts + HALF) {
      fs.writeSync(framesFd, buf);
      framesOut++;
      nextSlot += STEP;
    }
  }, sessionId);

  // 4. audio recording starts first, then unlock title BGM, then start screencast
  const audStart = await evalJS(cdp, sessionId, `window.__aud.start()`);
  await evalJS(cdp, sessionId, `window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); true`);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 }, sessionId);
  const tw = Date.now();
  while (!started && Date.now() - tw < 3000) await sleep(20);
  if (!started) throw new Error('no screencast frame received');
  console.log('recording... audio lead (s):', (firstTs - audStart.t0).toFixed(4));
  await evalJS(cdp, sessionId, `window.__bot.start()`);

  // 5. wait for the autopilot to finish the whole game
  const t0 = Date.now();
  let reason = '';
  while (true) {
    await sleep(500);
    const s = await evalJS(cdp, sessionId, `({ fin: window.__bot.finished, to: window.__bot.timedOut, st: window.__bot.status })`);
    if (s.fin) { reason = s.to ? 'timeout' : 'ok'; break; }
    if (Date.now() - t0 > 300000) { reason = 'hard-timeout'; break; }
    const sec = (Date.now() - t0) / 1000;
    if (sec % 2 < 0.55) console.log(sec.toFixed(1), JSON.stringify(s.st));
  }
  console.log('bot result:', reason);
  if (reason !== 'ok') throw new Error('autopilot did not reach the ending: ' + reason);

  // 6. stop everything and collect tracks
  const stopEpoch = Date.now() / 1000;
  await cdp.send('Page.stopScreencast', {}, sessionId).catch(() => {});
  await evalJS(cdp, sessionId, `window.__bot.stop(); true`).catch(() => {});
  const botLog = await evalJS(cdp, sessionId, `window.__bot.log`);
  if (lastBuf) { while (nextSlot <= stopEpoch) { fs.writeSync(framesFd, lastBuf); framesOut++; nextSlot += STEP; } }
  fs.closeSync(framesFd);
  console.log('video captured: framesIn=' + framesIn, 'framesOut=' + framesOut, 'dur=' + (framesOut / 60).toFixed(2) + 's');

  const audInfo = await evalJS(cdp, sessionId, `window.__aud.stop()`);
  const ext = /mp4/.test(audInfo.mime) ? '.m4a' : '.webm';
  const AUDIO_FILE = path.join(TMP, 'audio_rec' + ext);
  uploadSrv = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (d) => chunks.push(d));
    req.on('end', () => {
      fs.writeFileSync(AUDIO_FILE, Buffer.concat(chunks));
      res.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' });
      res.end('ok');
      uploadSrv.close();
    });
  });
  await new Promise((res) => uploadSrv.listen(9004, '127.0.0.1', res));
  const up = await evalJS(cdp, sessionId, `fetch('http://127.0.0.1:9004/upload', { method: 'POST', mode: 'no-cors', headers: {'Content-Type':'text/plain'}, body: window.__audBytes }).then(() => 'sent').catch(e => 'ERR ' + e.message)`);
  await sleep(700);
  if (up !== 'sent') throw new Error('audio upload failed: ' + up);
  console.log('audio recorded:', JSON.stringify(audInfo));
  console.log('bot events:\n' + botLog.filter((l) => /press J|state |dodge|jump|knock|meteor|finished|TIMEOUT/.test(l)).join('\n'));

  fs.writeFileSync(path.join(TMP, 'bot.log'), botLog.join('\n') + '\n');
  const meta = { reason, firstTs, audioT0: audInfo.t0, audioT1: audInfo.t1, stopEpoch, delta: firstTs - audInfo.t0, framesIn, framesOut, videoDur: framesOut / 60, audioFile: AUDIO_FILE, mime: audInfo.mime };
  fs.writeFileSync(path.join(TMP, 'rec_meta.json'), JSON.stringify(meta, null, 1));

  // 7. mux video + aligned audio into the final 1080p60 MP4
  const d = meta.delta;
  const audioFilter = d >= 0
    ? `atrim=start=${d.toFixed(6)},asetpts=PTS-STARTPTS,volume=-1.5dB`
    : `adelay=${Math.round(-d * 1000)}:all=1,volume=-1.5dB`;
  const muxArgs = ['-hide_banner', '-loglevel', 'warning', '-y',
    '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', '60', '-i', FRAMES, '-i', AUDIO_FILE,
    '-filter_complex', `[0:v]scale=in_range=full:out_range=limited:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv[v];[1:a]${audioFilter}[a]`,
    '-map', '[v]', '-map', '[a]', '-r', '60', '-fps_mode', 'cfr',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-shortest', '-movflags', '+faststart', OUT];
  console.log('muxing final video...');
  const mux = spawnSync(FFMPEG, muxArgs, { stdio: 'inherit' });
  if (mux.status !== 0) throw new Error('ffmpeg mux failed');
  console.log('done:', OUT, '(' + (fs.statSync(OUT).size / 1e6).toFixed(1) + ' MB)');
  ok = true;
} finally {
  try { if (uploadSrv) uploadSrv.close(); } catch (e) {}
  try { if (cdp) cdp.close(); } catch (e) {}
  killTree(edgeProc);
  if (serverProc) killTree(serverProc);
  await sleep(700);
  if (ok && !KEEP) {
    try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { console.log('temp cleanup skipped:', e.message); }
  }
}
