// 正式版 v0.2：体素公园 2.0（米制）+ soccer-train 体素 AI 娘 + 程序化表演 / 打击感系统
// 表演层全部由规则与参数驱动：弹簧随动、自动肘膝腰关节、挤压拉伸、残影、顿帧、震屏、慢镜、多米诺、可碎木箱
import * as THREE from "three";
import { createWorld } from "./world.js";
import { buildVoxelChibi } from "./chibi_voxel.js";
import { STYLES, Spring, applyPose, createGhostPool, createFlashOverlay } from "./express.js";
import { initMapIntro } from "./intro.js";

// 屏幕像素 ↔ 米：在 z=0 平面上 220 像素 = 1 米（fov 32°、相机距 5.68 米）
const W = 1280, GROUND = 576, PX_PER_M = 220, U = 1 / PX_PER_M;
const GROUND_Y = 0.08; // 沙色小路的路面高度（米）
const WX = (px) => (px - 640) * U;
const TAU = Math.PI * 2;
const FACE_TURN = 0.36;
const yawFor = (face) => (face > 0 ? 1 : -1) * (Math.PI / 2 - FACE_TURN);

const stage = document.getElementById("stage");
const floats = document.getElementById("floats");
const comboEl = document.getElementById("combo");
const koEl = document.getElementById("ko");
const toast = document.getElementById("toast");
const audio = new GameAudio();

const world = createWorld(stage);
world.scene.add(new THREE.AmbientLight(0xffffff, 0.16));

// ================= 演出参数（全局一次调好，所有角色共享） =================
const FEEL = {
  hitstopLight: 0.055, hitstopHeavy: 0.1,
  shakeLight: 0.22, shakeHeavy: 0.42, shakeKO: 0.6,
  zoomLight: 0.18, zoomHeavy: 0.4, zoomKO: 0.5,
  slowmoKO: 0.42, slowmoFinisher: 0.16
};

// ================= 角色工厂 =================
function makePerformer(ch, style) {
  return {
    ch, style,
    sTailY: new Spring(style.tailK, style.tailD),
    sTailX: new Spring(style.tailK, style.tailD),
    sHair: new Spring(style.hairK, style.hairD),
    sTwinL: new Spring(style.hairK * 0.9, style.hairD),
    sTwinR: new Spring(style.hairK * 0.9, style.hairD),
    sTilt: new Spring(85, 8.5),
    sSquash: new Spring(190, 12.5),
    ghosts: createGhostPool(ch, style.ghost, world.scene, 3),
    flash: createFlashOverlay(ch, world.scene),
    ghostT: 0,
    tauntT: 1.2 + Math.random() * 1.6,
    tauntK: 0
  };
}

// ---------- 主角 ----------
const playerCh = buildVoxelChibi({ model: "deepseek" });
world.scene.add(playerCh.root);
const pStyle = STYLES.deepseek;
const P = makePerformer(playerCh, pStyle);

// ---------- 敌人 ----------
const ENEMY_DEFS = [
  { model: "gemini_s", name: "AI娘·小 Gemini", speed: 88, startX: 900 },
  { model: "sol", name: "AI娘·Sol", speed: 74, startX: 1090 }
];
const enemies = ENEMY_DEFS.map(function (d, i) {
  const ch = buildVoxelChibi({ model: d.model });
  world.scene.add(ch.root);
  const style = STYLES[d.model] || STYLES.sol;
  const perf = makePerformer(ch, style);
  const tag = document.createElement("div");
  tag.style.cssText = "position:absolute;transform:translate(-50%,-100%);background:#fff;border:2px solid " + ch.model.color + ";border-radius:999px;padding:1px 10px;font-size:12px;font-weight:800;white-space:nowrap;pointer-events:none;text-align:center;line-height:1.25;color:" + ch.model.color;
  tag.innerHTML = d.name + '<br><span class="hp" style="color:#ff5a7a">♥♥♥</span>';
  floats.appendChild(tag);
  return {
    id: i, cfg: d, ch, perf, style, tag,
    hpEl: tag.querySelector(".hp"), tagY: GROUND_Y + ch.height + 0.16,
    x: d.startX, jump: 0, vj: 0, kvx: 0,
    face: -1, hp: 3, maxHp: 3,
    state: "walk", stun: 0, hitT: 0, koT: 0, respawn: 0, spin: 0, spinV: 600,
    bounces: 0, flash: 0, dominoCD: 0, popT: 0,
    walkPhase: 0
  };
});
function refreshHp(e) {
  let s = "";
  for (let i = 0; i < e.maxHp; i++) s += i < e.hp ? "♥" : "♡";
  e.hpEl.textContent = s;
}

// ---------- 状态 ----------
const ATK_DUR = 0.36;
const p = {
  x: 360, jump: 0, vj: 0, face: 1, onGround: true, atkT: 0, atkHit: false,
  step: 0, stepTimer: 0, moving: false
};
const st = {
  t: 0, combo: 0, comboTimer: 0, ko: 0, autoplay: true, demoAtk: 0, demoJump: 0,
  hitstop: 0, slowmo: 0, milestone: 0
};
const keys = { left: false, right: false };
let attackQueued = false, jumpQueued = false;

// ================= 镜头演出（震屏 / 推拉 / 跟随） =================
const camBase = { x: 0, y: 1.81, z: 5.68, lookY: 0.98, fov: 32 };
const feel = { trauma: 0, punch: 0, camX: -5.54, followX: 0, shakeT: 0 };
function kickCamera(trauma, punch) {
  feel.trauma = Math.min(1.15, feel.trauma + trauma);
  feel.punch = Math.min(1, feel.punch + (punch || 0));
}
function updateCamera(realDt) {
  const cam = world.camera;
  feel.trauma = Math.max(0, feel.trauma - realDt * 2.2);
  feel.punch = Math.max(0, feel.punch - realDt * 4.0);
  // 跟随战斗中心（轻微横移）
  let cx = p.x, best = 1e9;
  enemies.forEach(function (e) {
    if (e.state === "dead") return;
    const d = Math.abs(e.x - p.x);
    if (d < best) { best = d; cx = (p.x + e.x) / 2; }
  });
  // 一张地图：镜头跟着大肥鱼，从公园门口一路跟到公园里的战斗区
  const pw = WX(p.x);
  const baseCamX = Math.max(-5.7, Math.min(0, pw + 0.5));
  const inPark = Math.max(0, Math.min(1, (pw + 2.4) / 1.4));
  const micro = Math.max(-1, Math.min(1, WX(cx))) * 0.18 * inPark;
  const targetCamX = baseCamX + micro;
  feel.camX += (targetCamX - feel.camX) * Math.min(1, realDt * 3.2);
  feel.shakeT += realDt;
  const sh = feel.trauma * feel.trauma;
  const tt = feel.shakeT;
  const sx = (Math.sin(tt * 61) + Math.sin(tt * 97 + 1.3) * 0.6) * 0.032 * sh;
  const sy = (Math.sin(tt * 73 + 2.1) + Math.sin(tt * 113) * 0.6) * 0.028 * sh;
  const zoom = feel.punch;
  cam.fov = camBase.fov - zoom * 2.8;
  cam.updateProjectionMatrix();
  cam.position.set(feel.camX + sx, camBase.y + sy - zoom * 0.02, camBase.z - zoom * 0.16);
  cam.lookAt(feel.camX + sx * 0.4, camBase.lookY + sy * 0.4, 0);
}

