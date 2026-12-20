// In-page audio-only recorder that captures the AudioContext destination stream.
// Timestamps t0/t1 are epoch seconds in the page clock, used to align with the
// CDP screencast frame timestamps during muxing.
(() => {
  window.__aud = {
    start() {
      const list = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
      const mime = list.find(function (t) { return MediaRecorder.isTypeSupported(t); });
      const rec = new MediaRecorder(window.__recHook.dest.stream, { mimeType: mime, audioBitsPerSecond: 192000 });
      const A = window.__aud;
      A.rec = rec;
      A.chunks = [];
      A.done = false;
      A.mime = mime;
      rec.ondataavailable = function (e) { if (e.data && e.data.size) A.chunks.push(e.data); };
      rec.onstop = function () { A.blob = new Blob(A.chunks, { type: mime }); A.done = true; };
      A.t0 = (performance.timeOrigin + performance.now()) / 1000;
      rec.start(1000);
      return { mime: mime, t0: A.t0, state: rec.state };
    },
    async stop() {
      const A = window.__aud;
      A.t1 = (performance.timeOrigin + performance.now()) / 1000;
      if (A.rec.state !== 'inactive') A.rec.stop();
      while (!A.done) await new Promise(function (r) { setTimeout(r, 50); });
      window.__audBytes = new Uint8Array(await A.blob.arrayBuffer());
      return { size: window.__audBytes.length, mime: A.mime, t0: A.t0, t1: A.t1 };
    }
  };
  return true;
})();
