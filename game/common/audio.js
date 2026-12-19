/* 公共音频模块：尽量复用从原版 SWF 提取的音频（reference/audio） */
(function () {
  const BASE = "../reference/audio/";

  // 音频映射：先用占位映射，后续可按听感微调
  const MAP = {
    bgm: "sound_041.mp3",     // 主循环 BGM
    altBgm: "sound_042.mp3",  // 备用 BGM
    slap: ["sound_033.mp3", "sound_039.mp3", "sound_040.mp3"],
    hit: ["sound_012.mp3", "sound_1988.mp3", "sound_2015.mp3"],
    jump: ["sound_2011.mp3"],
    ko: ["sound_1989.mp3"],
    spawn: ["sound_1060.mp3"],
    pop: ["sound_1042.mp3"],
    stun: ["sound_1054.mp3"]
  };

  class GameAudio {
    constructor(opts) {
      opts = opts || {};
      this.enabled = true;
      this.unlocked = false;
      this.bgm = new Audio(BASE + MAP.bgm);
      this.bgm.loop = true;
      this.bgm.volume = opts.bgmVolume != null ? opts.bgmVolume : 0.45;
      this.sfxVolume = opts.sfxVolume != null ? opts.sfxVolume : 0.75;
      this._bindUnlock();
    }

    _bindUnlock() {
      const unlock = () => this.unlock();
      window.addEventListener("pointerdown", unlock, { passive: true });
      window.addEventListener("keydown", unlock);
    }

    unlock() {
      if (this.unlocked) return;
      this.unlocked = true;
      if (this.enabled) this._playBgm();
    }

    _playBgm() {
      if (!this.bgm.paused) return;
      const p = this.bgm.play();
      if (p && p.catch) p.catch(() => {});
    }

    toggle() {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.unlock();
      } else {
        this.bgm.pause();
      }
      return this.enabled;
    }

    sfx(name) {
      if (!this.enabled || !this.unlocked) return;
      const list = MAP[name];
      if (!list) return;
      const pick = Array.isArray(list) ? list[(Math.random() * list.length) | 0] : list;
      const a = new Audio(BASE + pick);
      a.volume = this.sfxVolume;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    }

    // 试听某一类音效（供调试面板用）
    preview(name) {
      if (!this.enabled) return;
      this.unlock();
      const saved = this.unlocked;
      this.unlocked = true;
      this.sfx(name);
      this.unlocked = saved;
    }
  }

  window.GameAudio = GameAudio;
  window.AUDIO_MAP = MAP;
})();