// ---------- 输入 ----------
function setAutoplay(on) {
  st.autoplay = on;
  document.getElementById("demoBtn").textContent = "自动演示：" + (on ? "开" : "关");
}
function press(code, down) {
  if (window.STORY_ACTIVE) return; // 开场剧情播放中不响应战斗操作
  if (code === "ArrowLeft" || code === "a" || code === "A") { keys.left = down; if (down) setAutoplay(false); }
  else if (code === "ArrowRight" || code === "d" || code === "D") { keys.right = down; if (down) setAutoplay(false); }
  else if (down && (code === "j" || code === "J")) { attackQueued = true; setAutoplay(false); }
  else if (down && (code === "k" || code === "K" || code === " " || code === "ArrowUp" || code === "w" || code === "W")) { jumpQueued = true; setAutoplay(false); }
}
window.addEventListener("keydown", function (ev) {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].indexOf(ev.key) >= 0) ev.preventDefault();
  if (ev.repeat) return;
  press(ev.key, true);
});
window.addEventListener("keyup", function (ev) { press(ev.key, false); });
document.querySelectorAll(".controls button").forEach(function (btn) {
  const act = btn.dataset.act;
  if (act === "left" || act === "right") {
    const on = function (ev) { ev.preventDefault(); setAutoplay(false); keys[act] = true; btn.classList.add("active"); };
    const off = function () { keys[act] = false; btn.classList.remove("active"); };
    btn.addEventListener("pointerdown", on);
    btn.addEventListener("pointerup", off);
    btn.addEventListener("pointerleave", off);
    btn.addEventListener("pointercancel", off);
  } else {
    btn.addEventListener("pointerdown", function (ev) {
      ev.preventDefault(); setAutoplay(false);
      if (act === "attack") attackQueued = true; else jumpQueued = true;
    });
  }
});
document.getElementById("demoBtn").addEventListener("click", function () { setAutoplay(!st.autoplay); });
const soundBtn = document.getElementById("soundBtn");
soundBtn.addEventListener("click", function () {
  const on = audio.toggle();
  soundBtn.textContent = "声音：" + (on ? "开" : "关");
  hideToast();
});
function hideToast() { toast.classList.remove("show"); }
audio.bgm.addEventListener("playing", hideToast);
window.addEventListener("pointerdown", hideToast, { once: true });
window.addEventListener("keydown", hideToast, { once: true });

// ---------- 浮动文字与粒子（像素坐标 → 米） ----------
function comicAt(text, px, py, color, size) {
  const pr = world.project(WX(px), GROUND_Y + Math.max(0.12, (GROUND - py) * U), 0.28);
  const d = document.createElement("div");
  d.className = "floatText";
  d.textContent = text;
  d.style.left = pr.x + "px";
  d.style.top = pr.y + "px";
  d.style.color = color || "#ff5c7a";
  d.style.fontSize = (size || 30) + "px";
  floats.appendChild(d);
  setTimeout(function () { d.remove(); }, 720);
}
function burstStars(px, py, n) {
  const x = WX(px), y = GROUND_Y + Math.max(0.18, (GROUND - py) * U), z = 0.22;
  for (let i = 0; i < n; i++) world.fx.spawnStar(x, y, z);
}
function burstBubbles(px, py, n) {
  const x = WX(px), y = GROUND_Y + Math.max(0.08, (GROUND - py) * U), z = 0.2;
  for (let i = 0; i < n; i++) world.fx.spawnBubble(x, y, 0.05);
}
function dustAt(px, n) {
  world.fx.spawnDebris(WX(px), 0.11, 0.05, "dust", n || 5);
}

// ================= 战斗 =================
function damageEnemy(e, dir, strength, opts) {
  opts = opts || {};
  if (e.state !== "walk") return false;
  const perf = e.perf, style = e.style;
  const w = 1 / style.weight;
  e.hp -= 1;
  e.hitT = 0.55; e.stun = 0.95;
  e.kvx = dir * (strength === 1 ? 345 : strength === 2 ? 440 : 590) * w;
  e.vj = (strength === 1 ? 255 : strength === 2 ? 335 : 455) * (0.85 + 0.15 * w);
  e.jump = Math.max(e.jump, 2);
  e.spinV = (strength === 1 ? 520 : strength === 2 ? 720 : 1080) * dir * style.spin;
  e.flash = 0.95;
  e.dominoCD = 0.14;
  // 弹簧冲击：果冻感
  perf.sSquash.impulse(4.8 * style.squish * (strength === 3 ? 1.3 : 1));
  perf.sTilt.impulse(-dir * 6.2);
  perf.sTailY.impulse(-dir * 6.5);
  perf.sTailX.impulse(5.5);
  perf.sHair.impulse(-5.5);
  refreshHp(e);
  const hy = GROUND - Math.max(0, e.jump) - 190;
  burstStars(e.x, hy, strength === 3 ? 12 : opts.domino ? 4 : 7);
  burstBubbles(e.x, hy + 20, strength === 3 ? 5 : 3);
  world.fx.spawnRing(WX(e.x), GROUND_Y + 0.82, 0, strength === 3 ? 0xffe28a : 0xffffff, { scale: strength === 3 ? 1.35 : 0.92 });
  world.fx.spawnDebris(WX(e.x), 0.55, 0.05, "dust", 4);
  if (!opts.domino) {
    audio.sfx("hit");
    if (Math.random() < 0.4) audio.sfx("stun");
  }
  if (e.hp <= 0) knockOut(e, dir, strength);
  return true;
}

