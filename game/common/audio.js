/* 公共音频模块：统一管理 BGM / 打击音效（全页单例）
 * 音源清单与替换接口见 common/audio_manifest.js（window.AUDIO_PACKS / window.AUDIO_PACK）
 * 未来替换原创素材：改 manifest，或运行时调用
 *   window.getGameAudio().usePack("original")
 *   window.getGameAudio().setSources({ bgm: "...", hit: ["..."] }, { base: "", restart: true })
 *
 * 场景 BGM 切换（主菜单 ↔ 战斗 ↔ 结局）：
 *   window.getGameAudio().setBgm("battle", { align: true });  // 切到战斗曲
 *   window.getGameAudio().setBgm("bgm", { align: true });     // 切回主菜单 / 结局曲
 *   align 会：1) 新曲从旧曲当前播放相位开始（按新曲时长取模），做到节拍对齐；
 *             2) 双轨等功率交叉淡化，避免硬切的爆音与空拍。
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
  // 双轨（A/B）：一轨是当前曲，(交叉淡化时)另一轨承载下一曲；切换完成后交换 active。
  const bgmTracks = [];
  let activeTrack = 0;
  let bgmVolume = 0.45, sfxVolume = 0.75;
  let bgmKey = "bgm";
  const BGM_FADE_MS = 3000;   // 进页面 / 恢复播放时从 0 平滑渐入，避免突然满音量炸耳
  const BGM_XFADE_MS = 1200;  // 场景切曲时两轨交叉淡化时长（≈0.7 小节）
  let bgmFadeTimer = null;
  // 播放代次令牌：每次「开始播放 / 切曲 / 停播」自增。异步回调（play() 的 then、setInterval）
  // 只在代次未变时生效，避免旧操作的迟到回调打断新操作（例如 unlock 后立即切曲的微任务竞态）。
  let bgmEpoch = 0;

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
  function makeTrack() {
    const a = new Audio();
    a.loop = true;
    a.preload = "auto";
    return a;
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
      this._playBlocked = false;
      this.sfxVolume = sfxVolume;
      if (!bgmTracks.length) { bgmTracks.push(makeTrack()); bgmTracks.push(makeTrack()); }
      activeTrack = 0;
      this.bgm = bgmTracks[0]; // 当前主轨（外部可监听 playing 等事件）
      this.bgm.volume = 0;     // 初始静音；真正开始播放时再渐入到 bgmVolume
      this._bindUnlock();
      this._syncBgmSource(false);
    }

    get pack() { return activePackName; }
    get packLabel() { return activePack().label; }

    _cur() { return bgmTracks[activeTrack]; }
    _alt() { return bgmTracks[1 - activeTrack]; }

    _bindUnlock() {
      const unlock = () => {
        if (!this.unlocked) { this.unlock(); return; }
        // 首次 play() 若被浏览器自动播放策略拦截，下一次用户操作时重试（仍从 0 渐入）
        if (this.enabled && this._playBlocked) this._playBgm();
      };
      window.addEventListener("pointerdown", unlock, { passive: true });
      window.addEventListener("keydown", unlock);
    }

    _clearBgmFade() {
      if (bgmFadeTimer) { clearInterval(bgmFadeTimer); bgmFadeTimer = null; }
    }

    // 未处于渐入阶段且正在播放时，音量改动立即生效；暂停时保持 0，等 _playBgm 一起渐入
    _applyBgmTarget() {
      const a = this._cur();
      if (this.enabled && !a.paused && !bgmFadeTimer) {
        a.volume = Math.max(0, Math.min(1, bgmVolume));
      }
    }

    _syncBgmSource(forceRestart) {
      const url = resolveUrls(bgmKey)[0] || "";
      if (!url) return;
      const a = this._cur();
      const changed = !sameSrc(a.src, url);
      if (!changed && !forceRestart) return;
      const wasPlaying = !a.paused;
      if (changed) {
        a.src = url;
        a.load();
      } else {
        try { a.currentTime = 0; } catch (e) {}
      }
      if (this.enabled && (this.unlocked || wasPlaying)) this._playBgm();
    }

    unlock() {
      if (this.unlocked) return;
      this.unlocked = true;
      if (this.enabled) this._playBgm();
    }

    _playBgm(fadeMs) {
      const epoch = ++bgmEpoch;
      const a = this._cur();
      this._clearBgmFade();
      this._playBlocked = false;
      a.volume = 0; // play() 生效前先归零，避免第一帧满音量
      const dur = (fadeMs != null && fadeMs > 0) ? fadeMs : BGM_FADE_MS;
      const startFade = () => {
        if (epoch !== bgmEpoch) return; // 已被后续播放 / 切曲取代
        if (!this.enabled) return;
        this._clearBgmFade();
        const t0 = performance.now();
        a.volume = 0;
        bgmFadeTimer = setInterval(() => {
          if (epoch !== bgmEpoch) { this._clearBgmFade(); return; }
          if (!this.enabled) { this._clearBgmFade(); return; }
          if (a.paused) return; // 暂停期间不推进，恢复播放后接着淡入
          const k = Math.min(1, (performance.now() - t0) / dur);
          const e = k * k * (3 - 2 * k); // 平滑 S 形渐入
          a.volume = Math.max(0, Math.min(1, bgmVolume * e));
          if (k >= 1) {
            a.volume = Math.max(0, Math.min(1, bgmVolume));
            this._clearBgmFade();
          }
        }, 40);
      };
      const p = a.play();
      if (p && typeof p.then === "function") {
        p.then(startFade).catch(() => {
          if (a.paused) { a.volume = 0; this._playBlocked = true; }
        });
      } else {
        startFade();
      }
    }

    _stopAll() {
      bgmTracks.forEach(function (a) { try { a.pause(); } catch (e) {} });
    }

    stopBgm() {
      bgmEpoch++;
      this._clearBgmFade();
      this._stopAll();
    }

    toggle() {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.unlocked = true;
        this._playBgm();
      } else {
        bgmEpoch++;
        this._clearBgmFade();
        this._playBlocked = false;
        this._stopAll();
      }
      return this.enabled;
    }

    // 场景切曲：双轨交叉淡化 + 相位对齐（主菜单 ↔ 战斗 ↔ 结局）
    crossfadeTo(name, opts) {
      const key = name || "bgm";
      const url = resolveUrls(key)[0] || "";
      if (!url) return false;
      const epoch = ++bgmEpoch;
      const cur = this._cur();
      if (sameSrc(cur.src, url) && !(opts && opts.force)) return true; // 已经在放这首
      const fadeMs = (opts && opts.fade != null) ? Math.max(120, opts.fade) : BGM_XFADE_MS;
      const oldTime = (!cur.paused && !cur.ended) ? (cur.currentTime || 0) : 0;
      bgmKey = key;

      const next = this._alt();
      this._clearBgmFade();
      try { next.pause(); } catch (e) {}
      next.volume = 0;
      next.src = url;
      next.load();

      let started = false;
      let fallbackTimer = null;
      const startXfade = () => {
        if (started) return;
        if (epoch !== bgmEpoch) return; // 已被后续操作取代
        started = true;
        if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
        // 相位对齐：新曲从旧曲当前播放位置（按新曲时长取模）开始。
        // 两曲同为 140 BPM / 4/4 且各为整小节长度，取模后仍落在同一拍点，切换处节拍无缝。
        let startAt = 0;
        if (oldTime > 0) {
          const nd = next.duration;
          startAt = (nd && isFinite(nd) && nd > 0) ? (oldTime % nd) : oldTime;
          if (!isFinite(startAt) || startAt < 0) startAt = 0;
        }
        try { next.currentTime = startAt; } catch (e) {}
        next.volume = 0;
        const p = next.play();
        const runFade = () => {
          if (epoch !== bgmEpoch) return;
          this._clearBgmFade();
          const t0 = performance.now();
          const fromVol = cur.volume;
          const fadeOutCur = (cur !== next) && !cur.paused;
          bgmFadeTimer = setInterval(() => {
            if (epoch !== bgmEpoch) { this._clearBgmFade(); return; }
            if (!this.enabled) { this._clearBgmFade(); try { next.pause(); } catch (e) {} return; }
            const k = Math.min(1, (performance.now() - t0) / fadeMs);
            const e = k * k * (3 - 2 * k);
            next.volume = Math.max(0, Math.min(1, bgmVolume * e));
            if (fadeOutCur) cur.volume = Math.max(0, Math.min(1, fromVol * (1 - e)));
            if (k >= 1) {
              next.volume = Math.max(0, Math.min(1, bgmVolume));
              if (cur !== next) { try { cur.pause(); cur.currentTime = 0; } catch (e) {} cur.volume = 0; }
              activeTrack = (next === bgmTracks[1]) ? 1 : 0;
              this.bgm = next;
              this._clearBgmFade();
            }
          }, 40);
        };
        if (p && typeof p.then === "function") {
          p.then(runFade).catch(() => {
            // 自动播放被拦截：直接把主轨切到新曲，等下次用户操作时再播放
            if (epoch !== bgmEpoch) return;
            if (cur !== next) { try { cur.pause(); } catch (e) {} cur.volume = 0; }
            activeTrack = (next === bgmTracks[1]) ? 1 : 0;
            this.bgm = next;
            this._playBlocked = true;
          });
        } else {
          runFade();
        }
      };

      if (next.readyState >= 1 && isFinite(next.duration) && next.duration > 0) {
        startXfade();
      } else {
        next.addEventListener("loadedmetadata", startXfade, { once: true });
        fallbackTimer = setTimeout(startXfade, 2200); // 兜底：metadata 迟迟不来也尝试交叉
      }
      // 交叉期间保持旧轨继续出声，避免淡入尚未就绪时出现空拍
      if (this.enabled && this.unlocked && cur.paused && oldTime >= 0) {
        const pr = cur.play(); if (pr && pr.catch) pr.catch(function () {});
      }
      return true;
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
        this._applyBgmTarget();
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

    // 切 BGM 槽位：opts.align / opts.crossfade 时做相位对齐的交叉淡化；否则沿用硬切换
    setBgm(name, opts) {
      const key = name || "bgm";
      if (!resolveUrls(key).length) return false;
      if (opts && (opts.align || opts.crossfade)) return this.crossfadeTo(key, opts);
      bgmKey = key;
      this._syncBgmSource(true);
      return true;
    }

    setVolumes(opts) {
      if (!opts) return this;
      if (opts.bgm != null) { bgmVolume = opts.bgm; this._applyBgmTarget(); }
      if (opts.sfx != null) { sfxVolume = opts.sfx; this.sfxVolume = sfxVolume; }
      return this;
    }

    listSources(name) { return resolveUrls(name); }
    getBgmSource() { return resolveUrls(bgmKey)[0] || ""; }
  }

  window.GameAudio = GameAudio;
  window.getGameAudio = function () { return shared || new GameAudio(); };
})();
