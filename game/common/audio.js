/* 公共音频模块：统一管理 BGM / 打击音效（全页单例）
 * 音源清单与替换接口见 common/audio_manifest.js（window.AUDIO_PACKS / window.AUDIO_PACK）
 * 未来替换原创素材：改 manifest，或运行时调用
 *   window.getGameAudio().usePack("original")
 *   window.getGameAudio().setSources({ bgm: "...", hit: ["..."] }, { base: "", restart: true })
 */
(function () {
  function normalizePack(pack) {
    pack = pack || {};
    const sounds = pack.sounds || {};
    const out = {
      label: pack.label || "",
      base: pack.base || "",
      bgmVolume: pack.bgmVolume != null ? pack.bgmVolume : 0.45,
      sfxVolume: pack.sfxVolume != null ? pack.sfxVolume : 0.75,
      sounds: {}
    };
    Object.keys(sounds).forEach(function (key) {
      const v = sounds[key];
      out.sounds[key] = Array.isArray(v) ? v.slice() : (v == null ? [] : [v]);
    });
    return out;
  }

  const packs = {};
  const rawPacks = window.AUDIO_PACKS || {};
  Object.keys(rawPacks).forEach(function (name) { packs[name] = normalizePack(rawPacks[name]); });
  let activePackName = (window.AUDIO_PACK && packs[window.AUDIO_PACK]) ? window.AUDIO_PACK : (Object.keys(packs)[0] || "");

  let shared = null;
  let bgmAudio = null;
  let bgmVolume = 0.45, sfxVolume = 0.75;
  let bgmKey = "bgm";

  function activePack() { return packs[activePackName] || normalizePack({}); }
  function absUrl(entry, pack) {
    if (!entry) return "";
    // 完整 URL / 协议相对 / 根路径 / 相对路径（./ ../）原样使用，否则拼到 pack.base 上
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|\.\.?\/)/i.test(entry)) return entry;
    return (pack.base || "") + entry;
  }
  function resolveUrls(name, pack) {
    pack = pack || activePack();
    const v = pack.sounds[name];
    if (!v) return [];
    return v.map(function (entry) { return absUrl(entry, pack); }).filter(Boolean);
  }
  function sameSrc(a, b) {
    try { return new URL(a, document.baseURI).href === new URL(b, document.baseURI).href; } catch (e) { return a === b; }
  }

  class GameAudio {
    constructor(opts) {
      if (shared) return shared; // 标题 / Intro / 战斗共用同一个实例与同一首 BGM
      shared = this;
      opts = opts || {};
      const pack = activePack();
      bgmVolume = opts.bgmVolume != null ? opts.bgmVolume : pack.bgmVolume;
      sfxVolume = opts.sfxVolume != null ? opts.sfxVolume : pack.sfxVolume;
      this.enabled = true;
      this.unlocked = false;
      this.sfxVolume = sfxVolume;
      if (!bgmAudio) {
        bgmAudio = new Audio();
        bgmAudio.loop = true;
        bgmAudio.preload = "auto";
      }
      this.bgm = bgmAudio;
      this.bgm.volume = bgmVolume;
      this._bindUnlock();
      this._syncBgmSource(false);
    }

    get pack() { return activePackName; }
    get packLabel() { return activePack().label; }

    _bindUnlock() {
      const unlock = () => this.unlock();
      window.addEventListener("pointerdown", unlock, { passive: true });
      window.addEventListener("keydown", unlock);
    }

    _syncBgmSource(forceRestart) {
      const url = resolveUrls(bgmKey)[0] || "";
      if (!url) return;
      const changed = !sameSrc(this.bgm.src, url);
      if (!changed && !forceRestart) return;
      const wasPlaying = !this.bgm.paused;
      if (changed) {
        this.bgm.src = url;
        this.bgm.load();
      } else {
        try { this.bgm.currentTime = 0; } catch (e) {}
      }
      if (this.enabled && (this.unlocked || wasPlaying)) this._playBgm();
    }

    unlock() {
      if (this.unlocked) return;
      this.unlocked = true;
      if (this.enabled) this._playBgm();
    }

    _playBgm() {
      const p = this.bgm.play();
      if (p && p.catch) p.catch(() => {});
    }

    stopBgm() {
      this.bgm.pause();
    }

    toggle() {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.unlocked = true;
        this._playBgm();
      } else {
        this.bgm.pause();
      }
      return this.enabled;
    }

    sfx(name) {
      if (!this.enabled || !this.unlocked) return;
      const list = resolveUrls(name);
      if (!list.length) return;
      const pick = list[(Math.random() * list.length) | 0];
      const a = new Audio(pick);
      a.volume = this.sfxVolume;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    }

    // 试听某一类音效（供调试面板用）
    preview(name) {
      if (!this.enabled) return;
      const saved = this.unlocked;
      this.unlocked = true;
      this.sfx(name);
      this.unlocked = saved;
    }

    // ---------- 素材替换接口（为后续原创素材预留） ----------
    registerPack(name, pack, useNow) {
      if (!name) return this;
      packs[name] = normalizePack(pack);
      if (useNow) this.usePack(name);
      return this;
    }

    usePack(name, opts) {
      if (!packs[name]) return false;
      activePackName = name;
      window.AUDIO_PACK = name;
      if (!(opts && opts.keepVolume)) {
        const pack = activePack();
        bgmVolume = pack.bgmVolume;
        sfxVolume = pack.sfxVolume;
        this.bgm.volume = bgmVolume;
        this.sfxVolume = sfxVolume;
      }
      this._syncBgmSource(true);
      return true;
    }

    // 只覆盖指定槽位（例如先替换 bgm / hit，其它继续用原素材）
    setSources(overrides, opts) {
      const pack = packs[activePackName] || (packs[activePackName] = normalizePack({}));
      if (!overrides || typeof overrides !== "object") return this;
      Object.keys(overrides).forEach(function (key) {
        const v = overrides[key];
        pack.sounds[key] = Array.isArray(v) ? v.slice() : (v == null ? [] : [v]);
      });
      if (opts && opts.base != null) pack.base = opts.base;
      this._syncBgmSource(!!(opts && opts.restart));
      return this;
    }

    setBgm(name) {
      const key = name || "bgm";
      if (!resolveUrls(key).length) return false;
      bgmKey = key;
      this._syncBgmSource(true);
      return true;
    }

    setVolumes(opts) {
      if (!opts) return this;
      if (opts.bgm != null) { bgmVolume = opts.bgm; this.bgm.volume = bgmVolume; }
      if (opts.sfx != null) { sfxVolume = opts.sfx; this.sfxVolume = sfxVolume; }
      return this;
    }

    listSources(name) { return resolveUrls(name); }
    getBgmSource() { return resolveUrls(bgmKey)[0] || ""; }
  }

  window.GameAudio = GameAudio;
  window.getGameAudio = function () { return shared || new GameAudio(); };
})();
