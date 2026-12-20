// Hooks every HTMLAudioElement.play() so all game audio (BGM + SFX) is routed
// into a shared AudioContext MediaStreamDestination for clean recording.
(() => {
  if (window.__recHook) return true;
  const ac = new AudioContext({ sampleRate: 48000 });
  const dest = ac.createMediaStreamDestination();
  const hooked = new WeakSet();
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    try {
      if (!hooked.has(this)) {
        hooked.add(this);
        const src = ac.createMediaElementSource(this);
        src.connect(dest);
      }
      if (ac.state === 'suspended') ac.resume();
    } catch (e) { console.warn('rec hook audio err', e && e.message); }
    return origPlay.apply(this, arguments);
  };
  window.__recHook = { ac, dest };
  return true;
})();