function knockOut(e, dir, strength) {
  const perf = e.perf, style = e.style;
  const w = 1 / style.weight;
  e.state = "ko"; e.koT = 1.25;
  e.kvx = dir * (630 + (strength === 3 ? 150 : 0)) * w * 0.85;
  e.vj = 510; e.jump = Math.max(e.jump, 6);
  e.spin = 0; e.spinV = 980 * dir * style.spin;
  e.bounces = 0; e.flash = 1.0;
  perf.sSquash.impulse(7 * style.squish);
  perf.sTilt.impulse(-dir * 4);
  st.ko++; koEl.textContent = st.ko;
  st.slowmo = Math.max(st.slowmo, FEEL.slowmoKO);
  st.hitstop = Math.max(st.hitstop, FEEL.hitstopHeavy);
  kickCamera(FEEL.shakeKO, FEEL.zoomKO);
  audio.sfx("ko");
  const words = pStyle.words.ko;
  comicAt(words[(Math.random() * words.length) | 0], e.x, GROUND - 340, "#ffb02e", 36);
  burstBubbles(e.x, GROUND - 200, 8);
  world.fx.spawnRing(WX(e.x), GROUND_Y + 0.1, 0, 0xffd84d, { scale: 1.7, life: 0.5 });
  world.fx.spawnDebris(WX(e.x), 0.1, 0.05, "dust", 8);
}

// 多米诺：被打飞的 AI 娘撞到同伴 → 连锁击飞
function tryDomino(e) {
  if (e.state !== "walk" && e.state !== "ko") return;
  if (e.dominoCD > 0) return;
  const speed = Math.abs(e.kvx || 0);
  if (speed < 180) return;
  const dir = e.kvx >= 0 ? 1 : -1;
  for (let i = 0; i < enemies.length; i++) {
    const o = enemies[i];
    if (o === e || o.state !== "walk") continue;
    const dx = o.x - e.x;
    if (Math.abs(dx) > 54) continue;
    if (dx * dir < -6) continue; // 只撞飞行方向上的
    e.dominoCD = 0.28;
    const landed = damageEnemy(o, dir, e.state === "ko" ? 2 : 1, { domino: true });
    if (landed) {
      e.kvx *= 0.86;
      st.combo += 1; st.comboTimer = 2.2; comboEl.textContent = st.combo;
      comicAt(["连撞!", "保龄球!", "骨牌!"][(Math.random() * 3) | 0], o.x, GROUND - 310, "#ff8a3d", 30);
      kickCamera(0.24, 0.18);
      audio.sfx("pop");
    }
    break;
  }
}

function doHit() {
  const strength = p.step;
  const range = strength === 3 ? 235 : 195;
  const hitXs = [];
  enemies.forEach(function (e) {
    if (e.state !== "walk") return;
    const dx = e.x - p.x;
    if (Math.abs(dx) > range) return;
    if (dx * p.face < -30 && strength !== 3) return;
    const dir = dx >= 0 ? 1 : -1;
    if (damageEnemy(e, dir, strength)) hitXs.push(e.x);
  });
  // 顺手砸碎路边木箱
  const crates = world.fx.hitCrates(WX(p.x + p.face * 0.6), 0.46, p.face, strength);
  if (crates > 0) {
    comicAt(["哐当!", "木屑飞溅!", "碎碎平安!"][(Math.random() * 3) | 0], p.x + p.face * 140, GROUND - 250, "#c98a4b", 28);
    kickCamera(0.22, 0.14);
    audio.sfx("pop");
  }
  if (hitXs.length > 0) {
    const heavy = strength === 3;
    st.combo += hitXs.length;
    st.comboTimer = 2.2;
    comboEl.textContent = st.combo;
    st.hitstop = Math.max(st.hitstop, heavy ? FEEL.hitstopHeavy : FEEL.hitstopLight);
    kickCamera(heavy ? FEEL.shakeHeavy : FEEL.shakeLight, heavy ? FEEL.zoomHeavy : FEEL.zoomLight);
    if (heavy) st.slowmo = Math.max(st.slowmo, FEEL.slowmoFinisher);
    const words = heavy ? pStyle.words.heavy : pStyle.words.hit;
    const hx = (hitXs[0] + p.x) / 2;
    comicAt(words[(Math.random() * words.length) | 0], hx + (Math.random() - 0.5) * 30, GROUND - 300, heavy ? "#ff8a3d" : "#ff5c7a", heavy ? 38 : 31);
    // 连击里程碑
    const ms = Math.floor(st.combo / 5);
    if (ms > st.milestone) {
      st.milestone = ms;
      comicAt("连击 x" + st.combo + "!", p.x, GROUND - 390, "#ffd84d", 34);
      kickCamera(0.2, 0.25);
    }
  }
}

function startAttack() {
  p.step = p.stepTimer > 0 ? (p.step % 3) + 1 : 1;
  p.stepTimer = 0.8;
  p.atkT = ATK_DUR; p.atkHit = false;
  audio.sfx("slap");
  P.sTilt.impulse(p.face * 1.4 * (p.step === 3 ? 2 : 1));
  P.sTailY.impulse(-p.face * 2.4);
  const dir = p.face;
  if (p.step === 1) {
    world.fx.spawnRing(WX(p.x + dir * 60), GROUND_Y + 0.78 + p.jump * U, 0, 0xd7f4ff, { scale: 0.7, life: 0.24 });
  } else if (p.step === 2) {
    world.fx.spawnRing(WX(p.x + dir * 30), GROUND_Y + 0.8 + p.jump * U, 0, 0x9fe2ff, { scale: 1.1, life: 0.3 });
  } else {
    world.fx.spawnRing(WX(p.x), GROUND_Y + 0.86 + p.jump * U, 0, 0x7fd3ff, { scale: 1.5, life: 0.4 });
  }
  burstBubbles(p.x + dir * 70, GROUND - p.jump - 150, 2);
}

