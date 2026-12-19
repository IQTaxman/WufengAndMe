// story.js — 第 1 幕 · 开场：大肥鱼坐着梁武锋的菲亚特，到儿童公园门口
// 狂扁小朋友式手绘涂鸦画风；演完（或跳过后）进入正式版 3D 体素战斗
import { INK, wob, blobPts, roughText } from "./story_sketch.js";
import { buildStoryBg } from "./story_sketch.js";
import { drawFiat } from "./story_car.js";
import { drawBigFish } from "./story_fish.js";
import { drawBubble, drawTitle, drawTimerBox } from "./story_ui.js";

const SW = 1280, SH = 720;
const CAR_PARK_X = 430, CAR_GY = 602;
const DRIVE_DUR = 2.35;
const HOP_DUR = 0.95;
const LAND_X = 826, LAND_Y = 602;

window.STORY_ACTIVE = true;

// ---------- DOM ----------
const style = document.createElement("style");
style.textContent = `
#storyRoot{position:fixed;inset:0;z-index:80;background:#0e141c;display:flex;align-items:center;justify-content:center;overflow:hidden;font-family:"Microsoft YaHei","PingFang SC",sans-serif;}
#storyCanvas{display:block;cursor:pointer;box-shadow:0 10px 50px rgba(0,0,0,.5);}
.story-btn{position:absolute;font-weight:800;font-size:19px;color:#141414;background:#fff;border:4px solid #141414;border-radius:16px 10px 18px 9px/10px 16px 9px 18px;padding:9px 22px;cursor:pointer;box-shadow:4px 4px 0 #141414;transition:transform .08s ease, background .12s;letter-spacing:.5px;}
.story-btn:hover{background:#ffe24a;transform:translate(-1px,-2px) rotate(-1.5deg);}
.story-btn:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #141414;}
#storySkip{top:18px;right:20px;background:#fff8e6;transform:rotate(1.4deg);font-size:16px;padding:6px 16px;}
#storyNext{bottom:20px;right:24px;background:#ffe24a;}
#storyStart{bottom:24px;right:24px;display:none;font-size:26px;padding:12px 34px;background:#ffdd3c;transform:rotate(-1.6deg);border-radius:20px 12px 22px 11px/12px 20px 11px 22px;}
#storyHint{position:absolute;bottom:28px;left:28px;color:#fff;font-weight:700;font-size:17px;background:rgba(15,20,30,.62);padding:6px 16px;border-radius:999px;letter-spacing:.5px;}
#storyBadge{position:absolute;top:18px;left:22px;color:#141414;background:#9fe3ff;border:3px solid #141414;border-radius:12px 8px 14px 7px/8px 12px 7px 14px;padding:4px 14px;font-weight:900;font-size:16px;transform:rotate(-1.5deg);box-shadow:3px 3px 0 #141414;}
`;
document.head.appendChild(style);

const root = document.createElement("div");
root.id = "storyRoot";
root.innerHTML = '<div id="storyBadge">第 1 幕 · 儿童公园门口</div>' +
  '<canvas id="storyCanvas" width="1280" height="720"></canvas>' +
  '<button id="storySkip" class="story-btn">跳过开场 ▶</button>' +
  '<div id="storyHint">点击画面 / 空格 继续</div>' +
  '<button id="storyNext" class="story-btn">继续 ▶</button>' +
  '<button id="storyStart" class="story-btn">开打！▶</button>';
document.body.appendChild(root);

const canvas = root.querySelector("#storyCanvas");
const ctx = canvas.getContext("2d");
const btnSkip = root.querySelector("#storySkip");
const btnNext = root.querySelector("#storyNext");
const btnStart = root.querySelector("#storyStart");
const hintEl = root.querySelector("#storyHint");

