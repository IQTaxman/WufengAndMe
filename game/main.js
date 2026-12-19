// 样张 C（主方向）主逻辑：体素公园 2.0（米制）+ soccer-train 体素 AI 娘
import * as THREE from "three";
import { createWorld } from "./world.js";
import { buildVoxelChibi } from "./chibi_voxel.js";

// 屏幕像素 ↔ 米：在 z=0 平面上 220 像素 = 1 米（fov 32°、相机距 5.68 米）
const W = 1280, GROUND = 576, PX_PER_M = 220, U = 1 / PX_PER_M;
const GROUND_Y = 0.08; // 沙色小路的路面高度（米）
const WX = (px) => (px - 640) * U;

const stage = document.getElementById("stage");
const floats = document.getElementById("floats");
const comboEl = document.getElementById("combo");
const koEl = document.getElementById("ko");
const toast = document.getElementById("toast");
const audio = new GameAudio();

const world = createWorld(stage);
world.scene.add(new THREE.AmbientLight(0xffffff, 0.16));

// ---------- 角色（默认 1 体素 = 0.0686 米，DeepSeek 约 1.37 米高） ----------
const playerCh = buildVoxelChibi({ model: "deepseek" });
world.scene.add(playerCh.root);

const ENEMY_DEFS = [
  { model: "gemini_s", name: "AI娘·小 Gemini", speed: 74, startX: 900 },
  { model: "sol", name: "AI娘·Sol", speed: 62, startX: 1090 }
];
const enemies = ENEMY_DEFS.map(function (d, i) {
  const ch = buildVoxelChibi({ model: d.model });
  world.scene.add(ch.root);
  const tag = document.createElement("div");
  tag.style.cssText = "position:absolute;transform:translate(-50%,-100%);background:#fff;border:2px solid " + ch.model.color + ";border-radius:999px;padding:1px 10px;font-size:12px;font-weight:800;white-space:nowrap;pointer-events:none;text-align:center;line-height:1.25;color:" + ch.model.color;
  tag.innerHTML = d.name + '<br><span class="hp" style="color:#ff5a7a">♥♥♥</span>';
  floats.appendChild(tag);
  return {
    id: i, cfg: d, ch, tag,
    hpEl: tag.querySelector(".hp"), tagY: GROUND_Y + ch.height + 0.16,
    x: d.startX, jump: 0, vj: 0, kvx: 0,
    face: -1, hp: 3, maxHp: 3,
    state: "walk", stun: 0, hitT: 0, koT: 0, respawn: 0, spin: 0,
    walkPhase: 0, squash: 0
  };
});
function refreshHp(e) {
  let s = "";
  for (let i = 0; i < e.maxHp; i++) s += i < e.hp ? "♥" : "♡";
  e.hpEl.textContent = s;
}

// ---------- 状态 ----------
const ATK_DUR = 0.36;
const p = { x: 360, jump: 0, vj: 0, face: 1, onGround: true, atkT: 0, atkHit: false, step: 0, stepTimer: 0, squash: 0, moving: false };
const st = { t: 0, combo: 0, comboTimer: 0, ko: 0, autoplay: true, demoAtk: 0, demoJump: 0 };
const keys = { left: false, right: false };
let attackQueued = false, jumpQueued = false;

// ---------- 输入 ----------
function setAutoplay(on) {
  st.autoplay = on;
  document.getElementById("demoBtn").textContent = "自动演示：" + (on ? "开" : "关");
}
function press(code, down) {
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
  setTimeout(function () { d.remove(); }, 700);
}
function burstStars(px, py, n) {
  const x = WX(px), y = GROUND_Y + Math.max(0.18, (GROUND - py) * U), z = 0.22;
  for (let i = 0; i < n; i++) world.fx.spawnStar(x, y, z);
}
function burstBubbles(px, py, n) {
  const x = WX(px), y = GROUND_Y + Math.max(0.08, (GROUND - py) * U), z = 0.2;
  for (let i = 0; i < n; i++) world.fx.spawnBubble(x, y, 0.05);
}