// ---------- 更新 ----------
function updatePlayer(dt) {
  let move = 0, wantAttack = attackQueued, wantJump = jumpQueued;
  attackQueued = false; jumpQueued = false;
  let target = null, best = 1e9;
  enemies.forEach(function (e) { if (e.state === "walk") { const d = Math.abs(e.x - p.x); if (d < best) { best = d; target = e; } } });

  if (st.autoplay) {
    if (target) {
      const dx = target.x - p.x;
      p.face = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) > 155) move = dx > 0 ? 1 : -1;
      else {
        st.demoAtk -= dt;
        if (st.demoAtk <= 0) { wantAttack = true; st.demoAtk = 0.3; }
      }
    } else move = Math.sin(st.t * 1.2) > 0 ? 1 : -1;
    st.demoJump -= dt;
    if (st.demoJump <= 0) { wantJump = true; st.demoJump = 1.8 + Math.random() * 1.5; }
  } else {
    if (keys.left) move -= 1;
    if (keys.right) move += 1;
    if (move !== 0) p.face = move;
    else if (target) p.face = target.x >= p.x ? 1 : -1;
  }

  p.moving = move !== 0;
  // 左边界一直到公园门口（可以走回梁武锋停车的门口）
  if (move !== 0 && p.atkT <= 0) p.x = Math.max(-1075, Math.min(W - 95, p.x + move * 310 * dt));

  if (wantJump && p.onGround && p.atkT <= 0) {
    p.onGround = false; p.vj = 610; p.jump = 2;
    P.sSquash.impulse(-4.2);
    P.sTilt.impulse(-p.face * 1.2);
    P.sTailX.impulse(-5);
    audio.sfx("jump");
    dustAt(p.x, 4);
  }
  if (!p.onGround) {
    p.vj -= 1650 * dt;
    p.jump += p.vj * dt;
    if (p.jump <= 0) {
      p.jump = 0; p.vj = 0; p.onGround = true;
      P.sSquash.impulse(5.4);        // 落地果冻压扁 + 回弹
      P.sTilt.impulse(p.face * 1.5);
      P.sTailX.impulse(5);
      P.sHair.impulse(3.5);
      world.fx.spawnRing(WX(p.x), 0.085, 0, 0xfff1dc, { scale: 0.8, life: 0.3 });
      dustAt(p.x, 6);
    }
  }
  if (wantAttack && p.atkT <= 0) startAttack();
  if (p.atkT > 0) {
    p.atkT -= dt;
    if (!p.atkHit && ATK_DUR - p.atkT >= 0.1) { p.atkHit = true; doHit(); }
    if (p.atkT <= 0) p.atkT = 0;
  }
  if (p.stepTimer > 0) { p.stepTimer -= dt; if (p.stepTimer <= 0) p.step = 0; }
  if (st.comboTimer > 0) { st.comboTimer -= dt; if (st.comboTimer <= 0) { st.combo = 0; comboEl.textContent = 0; st.milestone = 0; } }
}

function updateEnemies(dt, realDt) {
  enemies.forEach(function (e) {
    const perf = e.perf, style = e.style;
    if (e.dominoCD > 0) e.dominoCD = Math.max(0, e.dominoCD - realDt);
    if (e.flash > 0) e.flash = Math.max(0, e.flash - realDt * 4.6);
    if (e.popT > 0) e.popT = Math.max(0, e.popT - dt);

    if (e.state === "walk") {
      if (e.hitT > 0) e.hitT = Math.max(0, e.hitT - dt);
      if (e.stun > 0) e.stun = Math.max(0, e.stun - dt);
      if (e.jump > 0 || e.vj > 0) {
        e.vj -= 1650 * dt; e.jump += e.vj * dt;
        if (e.jump <= 0) {
          e.jump = 0;
          if (e.vj < -260) { perf.sSquash.impulse(3.2 * style.squish); dustAt(e.x, 4); }
          e.vj = 0;
        }
      }
      if (e.hitT > 0) {
        e.x += e.kvx * dt;
        e.kvx *= Math.max(0, 1 - 4.2 * dt);
        tryDomino(e);
      } else if (e.stun <= 0) {
        const dx = p.x - e.x;
        e.face = dx >= 0 ? 1 : -1;
        const sp = e.cfg.speed * (st.autoplay ? 0.8 : 1);
        if (Math.abs(dx) > 170) { e.x += e.face * sp * dt; e.walkPhase += dt * 8.2 * style.energy; }
        else e.walkPhase = 0;
      }
      enemies.forEach(function (o) {
        if (o === e || o.state !== "walk") return;
        const d = o.x - e.x;
        if (Math.abs(d) < 215) e.x -= Math.sign(d || 1) * (215 - Math.abs(d)) * 4 * dt;
      });
      e.x = Math.max(95, Math.min(W - 120, e.x));
    } else if (e.state === "ko") {
      e.koT -= dt;
      e.x += e.kvx * dt;
      e.kvx *= Math.max(0, 1 - 0.55 * dt);
      e.vj -= 1500 * dt; e.jump += e.vj * dt;
      e.spin = (e.spin || 0) + (e.spinV || 600) * dt;
      // 撞到左右边缘会弹回来
      if (e.x < 95) { e.x = 95; if (e.kvx < -60) { e.kvx = -e.kvx * 0.55; kickCamera(0.2, 0); burstStars(e.x, GROUND - 200, 4); } }
      if (e.x > W - 100) { e.x = W - 100; if (e.kvx > 60) { e.kvx = -e.kvx * 0.55; kickCamera(0.2, 0); burstStars(e.x, GROUND - 200, 4); } }
      // 落地：砸出烟尘并弹一下
      if (e.jump <= 0 && e.vj < 0) {
        e.jump = 0;
        const impact = Math.abs(e.vj);
        perf.sSquash.impulse((3.4 + impact * 0.012) * style.squish);
        dustAt(e.x, 6);
        world.fx.spawnRing(WX(e.x), 0.09, 0, 0xfff1dc, { scale: 0.9, life: 0.28 });
        kickCamera(0.12 + impact * 0.0003, 0);
        if (Math.random() < 0.5) audio.sfx("pop");
        if (impact > 240 && e.bounces < 2) { e.vj = impact * 0.48; e.jump = 1; e.bounces++; }
        else e.vj = 0;
      }
      tryDomino(e);
      if (e.koT <= 0) {
        e.state = "dead"; e.respawn = 1.5;
        e.ch.root.visible = false; e.tag.style.display = "none";
        perf.ghosts.clear(); perf.flash.hide();
        burstBubbles(e.x, GROUND - 80, 10);
        burstStars(e.x, GROUND - 180, 6);
      }
    } else if (e.state === "dead") {
      e.respawn -= dt;
      if (e.respawn <= 0) {
        e.state = "walk";
        // 从离主角较远的一侧重新登场，别都挤在角落
        e.x = p.x > W / 2 ? 150 + Math.random() * 70 : W - 150 - Math.random() * 70;
        e.jump = 0; e.vj = 0; e.kvx = 0; e.spin = 0; e.bounces = 0;
        e.hp = e.maxHp; e.hitT = 0; e.stun = 0; e.flash = 0; e.koT = 0; e.popT = 0.26;
        perf.sSquash.reset(0); perf.sTilt.reset(0);
        perf.sTailY.reset(0); perf.sTailX.reset(0); perf.sHair.reset(0);
        perf.sTwinL.reset(0); perf.sTwinR.reset(0);
        perf.ghosts.clear(); perf.flash.hide();
        e.ch.root.visible = true; e.tag.style.display = "";
        refreshHp(e);
        audio.sfx("spawn");
        burstBubbles(e.x, GROUND - 110, 7);
        burstStars(e.x, GROUND - 170, 5);
        dustAt(e.x, 5);
        comicAt("又来个 AI 娘!", e.x, GROUND - 360, "#3aa8f0", 26);
      }
    }
  });
}