function fitCanvas() {
  const s = Math.min(window.innerWidth / SW, window.innerHeight / SH);
  canvas.style.width = Math.round(SW * s) + "px";
  canvas.style.height = Math.round(SH * s) + "px";
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

const bg = buildStoryBg();
const audio = new window.GameAudio();

// ---------- 状态 ----------
const st = {
  active: true,
  time: 0, beat: 0, beatT: 0,
  carX: -520, arrived: false, settleT: 0, carTilt: 0, carBounce: 0, wheelRot: 0, brakeSkid: 0,
  glint: 0, talkingWu: 0,
  hopActive: false, hopK: 0, hopDone: false, landT: 0, hopPending: false, hopDelay: 0,
  particles: [],
  shake: 0,
  last: performance.now(),
  skidDone: false, landedFx: false
};

function setBeat(b) {
  st.beat = b; st.beatT = 0;
  if (b === 3) { st.hopPending = true; st.hopDelay = 0.55; st.hopActive = false; st.hopK = 0; }
  updateUI();
}
function updateUI() {
  btnNext.style.display = (st.active && st.beat < 4) ? "" : "none";
  btnStart.style.display = (st.active && st.beat === 4) ? "" : "none";
  if (st.beat === 0) hintEl.textContent = "点击画面 / 空格 快进";
  else if (st.beat === 4) hintEl.textContent = "点右下角「开打！」或按空格，进入儿童公园";
  else hintEl.textContent = "点击画面 / 空格 / Enter 继续";
}

function spawnPuff(x, y, size, vx, vy, kind) {
  st.particles.push({ x: x, y: y, r: size, vx: vx + wob(st.time * 13 + st.particles.length, 18), vy: vy + wob(st.time * 7 + st.particles.length * 3, 12), life: 0, max: 0.7 + Math.random() * 0.4, kind: kind || "smoke" });
  if (st.particles.length > 40) st.particles.shift();
}

function advance() {
  if (!st.active) return;
  audio.unlock();
  audio.sfx("pop");
  if (st.beat === 0) {
    st.carX = CAR_PARK_X; st.arrived = true; st.settleT = 0; st.wheelRot = 0;
    setBeat(1);
  } else if (st.beat < 4) {
    setBeat(st.beat + 1);
  } else {
    finishStory();
  }
}
function finishStory() {
  if (!st.active) return;
  st.active = false;
  root.style.display = "none";
  window.STORY_ACTIVE = false;
  audio.unlock(); audio.sfx("jump");
  if (window.__startFight) window.__startFight();
}

btnSkip.addEventListener("click", function (ev) { ev.stopPropagation(); finishStory(); });
btnNext.addEventListener("click", function (ev) { ev.stopPropagation(); advance(); });
btnStart.addEventListener("click", function (ev) { ev.stopPropagation(); finishStory(); });
canvas.addEventListener("click", advance);
window.addEventListener("keydown", function (ev) {
  if (!st.active) return;
  if (ev.code === "Space" || ev.code === "Enter" || ev.code === "ArrowRight" || ev.code === "KeyJ") {
    ev.preventDefault(); advance();
  } else if (ev.code === "Escape") { ev.preventDefault(); finishStory(); }
});

// ---------- 更新 ----------
function update(dt) {
  st.time += dt;
  st.beatT += dt;
  if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 3.2);

  // 开车进场
  if (st.beat === 0) {
    const k = Math.min(1, st.beatT / DRIVE_DUR);
    const e = 1 - Math.pow(1 - k, 3.2);
    st.carX = -520 + (CAR_PARK_X + 520) * e;
    st.wheelRot = st.carX / 44;
    st.carBounce = -Math.abs(Math.sin(st.time * 26)) * 4.5 * (1 - k * 0.4);
    st.carTilt = 0.035 * Math.sin(k * Math.PI * 2) + (k > 0.82 ? 0.055 * ((k - 0.82) / 0.18) : 0);
    // 尾气
    if (Math.random() < 0.5) spawnPuff(st.carX - 258, CAR_GY - 44, 10 + Math.random() * 8, -70, -26, "smoke");
    // 刹停阶段
    if (k > 0.8) {
      if (!st.skidDone) { st.skidDone = true; audio.sfx("slap"); st.shake = 0.7; }
      spawnPuff(st.carX - 150, CAR_GY - 8, 15 + Math.random() * 10, -35, -16, "dust");
      spawnPuff(st.carX + 150, CAR_GY - 8, 15 + Math.random() * 10, 30, -16, "dust");
    }
    if (st.beatT >= DRIVE_DUR + 0.42) {
      st.carX = CAR_PARK_X; st.arrived = true; st.settleT = 0;
      spawnPuff(CAR_PARK_X - 150, CAR_GY - 8, 18, -30, -14, "dust");
      spawnPuff(CAR_PARK_X + 150, CAR_GY - 8, 18, 30, -14, "dust");
      audio.sfx("stun");
      setBeat(1);
    }
  } else {
    // 停车后的弹簧回弹
    st.settleT += dt;
    st.carTilt = 0.055 * Math.exp(-st.settleT * 5.5) * Math.sin(st.settleT * 19);
    st.carBounce = 3.2 * Math.exp(-st.settleT * 7) * Math.sin(st.settleT * 22) + Math.sin(st.time * 27) * 0.7;
    st.wheelRot = 0;
  }

  // 梁武锋眼镜反光 / 说话
  if (st.beat === 1) { st.talkingWu = st.beatT < 1.1 ? 1 : 0; st.glint = st.beatT > 0.7 ? Math.min(0.9, (st.beatT - 0.7) * 3) : 0; }
  else if (st.beat === 3) { st.talkingWu = st.beatT < 1.25 ? 1 : 0; st.glint = st.beatT > 0.4 ? Math.min(1, (st.beatT - 0.4) * 4) : 0; }
  else if (st.beat >= 4) { st.talkingWu = 0; st.glint = 0.55 + Math.sin(st.time * 4) * 0.25; }
  else { st.talkingWu = 0; st.glint = st.beatT * 0.2; }

  // 大肥鱼跳下车
  if (st.hopPending) {
    st.hopDelay -= dt;
    if (st.hopDelay <= 0) { st.hopPending = false; st.hopActive = true; st.hopK = 0; audio.sfx("jump"); }
  }
  if (st.hopActive) {
    st.hopK += dt / HOP_DUR;
    if (st.hopK >= 1) {
      st.hopK = 1; st.hopActive = false; st.hopDone = true; st.landT = 0;
      st.shake = 0.45;
      audio.sfx("pop"); audio.sfx("stun");
      for (let i = 0; i < 8; i++) spawnPuff(LAND_X + wob(i * 7, 40), LAND_Y - 4, 12 + Math.random() * 9, wob(i * 3, 40), -22 - Math.random() * 18, "dust");
    }
  }
  if (st.hopDone) st.landT += dt;

  // 粒子
  for (let i = st.particles.length - 1; i >= 0; i--) {
    const p = st.particles[i];
    p.life += dt;
    if (p.life >= p.max) { st.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= (1 - 1.6 * dt); p.vy *= (1 - 1.2 * dt);
    p.r += dt * (p.kind === "smoke" ? 22 : 12);
  }
}

// ---------- 绘制 ----------
function drawParticles() {
  ctx.save();
  ctx.lineJoin = "round";
  st.particles.forEach(function (p, i) {
    const k = p.life / p.max;
    const alpha = (1 - k) * (p.kind === "smoke" ? 0.75 : 0.9);
    ctx.globalAlpha = alpha;
    inkPath(ctx, blobPts(p.x, p.y, p.r, p.r * 0.82, 9, 900 + i * 7 + Math.floor(p.life * 6), 0.18), true, 2.5, 930 + i * 5, 4.5, p.kind === "smoke" ? "#dfe4e6" : "#efe6cf");
  });
  ctx.restore();
}

function drawHopAndLandFish() {
  if (st.hopActive) {
    const k = st.hopK;
    const e = k * k * (3 - 2 * k);
    const x = 300 + (LAND_X - 300) * e;
    const arc = Math.sin(Math.PI * k) * 150;
    const y = (CAR_GY - 168) + (LAND_Y - (CAR_GY - 168)) * e - arc;
    const sc = 0.62 + (0.92 - 0.62) * e;
    drawBigFish(ctx, x, y, sc, {
      boil: Math.floor(st.time * 6) % 2, face: "happy", pose: "hop", armMode: "up",
      tilt: -Math.sin(Math.PI * k) * 0.9, t: st.time, tailAngle: -0.5 + Math.sin(st.time * 14) * 0.4
    });
    // “跳！”小星星
    for (let i = 0; i < 3; i++) {
      const a = st.time * 3 + i * 2.1;
      ctx.save(); ctx.translate(x + Math.cos(a) * 70, y - 120 + Math.sin(a) * 26); ctx.rotate(a);
      inkPath(ctx, [[0, -11], [3, -3], [11, 0], [3, 3], [0, 11], [-3, 3], [-11, 0], [-3, -3]], true, 1, 950 + i, 3, "#ffe24a");
      ctx.restore();
    }
  } else if (st.hopDone) {
    const sq = Math.max(0, 1 - st.landT / 0.26);
    const sy = 1 - sq * 0.26 + (st.landT > 0.26 ? Math.max(0, Math.sin((st.landT - 0.26) * 18)) * 0.05 * Math.exp(-(st.landT - 0.26) * 6) : 0);
    const sx = 1 + sq * 0.22;
    ctx.save();
    ctx.translate(LAND_X, LAND_Y);
    ctx.scale(sx, sy);
    ctx.translate(-LAND_X, -LAND_Y);
    drawBigFish(ctx, LAND_X, LAND_Y, 0.92, {
      boil: Math.floor(st.time * 6) % 2,
      face: st.beat >= 4 ? "determined" : "happy",
      pose: "cheer",
      armMode: st.beat >= 4 ? "rightUp" : "down",
      t: st.time
    });
    ctx.restore();
  }
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, SW, SH);
  const shx = st.shake ? Math.sin(st.time * 67) * 10 * st.shake : 0;
  const shy = st.shake ? Math.sin(st.time * 53 + 1) * 7 * st.shake : 0;
  ctx.save();
  ctx.translate(shx, shy);
  ctx.drawImage(bg, -8, -8, SW + 16, SH + 16);

  const boil = Math.floor(st.time * 7) % 2;
  const fishInCar = !st.hopActive && !st.hopDone;
  drawFiat(ctx, st.carX, CAR_GY, st.carTilt, st.wheelRot, st.time, {
    boil: boil, glint: st.glint, talkingWu: st.talkingWu, bounce: st.carBounce,
    fishAboard: fishInCar
  });
  drawParticles();
  drawHopAndLandFish();

  // 刹停拟声字
  if (st.beat === 0 && st.carX > 150 && st.beatT > DRIVE_DUR * 0.78) {
    roughText(ctx, "吱——!", st.carX + 210, CAR_GY - 190, 40, { fill: "#fff", stroke: INK, strokeW: 9, seed: 611, rotJit: 0.08 });
  }
  // 落地拟声字
  if (st.hopDone && st.landT < 0.6) {
    roughText(ctx, "砰!", LAND_X - 74, LAND_Y - 176, 44, { fill: "#ffe24a", stroke: INK, strokeW: 10, seed: 613, rotJit: 0.08 });
  }

  // 对话气泡
  if (st.beat === 1) {
    drawBubble(ctx, 762, 152, 560, 110, ["到了。就是这儿，儿童公园。"], 486, 286, { pop: Math.min(1, st.beatT / 0.22), name: "梁武锋", color: "#2f52c4", size: 29, seed: 821 });
  } else if (st.beat === 2) {
    drawBubble(ctx, 250, 150, 470, 112, ["小模型们都在里面吗？"], 296, 396, { pop: Math.min(1, st.beatT / 0.22), name: "大肥鱼", color: "#2f8ff5", size: 29, seed: 831 });
  } else if (st.beat === 3) {
    drawBubble(ctx, 792, 132, 640, 146, ["都在。说好你自己扁的——", "别给我丢人。"], 486, 286, { pop: Math.min(1, st.beatT / 0.22), name: "梁武锋", color: "#2f52c4", size: 29, seed: 841 });
    if (st.hopActive && st.hopK > 0.25) {
      const k = st.hopK, e = k * k * (3 - 2 * k);
      const fx = 300 + (LAND_X - 300) * e;
      const fy = (CAR_GY - 168) + (LAND_Y - (CAR_GY - 168)) * e - Math.sin(Math.PI * k) * 150;
      drawBubble(ctx, Math.min(900, fx + 86), 474, 268, 76, ["那我去了！"], fx + 26, fy - 128, { pop: Math.min(1, (st.hopK - 0.25) / 0.2), name: "大肥鱼", color: "#2f8ff5", size: 26, seed: 851 });
    } else if (st.hopDone && st.landT > 0.08) {
      drawBubble(ctx, 742, 420, 288, 84, ["那我去了！"], LAND_X - 40, LAND_Y - 150, { pop: Math.min(1, (st.landT - 0.08) / 0.2), name: "大肥鱼", color: "#2f8ff5", size: 27, seed: 853 });
    }
  } else if (st.beat === 4) {
    drawTitle(ctx, Math.min(1, st.beatT / 0.42));
    if (st.hopDone && st.landT > 0.15) {
      drawBubble(ctx, 1058, 430, 250, 74, ["冲鸭！"], LAND_X + 44, LAND_Y - 154, { pop: Math.min(1, (st.landT - 0.15) / 0.22), name: "大肥鱼", color: "#2f8ff5", size: 27, seed: 861 });
    }
  }
  ctx.restore();

  // 致敬原版的计时牌
  drawTimerBox(ctx, 1196, 664);
}

// 只画车内鱼尾巴的补充：drawFiat 里已画；跳车后不再画鱼（opts.fishAboard 控制需在 car 内支持）
// —— 由 story_car.js 内的 fishAboard 判断

// ---------- 主循环 ----------
function loop(now) {
  if (!st.active) return;
  const dt = Math.min(0.04, (now - st.last) / 1000);
  st.last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.__playStory = function () {
  st.active = true;
  st.time = 0; st.beat = 0; st.beatT = 0;
  st.carX = -520; st.arrived = false; st.settleT = 0; st.carTilt = 0; st.carBounce = 0; st.wheelRot = 0;
  st.hopActive = false; st.hopK = 0; st.hopDone = false; st.landT = 0;
  st.hopPending = false; st.hopDelay = 0;
  st.particles = []; st.shake = 0;
  st.skidDone = false; st.landedFx = false;
  st.last = performance.now();
  window.STORY_ACTIVE = true;
  root.style.display = "flex";
  fitCanvas();
  updateUI();
  requestAnimationFrame(loop);
};

const storyBtn = document.getElementById("storyBtn");
if (storyBtn) storyBtn.addEventListener("click", function () { window.__playStory(); });

updateUI();
requestAnimationFrame(loop);