// ---------- 战斗 ----------
function doHit() {
  const range = p.step === 3 ? 225 : 190;
  let landed = 0;
  enemies.forEach(function (e) {
    if (e.state !== "walk") return;
    const dx = e.x - p.x;
    if (Math.abs(dx) > range) return;
    if (dx * p.face < -30 && p.step !== 3) return;
    landed++;
    const dir = dx >= 0 ? 1 : -1;
    e.hp -= 1;
    e.hitT = 0.55; e.stun = 0.9;
    e.kvx = dir * (p.step === 3 ? 560 : 330);
    e.vj = p.step === 3 ? 420 : 250;
    e.jump = Math.max(e.jump, 2);
    e.spinV = (p.step === 3 ? 900 : 420);
    refreshHp(e);
    const hx = (e.x + p.x) / 2;
    burstStars(e.x, GROUND - e.jump - 230, p.step === 3 ? 10 : 6);
    burstBubbles(e.x, GROUND - e.jump - 200, 3);
    world.fx.spawnRing(WX(e.x), GROUND_Y + 0.82 + Math.max(0, e.jump) * U, 0, 0xffffff);
    const words = p.step === 3 ? ["转圈圈!", "啪叽!", "咕噜噜!"] : ["啪!", "啪叽!", "BONK!", "啵!"];
    comicAt(words[(Math.random() * words.length) | 0], hx + (Math.random() - 0.5) * 30, GROUND - e.jump - 250, p.step === 3 ? "#ff8a3d" : "#ff5c7a", p.step === 3 ? 38 : 32);
    if (e.hp <= 0) {
      e.state = "ko"; e.koT = 1.15;
      e.kvx = dir * 520; e.vj = 470; e.jump = Math.max(e.jump, 4);
      e.spinV = 780;
      st.ko++; koEl.textContent = st.ko;
      audio.sfx("ko");
      comicAt(["飞咯!", "好耶!", "三连击!"][(Math.random() * 3) | 0], e.x, GROUND - 340, "#ffb02e", 36);
      burstBubbles(e.x, GROUND - 160, 8);
    } else {
      audio.sfx("hit");
      if (Math.random() < 0.4) audio.sfx("stun");
    }
  });
  if (landed > 0) {
    st.combo += landed;
    st.comboTimer = 2.2;
    comboEl.textContent = st.combo;
  }
}

function startAttack() {
  p.step = p.stepTimer > 0 ? (p.step % 3) + 1 : 1;
  p.stepTimer = 0.8;
  p.atkT = ATK_DUR; p.atkHit = false;
  audio.sfx("slap");
  const dir = p.face;
  if (p.step === 3) world.fx.spawnRing(WX(p.x), GROUND_Y + 0.86 + p.jump * U, 0, 0x7fd3ff);
  else world.fx.spawnRing(WX(p.x + dir * 60), GROUND_Y + 0.78 + p.jump * U, 0, 0xd7f4ff);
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
    if (st.demoJump <= 0) { wantJump = true; st.demoJump = 1.6 + Math.random() * 1.4; }
  } else {
    if (keys.left) move -= 1;
    if (keys.right) move += 1;
    if (move !== 0) p.face = move;
    else if (target) p.face = target.x >= p.x ? 1 : -1;
  }

  p.moving = move !== 0;
  if (move !== 0 && p.atkT <= 0) p.x = Math.max(90, Math.min(W - 90, p.x + move * 310 * dt));

  if (wantJump && p.onGround && p.atkT <= 0) {
    p.onGround = false; p.vj = 610; p.jump = 2; p.squash = 0.14;
    audio.sfx("jump");
    burstBubbles(p.x, GROUND - 20, 3);
  }
  if (!p.onGround) {
    p.vj -= 1650 * dt;
    p.jump += p.vj * dt;
    if (p.jump <= 0) {
      p.jump = 0; p.vj = 0; p.onGround = true; p.squash = -0.18;
      world.fx.spawnRing(WX(p.x), 0.085, 0, 0x1b2340);
    }
  }
  if (wantAttack && p.atkT <= 0) startAttack();
  if (p.atkT > 0) {
    p.atkT -= dt;
    if (!p.atkHit && ATK_DUR - p.atkT >= 0.1) { p.atkHit = true; doHit(); }
    if (p.atkT <= 0) p.atkT = 0;
  }
  if (p.stepTimer > 0) { p.stepTimer -= dt; if (p.stepTimer <= 0) p.step = 0; }
  p.squash += (0 - p.squash) * Math.min(1, dt * 12);
  if (st.comboTimer > 0) { st.comboTimer -= dt; if (st.comboTimer <= 0) { st.combo = 0; comboEl.textContent = 0; } }
}