// ================= 姿态生成（程序化表演核心） =================
function makePose() {
  return {
    px: 0, py: 0, pz: 0, yaw: 0, tiltX: 0, tiltZ: 0,
    rigY: 0, sx: 1, sy: 1, sz: 1, face: "open",
    body: [0, 0, 0], torso: [0, 0, 0], head: [0, 0, 0],
    armA: [0, 0, 0], armB: [0, 0, 0], forearmA: [0, 0, 0], forearmB: [0, 0, 0],
    footA: [0, 0, 0], footB: [0, 0, 0], shinA: [0, 0, 0], shinB: [0, 0, 0],
    tail: [0, 0, 0], hairback: [0, 0, 0], tailL: [0, 0, 0], tailR: [0, 0, 0]
  };
}

function playerPose(dt) {
  const perf = P, style = pStyle, t = st.t;
  const pose = makePose();
  const breathe = Math.sin(t * 2.5);
  let sx = 1 - breathe * 0.012, sy = 1 + breathe * 0.012;
  let rigY = 0, tiltTarget = 0, lungePx = 0, yaw = yawFor(p.face);
  let torsoX = 0, torsoY = 0, bodyY = 0;
  let headX = Math.sin(t * 1.1) * 0.04, headY = Math.sin(t * 0.8) * 0.16 * (p.moving ? 0.35 : 1);
  let armA = 0.05, armB = 0.05, foreA = -0.3, foreB = -0.3, armAz = -0.14, armBz = 0.14;
  let legA = 0, legB = 0, shinA = 0, shinB = 0;
  let tailWag = Math.sin(t * 2.4) * 0.26, tailLift = Math.sin(t * 2.0) * 0.08 + 0.08;
  let hairT = 0, face = "open", ghost = false;

  if (p.moving && p.onGround && p.atkT <= 0) {
    const ph = t * 11.5 * style.energy;
    const sw = Math.sin(ph);
    rigY += -Math.abs(sw) * 0.036;
    tiltTarget = sw * 0.06;
    torsoX = 0.09;
    bodyY = sw * 0.08;
    armA = 0.55 * sw; armB = -0.55 * sw;
    foreA = -0.42 - Math.max(0, sw) * 0.5;
    foreB = -0.42 - Math.max(0, -sw) * 0.5;
    legA = -0.66 * sw; legB = 0.66 * sw;
    shinA = 0.3 + Math.max(0, sw) * 0.62;
    shinB = 0.3 + Math.max(0, -sw) * 0.62;
    tailWag = Math.sin(ph - 0.6) * 0.34;
    hairT = -0.12 + Math.abs(sw) * 0.1;
  } else if (p.onGround && p.atkT <= 0) {
    // 待机表演：重心左右晃、东张西望、偶尔得意嘿嘿笑两下
    tiltTarget = Math.sin(t * 1.25) * 0.016;
    armA += Math.sin(t * 2.2) * 0.05;
    armB -= Math.sin(t * 2.2) * 0.05;
    headY = Math.sin(t * 0.8) * 0.18;
    if (!p.moving) {
      perf.tauntT -= dt;
      if (perf.tauntT <= 0) { perf.tauntT = 2.4 + Math.random() * 2.6; perf.tauntK = 0.5; }
      if (perf.tauntK > 0) {
        perf.tauntK -= dt;
        const k = 1 - perf.tauntK / 0.5;
        face = "happy";
        sy *= 1 + Math.sin(k * Math.PI * 3) * 0.025;
        rigY += Math.abs(Math.sin(k * Math.PI * 2)) * 0.018;
        headX = -0.08;
      }
    }
  }
  if (!p.onGround) {
    if (p.vj > 0) { sy *= 1.09; sx *= 0.93; } else { sy *= 0.97; sx *= 1.04; }
    armA = -2.0; armB = -2.15; armAz = -0.5; armBz = 0.5;
    foreA = -0.45; foreB = -0.45;
    legA = -0.55; legB = -0.28;
    shinA = 0.95; shinB = 0.6;
    torsoX = p.vj > 0 ? -0.08 : 0.1;
    face = "happy";
    tailWag = Math.sin(t * 9) * 0.35; tailLift = 0.28;
    hairT = p.vj > 0 ? 0.26 : -0.2;
    ghost = true;
  }
  if (p.atkT > 0) {
    const k = 1 - p.atkT / ATK_DUR;
    if (p.step === 3) {
      const e = k < 0.12 ? (k / 0.12) * 0.18 : 0.18 + ((k - 0.12) / 0.88) * 0.82;
      yaw = yawFor(p.face) + (p.face > 0 ? 1 : -1) * TAU * e;
      tiltTarget = Math.sin(k * Math.PI * 2) * 0.1;
      sx *= 1.06; sy *= 0.95;
      armA = 0; armB = 0; armAz = -1.38; armBz = 1.38;
      foreA = -0.15; foreB = -0.15;
      legA = 0.1; legB = -0.1; shinA = 0.22; shinB = 0.22;
      tailWag = Math.sin(k * Math.PI * 4) * 1.15; tailLift = 0.5;
      torsoX = 0.12; hairT = 0.5;
      rigY += Math.sin(Math.PI * k) * 0.075;
      lungePx = p.face * 26 * Math.sin(Math.PI * k);
      face = "fierce"; ghost = true;
      tiltTarget = 0;
    } else if (p.step === 2) {
      // 鲸尾横扫
      if (k < 0.24) {
        const a = k / 0.24;
        torsoY = 0.5 * a; torsoX = -0.12 * a; tiltTarget = 0.07 * a;
        tailWag = 0.25 - 1.35 * a; tailLift = 0.55 * a;
        armA = 0.2 + 0.4 * a; armB = 0.2 - 0.5 * a; armAz = -0.35 * a; armBz = 0.4 * a;
        foreA = -0.4; foreB = -0.4;
        legA = 0.12 * a; legB = -0.18 * a; shinA = 0.2 * a; shinB = 0.25 * a;
        sy *= 1 + 0.05 * a; sx *= 1 - 0.05 * a;
        hairT = 0.3 * a; face = "tight"; lungePx = -p.face * 8 * a;
      } else if (k < 0.6) {
        const a = (k - 0.24) / 0.36; const e = 1 - (1 - a) * (1 - a);
        torsoY = 0.5 - 1.15 * e; torsoX = -0.12 + 0.3 * e; tiltTarget = 0.07 - 0.2 * e;
        tailWag = -1.1 + 2.5 * e; tailLift = 0.55 - 0.4 * e;
        armA = 0.6 - 0.9 * e; armB = -0.3 - 0.7 * e; armAz = -0.35 - 0.9 * e; armBz = 0.4 + 0.9 * e;
        foreA = -0.3; foreB = -0.3;
        legA = 0.12 - 0.4 * e; legB = -0.18 + 0.42 * e; shinA = 0.2; shinB = 0.25;
        sy *= 1.05 - 0.1 * e; sx *= 0.95 + 0.12 * e;
        hairT = 0.3 - 0.8 * e; face = "tight"; ghost = true;
        lungePx = p.face * 30 * e;
      } else {
        const a = (k - 0.6) / 0.4;
        torsoY = -0.65 * (1 - a); torsoX = 0.18 * (1 - a); tiltTarget = -0.13 * (1 - a);
        tailWag = 0.7 * (1 - a); tailLift = 0.15 * (1 - a);
        armA = 0.05 - 0.35 * (1 - a); armB = -1.0 * (1 - a); armAz = -1.25 * (1 - a); armBz = 1.3 * (1 - a);
        foreA = -0.3; foreB = -0.3;
        legA = -0.28 * (1 - a); legB = 0.24 * (1 - a); shinA = 0.2 * (1 - a); shinB = 0.25 * (1 - a);
        hairT = -0.5 * (1 - a); face = "tight"; lungePx = p.face * 30 * (1 - a);
      }
    } else {
      // 连击第一下：拍击
      if (k < 0.22) {
        const a = k / 0.22;
        torsoX = -0.2 * a; torsoY = -0.35 * a; tiltTarget = 0.06 * a;
        armB = 0.05 + 1.25 * a; foreB = -0.3 - 1.1 * a; armBz = 0.14 + 0.3 * a;
        armA = 0.05 - 0.4 * a; foreA = -0.5;
        legA = 0.15 * a; legB = -0.2 * a; shinA = 0.2 * a; shinB = 0.25 * a;
        tailWag = 0.3 + 0.5 * a; tailLift = 0.2 * a;
        hairT = 0.25 * a; face = "tight";
        sy *= 1 + 0.05 * a; sx *= 1 - 0.04 * a;
        lungePx = -p.face * 8 * a;
      } else if (k < 0.56) {
        const a = (k - 0.22) / 0.34; const e = 1 - (1 - a) * (1 - a);
        torsoX = -0.2 + 0.45 * e; torsoY = -0.35 + 0.85 * e; tiltTarget = 0.06 - 0.14 * e;
        armB = 1.3 - 3.05 * e; foreB = -1.4 + 1.2 * e; armBz = 0.44 + 0.36 * e;
        armA = -0.35 + 0.7 * e; foreA = -0.5 + 0.2 * e;
        legA = 0.15 - 0.35 * e; legB = -0.2 + 0.35 * e; shinA = 0.2; shinB = 0.25;
        tailWag = 0.8 - 0.4 * e; tailLift = 0.2 + 0.15 * e;
        hairT = 0.25 - 0.65 * e; face = "tight"; ghost = true;
        sy *= 1.05 - 0.11 * e; sx *= 0.96 + 0.1 * e;
        lungePx = p.face * 20 * e;
      } else {
        const a = (k - 0.56) / 0.44;
        torsoX = 0.25 * (1 - a); torsoY = 0.5 * (1 - a); tiltTarget = -0.08 * (1 - a);
        armB = -1.75 * (1 - a); foreB = -0.45 * (1 - a); armBz = 0.8 * (1 - a) + 0.14;
        armA = 0.05 + 0.35 * (1 - a); foreA = -0.3;
        legA = -0.2 * (1 - a); legB = 0.15 * (1 - a); shinA = 0.2 * (1 - a); shinB = 0.25 * (1 - a);
        tailWag = 0.4 * (1 - a); tailLift = 0.1 * (1 - a);
        hairT = -0.4 * (1 - a); face = "tight";
        lungePx = p.face * 20 * (1 - a);
      }
    }
  }

  // 弹簧层：尾巴 / 头发 / 倾斜抖动 / 挤压拉伸
  const tilt = perf.sTilt.step(tiltTarget, dt);
  const sq = perf.sSquash.step(0, dt);
  const tailY = perf.sTailY.step(tailWag, dt);
  const tailX = perf.sTailX.step(tailLift, dt);
  const hairRX = perf.sHair.step(hairT, dt);
  const twL = perf.sTwinL.step(Math.sin(t * 2.6) * 0.1 - tilt * 0.5, dt);
  const twR = perf.sTwinR.step(Math.sin(t * 2.6 + 1.1) * 0.1 + tilt * 0.5, dt);

  pose.px = WX(p.x) + lungePx * U;
  pose.py = GROUND_Y + Math.max(0, p.jump) * U;
  pose.pz = 0;
  pose.yaw = yaw;
  pose.tiltZ = tilt; // 屏幕平面内的倾斜角
  pose.rigY = rigY;
  pose.sx = (sx - sq * 0.7);
  pose.sy = (sy + sq);
  pose.sz = pose.sx;
  pose.face = face;
  pose.body = [0, bodyY, 0];
  pose.torso = [torsoX, torsoY, 0];
  pose.head = [headX, headY, 0];
  pose.armA = [armA, 0, armAz];
  pose.armB = [armB, 0, armBz];
  pose.forearmA = [foreA, 0, 0];
  pose.forearmB = [foreB, 0, 0];
  pose.footA = [legA, 0, 0];
  pose.footB = [legB, 0, 0];
  pose.shinA = [shinA, 0, 0];
  pose.shinB = [shinB, 0, 0];
  pose.tail = [tailX, tailY, 0];
  pose.hairback = [hairRX, 0, 0];
  pose.tailL = [twL, 0, 0];
  pose.tailR = [twR, 0, 0];

  applyPose(playerCh, pose);
  // 残影
  if (ghost) {
    perf.ghostT -= dt;
    if (perf.ghostT <= 0) { perf.ghostT = 0.045; perf.ghosts.push(pose); }
  } else perf.ghostT = 0;
  perf.flash.hide();
  return pose;
}

