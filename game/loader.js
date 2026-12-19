/* loader.js — 启动加载界面：真实字节进度条 + 入口动态载入
 * 1) 先流式下载 three.js（核心 + 渲染入口）与当前 BGM，按字节推进进度条（这几项占下载体积的绝大部分）；
 * 2) 再动态 import 主程序，解析体素模型 / 生成场景期间进度条平滑收尾；
 * 3) 主程序置 window.__GAME_READY 并派发 game-ready 后，加载界面淡出。
 */
(function () {
  var screen = document.getElementById("loadingScreen");
  var fill = document.getElementById("ldFill");
  var pctEl = document.getElementById("ldPct");
  var statusEl = document.getElementById("ldStatus");
  var retryBtn = document.getElementById("ldRetry");
  if (!screen || !fill) return;

  var startedAt = performance.now();
  var currentPct = 0;
  var finished = false;
  var startedBoot = false;
  var bootTimer = null;
  var bootStart = 0;

  function fmtMB(bytes) {
    return (Math.max(0, bytes) / 1048576).toFixed(1) + " MB";
  }
  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }
  function setProgress(p, label) {
    p = Math.max(0, Math.min(100, p));
    currentPct = p;
    fill.style.width = p.toFixed(1) + "%";
    if (pctEl) pctEl.textContent = label != null ? label : Math.round(p) + "%";
  }

  // ---------- 要预下载并计入进度的资源 ----------
  // three.module.js（0.187）从同目录 three.core.js 引入实现；两者 uncompressed 大小固定，作为进度分母。
  function resolveThreeItems() {
    var list = [];
    var mapEl = document.querySelector('script[type="importmap"]');
    if (!mapEl) return list;
    var map;
    try { map = JSON.parse(mapEl.textContent || "{}"); } catch (e) { return list; }
    var entry = map && map.imports && map.imports.three;
    if (!entry) return list;
    var moduleUrl = new URL(entry, location.href).href;
    var coreUrl = new URL("./three.core.js", moduleUrl).href;
    list.push({ key: "three-core", url: coreUrl, size: 1474799, cors: true });
    list.push({ key: "three", url: moduleUrl, size: 658900, cors: true });
    return list;
  }
  function resolveBgmItems() {
    try {
      var packs = window.AUDIO_PACKS || {};
      var name = (window.AUDIO_PACK && packs[window.AUDIO_PACK]) ? window.AUDIO_PACK : Object.keys(packs)[0];
      var pack = packs[name];
      if (!pack || !pack.sounds) return [];
      var list = [];
      // 预取主菜单曲（bgm）与战斗曲（battle），场景切歌时无需再等下载
      ["bgm", "battle"].forEach(function (key) {
        var src = pack.sounds[key];
        if (Array.isArray(src)) src = src[0];
        if (!src) return;
        var base = pack.base || "";
        var url = /^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|\.\.?\/)/i.test(src) ? src : base + src;
        list.push({ key: key, url: new URL(url, location.href).href, size: 0, optional: true });
      });
      return list;
    } catch (e) { return []; }
  }

  var items = resolveThreeItems().concat(resolveBgmItems());
  items.forEach(function (it) {
    it.got = 0;
    it.expected = it.size || 0;
    it.done = false;
    it.failed = false;
  });
  setProgress(1, "0%");
  setStatus("正在下载游戏资源…");

  var downloadEnded = false;
  function updateDownloadProgress() {
    if (finished || downloadEnded) return;
    var total = 0, got = 0, allDone = true;
    items.forEach(function (it) {
      var exp = Math.max(it.expected || 0, it.got || 0, 1);
      total += exp;
      got += Math.min(it.got || 0, exp);
      if (!it.done) allDone = false;
    });
    if (allDone) { total = Math.max(total, got); got = total; }
    var ratio = total > 0 ? got / total : 1;
    setProgress(2 + 84 * ratio);
    setStatus(allDone ? "下载完成，正在启动…" : "正在下载游戏资源 " + fmtMB(got) + " / " + fmtMB(total));
    if (allDone) {
      downloadEnded = true;
      startBoot();
    }
  }

  function trackItem(it) {
    if (!it.url) { it.done = true; updateDownloadProgress(); return; }
    it.done = false;
    fetch(it.url, { mode: it.cors ? "cors" : "same-origin" }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      var headerLen = parseInt(res.headers.get("content-length") || "0", 10) || 0;
      if (!it.expected) it.expected = headerLen || 0;
      if (!res.body || typeof res.body.getReader !== "function") {
        return res.arrayBuffer().then(function (buf) {
          it.got += buf.byteLength || buf.length || 0;
          if (!it.expected) it.expected = Math.max(it.got, 1);
          it.got = Math.max(it.got, it.expected);
          it.done = true;
          updateDownloadProgress();
        });
      }
      var reader = res.body.getReader();
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) {
            it.done = true;
            if (!it.expected) it.expected = Math.max(it.got, 1);
            it.got = Math.max(it.got, it.expected);
            updateDownloadProgress();
            return;
          }
          if (r.value && r.value.byteLength) it.got += r.value.byteLength;
          if (!it.expected && headerLen > 0) it.expected = headerLen;
          updateDownloadProgress();
          return pump();
        });
      }
      return pump();
    }).catch(function (err) {
      it.failed = true;
      it.err = err;
      it.done = true;
      if (!it.expected) it.expected = 1;
      it.got = Math.max(it.got, it.expected);
      console.warn("[loader] 预下载跳过（稍后仍会尝试正常载入）：", it.key, err);
      updateDownloadProgress();
    });
  }

  function showError(err) {
    if (finished) return;
    finished = true;
    if (bootTimer) { clearInterval(bootTimer); bootTimer = null; }
    screen.classList.add("err");
    screen.classList.remove("done");
    var subEl = screen.querySelector(".ld-sub");
    if (subEl) subEl.textContent = "加载失败，请稍后再试";
    fill.style.width = Math.max(8, currentPct).toFixed(1) + "%";
    if (pctEl) pctEl.textContent = "失败";
    setStatus("资源加载失败，请检查网络后重试");
    console.error("[loader] 资源加载失败", err);
  }

  function finish() {
    if (finished) return;
    finished = true;
    if (bootTimer) { clearInterval(bootTimer); bootTimer = null; }
    setProgress(100);
    setStatus("准备就绪，即将开始…");
    screen.classList.add("done");
    setTimeout(function () {
      if (screen && screen.parentNode) screen.style.display = "none";
    }, 500);
  }

  function waitForReady() {
    function reveal() {
      // 加载界面至少露面一小会儿，避免缓存命中时一闪而过
      var elapsed = performance.now() - startedAt;
      var wait = Math.max(0, 380 - elapsed);
      setTimeout(finish, wait + 40);
    }
    if (window.__GAME_READY) {
      requestAnimationFrame(function () { requestAnimationFrame(reveal); });
    } else {
      window.addEventListener("game-ready", function () {
        requestAnimationFrame(function () { requestAnimationFrame(reveal); });
      }, { once: true });
    }
  }

  function startBoot() {
    if (startedBoot) return;
    startedBoot = true;
    setStatus("正在载入游戏模块…");
    bootStart = performance.now();
    // 模块解析 + 体素场景初始化阶段的进度平滑逼近 99%，等主程序 ready 后再到 100%
    bootTimer = setInterval(function () {
      if (finished) return;
      var t = (performance.now() - bootStart) / 1000;
      setProgress(86 + 13 * (1 - Math.exp(-t / 3.2)));
    }, 80);
    import("./main.js").then(function () {
      waitForReady();
    }).catch(function (err) {
      showError(err);
    });
  }

  if (retryBtn) retryBtn.addEventListener("click", function () { location.reload(); });

  if (!items.length) {
    updateDownloadProgress();
  } else {
    items.forEach(trackItem);
  }
})();