function updateEnemies(dt) {
  enemies.forEach(function (e) {
    if (e.state === "walk") {
      e.hitT = Math.max(0, e.hitT - dt);
      e.stun = Math.max(0, e.stun - dt);
      if (e.jump > 0 || e.vj > 0) {
        e.vj -= 1650 * dt; e.jump += e.vj * dt;
        if (e.jump <= 0) { e.jump = 0; e.vj = 0; }
      }
      if (e.hitT > 0) {
        e.x += e.kvx * dt;
        e.kvx *= Math.max(0, 1 - 4.2 * dt);
      } else if (e.stun <= 0) {
        const dx = p.x - e.x;
        e.face = dx >= 0 ? 1 : -1;
        const sp = e.cfg.speed * (st.autoplay ? 0.8 : 1);
        if (Math.abs(dx) > 170) { e.x += e.face * sp * dt; e.walkPhase += dt * 8; }
        else e.walkPhase = 0;
      }
      enemies.forEach(function (o) {
        if (o === e || o.state !== "walk") return;
        const d = o.x - e.x;
        if (Math.abs(d) < 215) e.x -= Math.sign(d || 1) * (215 - Math.abs(d)) * 4 * dt;
      });
      e.x = Math.max(90, Math.min(W - 150, e.x));
      if (e.hitT > 0) e.squash += (0.22 - e.squash) * Math.min(1, dt * 16);
      else e.squash += (0 - e.squash) * Math.min(1, dt * 12);
    } else if (e.state === "ko") {
      e.koT -= dt;
      e.x += e.kvx * dt;
      e.kvx *= Math.max(0, 1 - 0.9 * dt);
      e.vj -= 1500 * dt; e.jump += e.vj * dt;
      e.spin = (e.spin || 0) + (e.spinV || 600) * dt;
      if (e.jump <= 0) { e.jump = 0; e.vj = 0; }
      if (e.koT <= 0) {
        e.state = "dead"; e.respawn = 1.5;
        e.ch.root.visible = false; e.tag.style.display = "none";
        burstBubbles(e.x, GROUND - 80, 10);
      }
    } else if (e.state === "dead") {
      e.respawn -= dt;
      if (e.respawn <= 0) {
        e.state = "walk";
        e.x = W - 200 - Math.random() * 80;
        e.jump = 0; e.vj = 0; e.kvx = 0; e.spin = 0;
        e.hp = e.maxHp; e.hitT = 0; e.stun = 0; e.squash = 0;
        e.ch.root.visible = true; e.tag.style.display = "";
        refreshHp(e);
        audio.sfx("spawn");
        burstBubbles(e.x, GROUND - 120, 7);
        comicAt("又来个 AI 娘!", e.x, GROUND - 360, "#3aa8f0", 26);
      }
    }
  });
}

// ---------- 动画 ----------
const SPIN_T = Math.PI * 2;
const FACE_TURN = 0.36; // 面向镜头偏转一点，露出脸和发型