function enemyPose(e, dt) {
  const perf = e.perf, style = e.style, t = st.t;
  const pose = makePose();
  const breathe = Math.sin(t * 2.6 + e.id * 1.7);
  let sx = 1 - breathe * 0.012, sy = 1 + breathe * 0.012;
  let rigY = 0, tiltTarget = 0, tiltDirect = 0, yaw = yawFor(e.face), scaleMul = 1;
  let torsoX = 0, torsoY = 0;
  let headX = 0, headY = Math.sin(t * 0.9 + e.id * 2) * 0.14;
  let armA = 0.05, armB = 0.05, foreA = -0.3, foreB = -0.3, armAz = -0.14, armBz = 0.14;
  let legA = 0, legB = 0, shinA = 0, shinB = 0;
  let tailWag = Math.sin(t * 2.5 + e.id) * 0.28, tailLift = Math.sin(t * 2.0 + e.id) * 0.08 + 0.08;
  let hairT = 0, face = "open", ghost = false;

  if (e.state === "walk") {
    if (e.hitT > 0) {
      const k = e.hitT / 0.55;
      face = "tight"; ghost = true;
      armA = -1.9 * k + Math.sin(t * 26) * 0.35;
      armB = -2.1 * k - Math.sin(t * 26 + 0.6) * 0.32;
      armAz = -0.8 * k; armBz = 0.9 * k;
      foreA = -0.55 * k; foreB = -0.55 * k;
      legA = 0.45 * k; legB = -0.4 * k; shinA = 0.75 * k; shinB = 0.5 * k;
      torsoX = -0.22 * k;
      tailWag = -0.5 * k; tailLift = 0.42 * k;
      hairT = 0.38 * k;
    } else if (e.walkPhase) {
      const sw = Math.sin(e.walkPhase);
      rigY = -Math.abs(sw) * 0.034;
      tiltTarget = sw * 0.06;
      torsoX = 0.06;
      armA = 0.55 * sw; armB = -0.55 * sw;
      foreA = -0.4 - Math.max(0, sw) * 0.45; foreB = -0.4 - Math.max(0, -sw) * 0.45;
      legA = -0.62 * sw; legB = 0.62 * sw;
      shinA = 0.3 + Math.max(0, sw) * 0.55; shinB = 0.3 + Math.max(0, -sw) * 0.55;
      tailWag += Math.sin(e.walkPhase - 0.6) * 0.12;
      hairT = -0.1 + Math.abs(sw) * 0.08;
    } else {
      tiltTarget = Math.sin(t * 1.3 + e.id * 1.4) * 0.018;
      armA += Math.sin(t * 2.2 + e.id) * 0.045;
      armB -= Math.sin(t * 2.2 + e.id) * 0.045;
    }
    if (e.jump > 0 || e.vj > 0) {
      if (e.vj > 0) { sy *= 1.06; sx *= 0.95; } else { sy *= 0.97; sx *= 1.03; }
      armA = -1.9; armB = -2.05; armAz = -0.5; armBz = 0.5;
      legA = -0.4; legB = 0.3; shinA = 0.8; shinB = 0.6;
      face = "open";
    }
  } else if (e.state === "ko") {
    tiltDirect = e.spin || 0;
    sx *= 1.05; sy *= 0.95;
    armA = -1.7 + Math.sin(t * 22 + e.id) * 0.5;
    armB = -1.7 - Math.sin(t * 22 + e.id) * 0.5;
    armAz = -0.7 + Math.sin(t * 19 + e.id) * 0.3;
    armBz = 0.7 + Math.sin(t * 19 + e.id + 1) * 0.3;
    foreA = -0.4 + Math.sin(t * 24) * 0.3;
    foreB = -0.4 - Math.sin(t * 24) * 0.3;
    legA = Math.sin(t * 20 + e.id) * 0.6; legB = -Math.sin(t * 20 + e.id) * 0.6;
    shinA = 0.5; shinB = 0.5;
    tailWag = 0.5 + Math.sin(t * 15 + e.id) * 0.5; tailLift = 0.4;
    hairT = Math.sin(t * 16 + e.id) * 0.3;
    face = "happy"; ghost = true;
    if (e.koT < 0.28) scaleMul = Math.max(0.15, e.koT / 0.28);
  }
  // 重生弹出
  if (e.popT > 0) {
    const k = 1 - e.popT / 0.26;
    const pop = 0.25 + 0.75 * (1 - Math.pow(1 - k, 2)) + Math.sin(k * Math.PI) * 0.32;
    scaleMul *= Math.max(0.2, pop);
  }

  const tilt = e.state === "ko" ? tiltDirect : perf.sTilt.step(tiltTarget, dt);
  const sq = perf.sSquash.step(0, dt);
  const tailY = perf.sTailY.step(tailWag, dt);
  const tailX = perf.sTailX.step(tailLift, dt);
  const hairRX = perf.sHair.step(hairT, dt);
  const twL = perf.sTwinL.step(Math.sin(t * 2.7 + e.id) * 0.2 - 0.1 - tilt * 0.6, dt);
  const twR = perf.sTwinR.step(Math.sin(t * 2.7 + e.id + 1.2) * 0.2 + 0.1 + tilt * 0.6, dt);

  pose.px = WX(e.x);
  pose.py = GROUND_Y + Math.max(0, e.jump) * U;
  pose.pz = 0;
  pose.yaw = yaw;
  pose.tiltZ = tilt;
  pose.rigY = rigY;
  pose.sx = (sx - sq * 0.7) * scaleMul;
  pose.sy = (sy + sq) * scaleMul;
  pose.sz = pose.sx;
  pose.face = face;
  pose.body = [0, 0, 0];
  pose.torso = [torsoX, torsoY, 0];
  pose.head = [headX, headY, 0];
  pose.armA = [armA, 0, armAz];
  pose.armB = [armB, 0, armBz];
  pose.forearmA = [foreA, 0, 0];
  pose.forearmB = [foreB, 0, 0];
  pose.footA = [legA, 0, 0];
  pose.footB = [legB, 0, 0];
  pose.shinA = [shinA, 0, 0];
  pose.shinB = [shinB, 0, 0];
  pose.tail = [tailX, tailY, 0];
  pose.hairback = [hairRX, 0, 0];
  pose.tailL = [twL, 0, 0];
  pose.tailR = [twR, 0, 0];

  applyPose(e.ch, pose);
  // 白闪叠加
  if (e.flash > 0.03) perf.flash.show(pose, Math.min(0.92, e.flash));
  else perf.flash.hide();
  // 残影
  if (ghost) {
    perf.ghostT -= dt;
    if (perf.ghostT <= 0) { perf.ghostT = 0.045; perf.ghosts.push(pose); }
  } else perf.ghostT = 0;

  // 名牌跟随
  const pr = world.project(WX(e.x), e.tagY + Math.max(0, e.jump) * U, 0);
  e.tag.style.left = pr.x + "px";
  e.tag.style.top = pr.y + "px";
  e.tag.style.opacity = e.state === "ko" && e.koT < 0.3 ? Math.max(0, e.koT / 0.3) : 1;
  return pose;
}

// 开场/标题期间收起战斗角色（主角要坐进车里）
window.__setFightCastVisible = function (v) {
  playerCh.root.visible = v;
  enemies.forEach(function (e) { e.ch.root.visible = v; e.tag.style.display = v ? "" : "none"; });
};

// 开场剧情结束 / 重看时重置战斗状态
function resetGame() {
  if (playerCh.root.parent !== world.scene) world.scene.add(playerCh.root);
  playerCh.root.visible = true;
  playerCh.root.rotation.set(0, 0, 0);
  // 从公园门口的路面开局（与 Intro 下车点一致），往右走就到公园战斗区
  p.x = 640 + (-6.04) * 220; p.jump = 0; p.vj = 0; p.face = 1; p.onGround = true;
  p.atkT = 0; p.atkHit = false; p.step = 0; p.stepTimer = 0; p.moving = false;
  feel.camX = -5.54;
  P.sSquash.reset(0); P.sTilt.reset(0); P.sTailY.reset(0); P.sTailX.reset(0); P.sHair.reset(0);
  P.sTwinL.reset(0); P.sTwinR.reset(0);
  P.ghosts.clear(); P.flash.hide();
  enemies.forEach(function (e, i) {
    e.x = ENEMY_DEFS[i].startX; e.jump = 0; e.vj = 0; e.kvx = 0; e.face = -1; e.hp = e.maxHp;
    e.state = "walk"; e.stun = 0; e.hitT = 0; e.koT = 0; e.respawn = 0; e.spin = 0; e.spinV = 600;
    e.bounces = 0; e.flash = 0; e.dominoCD = 0; e.popT = 0; e.walkPhase = 0;
    e.perf.sSquash.reset(0); e.perf.sTilt.reset(0); e.perf.sTailY.reset(0); e.perf.sTailX.reset(0);
    e.perf.sHair.reset(0); e.perf.sTwinL.reset(0); e.perf.sTwinR.reset(0);
    e.perf.ghosts.clear(); e.perf.flash.hide();
    e.ch.root.visible = true; e.tag.style.display = ""; e.tag.style.opacity = 1;
    refreshHp(e);
  });
  st.combo = 0; st.comboTimer = 0; st.ko = 0; st.hitstop = 0; st.slowmo = 0; st.milestone = 0;
  st.demoAtk = 0; st.demoJump = 1.2;
  feel.trauma = 0; feel.punch = 0; feel.followX = 0;
  comboEl.textContent = 0; koEl.textContent = 0;
  attackQueued = false; jumpQueued = false;
  keys.left = false; keys.right = false;
  setAutoplay(true);
}
window.__startFight = resetGame;
window.__resetGame = resetGame;