function animatePlayer() {
  const ch = playerCh;
  const breath = Math.sin(st.t * 2.5);
  let sx = 1 - breath * 0.012, sy = 1 + breath * 0.012;
  let bob = 0, leanX = 0, waddle = 0, spinY = 0, lunge = 0, tailWhip = 0;
  let armA = 0, armB = 0, legA = 0, legB = 0;

  if (p.moving && p.onGround) {
    const sw = Math.sin(st.t * 11);
    bob = -Math.abs(sw) * 0.032;
    waddle = sw * 0.05;
    armA = sw * 0.55; armB = -sw * 0.55;
    legA = -sw * 0.55; legB = sw * 0.55;
  }
  if (!p.onGround) {
    if (p.vj > 0) { sy *= 1.07; sx *= 0.94; } else { sy *= 0.97; sx *= 1.04; }
    armA = armB = -2.0; legA = -0.5; legB = 0.4;
    leanX = p.vj > 0 ? -0.1 : 0.1;
  }
  sy += p.squash; sx -= p.squash * 0.7;

  if (p.atkT > 0) {
    const k = 1 - p.atkT / ATK_DUR;
    if (p.step === 3) {
      spinY = SPIN_T * (k < 0.15 ? (k / 0.15) * 0.12 : 0.12 + ((k - 0.15) / 0.85) * 0.88);
      sx *= 1.06; sy *= 0.94;
      armA = armB = -1.2;
      tailWhip = Math.sin(k * Math.PI * 3) * 1.1;
      lunge = p.face * 0.24 * Math.sin(Math.PI * k);
    } else if (k < 0.22) {
      const a = k / 0.22;
      leanX = -0.24 * a; lunge = p.face * -0.1 * a; tailWhip = -0.7 * a;
      sx *= 1 - 0.05 * a; sy *= 1 + 0.06 * a;
      armA = armB = 0.6 * a;
    } else if (k < 0.56) {
      const a = (k - 0.22) / 0.34;
      const e = 1 - (1 - a) * (1 - a);
      leanX = -0.24 + 0.52 * e; lunge = p.face * (-0.1 + 0.42 * e);
      tailWhip = -0.7 + 1.75 * e;
      sx *= 1 + 0.1 * e; sy *= 1 - 0.08 * e;
      armA = armB = 0.6 - 1.9 * e;
    } else {
      const a = (k - 0.56) / 0.44;
      leanX = 0.28 * (1 - a); lunge = p.face * 0.32 * (1 - a);
      tailWhip = 1.05 * (1 - a);
      sx *= 1 - 0.06 * a; sy *= 1 + 0.06 * a;
      armA = armB = -1.3 * (1 - a);
    }
  }

  ch.root.position.set(WX(p.x) + lunge * 0.4, GROUND_Y + p.jump * U, 0);
  ch.root.rotation.y = (p.face > 0 ? 1 : -1) * (Math.PI / 2 - FACE_TURN) + spinY;
  ch.rig.position.y = bob;
  ch.rig.scale.set(sx, sy, sx);
  ch.rig.rotation.x = leanX;
  ch.rig.rotation.z = waddle;
  if (ch.armA) ch.armA.rotation.x = armA;
  if (ch.armB) ch.armB.rotation.x = armB;
  if (ch.footA) ch.footA.rotation.x = legA;
  if (ch.footB) ch.footB.rotation.x = legB;
  if (ch.tail) {
    ch.tail.rotation.y = Math.sin(st.t * 2.6) * 0.28 + tailWhip;
    ch.tail.rotation.x = Math.sin(st.t * 2.1) * 0.08 + Math.abs(tailWhip) * 0.25;
  }
  if (ch.hairback) ch.hairback.rotation.x = Math.sin(st.t * 2.0) * 0.06;
  if (ch.tailL) ch.tailL.rotation.x = Math.sin(st.t * 2.2) * 0.12;
  if (ch.tailR) ch.tailR.rotation.x = -Math.sin(st.t * 2.2) * 0.12;

  const face = p.atkT > 0 ? (p.step === 3 ? "fierce" : "tight") : (!p.onGround ? "happy" : "open");
  if (ch._face !== face) { ch._face = face; ch.setFace(face); }
}