// ================= 主循环 =================
let last = performance.now();
function frame(now) {
  const realDt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (window.STORY_ACTIVE) { // 开场剧情播放中，战斗暂停在幕后
    requestAnimationFrame(frame);
    return;
  }

  // 时间缩放：慢镜 + 顿帧
  let ts = 1;
  if (st.slowmo > 0) { st.slowmo = Math.max(0, st.slowmo - realDt); ts = 0.3; }
  let dt = realDt * ts;
  if (st.hitstop > 0) { st.hitstop = Math.max(0, st.hitstop - realDt); dt *= 0.08; }

  st.t += dt;
  updatePlayer(dt);
  updateEnemies(dt, realDt);

  // 姿态 & 特效
  playerPose(dt);
  enemies.forEach(function (e) {
    if (e.state === "dead") return;
    enemyPose(e, dt);
  });

  // 残影淡出用真实时间（顿帧 / 慢镜时依然在消散）
  P.ghosts.update(realDt);
  enemies.forEach(function (e) { e.perf.ghosts.update(realDt); });

  updateCamera(realDt);
  world.fx.update(dt);
  world.renderer.render(world.scene, world.camera);
  requestAnimationFrame(frame);
}
// 同一张地图串起：标题页（戈壁滩）→ 开场（公园门口）→ 战斗（儿童公园）
initMapIntro(world, { playerCh: playerCh, enemies: enemies });

requestAnimationFrame(function (now) { last = now; frame(now); });