function animateEnemies() {
  enemies.forEach(function (e) {
    if (e.state === "dead") return;
    const ch = e.ch;
    const breathe = Math.sin(st.t * 2.6 + e.id * 1.7);
    let sx = 1 - breathe * 0.012, sy = 1 + breathe * 0.012;
    let bob = 0, waddle = 0, rotZ = 0, spinY = 0;
    let armA = 0, armB = 0, legA = 0, legB = 0;

    if (e.state === "walk") {
      if (e.walkPhase) {
        const sw = Math.sin(e.walkPhase);
        bob = -Math.abs(sw) * 0.034;
        waddle = sw * 0.06;
        armA = sw * 0.55; armB = -sw * 0.55;
        legA = -sw * 0.55; legB = sw * 0.55;
      }
      if (e.hitT > 0) {
        const k = e.hitT / 0.55;
        sy *= 1 - 0.24 * k; sx *= 1 + 0.18 * k;
        rotZ = 0.35 * k * e.face;
        armA = armB = -2.1 * k;
        legA = -0.3 * k; legB = 0.3 * k;
      }
    } else if (e.state === "ko") {
      spinY = e.spin || 0;
      sy *= 0.94; sx *= 1.06;
      rotZ = Math.sin(st.t * 18) * 0.2;
      armA = -1.6 + Math.sin(st.t * 22) * 0.4;
      armB = -1.6 - Math.sin(st.t * 22) * 0.4;
      legA = Math.sin(st.t * 20) * 0.55; legB = -Math.sin(st.t * 20) * 0.55;
    }
    sy += e.squash * 0.9; sx -= e.squash * 0.7;

    ch.root.position.set(WX(e.x), GROUND_Y + Math.max(0, e.jump) * U, 0);
    ch.root.rotation.y = (e.face > 0 ? 1 : -1) * (Math.PI / 2 - FACE_TURN) + spinY;
    ch.rig.position.y = bob;
    ch.rig.scale.set(sx, sy, sx);
    ch.rig.rotation.z = waddle + rotZ;
    if (ch.armA) ch.armA.rotation.x = armA;
    if (ch.armB) ch.armB.rotation.x = armB;
    if (ch.footA) ch.footA.rotation.x = legA;
    if (ch.footB) ch.footB.rotation.x = legB;
    if (ch.tail) ch.tail.rotation.y = Math.sin(st.t * 2.4 + e.id) * 0.3;
    if (ch.tailL) ch.tailL.rotation.x = Math.sin(st.t * 2.2 + e.id) * 0.12;
    if (ch.tailR) ch.tailR.rotation.x = -Math.sin(st.t * 2.2 + e.id) * 0.12;
    if (ch.hairback) ch.hairback.rotation.x = Math.sin(st.t * 2.0 + e.id) * 0.06;

    const face = e.state === "ko" ? "happy" : (e.hitT > 0 ? "tight" : "open");
    if (ch._face !== face) { ch._face = face; ch.setFace(face); }

    const pr = world.project(WX(e.x), e.tagY + Math.max(0, e.jump) * U, 0);
    e.tag.style.left = pr.x + "px";
    e.tag.style.top = pr.y + "px";
    e.tag.style.opacity = e.state === "ko" && e.koT < 0.3 ? Math.max(0, e.koT / 0.3) : 1;
  });
}

// ---------- 主循环 ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  st.t += dt;
  updatePlayer(dt);
  updateEnemies(dt);
  animatePlayer();
  animateEnemies();
  world.fx.update(dt);
  world.renderer.render(world.scene, world.camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(function (now) { last = now; frame(now); });
