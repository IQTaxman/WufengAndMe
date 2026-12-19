// 正式版 v0.2：体素公园 2.0（米制）+ soccer-train 体素 AI 娘 + 程序化表演 / 打击感系统
// 表演层全部由规则与参数驱动：弹簧随动、自动肘膝腰关节、挤压拉伸、残影、顿帧、震屏、慢镜、多米诺、可碎木箱
import * as THREE from "three";
import { createWorld } from "./world.js";
import { buildVoxelChibi } from "./chibi_voxel.js";
import { STYLES, Spring, applyPose, createGhostPool, createFlashOverlay } from "./express.js";
import { initMapIntro } from "./intro.js";
import { createPelicanBike } from "./scene1_pelican.js";
import { buildGate1B } from "./scene1_1b.js";
import { buildPark1B, createWheelchair } from "./scene1_1b_stage.js";

// 屏幕像素 ↔ 米：在 z=0 平面上 220 像素 = 1 米（fov 32°）
// 地图布局参考《狂扁小朋友》：斜俯视地面 + 可上下走位（x = 左右，z = 上下纵深）
const W = 1280, GROUND = 576, PX_PER_M = 220, U = 1 / PX_PER_M;
const GROUND_Y = 0.08; // 沙色小路 / 沥青路的路面高度（米）
const WX = (px) => (px - 640) * U;
const PX_WX = (x) => 640 + x * PX_PER_M;
const TAU = Math.PI * 2;
const FACE_TURN = 0.36;
const yawFor = (face) => (face > 0 ? 1 : -1) * (Math.PI / 2 - FACE_TURN);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 可行走带（米）：马路 + 公园小路 + 前景草地，纵向范围扩大给镜头跟随/视差留出空间
const Z_MIN = -1.0, Z_MAX = 2.8, Z_MID = 0.2;
const Z_MOVE_PX = 330;              // 纵深移动速度（屏幕像素/秒当量，原 248 偏慢）
const CAM_Z_FOLLOW = 0.45;          // 镜头跟随玩家 Z 的比例（剩余部分由人物自己走，背景反向滚动）
// 横向范围（p.x / e.x 仍是“屏幕像素”单位，WX() 转成世界米）
const PLAYER_X_MIN = PX_WX(-7.1), PLAYER_X_MAX = PX_WX(12.35);
const GATE_LOCK_PX = PX_WX(4.62), ENTER_1B_PX = PX_WX(5.5);
const B1_X_MIN = PX_WX(5.45), GATE_2A_LOCK_PX = PX_WX(11.55), ENTER_2A_PX = PX_WX(11.99);
const CAST_X_MIN = PX_WX(6.1), CAST_X_MAX = PX_WX(11.45);
const CAM_X_MIN = -6.75, CAM_X_MAX = 11.8;
const PLAYER_R = 0.26;          // 碰撞半径（米）

const stage = document.getElementById("stage");
const floats = document.getElementById("floats");
const comboEl = document.getElementById("combo");
const koEl = document.getElementById("ko");
const toast = document.getElementById("toast");
const hpPanel = document.getElementById("hpPanel");
const hpFill = document.getElementById("hpFill");
const hpText = document.getElementById("hpText");
const energyFill = document.getElementById("energyFill");
const dodgeBtn = document.querySelector('.act-btn[data-act="dodge"]');
const skillBtn = document.querySelector('.act-btn[data-act="skill"]');
const bossBar = document.getElementById("bossBar");
const bossFill = document.getElementById("bossFill");
const bossHp = document.getElementById("bossHp");
const bossSub = document.getElementById("bossSub");
const bossNameEl = bossBar ? bossBar.querySelector(".boss-name") : null;
const audio = new GameAudio();

// 触屏设备：手机端右下角按钮簇 + 左下摇杆；PC：横排按键提示
const touchMq = window.matchMedia("(pointer: coarse)");
function syncTouchUI() { document.body.classList.toggle("touch-ui", touchMq.matches); }
syncTouchUI();
if (touchMq.addEventListener) touchMq.addEventListener("change", syncTouchUI);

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

// ---------- 场景 1B：公园深处的角色（Gemini Boss / 豆包·中立 / GLM·中立） ----------
function makeNameTag(name, color) {
  const tag = document.createElement("div");
  tag.style.cssText = "position:absolute;transform:translate(-50%,-100%);background:#fff;border:2px solid " + color + ";border-radius:999px;padding:1px 10px;font-size:12px;font-weight:800;white-space:nowrap;pointer-events:none;text-align:center;line-height:1.25;color:" + color;
  floats.appendChild(tag);
  return tag;
}
function makeCastMember(cfg) {
  const ch = buildVoxelChibi({ model: cfg.model });
  if (cfg.scale && cfg.scale !== 1) ch.root.scale.setScalar(cfg.scale);
  ch.root.visible = false;
  world.scene.add(ch.root);
  const style = STYLES[cfg.model];
  const perf = makePerformer(ch, style);
  const tag = makeNameTag(cfg.name, ch.model.color);
  tag.innerHTML = cfg.html;
  tag.style.display = "none";
  const hx = PX_WX(cfg.x);
  return {
    id: cfg.id, kind: cfg.kind, ai: cfg.ai, name: cfg.name, cfg: { speed: cfg.speed || 0, startX: hx, startZ: cfg.z },
    ch, perf, style, tag, hpEl: tag.querySelector(".hp"), subEl: tag.querySelector(".sub"),
    tagY: GROUND_Y + ch.height * (cfg.scale || 1) + 0.16, scale: cfg.scale || 1,
    x: hx, z: cfg.z, homeX: hx, homeZ: cfg.z,
    jump: 0, vj: 0, kvx: 0, kvz: 0, face: -1, hp: cfg.hp, maxHp: cfg.maxHp,
    state: "wait", stun: 0, hitT: 0, koT: 0, respawn: 0, spin: 0, spinV: 600,
    bounces: 0, flash: 0, dominoCD: 0, popT: 0, walkPhase: 0,
    radius: cfg.radius || 0.27, angT: 0, angerT: 0,
    atkCD: cfg.atkCD || 1.0, atkWind: 0, atkMax: 0.36, atkHit: false, atkRecover: 0, atkRecoverMax: 0.34, atkType: "",
    moodT: Math.random() * 0.5
  };
}
const gem = makeCastMember({
  id: 0, model: "gemini", name: "Gemini · 1B Boss", kind: "boss", ai: "boss",
  x: 7.75, z: 0.42, scale: 1.18, hp: 10, maxHp: 10, speed: 112, radius: 0.38, atkCD: 1.1,
  html: 'Gemini · 1B Boss<br><span class="hp" style="color:#ff5a7a"></span>'
});
const doubao = makeCastMember({
  id: 1, model: "doubao", name: "豆包 · 中立", kind: "neutral", ai: "neutral",
  x: 9.75, z: 0.78, hp: 3, maxHp: 3, speed: 82, radius: 0.26, atkCD: 1.0,
  html: '豆包 · 中立<br><span class="sub" style="color:#b07a35">流口水…</span>'
});
const glm = makeCastMember({
  id: 2, model: "glm", name: "GLM · 中立", kind: "neutral", ai: "neutral",
  x: 10.85, z: -0.35, hp: 3, maxHp: 3, speed: 78, radius: 0.26, atkCD: 1.0,
  html: 'GLM · 中立<br><span class="sub" style="color:#6b78b8">zzz 睡觉中</span>'
});
// GLM 的睡眠眼罩（挂在头部组上，随晃头一起动）
(function attachSleepMask() {
  if (!glm.ch.head) return;
  const mask = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.125, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x8fd0ff, emissive: 0x274a66, emissiveIntensity: 0.35, roughness: 0.7 })
  );
  mask.position.set(0, 0.27, 0.315);
  glm.ch.head.add(mask);
})();
// ---------- Hydrogen：被红气球拖着的超轻浮空中立单位（跳起来才打得到） ----------
const HOVER_BASE = 0.26, ELEV_JUMP_MIN = 24; // p.jump 阈值（px 当量，约 0.11m 起跳高度）
const hydrogen = makeCastMember({
  id: 3, model: "hydrogen", name: "Hydrogen · 中立", kind: "float", ai: "float",
  x: 10.2, z: 1.05, hp: 3, maxHp: 3, speed: 0, radius: 0.24, atkCD: 1.0,
  html: 'Hydrogen · 中立 <span class="hp" style="color:#ff5a7a"></span><br><span class="sub" style="color:#6f8cff">气球拖着我飘～</span>'
});
hydrogen.floatY = HOVER_BASE; hydrogen.hoverBase = HOVER_BASE; hydrogen.tagMinY = 176;
function makeHydrogenBalloon() {
  const group = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xf0475a, roughness: 0.3, metalness: 0.04 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 12), red);
  ball.castShadow = true;
  group.add(ball);
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.08, 6), red);
  knot.position.y = -0.255;
  group.add(knot);
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.014, 6, 24), whiteMat);
  ring.position.set(-0.01, 0.02, 0.215);
  group.add(ring);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.026, 16), whiteMat);
  dot.position.set(0.025, 0.015, 0.228);
  group.add(dot);
  const pts = [new THREE.Vector3(0, -0.29, 0), new THREE.Vector3(-0.13, -0.55, 0.03), new THREE.Vector3(-0.25, -0.8, 0.04)];
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0x7a5cf0, transparent: true, opacity: 0.9 })
  );
  group.add(line);
  return { group: group, ball: ball };
}
const hydrogenBalloon = makeHydrogenBalloon();
hydrogenBalloon.group.visible = false;
world.scene.add(hydrogenBalloon.group);
const enemies = [gem, doubao, glm, hydrogen];
function refreshHp(e) {
  if (!e.hpEl) return;
  let s = "";
  for (let i = 0; i < e.maxHp; i++) s += i < e.hp ? "♥" : "♡";
  e.hpEl.textContent = s;
}

// ---------- 场景 1A：鹈鹕骑士（马路和公园交界处，原地骑公园健身自行车） ----------
const pelicanModel = createPelicanBike();
world.scene.add(pelicanModel.group);
const pelTag = document.createElement("div");
pelTag.style.cssText = "position:absolute;transform:translate(-50%,-100%);background:#fff;border:2px solid #ef7f1f;border-radius:999px;padding:1px 10px;font-size:12px;font-weight:800;white-space:nowrap;pointer-events:none;text-align:center;line-height:1.25;color:#d9660b";
pelTag.innerHTML = '鹈鹕骑士 · 1A<br><span class="hp" style="color:#ff5a7a"></span>';
floats.appendChild(pelTag);
const pelHpEl = pelTag.querySelector(".hp");
const PEL_START = PX_WX(-3.0), PEL_Z = 0.45;
const pel = {
  x: PEL_START, z: PEL_Z, face: 1, hp: 6, maxHp: 6, state: "ride",
  hitT: 0, phase: 0.6,
  jump: 0, vj: 0, kvx: 0, kvz: 0, spin: 0, spinV: 0, koT: 0, bounces: 0, lieDir: 1, downT: 0, rigTilt: 0
};
function refreshPelicanHp() {
  let s = "";
  for (let i = 0; i < pel.maxHp; i++) s += i < pel.hp ? "♥" : "♡";
  pelHpEl.textContent = s;
}
refreshPelicanHp();

// ---------- 1B 场景布景与入口 / 2A 入口 ----------
buildPark1B(world.parkGroup);
const gate1B = buildGate1B(world.parkGroup, { x: 5.0, z: Z_MID, zMin: Z_MIN - 0.4, zMax: Z_MAX + 0.35 });
const gate2A = buildGate1B(world.parkGroup, {
  x: 11.92, z: Z_MID, zMin: Z_MIN - 0.4, zMax: Z_MAX + 0.35,
  texts: { title: "2A 入口", sub: "马路 · 下一幕", locked: "锁住了 · 先击倒 Gemini", open: "入口已开放 · 继续向右 →" }
});
const oneB = { unlocked: false, entered: false, hintCD: 0 };
const twoA = { unlocked: false, entered: false, hintCD: 0 };
let scenePhase = "1A";

// 1B 过场：Ernie 与轮椅
const ernieCh = buildVoxelChibi({ model: "ernie" });
const ernieSeat = createWheelchair();
ernieSeat.group.add(ernieCh.root);
ernieSeat.group.visible = false;
world.scene.add(ernieSeat.group);
const cut = {
  active: false, t: 0, hit: false, camX: 8.35,
  ernieX: 8.58, ernieZ: 0.36, ernieY: 0, vx: 0, vy: 0, spin: 0, hidden: true
};
function updateBossHud() {
  if (!bossBar) return;
  const inB = scenePhase === "1B";
  const inf = inB ? {
    name: "Gemini", hp: gem.hp, maxHp: gem.maxHp,
    cleared: gem.hp <= 0 || twoA.unlocked,
    subCleared: "已击倒！2A 入口已开放，继续向右 →",
    subFight: "场景 1B · 击倒 Gemini 才能进入 2A"
  } : {
    name: "鹈鹕骑士", hp: pel.hp, maxHp: pel.maxHp,
    cleared: pel.hp <= 0,
    subCleared: "已击倒！1B 入口已开放，继续向右 →",
    subFight: "场景 1A · 打倒他才能进入 1B"
  };
  if (bossNameEl) bossNameEl.textContent = inf.name;
  bossBar.style.display = (twoA.entered || cut.active) ? "none" : "";
  bossBar.classList.toggle("clear", inf.cleared);
  if (bossFill) bossFill.style.width = clamp(inf.hp / inf.maxHp, 0, 1) * 100 + "%";
  if (bossHp) bossHp.textContent = inf.hp + " / " + inf.maxHp;
  if (bossSub) bossSub.textContent = inf.cleared ? inf.subCleared : inf.subFight;
}

// ---------- 状态 ----------
const ATK_DUR = 0.36;
const DODGE_DUR = 0.24, DODGE_CD = 0.6, SKILL_CD = 3.2, SKILL_DUR = 0.62;
const p = {
  x: 360, z: Z_MID, jump: 0, vj: 0, face: 1, onGround: true, atkT: 0, atkHit: false,
  step: 0, stepTimer: 0, moving: false,
  hp: 100, maxHp: 100, energy: 100,
  dodgeT: 0, dodgeCD: 0, dodgeDir: 1,
  skillT: 0, skillHit: false,
  hurtCD: 0, hurtT: 0, regenDelay: 0
};
const st = {
  t: 0, combo: 0, comboTimer: 0, ko: 0,
  hitstop: 0, slowmo: 0, milestone: 0
};
const keys = { left: false, right: false, up: false, down: false };
let attackQueued = false, jumpQueued = false, dodgeQueued = false, skillQueued = false;

function updateHpHud() {
  const k = Math.max(0, Math.min(1, p.hp / p.maxHp));
  if (hpFill) hpFill.style.width = (k * 100) + "%";
  if (hpText) hpText.textContent = Math.round(p.hp) + " / " + p.maxHp;
}
function updateCombatHud() {
  const ek = Math.max(0, Math.min(1, p.energy / 100));
  if (energyFill) energyFill.style.width = (ek * 100) + "%";
  if (skillBtn) {
    const rest = ek >= 1 ? 0 : 1 - ek;
    skillBtn.style.setProperty("--rest", rest.toFixed(3));
    skillBtn.classList.toggle("cooling", rest > 0.01);
    skillBtn.classList.toggle("ready", ek >= 1);
  }
  if (dodgeBtn) {
    const dk = p.dodgeCD > 0 ? Math.max(0, Math.min(1, p.dodgeCD / DODGE_CD)) : 0;
    dodgeBtn.style.setProperty("--rest", dk.toFixed(3));
    dodgeBtn.classList.toggle("cooling", dk > 0.01);
  }
}

// ================= 镜头演出（震屏 / 推拉 / 跟随） =================
// 斜俯视机位：镜头抬高往下看，地面在画面里呈上窄下宽的斜面（可上下走位）
const camBase = { x: 0, y: 3.0, z: 6.2, lookY: 0.35, lookZ: Z_MID, fov: 32 };
const feel = { trauma: 0, punch: 0, camX: -5.54, camZ: 0, followX: 0, shakeT: 0 };
function kickCamera(trauma, punch) {
  feel.trauma = Math.min(1.15, feel.trauma + trauma);
  feel.punch = Math.min(1, feel.punch + (punch || 0));
}
function updateCamera(realDt) {
  const cam = world.camera;
  feel.trauma = Math.max(0, feel.trauma - realDt * 2.2);
  feel.punch = Math.max(0, feel.punch - realDt * 4.0);
  let targetCamX;
  let targetCamZ = 0;
  if (cut.active) {
    targetCamX = cut.camX;
  } else {
    // 跟随战斗中心（轻微横移）
    let cx = p.x, best = 1e9;
    enemies.forEach(function (e) {
      if (e.state !== "walk") return;
      const d = Math.hypot(e.x - p.x, (e.z - p.z) * PX_PER_M);
      if (d < best) { best = d; cx = (p.x + e.x) / 2; }
    });
    if (scenePhase === "1A" && pel.state === "ride") {
      const d = Math.hypot(pel.x - p.x, (pel.z - p.z) * PX_PER_M);
      if (d < best) { best = d; cx = (p.x + pel.x) / 2; }
    }
    // 一张地图：镜头跟着大肥鱼，从公园门口一路跟到公园深处（1A → 1B → 2A 入口）
    const pw = WX(p.x);
    const baseCamX = clamp(pw + 0.5, CAM_X_MIN, CAM_X_MAX);
    const inPark = clamp((pw + 2.4) / 1.4, 0, 1);
    const micro = clamp(WX(cx), -1, 1) * 0.18 * inPark;
    targetCamX = baseCamX + micro;
    // 纵向视差：镜头只跟一部分 Z，剩下的由玩家在屏内走，近景/远景反向错开
    targetCamZ = (p.z - Z_MID) * CAM_Z_FOLLOW;
  }
  feel.camX += (targetCamX - feel.camX) * Math.min(1, realDt * 3.2);
  feel.camZ += (targetCamZ - feel.camZ) * Math.min(1, realDt * 3.2);
  feel.shakeT += realDt;
  const sh = feel.trauma * feel.trauma;
  const tt = feel.shakeT;
  const sx = (Math.sin(tt * 61) + Math.sin(tt * 97 + 1.3) * 0.6) * 0.032 * sh;
  const sy = (Math.sin(tt * 73 + 2.1) + Math.sin(tt * 113) * 0.6) * 0.028 * sh;
  const zoom = feel.punch;
  cam.fov = camBase.fov - zoom * 2.8;
  cam.updateProjectionMatrix();
  cam.position.set(feel.camX + sx, camBase.y + sy - zoom * 0.02, camBase.z + feel.camZ - zoom * 0.16);
  cam.lookAt(feel.camX + sx * 0.4, camBase.lookY + sy * 0.4, camBase.lookZ + feel.camZ);
}

// ---------- 输入 ----------
function press(code, down) {
  if (window.STORY_ACTIVE || cut.active || twoA.entered) return; // 开场剧情 / 1B 过场 / 2A 占位卡期间不响应战斗操作
  if (code === "ArrowLeft" || code === "a" || code === "A") keys.left = down;
  else if (code === "ArrowRight" || code === "d" || code === "D") keys.right = down;
  else if (code === "ArrowUp" || code === "w" || code === "W") keys.up = down;
  else if (code === "ArrowDown" || code === "s" || code === "S") keys.down = down;
  else if (down && (code === "j" || code === "J")) attackQueued = true;
  else if (down && (code === "k" || code === "K" || code === " ")) jumpQueued = true;
  else if (down && (code === "Shift" || code === "ShiftLeft" || code === "ShiftRight")) dodgeQueued = true;
  else if (down && (code === "l" || code === "L")) skillQueued = true;
}
window.addEventListener("keydown", function (ev) {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].indexOf(ev.key) >= 0) ev.preventDefault();
  if (ev.repeat) return;
  press(ev.key, true);
});
window.addEventListener("keyup", function (ev) { press(ev.key, false); });

// 动作按钮：手机右下角簇 / PC 横排共用
const ACT_QUEUE = {
  dodge: function () { dodgeQueued = true; },
  attack: function () { attackQueued = true; },
  jump: function () { jumpQueued = true; },
  skill: function () { skillQueued = true; }
};
document.querySelectorAll(".act-btn").forEach(function (btn) {
  const fire = ACT_QUEUE[btn.dataset.act];
  if (!fire) return;
  btn.addEventListener("pointerdown", function (ev) {
    ev.preventDefault();
    fire();
    btn.classList.add("active");
    setTimeout(function () { btn.classList.remove("active"); }, 110);
  });
});
const soundBtn = document.getElementById("soundBtn");
if (soundBtn) soundBtn.addEventListener("click", function () {
  const on = audio.toggle();
  soundBtn.textContent = "声音：" + (on ? "开" : "关");
  hideToast();
});
function hideToast() { if (toast) toast.classList.remove("show"); document.body.classList.remove("toast-on"); }
let toastTimer = 0;
function showToast(text, sec) {
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add("show");
  document.body.classList.add("toast-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toast.classList.remove("show"); document.body.classList.remove("toast-on"); }, (sec || 2.4) * 1000);
}
audio.bgm.addEventListener("playing", hideToast);
window.addEventListener("pointerdown", hideToast, { once: true });
window.addEventListener("keydown", hideToast, { once: true });

// 手机左侧摇杆（上下左右都能推）
(function bindJoystick() {
  const joy = document.getElementById("joystick");
  const knob = document.getElementById("joyKnob");
  if (!joy || !knob) return;
  let pid = null;
  function setKnob(dx, dy) { knob.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)"; }
  function update(ev) {
    const r = joy.getBoundingClientRect();
    const dx = ev.clientX - (r.left + r.width / 2);
    const dy = ev.clientY - (r.top + r.height / 2);
    const max = r.width * 0.28;
    const len = Math.hypot(dx, dy);
    const k = len > max ? max / len : 1;
    const cx = dx * k, cy = dy * k;
    setKnob(cx, cy);
    keys.left = cx < -10;
    keys.right = cx > 10;
    keys.up = cy < -10;
    keys.down = cy > 10;
  }
  function end(ev) {
    if (!ev || pid === null || ev.pointerId !== pid) return;
    pid = null;
    keys.left = false; keys.right = false; keys.up = false; keys.down = false;
    setKnob(0, 0);
  }
  joy.addEventListener("pointerdown", function (ev) {
    ev.preventDefault();
    pid = ev.pointerId;
    try { if (joy.setPointerCapture) joy.setPointerCapture(pid); } catch (e) {}
    update(ev);
  });
  joy.addEventListener("pointermove", function (ev) {
    if (pid === null || ev.pointerId !== pid) return;
    ev.preventDefault();
    update(ev);
  });
  joy.addEventListener("pointerup", end);
  joy.addEventListener("pointercancel", end);
})();

// ---------- 浮动文字与粒子（像素坐标 → 米；z 为纵深偏移） ----------
function comicAt(text, px, py, color, size, z) {
  const pr = world.project(WX(px), GROUND_Y + Math.max(0.12, (GROUND - py) * U), (z == null ? 0 : z) + 0.28);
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
function burstStars(px, py, n, z) {
  const x = WX(px), y = GROUND_Y + Math.max(0.18, (GROUND - py) * U), zz = (z == null ? 0 : z) + 0.22;
  for (let i = 0; i < n; i++) world.fx.spawnStar(x, y, zz);
}
function burstBubbles(px, py, n, z) {
  const x = WX(px), y = GROUND_Y + Math.max(0.08, (GROUND - py) * U), zz = (z == null ? 0 : z) + 0.2;
  for (let i = 0; i < n; i++) world.fx.spawnBubble(x, y, zz, 0.05);
}
function dustAt(px, n, z) {
  world.fx.spawnDebris(WX(px), 0.11, (z == null ? 0 : z) + 0.05, "dust", n || 5);
}

// ================= 战斗 =================
function damageEnemy(e, dir, strength, opts) {
  opts = opts || {};
  if (e.state !== "walk") return false;
  const perf = e.perf, style = e.style;
  const w = 1 / style.weight;
  e.hp -= 1;
  e.hitT = 0.55; e.stun = 0.95;
  e.atkWind = 0; e.atkRecover = 0; e.atkHit = false; e.atkCD = Math.max(e.atkCD || 0, 0.5);
  if (e.kind === "neutral") { e.angerT = 3.2; neutralMood(e, true); } // 中立单位挨打会反击
  e.kvx = dir * (strength === 1 ? 345 : strength === 2 ? 440 : 590) * w;
  e.kvz = (e.z >= p.z ? 1 : -1) * (strength === 1 ? 0.5 : strength === 2 ? 0.8 : 1.2) * w;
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
  if (e.kind === "boss") updateBossHud();
  const hy = GROUND - Math.max(0, e.jump) - 190;
  burstStars(e.x, hy, strength === 3 ? 12 : opts.domino ? 4 : 7, e.z);
  burstBubbles(e.x, hy + 20, strength === 3 ? 5 : 3, e.z);
  world.fx.spawnRing(WX(e.x), GROUND_Y + 0.82, e.z, strength === 3 ? 0xffe28a : 0xffffff, { scale: strength === 3 ? 1.35 : 0.92 });
  world.fx.spawnDebris(WX(e.x), 0.55, e.z + 0.05, "dust", 4);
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
  e.kvz = (e.z >= p.z ? 1 : -1) * 0.8 * w;
  e.vj = 510; e.jump = Math.max(e.jump, 6);
  e.spin = 0; e.spinV = 980 * dir * style.spin;
  e.bounces = 0; e.flash = 1.0;
  e.atkWind = 0; e.atkRecover = 0; e.atkHit = false;
  perf.sSquash.impulse(7 * style.squish);
  perf.sTilt.impulse(-dir * 4);
  st.ko++; koEl.textContent = st.ko;
  st.slowmo = Math.max(st.slowmo, FEEL.slowmoKO);
  st.hitstop = Math.max(st.hitstop, FEEL.hitstopHeavy);
  kickCamera(FEEL.shakeKO, FEEL.zoomKO);
  audio.sfx("ko");
  const words = pStyle.words.ko;
  comicAt(words[(Math.random() * words.length) | 0], e.x, GROUND - 340, "#ffb02e", 36, e.z);
  burstBubbles(e.x, GROUND - 200, 8, e.z);
  world.fx.spawnRing(WX(e.x), GROUND_Y + 0.1, e.z, 0xffd84d, { scale: 1.7, life: 0.5 });
  world.fx.spawnDebris(WX(e.x), 0.1, e.z + 0.05, "dust", 8);
  // 1B 通关：击倒 Gemini 开放 2A 入口
  if (e.kind === "boss" && !twoA.unlocked) {
    twoA.unlocked = true;
    twoA.hintCD = 0;
    gate2A.setUnlocked(true);
    updateBossHud();
    showToast("Gemini 被击倒！2A 入口已开放，继续往右走 →", 3.8);
  }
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
    if (o.floatY > 0.06) continue; // 飘在空中的打不到
    const dx = o.x - e.x;
    if (Math.abs(dx) > 54) continue;
    if (Math.abs((o.z - e.z) * PX_PER_M) > 150) continue; // 不在同一纵深撞不到
    if (dx * dir < -6) continue; // 只撞飞行方向上的
    e.dominoCD = 0.28;
    const landed = damageEnemy(o, dir, e.state === "ko" ? 2 : 1, { domino: true });
    if (landed) {
      e.kvx *= 0.86;
      st.combo += 1; st.comboTimer = 2.2; comboEl.textContent = st.combo;
      comicAt(["连撞!", "保龄球!", "骨牌!"][(Math.random() * 3) | 0], o.x, GROUND - 310, "#ff8a3d", 30, o.z);
      kickCamera(0.24, 0.18);
      audio.sfx("pop");
    }
    break;
  }
}

function doHit() {
  const strength = p.step;
  const range = strength === 3 ? 235 : 195;
  const zTol = strength === 3 ? 190 : 105; // 纵深容差（像素当量，1 米 = 220）
  const hitXs = [];
  let elevMiss = null;
  enemies.forEach(function (e) {
    if (e.state !== "walk") return;
    const dx = e.x - p.x;
    if (Math.abs(dx) > range) return;
    if (Math.abs((e.z - p.z) * PX_PER_M) > zTol) return;
    if (dx * p.face < -30 && strength !== 3) return;
    // 浮空单位：不跳起来打不到
    if (e.floatY > 0.06 && p.jump < ELEV_JUMP_MIN) {
      if (!elevMiss) elevMiss = e;
      return;
    }
    const dir = dx >= 0 ? 1 : -1;
    if (damageEnemy(e, dir, strength)) hitXs.push(e.x);
  });
  // 鹈鹕骑士
  let pelHit = false;
  if (pel.state === "ride") {
    const dxp = pel.x - p.x;
    if (Math.abs(dxp) <= range + 34 && Math.abs((pel.z - p.z) * PX_PER_M) <= zTol + 30 && !(dxp * p.face < -40 && strength !== 3)) {
      const dir = dxp !== 0 ? Math.sign(dxp) : p.face;
      if (damagePelican(dir, strength)) pelHit = true;
    }
  }
  // 顺手砸碎路边木箱
  const crates = world.fx.hitCrates(WX(p.x + p.face * 0.6), 0.46, p.face, strength, p.z, 0.62);
  if (crates > 0) {
    comicAt(["哐当!", "木屑飞溅!", "碎碎平安!"][(Math.random() * 3) | 0], p.x + p.face * 140, GROUND - 250, "#c98a4b", 28, p.z);
    kickCamera(0.22, 0.14);
    audio.sfx("pop");
  }
  const hits = hitXs.length + (pelHit ? 1 : 0);
  if (hits === 0 && elevMiss) {
    comicAt("够不着～跳起来打!", elevMiss.x, GROUND - 320, "#6f8cff", 26, elevMiss.z);
  }
  if (hits > 0) {
    const heavy = strength === 3;
    st.combo += hits;
    st.comboTimer = 2.2;
    comboEl.textContent = st.combo;
    st.hitstop = Math.max(st.hitstop, heavy ? FEEL.hitstopHeavy : FEEL.hitstopLight);
    kickCamera(heavy ? FEEL.shakeHeavy : FEEL.shakeLight, heavy ? FEEL.zoomHeavy : FEEL.zoomLight);
    if (heavy) st.slowmo = Math.max(st.slowmo, FEEL.slowmoFinisher);
    const words = heavy ? pStyle.words.heavy : pStyle.words.hit;
    const hx = hitXs.length ? (hitXs[0] + p.x) / 2 : (pel.x + p.x) / 2;
    comicAt(words[(Math.random() * words.length) | 0], hx + (Math.random() - 0.5) * 30, GROUND - 300, heavy ? "#ff8a3d" : "#ff5c7a", heavy ? 38 : 31, hitXs.length ? 0 : pel.z);
    // 连击里程碑
    const ms = Math.floor(st.combo / 5);
    if (ms > st.milestone) {
      st.milestone = ms;
      comicAt("连击 x" + st.combo + "!", p.x, GROUND - 390, "#ffd84d", 34, p.z);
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
    world.fx.spawnRing(WX(p.x + dir * 60), GROUND_Y + 0.78 + p.jump * U, p.z, 0xd7f4ff, { scale: 0.7, life: 0.24 });
  } else if (p.step === 2) {
    world.fx.spawnRing(WX(p.x + dir * 30), GROUND_Y + 0.8 + p.jump * U, p.z, 0x9fe2ff, { scale: 1.1, life: 0.3 });
  } else {
    world.fx.spawnRing(WX(p.x), GROUND_Y + 0.86 + p.jump * U, p.z, 0x7fd3ff, { scale: 1.5, life: 0.4 });
  }
  burstBubbles(p.x + dir * 70, GROUND - p.jump - 150, 2, p.z);
}

// ---------- 闪避 / 技能 / 受击 ----------
function startDodge(dir) {
  p.dodgeDir = dir; p.face = dir;
  p.dodgeT = DODGE_DUR; p.dodgeCD = DODGE_CD;
  p.atkT = 0; p.atkHit = false;
  P.sSquash.impulse(-3.4);
  P.sTilt.impulse(-dir * 4.6);
  P.sTailY.impulse(-dir * 3.4);
  P.sTailX.impulse(4.2);
  audio.sfx("jump");
  dustAt(p.x - dir * 34, 5, p.z);
  world.fx.spawnRing(WX(p.x), GROUND_Y + 0.1, p.z, 0xbfe9ff, { scale: 0.85, life: 0.26 });
  comicAt(["闪!", "溜了!", "嗖!"][(Math.random() * 3) | 0], p.x, GROUND - 330, "#7fd3ff", 28, p.z);
}

function startSkill() {
  p.skillT = SKILL_DUR; p.skillHit = false;
  p.energy = 0; p.atkT = 0; p.atkHit = false;
  P.sSquash.impulse(-4.5);
  P.sTailY.impulse(-6.0);
  P.sTailX.impulse(4.5);
  audio.sfx("slap"); audio.sfx("stun");
  world.fx.spawnRing(WX(p.x), GROUND_Y + 0.08, p.z, 0xffd84d, { scale: 1.55, life: 0.5 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    world.fx.spawnStar(WX(p.x) + Math.cos(a) * 0.8, GROUND_Y + 0.35, p.z + 0.2 + Math.sin(a) * 0.2);
  }
  kickCamera(0.24, 0.22);
  comicAt("旋风甩尾!", p.x, GROUND - 400, "#ffb02e", 34, p.z);
  updateCombatHud();
}

function doSkillHit() {
  let hits = 0, elevMiss = null;
  enemies.forEach(function (e) {
    if (e.state !== "walk") return;
    const dx = e.x - p.x;
    if (Math.abs(dx) > 300) return;
    if (Math.abs((e.z - p.z) * PX_PER_M) > 235) return;
    if (e.floatY > 0.06 && p.jump < ELEV_JUMP_MIN) {
      if (!elevMiss) elevMiss = e;
      return;
    }
    const dir = dx >= 0 ? 1 : -1;
    if (damageEnemy(e, dir, 3)) hits++;
  });
  if (hits === 0 && elevMiss) comicAt("够不着～跳起来打!", elevMiss.x, GROUND - 320, "#6f8cff", 26, elevMiss.z);
  if (pel.state === "ride" && Math.abs(pel.x - p.x) <= 330) {
    const dir = pel.x >= p.x ? 1 : -1;
    if (damagePelican(dir, 3)) hits++;
  }
  const crates = world.fx.hitCrates(WX(p.x), 1.5, 0, 3, p.z, 1.15);
  if (crates > 0) comicAt("木箱全碎!", p.x, GROUND - 265, "#c98a4b", 28, p.z);
  if (hits > 0) {
    st.combo += hits; st.comboTimer = 2.2; comboEl.textContent = st.combo;
    st.hitstop = Math.max(st.hitstop, FEEL.hitstopHeavy);
    st.slowmo = Math.max(st.slowmo, FEEL.slowmoFinisher);
    kickCamera(FEEL.shakeHeavy, FEEL.zoomHeavy);
    const ms = Math.floor(st.combo / 5);
    if (ms > st.milestone) {
      st.milestone = ms;
      comicAt("连击 x" + st.combo + "!", p.x, GROUND - 430, "#ffd84d", 34, p.z);
    }
  }
  for (let i = 0; i < 12; i++) {
    world.fx.spawnBubble(WX(p.x) + (Math.random() - 0.5) * 2.3, GROUND_Y + 0.35 + Math.random() * 0.7, p.z + 0.18 + Math.random() * 0.3, 0.055);
  }
}

// ---------- 场景 1A Boss：鹈鹕骑士 ----------
function damagePelican(dir, strength) {
  if (pel.state !== "ride") return false;
  pel.hp = Math.max(0, pel.hp - 1);
  pel.hitT = 0.5;
  const w = strength === 1 ? 1 : strength === 2 ? 1.3 : 1.7;
  pel.vj = Math.max(pel.vj, strength === 1 ? 180 : strength === 2 ? 250 : 330);
  if (pel.jump <= 0) pel.jump = 0.26;
  pel.spin = -dir * 0.3 * w;
  pel.spinV = dir * (strength === 3 ? 9 : 6);
  pel.x = PEL_START; pel.z = PEL_Z; // 固定式健身车：原地不动
  refreshPelicanHp();
  updateBossHud();
  const hy = GROUND - Math.max(0, pel.jump) - 230;
  burstStars(pel.x, hy, strength === 3 ? 12 : 7, pel.z);
  burstBubbles(pel.x, hy + 20, strength === 3 ? 6 : 4, pel.z);
  world.fx.spawnRing(WX(pel.x), GROUND_Y + 0.9, pel.z, strength === 3 ? 0xffe28a : 0xffffff, { scale: strength === 3 ? 1.45 : 1.0 });
  world.fx.spawnDebris(WX(pel.x), 0.5, pel.z + 0.05, "dust", 4);
  comicAt(["咚!", "哐当!", "啪叽!", "别晃车把!"][(Math.random() * 4) | 0], pel.x, GROUND - 340, "#ff9f2e", 32, pel.z);
  audio.sfx("hit");
  if (Math.random() < 0.45) audio.sfx("stun");
  if (pel.hp <= 0) knockPelican(dir, strength);
  return true;
}

function knockPelican(dir, strength) {
  pel.state = "ko"; pel.koT = 1.15; pel.lieDir = dir;
  pel.kvx = dir * 640; pel.kvz = 0; pel.vj = 600; pel.jump = 1;
  pel.spinV = dir * 12; pel.bounces = 0;
  st.ko++; koEl.textContent = st.ko;
  st.slowmo = Math.max(st.slowmo, FEEL.slowmoKO);
  st.hitstop = Math.max(st.hitstop, FEEL.hitstopHeavy);
  kickCamera(FEEL.shakeKO, FEEL.zoomKO);
  audio.sfx("ko");
  comicAt(["飞咯!", "KO!", "鹈鹕落地!"][(Math.random() * 3) | 0], pel.x, GROUND - 390, "#ffb02e", 38, pel.z);
  burstBubbles(pel.x, GROUND - 220, 10, pel.z);
  burstStars(pel.x, GROUND - 230, 8, pel.z);
  world.fx.spawnRing(WX(pel.x), GROUND_Y + 0.1, pel.z, 0xffd84d, { scale: 1.8, life: 0.5 });
  world.fx.spawnDebris(WX(pel.x), 0.12, pel.z + 0.05, "dust", 10);
  // 1A 通关：开放 1B 入口
  if (!oneB.unlocked) {
    oneB.unlocked = true;
    oneB.hintCD = 0;
    gate1B.setUnlocked(true);
    updateBossHud();
    showToast("鹈鹕骑士被击倒！1B 入口已开放，继续往右走 →", 3.6);
  }
}

function updatePelican(dt, realDt) {
  if (pel.hitT > 0) pel.hitT = Math.max(0, pel.hitT - dt);
  if (pel.state === "ride") {
    // 原地骑公园健身自行车：不追人、不撞人，只有受击时弹一下
    pel.x = PEL_START; pel.z = PEL_Z; pel.face = 1;
    pel.phase += dt * 2.7;
    if (pel.jump > 0 || pel.vj > 0) {
      pel.vj -= 1650 * dt; pel.jump += pel.vj * dt;
      if (pel.jump <= 0) {
        pel.jump = 0;
        if (pel.vj < -160) {
          dustAt(pel.x, 5, pel.z);
          world.fx.spawnRing(WX(pel.x), GROUND_Y + 0.07, pel.z, 0xfff1dc, { scale: 0.8, life: 0.26 });
          audio.sfx("pop");
        }
        pel.vj = 0;
      }
    }
    pel.spin += (0 - pel.spin) * Math.min(1, dt * 7); // 晃一下回正
  } else if (pel.state === "ko") {
    pel.koT -= dt;
    pel.x = clamp(pel.x + pel.kvx * dt, PLAYER_X_MIN, PLAYER_X_MAX);
    pel.kvx *= Math.max(0, 1 - 0.6 * dt);
    pel.z = clamp(pel.z + pel.kvz * dt, Z_MIN, Z_MAX);
    pel.spin += pel.spinV * dt;
    pel.spinV *= Math.max(0, 1 - 0.3 * dt);
    pel.vj -= 1600 * dt; pel.jump += pel.vj * dt;
    if (pel.x <= PLAYER_X_MIN + 1 || pel.x >= PLAYER_X_MAX - 1) {
      pel.x = clamp(pel.x, PLAYER_X_MIN, PLAYER_X_MAX);
      pel.kvx = -pel.kvx * 0.5;
    }
    if (pel.jump <= 0 && pel.vj < 0) {
      pel.jump = 0;
      const impact = Math.abs(pel.vj);
      dustAt(pel.x, 8, pel.z);
      world.fx.spawnRing(WX(pel.x), GROUND_Y + 0.09, pel.z, 0xfff1dc, { scale: 1.1, life: 0.3 });
      kickCamera(0.24, 0);
      audio.sfx("pop");
      if (impact > 230 && pel.bounces < 2) { pel.vj = impact * 0.45; pel.jump = 0.4; pel.bounces++; }
      else pel.vj = 0;
    }
    if (pel.koT <= 0 && pel.jump <= 0 && pel.vj === 0) {
      pel.state = "down"; pel.downT = 0; pel.kvx = 0; pel.kvz = 0;
      pelTag.style.display = "none";
    }
  } else if (pel.state === "down") {
    pel.downT += dt;
    if (pel.downT > 1.5) {
      pel.downT = 0;
      if (Math.random() < 0.65) {
        comicAt(["呜…", "晕…", "别骑了…", "眼冒金星…"][(Math.random() * 4) | 0], pel.x, GROUND - 300, "#ff9f2e", 24, pel.z);
        burstStars(pel.x, GROUND - 130, 3, pel.z);
      }
    }
  }
  gate1B.update(st.t, dt, oneB.unlocked);
  if (scenePhase === "1A") gate2A.update(st.t, dt, false); // 2A 在 1A 阶段保持上锁
  else gate2A.update(st.t, dt, twoA.unlocked);
}

function hurtPlayer(amount, dir) {
  p.hp = Math.max(0, p.hp - amount);
  p.hurtCD = 0.95; p.hurtT = 0.3; p.regenDelay = 4.2;
  P.sSquash.impulse(4.4);
  P.sTilt.impulse(-dir * 4.5);
  kickCamera(0.34, 0.12);
  audio.sfx("hit");
  if (hpPanel) {
    hpPanel.classList.remove("hurt");
    void hpPanel.offsetWidth;
    hpPanel.classList.add("hurt");
    setTimeout(function () { hpPanel.classList.remove("hurt"); }, 380);
  }
  comicAt(["哎呀!", "被撞到了!", "痛痛痛!"][(Math.random() * 3) | 0], p.x, GROUND - 260, "#ff6b6b", 30, p.z);
  if (p.hp <= 0) {
    p.hp = p.maxHp; p.regenDelay = 0;
    comicAt("满血复活!", p.x, GROUND - 390, "#7fd3ff", 36, p.z);
    burstBubbles(p.x, GROUND - 180, 12, p.z);
    audio.sfx("pop");
  }
  updateHpHud();
}

// ---------- 更新 ----------
function currentXBounds() {
  if (scenePhase === "1B") return [B1_X_MIN, twoA.unlocked ? PLAYER_X_MAX : GATE_2A_LOCK_PX];
  return [PLAYER_X_MIN, oneB.unlocked ? PLAYER_X_MAX : GATE_LOCK_PX];
}
// 实体阻挡：角色不能穿过敌人、鹈鹕和彼此
function playerBlockXZ() {
  const bounds = currentXBounds();
  for (let it = 0; it < 2; it++) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.state !== "walk" || e.floatY > 0.06) continue;
      const r = PLAYER_R + (e.radius || 0.27);
      let dx = WX(p.x) - WX(e.x), dz = p.z - e.z, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d < 1e-4) { dx = p.x >= e.x ? 1 : -1; dz = 0; d = 1; }
        const push = r - d;
        p.x += (dx / d) * push * PX_PER_M;
        p.z = clamp(p.z + (dz / d) * push, Z_MIN, Z_MAX);
      }
    }
    if (scenePhase === "1A" && pel.state === "ride") {
      const r = PLAYER_R + 0.52;
      let dx = WX(p.x) - WX(PEL_START), dz = p.z - PEL_Z, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d < 1e-4) { dx = p.x >= PEL_START ? 1 : -1; dz = 0; d = 1; }
        const push = r - d;
        p.x += (dx / d) * push * PX_PER_M;
        p.z = clamp(p.z + (dz / d) * push, Z_MIN, Z_MAX);
      }
    }
    p.x = clamp(p.x, bounds[0], bounds[1]);
    p.z = clamp(p.z, Z_MIN, Z_MAX);
  }
}
function enemyBlockXZ(e) {
  if (e.state !== "walk") return;
  for (let it = 0; it < 2; it++) {
    // 不穿玩家
    const pr = (e.radius || 0.27) + PLAYER_R;
    let dx = WX(e.x) - WX(p.x), dz = e.z - p.z, d = Math.hypot(dx, dz);
    if (d < pr) {
      if (d < 1e-4) { dx = e.x >= p.x ? 1 : -1; dz = 0; d = 1; }
      const push = pr - d;
      e.x += (dx / d) * push * PX_PER_M;
      e.z = clamp(e.z + (dz / d) * push, Z_MIN, Z_MAX);
    }
    // 不穿其他敌人
    for (let j = 0; j < enemies.length; j++) {
      const o = enemies[j];
      if (o === e || o.state !== "walk" || o.floatY > 0.06) continue;
      const r = (e.radius || 0.27) + (o.radius || 0.27);
      dx = WX(e.x) - WX(o.x); dz = e.z - o.z; d = Math.hypot(dx, dz);
      if (d < r) {
        if (d < 1e-4) { dx = e.id < o.id ? -1 : 1; dz = 0; d = 1; }
        const push = r - d;
        e.x += (dx / d) * push * PX_PER_M;
        e.z = clamp(e.z + (dz / d) * push, Z_MIN, Z_MAX);
      }
    }
    // 不穿鹈鹕
    if (scenePhase === "1A" && pel.state === "ride") {
      const r = (e.radius || 0.27) + 0.52;
      dx = WX(e.x) - WX(PEL_START); dz = e.z - PEL_Z; d = Math.hypot(dx, dz);
      if (d < r) {
        if (d < 1e-4) { dx = e.x >= PEL_START ? 1 : -1; dz = 0; d = 1; }
        const push = r - d;
        e.x += (dx / d) * push * PX_PER_M;
        e.z = clamp(e.z + (dz / d) * push, Z_MIN, Z_MAX);
      }
    }
    e.x = clamp(e.x, CAST_X_MIN, CAST_X_MAX);
    e.z = clamp(e.z, Z_MIN, Z_MAX);
  }
}
function updatePlayer(dt) {
  let moveX = 0, moveZ = 0, wantAttack = attackQueued, wantJump = jumpQueued, wantDodge = dodgeQueued, wantSkill = skillQueued;
  attackQueued = false; jumpQueued = false; dodgeQueued = false; skillQueued = false;
  let target = null, best = 1e9;
  enemies.forEach(function (e) {
    if (e.state !== "walk") return;
    if ((e.kind === "neutral" || e.kind === "float") && e.angerT <= 0) return;
    const d = Math.hypot(e.x - p.x, (e.z - p.z) * PX_PER_M);
    if (d < best) { best = d; target = e; }
  });
  if (scenePhase === "1A" && pel.state === "ride") {
    const d = Math.hypot(pel.x - p.x, (pel.z - p.z) * PX_PER_M);
    if (d < best) { best = d; target = pel; }
  }

  // 计时器 / 能量回复 / 脱战回血
  if (p.dodgeCD > 0) p.dodgeCD = Math.max(0, p.dodgeCD - dt);
  if (p.hurtCD > 0) p.hurtCD = Math.max(0, p.hurtCD - dt);
  if (p.hurtT > 0) p.hurtT = Math.max(0, p.hurtT - dt);
  if (p.regenDelay > 0) p.regenDelay -= dt;
  else if (p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + 4.0 * dt);
    updateHpHud();
  }
  if (p.energy < 100) p.energy = Math.min(100, p.energy + (100 / SKILL_CD) * dt);

  if (keys.left) moveX -= 1;
  if (keys.right) moveX += 1;
  if (keys.up) moveZ -= 1;
  if (keys.down) moveZ += 1;
  if (moveX !== 0) p.face = moveX;
  else if (target) p.face = target.x >= p.x ? 1 : -1;

  // 闪避 / 技能起手（Shift / L）
  if (wantSkill && p.skillT <= 0 && p.dodgeT <= 0 && p.energy >= 100 && p.onGround) startSkill();
  if (wantDodge && p.dodgeCD <= 0 && p.dodgeT <= 0 && p.skillT <= 0 && p.onGround) startDodge(moveX !== 0 ? moveX : p.face);

  p.moving = (moveX !== 0 || moveZ !== 0) && p.atkT <= 0 && p.dodgeT <= 0 && p.skillT <= 0;
  const bounds = currentXBounds();
  const xMin = bounds[0], xMax = bounds[1];
  // 位移：闪避冲刺 > 技能定身 > 普通行走（左右 + 上下纵深）
  if (p.dodgeT > 0) {
    const dk = p.dodgeT / DODGE_DUR;
    const sp = 760 * (0.4 + 0.6 * dk);
    p.x = clamp(p.x + p.dodgeDir * sp * dt, xMin, xMax);
    p.dodgeT = Math.max(0, p.dodgeT - dt);
  } else if (p.skillT > 0) {
    p.skillT -= dt;
    if (!p.skillHit && p.skillT <= 0.4) { p.skillHit = true; doSkillHit(); }
    if (p.skillT <= 0) p.skillT = 0;
  } else if (p.atkT <= 0) {
    if (moveX !== 0) p.x = clamp(p.x + moveX * 310 * dt, xMin, xMax);
    if (moveZ !== 0) p.z = clamp(p.z + moveZ * Z_MOVE_PX * dt * U, Z_MIN, Z_MAX);
  }
  playerBlockXZ();
  // 撞到未开放的 1B 栏杆：提示先打倒鹈鹕；1B 里撞到 2A 栏杆：提示先击倒 Gemini
  if (oneB.hintCD > 0) oneB.hintCD = Math.max(0, oneB.hintCD - dt);
  if (scenePhase === "1A" && !oneB.unlocked && moveX > 0 && p.x >= xMax - 2 && p.atkT <= 0 && p.dodgeT <= 0 && oneB.hintCD <= 0) {
    oneB.hintCD = 1.8;
    comicAt("先打倒鹈鹕骑士!", p.x, GROUND - 330, "#ffb02e", 26, p.z);
  }
  if (twoA.hintCD > 0) twoA.hintCD = Math.max(0, twoA.hintCD - dt);
  if (scenePhase === "1B" && !twoA.unlocked && moveX > 0 && p.x >= xMax - 2 && p.atkT <= 0 && p.dodgeT <= 0 && twoA.hintCD <= 0) {
    twoA.hintCD = 1.8;
    comicAt("先击倒 Gemini!", p.x, GROUND - 330, "#ffb02e", 26, p.z);
  }
  // 走进 1B / 2A 入口
  if (scenePhase === "1A" && oneB.unlocked && !oneB.entered && p.x >= ENTER_1B_PX) { enter1B(); return; }
  if (scenePhase === "1B" && twoA.unlocked && !twoA.entered && p.x >= ENTER_2A_PX) { enter2A(); return; }

  if (wantJump && p.onGround && p.atkT <= 0 && p.dodgeT <= 0 && p.skillT <= 0) {
    p.onGround = false; p.vj = 610; p.jump = 2;
    P.sSquash.impulse(-4.2);
    P.sTilt.impulse(-p.face * 1.2);
    P.sTailX.impulse(-5);
    audio.sfx("jump");
    dustAt(p.x, 4, p.z);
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
      world.fx.spawnRing(WX(p.x), 0.085, p.z, 0xfff1dc, { scale: 0.8, life: 0.3 });
      dustAt(p.x, 6, p.z);
    }
  }
  if (wantAttack && p.atkT <= 0 && p.dodgeT <= 0 && p.skillT <= 0) startAttack();
  if (p.atkT > 0) {
    p.atkT -= dt;
    if (!p.atkHit && ATK_DUR - p.atkT >= 0.1) { p.atkHit = true; doHit(); }
    if (p.atkT <= 0) p.atkT = 0;
  }
  if (p.stepTimer > 0) { p.stepTimer -= dt; if (p.stepTimer <= 0) p.step = 0; }
  if (st.comboTimer > 0) { st.comboTimer -= dt; if (st.comboTimer <= 0) { st.combo = 0; comboEl.textContent = 0; st.milestone = 0; } }
  updateCombatHud();
}

// 2A 占位通关卡
function enter2A() {
  if (twoA.entered) return;
  twoA.entered = true;
  keys.left = keys.right = keys.up = keys.down = false;
  attackQueued = jumpQueued = dodgeQueued = skillQueued = false;
  const banner = document.getElementById("sceneBanner");
  if (banner) {
    const k = banner.querySelector(".scene-kicker");
    const tt = banner.querySelector(".scene-title");
    const dd = banner.querySelector(".scene-desc");
    const bt = document.getElementById("bannerReplay");
    if (k) k.textContent = "场景 1B · 通关";
    if (tt) tt.textContent = "进入 2A";
    if (dd) dd.innerHTML = "Gemini 已被击倒，2A 入口开放！<br>下一幕：马路（即将制作）";
    if (bt) bt.textContent = "重玩关卡 1";
    banner.hidden = false;
  }
  updateBossHud();
  updateCombatHud();
  audio.sfx("pop");
}

function resetEnemyTransforms(e) {
  e.jump = 0; e.vj = 0; e.kvx = 0; e.kvz = 0; e.spin = 0; e.spinV = 600; e.bounces = 0;
  e.flash = 0; e.koT = 0; e.popT = 0; e.hitT = 0; e.stun = 0; e.walkPhase = 0;
  e.angerT = 0; e.atkWind = 0; e.atkRecover = 0; e.atkHit = false; e.atkCD = 1.0;
  const perf = e.perf;
  perf.sSquash.reset(0); perf.sTilt.reset(0);
  perf.sTailY.reset(0); perf.sTailX.reset(0); perf.sHair.reset(0);
  perf.sTwinL.reset(0); perf.sTwinR.reset(0);
  perf.ghosts.clear(); perf.flash.hide();
}
function neutralMood(e, angry) {
  if (e.kind !== "neutral" || !e.subEl) return;
  if (e.id === 1) {
    e.subEl.textContent = angry ? "被惹毛了! 反击!" : "流口水…";
    e.subEl.style.color = angry ? "#e85555" : "#b07a35";
  } else {
    e.subEl.textContent = angry ? "被吵醒了! 反击!" : "zzz 睡觉中";
    e.subEl.style.color = angry ? "#e85555" : "#6b78b8";
  }
}
function neutralAmbient(e, dt) {
  if (!e || e.state !== "walk") return;
  e.moodT -= dt;
  if (e.moodT > 0) return;
  e.moodT = 0.85 + Math.random() * 0.65;
  if (e.angerT > 0) return;
  if (e.id === 1) {
    // 豆包流口水：嘴边冒小水泡
    const mx = WX(e.x) + (e.face > 0 ? 0.18 : -0.18);
    world.fx.spawnBubble(mx, GROUND_Y + 0.88, e.z + 0.15, 0.032);
    if (Math.random() < 0.5) world.fx.spawnBubble(mx, GROUND_Y + 0.78, e.z + 0.16, 0.024);
  } else if (e.id === 2) {
    comicAt("z z Z", e.x, GROUND - 360, "#9aa8ff", 22, e.z);
  }
}
function startEnemyAttack(e, wind, recover, type) {
  e.atkWind = wind; e.atkMax = wind; e.atkHit = false;
  e.atkRecover = 0; e.atkRecoverMax = recover; e.atkType = type;
  e.atkCD = e.kind === "boss" ? 1.55 : 1.1;
}
function enemyStrike(e, dmg, rangePx, zTolM) {
  const dx = p.x - e.x;
  let hit = false;
  if (Math.abs(dx) <= rangePx && Math.abs(p.z - e.z) <= zTolM && p.hurtCD <= 0) {
    if (p.dodgeT > 0 || p.skillT > 0 || p.jump > 0) {
      comicAt("闪开了!", p.x, GROUND - 330, "#7fd3ff", 26, p.z);
    } else {
      const dir = dx >= 0 ? 1 : -1;
      hurtPlayer(dmg, dir);
      hit = true;
    }
  }
  world.fx.spawnRing(WX(e.x) + e.face * 0.36, GROUND_Y + 0.72, e.z, e.kind === "boss" ? 0xff7ac8 : 0xffd84d, { scale: e.kind === "boss" ? 1.15 : 0.75, life: 0.24 });
  if (hit) {
    comicAt(e.kind === "boss" ? ["吃拳!", "砰!"][(Math.random() * 2) | 0] : ["啪!", "哼!"][(Math.random() * 2) | 0], e.x + e.face * 90, GROUND - 320, e.kind === "boss" ? "#ff4fa3" : "#ffb02e", e.kind === "boss" ? 30 : 24, e.z);
  } else {
    audio.sfx("slap");
    comicAt("呼!", e.x + e.face * 80, GROUND - 300, e.kind === "boss" ? "#ff8ad4" : "#ffd84d", 24, e.z);
  }
}

// 走进已开放的 1B 入口：切到 1B 过场（Gemini 揍飞轮椅 Ernie → 还想揍豆包/GLM → 开打）
function enter1B() {
  if (oneB.entered) return;
  oneB.entered = true;
  scenePhase = "1B";
  keys.left = keys.right = keys.up = keys.down = false;
  attackQueued = jumpQueued = dodgeQueued = skillQueued = false;
  p.atkT = 0; p.atkHit = false; p.dodgeT = 0; p.skillT = 0; p.jump = 0; p.vj = 0; p.onGround = true; p.moving = false;
  p.x = PX_WX(5.78); p.z = Z_MID; p.face = 1;
  P.sSquash.reset(0); P.sTilt.reset(0);
  pelTag.style.display = "none";
  // Gemini / 豆包 / GLM 就位
  gem.x = PX_WX(7.75); gem.z = 0.42; gem.face = 1; gem.hp = gem.maxHp; gem.state = "cut";
  doubao.x = doubao.homeX; doubao.z = doubao.homeZ; doubao.face = -1; doubao.hp = doubao.maxHp; doubao.state = "walk";
  glm.x = glm.homeX; glm.z = glm.homeZ; glm.face = -1; glm.hp = glm.maxHp; glm.state = "walk";
  hydrogen.x = hydrogen.homeX; hydrogen.z = hydrogen.homeZ; hydrogen.face = -1; hydrogen.hp = hydrogen.maxHp; hydrogen.state = "walk";
  hydrogen.floatY = hydrogen.hoverBase;
  enemies.forEach(function (e) {
    resetEnemyTransforms(e);
    e.ch.root.visible = true; e.tag.style.display = "none";
    refreshHp(e);
    if (e.kind === "neutral") neutralMood(e, false);
  });
  // Ernie + 轮椅过场
  cut.active = true; cut.t = 0; cut.hit = false; cut.camX = 8.35;
  cut.ernieX = 8.58; cut.ernieZ = 0.36; cut.ernieY = 0; cut.vx = 0; cut.vy = 0; cut.spin = 0; cut.ang = 0; cut.hidden = false;
  cut.toast1 = false; cut.toast2 = false; cut.walkComic = false; cut.flyComic = false;
  ernieSeat.group.visible = true;
  ernieCh.root.visible = true;
  ernieSeat.group.position.set(cut.ernieX, GROUND_Y, cut.ernieZ);
  ernieSeat.group.rotation.set(0, 0, 0);
  ernieCh.setFace("open");
  updateBossHud(); // 过场期间隐藏 Boss 血条
  updateCombatHud();
  showToast("公园深处，Gemini 正在欺负人……", 1.4);
}

function finish1BCutscene() {
  cut.active = false;
  ernieSeat.group.visible = false; cut.hidden = true;
  gem.state = "walk"; gem.face = -1; gem.atkCD = 1.6; gem.walkPhase = 0;
  enemies.forEach(function (e) { e.tag.style.display = ""; e.ch.root.visible = true; });
  updateBossHud();
  showToast("Gemini 揍飞了 Ernie，还想去揍豆包和 GLM！击倒 Gemini 阻止他 →", 4.4);
  audio.sfx("stun");
}

function update1BCutscene(dt) {
  cut.t += dt;
  const t = cut.t;
  // Gemini 走位：原地蓄力 → 出拳 → 迈步走向豆包/GLM → 回头发现玩家
  if (t < 1.5) {
    gem.x = PX_WX(7.75); gem.z = 0.42; gem.face = 1; gem.walkPhase = 0;
  } else if (t < 2.55) {
    const k = clamp((t - 1.5) / 1.05, 0, 1);
    gem.x = PX_WX(7.75 + k * 0.95); gem.z = 0.42 + Math.sin(k * Math.PI) * 0.04; gem.face = 1;
    gem.walkPhase = t * 10.5;
  } else {
    gem.face = -1; gem.walkPhase = 0;
  }
  // 出拳命中：Ernie 连轮椅一起飞走
  if (!cut.hit && t >= 1.0) {
    cut.hit = true;
    cut.vx = 4.8; cut.vy = 4.3; cut.spin = -7.5; cut.ang = 0;
    const ix = 8.2, iy = GROUND_Y + 0.86, iz = 0.39;
    for (let i = 0; i < 14; i++) {
      world.fx.spawnStar(ix + (Math.random() - 0.5) * 0.2, iy + Math.random() * 0.36, iz + 0.04, { color: i % 2 ? "yellow" : "pink", speed: 1.5, up: 0.72, life: 0.5 });
    }
    world.fx.spawnRing(ix, GROUND_Y + 0.78, iz, 0xffd84d, { scale: 1.5, life: 0.42 });
    world.fx.spawnDebris(WX(PX_WX(8.0)), GROUND_Y + 0.34, iz, "dust", 8);
    burstBubbles(PX_WX(8.15), GROUND - 250, 6, iz);
    kickCamera(0.72, 0.42);
    st.hitstop = Math.max(st.hitstop, 0.12);
    audio.sfx("hit"); audio.sfx("ko");
    comicAt("咚!!", PX_WX(8.15), GROUND - 330, "#ff8a3d", 40, iz);
  }
  if (cut.hit && !cut.flyComic && t >= 1.1) {
    cut.flyComic = true;
    comicAt("飞咯!", PX_WX(8.95), GROUND - 330, "#ffb02e", 34, 0.5);
    if (!cut.toast1) { cut.toast1 = true; showToast("Gemini 把坐轮椅的 Ernie 揍飞了！", 1.7); }
  }
  if (cut.hit && t >= 1.55 && !cut.walkComic) {
    cut.walkComic = true;
    comicAt("接下来轮到你们了!", gem.x, GROUND - 300, "#ff4fa3", 28, gem.z);
    audio.sfx("stun");
  }
  // Ernie 飞行
  if (cut.hit) {
    if (!cut.hidden) {
      cut.ernieX += cut.vx * dt;
      cut.ernieY += cut.vy * dt;
      cut.vy -= 5.4 * dt;
      cut.ang += cut.spin * dt;
      ernieSeat.group.position.set(cut.ernieX, GROUND_Y + Math.max(-0.6, cut.ernieY), cut.ernieZ);
      ernieSeat.group.rotation.z = cut.ang;
      ernieSeat.group.rotation.y = Math.sin(cut.ang * 0.5) * 0.35;
      if (cut.ernieX > 15 || cut.ernieY < -1.5) {
        cut.hidden = true; ernieSeat.group.visible = false;
      }
    }
  }
  gem.ch.root.visible = true;
  geminiCutPose();
  doubao.state = "walk"; glm.state = "walk";
  enemyPose(doubao, dt);
  enemyPose(glm, dt);
  updateFloatUnit(hydrogen, dt);
  enemyPose(hydrogen, dt);
  ernieCutPose();
  neutralAmbient(doubao, dt);
  neutralAmbient(glm, dt);
  if (t >= 3.15) finish1BCutscene();
}

function geminiCutPose() {
  const pose = makePose();
  const t = cut.t;
  let face = "open", tilt = 0, rigY = 0;
  let torsoX = 0, torsoY = 0, armA = 0.05, armB = 0.05, foreA = -0.3, foreB = -0.3, armAz = -0.14, armBz = 0.14;
  let legA = 0, legB = 0, shinA = 0, shinB = 0;
  let yaw = yawFor(gem.face);
  if (t < 0.55) {
    // 抱臂等待，晃两下
    tilt = Math.sin(st.t * 2.4) * 0.02;
    armA = 0.3; armB = 0.3; foreA = -1.1; foreB = -1.1; armAz = -0.45; armBz = 0.45;
    face = "open";
  } else if (t < 1.0) {
    // 蓄力拉拳
    const k = clamp((t - 0.55) / 0.45, 0, 1), e = k * k * (3 - 2 * k);
    torsoY = 0.55 * e; torsoX = -0.18 * e; tilt = -0.12 * e;
    armB = 0.05 + 1.15 * e; foreB = -0.3 - 0.85 * e; armBz = 0.14 + 0.3 * e;
    armA = 0.05 - 0.45 * e; foreA = -0.3 - 0.25 * e;
    face = "tight"; yaw = yawFor(1);
  } else if (t < 1.42) {
    // 直拳挥出
    const k = clamp((t - 1.0) / 0.12, 0, 1), e = 1 - (1 - k) * (1 - k);
    torsoY = 0.55 - 1.15 * e; torsoX = -0.18 + 0.42 * e; tilt = -0.12 + 0.22 * e;
    armB = 1.2 - 2.9 * e; foreB = -1.15 + 1.05 * e; armBz = 0.44 + 0.35 * e;
    armA = -0.4 + 0.75 * e; foreA = -0.55 + 0.25 * e;
    rigY = 0.05 * e; face = "fierce";
  } else if (t < 2.55) {
    // 迈步走向豆包/GLM，抬拳
    const sw = Math.sin((t - 1.42) * 11);
    rigY = -Math.abs(sw) * 0.036; tilt = sw * 0.06; torsoX = 0.08;
    armA = 0.4 * sw; armB = 0.55 + 0.25 * sw; foreA = -0.4; foreB = -0.55;
    legA = -0.55 * sw; legB = 0.55 * sw;
    shinA = 0.3 + Math.max(0, sw) * 0.5; shinB = 0.3 + Math.max(0, -sw) * 0.5;
    face = "tight";
    const k2 = clamp((t - 2.1) / 0.35, 0, 1), e2 = k2 * k2 * (3 - 2 * k2);
    armB += 0.85 * e2; foreB = -0.55 - 0.7 * e2; torsoY = 0.35 * e2; armA = 0.4 * sw - 0.3 * e2;
  } else {
    // 察觉玩家，回头
    tilt = Math.sin(st.t * 8) * 0.03;
    armA = 0.05; armB = 0.2 + Math.sin(st.t * 8) * 0.06; foreA = -0.35; foreB = -0.45;
    face = "fierce"; yaw = yawFor(-1);
  }
  pose.px = WX(gem.x); pose.py = GROUND_Y; pose.pz = gem.z;
  pose.yaw = yaw; pose.tiltZ = tilt; pose.rigY = rigY; pose.face = face;
  pose.torso = [torsoX, torsoY, 0];
  pose.armA = [armA, 0, armAz]; pose.armB = [armB, 0, armBz];
  pose.forearmA = [foreA, 0, 0]; pose.forearmB = [foreB, 0, 0];
  pose.footA = [legA, 0, 0]; pose.footB = [legB, 0, 0];
  pose.shinA = [shinA, 0, 0]; pose.shinB = [shinB, 0, 0];
  pose.head = [0, Math.sin(st.t * 1.7) * 0.06, 0];
  applyPose(gem.ch, pose);
}
function ernieCutPose() {
  const pose = makePose();
  const t = cut.t;
  const hit = t >= 1.0;
  pose.px = 0.0; pose.py = 0.3; pose.pz = 0;
  pose.yaw = yawFor(hit ? 1 : -1);
  pose.face = hit ? "tight" : "open";
  if (hit) {
    pose.tiltZ = Math.sin(t * 28) * 0.22;
    pose.armA = [-2.1 + Math.sin(t * 26) * 0.5, 0, -0.5];
    pose.armB = [-2.3 - Math.sin(t * 26) * 0.4, 0, 0.5];
    pose.forearmA = [-0.5, 0, 0]; pose.forearmB = [-0.5, 0, 0];
    pose.footA = [-0.55, 0, 0]; pose.footB = [0.5, 0, 0];
    pose.shinA = [0.65, 0, 0]; pose.shinB = [0.45, 0, 0];
    pose.head = [0, Math.sin(t * 20) * 0.15, 0];
  } else {
    pose.tiltZ = Math.sin(t * 22) * 0.025;
    pose.torso = [0.05, Math.sin(t * 3) * 0.05, 0];
    pose.armA = [0.2, 0, -0.2]; pose.armB = [0.25, 0, 0.2];
    pose.forearmA = [-0.5, 0, 0]; pose.forearmB = [-0.5, 0, 0];
    pose.head = [0, Math.sin(t * 4) * 0.1, 0];
  }
  applyPose(ernieCh, pose);
}

// Hydrogen：被气球拖着在空中轻飘飘地晃，挨打后轻飘飘滑走再被气球拖回原位
function updateFloatUnit(e, dt) {
  if (e.state !== "walk") return;
  if (e.hitT > 0) {
    e.x += e.kvx * dt;
    e.kvx *= Math.max(0, 1 - 3.4 * dt);
    e.z = clamp(e.z + e.kvz * dt, Z_MIN, Z_MAX);
    e.kvz *= Math.max(0, 1 - 3.4 * dt);
    e.x = clamp(e.x, CAST_X_MIN, CAST_X_MAX);
  } else {
    const tx = e.homeX + Math.sin(st.t * 0.85 + 1.2) * 0.16 * PX_PER_M;
    const tz = e.homeZ + Math.sin(st.t * 0.62) * 0.06;
    const k = Math.min(1, dt * 1.6);
    e.x += (tx - e.x) * k;
    e.z += (tz - e.z) * k;
    e.face = -1;
  }
  e.floatY = e.hoverBase + Math.sin(st.t * 1.9 + e.id) * 0.05 + Math.sin(st.t * 0.7) * 0.02;
}

function updateEnemies(dt, realDt) {
  enemies.forEach(function (e) {
    const perf = e.perf, style = e.style;
    if (e.state === "wait") return;
    if (e.dominoCD > 0) e.dominoCD = Math.max(0, e.dominoCD - realDt);
    if (e.flash > 0) e.flash = Math.max(0, e.flash - realDt * 4.6);
    if (e.popT > 0) e.popT = Math.max(0, e.popT - dt);
    if (e.atkCD > 0) e.atkCD = Math.max(0, e.atkCD - dt);
    if (e.angerT > 0) {
      e.angerT = Math.max(0, e.angerT - dt);
      if (e.angerT <= 0 && e.kind === "neutral" && e.state === "walk") neutralMood(e, false);
    }

    if (e.state === "walk") {
      if (e.hitT > 0) e.hitT = Math.max(0, e.hitT - dt);
      if (e.stun > 0) e.stun = Math.max(0, e.stun - dt);
      if (e.jump > 0 || e.vj > 0) {
        e.vj -= 1650 * dt; e.jump += e.vj * dt;
        if (e.jump <= 0) {
          e.jump = 0;
          if (e.vj < -260) { perf.sSquash.impulse(3.2 * style.squish); dustAt(e.x, 4, e.z); }
          e.vj = 0;
        }
      }
      if (e.kind === "float") {
        updateFloatUnit(e, dt);
      } else if (e.hitT > 0) {
        e.x += e.kvx * dt;
        e.kvx *= Math.max(0, 1 - 4.2 * dt);
        e.z = clamp(e.z + e.kvz * dt, Z_MIN, Z_MAX);
        e.kvz *= Math.max(0, 1 - 4.2 * dt);
        tryDomino(e);
      } else if (e.stun <= 0) {
        if (e.kind === "boss") {
          // Gemini：追到近身 → 蓄力直拳（不靠碰撞伤害）
          const dx = p.x - e.x, dz = p.z - e.z;
          if (e.atkRecover > 0) {
            e.atkRecover = Math.max(0, e.atkRecover - dt);
            e.walkPhase = 0;
          } else if (e.atkWind > 0) {
            e.atkWind = Math.max(0, e.atkWind - dt);
            e.walkPhase = 0;
            if (e.atkWind <= 0 && !e.atkHit) {
              e.atkHit = true;
              e.atkRecover = e.atkRecoverMax || 0.34;
              enemyStrike(e, 9, 245, 0.52);
            }
          } else {
            e.face = dx >= 0 ? 1 : -1;
            if (e.atkCD <= 0 && Math.abs(dx) <= 240 && Math.abs(dz) <= 0.5) {
              startEnemyAttack(e, 0.36, 0.34, "punch");
              audio.sfx("stun");
              world.fx.spawnRing(WX(e.x), GROUND_Y + 0.1, e.z, 0xff7ac8, { scale: 1.05, life: 0.3 });
              comicAt("哼!", e.x, GROUND - 360, "#ff4fa3", 30, e.z);
            } else {
              const sp = e.cfg.speed;
              if (Math.abs(dx) > 168) { e.x += e.face * sp * dt; e.walkPhase += dt * 8.2 * style.energy; }
              else e.walkPhase = 0;
              if (Math.abs(dz) > 0.05) e.z = clamp(e.z + clamp(dz * 4, -1, 1) * (sp * 0.8 * U) * dt, Z_MIN, Z_MAX);
            }
          }
        } else if (e.angerT > 0) {
          // 中立单位挨打后反击
          const dx = p.x - e.x, dz = p.z - e.z;
          e.face = dx >= 0 ? 1 : -1;
          if (e.atkRecover > 0) {
            e.atkRecover = Math.max(0, e.atkRecover - dt);
            e.walkPhase = 0;
          } else if (e.atkWind > 0) {
            e.atkWind = Math.max(0, e.atkWind - dt);
            e.walkPhase = 0;
            if (e.atkWind <= 0 && !e.atkHit) {
              e.atkHit = true;
              e.atkRecover = e.atkRecoverMax || 0.26;
              enemyStrike(e, 5, 172, 0.42);
            }
          } else if (e.atkCD <= 0 && Math.abs(dx) <= 170 && Math.abs(dz) <= 0.42) {
            startEnemyAttack(e, 0.24, 0.26, "slap");
            world.fx.spawnRing(WX(e.x), GROUND_Y + 0.1, e.z, 0xffd84d, { scale: 0.75, life: 0.22 });
            comicAt(e.id === 1 ? "别打我!" : "吵醒我!", e.x, GROUND - 330, "#ffb02e", 24, e.z);
          } else {
            const sp = e.cfg.speed;
            if (Math.abs(dx) > 128) { e.x += e.face * sp * dt; e.walkPhase += dt * 8.2 * style.energy; }
            else e.walkPhase = 0;
            if (Math.abs(dz) > 0.04) e.z = clamp(e.z + clamp(dz * 4, -1, 1) * (sp * 0.8 * U) * dt, Z_MIN, Z_MAX);
          }
        } else {
          // 中立单位平时待机：被击退后慢慢回到原位
          const dx = e.homeX - e.x, dz = e.homeZ - e.z;
          if (Math.hypot(dx * U, dz) > 0.06) {
            e.face = dx >= 0 ? 1 : -1;
            const sp = e.cfg.speed * 0.8;
            e.x += e.face * sp * dt;
            e.z = clamp(e.z + clamp(dz * 4, -1, 1) * (sp * 0.8 * U) * dt, Z_MIN, Z_MAX);
            e.walkPhase += dt * 8.2 * style.energy;
          } else {
            e.x = e.homeX; e.z = e.homeZ; e.face = -1; e.walkPhase = 0;
            e.atkWind = 0; e.atkRecover = 0; e.atkHit = false;
          }
        }
      }
      if (e.kind !== "float") enemyBlockXZ(e);
      if (e.kind === "neutral") neutralAmbient(e, dt);
    } else if (e.state === "ko") {
      e.koT -= dt;
      e.x += e.kvx * dt;
      e.kvx *= Math.max(0, 1 - 0.55 * dt);
      e.z += e.kvz * dt;
      e.kvz *= Math.max(0, 1 - 0.55 * dt);
      if (e.z < Z_MIN) { e.z = Z_MIN; if (e.kvz < -0.2) e.kvz = -e.kvz * 0.55; }
      if (e.z > Z_MAX) { e.z = Z_MAX; if (e.kvz > 0.2) e.kvz = -e.kvz * 0.55; }
      e.vj -= 1500 * dt; e.jump += e.vj * dt;
      e.spin = (e.spin || 0) + (e.spinV || 600) * dt;
      // 撞到左右边缘会弹回来
      if (e.x < CAST_X_MIN) { e.x = CAST_X_MIN; if (e.kvx < -60) { e.kvx = -e.kvx * 0.55; kickCamera(0.2, 0); burstStars(e.x, GROUND - 200, 4, e.z); } }
      if (e.x > CAST_X_MAX) { e.x = CAST_X_MAX; if (e.kvx > 60) { e.kvx = -e.kvx * 0.55; kickCamera(0.2, 0); burstStars(e.x, GROUND - 200, 4, e.z); } }
      // 落地：砸出烟尘并弹一下
      if (e.jump <= 0 && e.vj < 0) {
        e.jump = 0;
        const impact = Math.abs(e.vj);
        perf.sSquash.impulse((3.4 + impact * 0.012) * style.squish);
        dustAt(e.x, 6, e.z);
        world.fx.spawnRing(WX(e.x), 0.09, e.z, 0xfff1dc, { scale: 0.9, life: 0.28 });
        kickCamera(0.12 + impact * 0.0003, 0);
        if (Math.random() < 0.5) audio.sfx("pop");
        if (impact > 240 && e.bounces < 2) { e.vj = impact * 0.48; e.jump = 1; e.bounces++; }
        else e.vj = 0;
      }
      tryDomino(e);
      if (e.koT <= 0) {
        e.state = "dead";
        e.respawn = e.kind === "boss" ? Infinity : 4.5;
        e.ch.root.visible = false; e.tag.style.display = "none";
        if (e.kind === "float") hydrogenBalloon.group.visible = false;
        perf.ghosts.clear(); perf.flash.hide();
        burstBubbles(e.x, GROUND - 80, 10, e.z);
        burstStars(e.x, GROUND - 180, 6, e.z);
      }
    } else if (e.state === "dead") {
      if (!isFinite(e.respawn)) return;
      e.respawn -= dt;
      if (e.respawn <= 0) {
        e.state = "walk";
        e.x = e.homeX; e.z = e.homeZ; e.face = -1;
        resetEnemyTransforms(e);
        e.hp = e.maxHp; e.popT = 0.26;
        if (e.kind === "float") e.floatY = e.hoverBase;
        e.ch.root.visible = true; e.tag.style.display = "";
        refreshHp(e);
        neutralMood(e, false);
        audio.sfx("spawn");
        burstBubbles(e.x, GROUND - 110, 7, e.z);
        burstStars(e.x, GROUND - 170, 5, e.z);
        dustAt(e.x, 5, e.z);
        comicAt(e.kind === "float" ? "气球又把我拖回来啦…" : e.id === 1 ? "豆包又回来了…" : "GLM 又睡着了…", e.x, GROUND - 360, "#7fd3ff", 26, e.z);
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

  if (p.moving && p.onGround && p.atkT <= 0 && p.dodgeT <= 0 && p.skillT <= 0) {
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
  } else if (p.onGround && p.atkT <= 0 && p.dodgeT <= 0 && p.skillT <= 0) {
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
  if (p.dodgeT > 0) {
    // 闪避：贴地前冲的残影
    const dk = 1 - p.dodgeT / DODGE_DUR;
    sx *= 1.1; sy *= 0.84;
    rigY += -0.03;
    tiltTarget = p.dodgeDir * (0.24 - dk * 0.1);
    torsoX = 0.32; torsoY = -p.dodgeDir * 0.18;
    armA = -0.7; armB = -1.25; armAz = -0.42; armBz = 0.42;
    foreA = -0.25; foreB = -0.2;
    legA = -0.78; legB = 0.58; shinA = 0.28; shinB = 0.45;
    tailWag = -p.dodgeDir * 0.85; tailLift = 0.42;
    hairT = 0.52; face = "tight"; ghost = true;
    headX = 0.1;
  }
  if (p.skillT > 0) {
    // 技能：旋风甩尾
    const sk = 1 - p.skillT / SKILL_DUR;
    yaw = yawFor(p.face) + p.face * TAU * 1.5 * sk;
    const pulse = Math.sin(sk * Math.PI);
    sx *= 1 + pulse * 0.08; sy *= 1 + pulse * 0.12;
    rigY += pulse * 0.075;
    tiltTarget = Math.sin(sk * Math.PI * 4) * 0.12;
    torsoX = 0.14; torsoY = Math.sin(sk * Math.PI * 4) * 0.32;
    armA = 0; armB = 0; armAz = -1.35; armBz = 1.35;
    foreA = -0.2; foreB = -0.2;
    legA = 0.12; legB = -0.12; shinA = 0.28; shinB = 0.28;
    tailWag = Math.sin(sk * Math.PI * 8) * 1.4; tailLift = 0.65;
    hairT = 0.45; face = "fierce"; ghost = true;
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
  pose.pz = p.z;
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
  if (p.hurtT > 0) perf.flash.show(pose, Math.min(0.85, (p.hurtT / 0.3) * 0.85));
  else perf.flash.hide();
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
    if (e.kind === "float") {
      // Hydrogen：被气球吊着飘，手脚垂着轻轻晃，长发挥动（面朝镜头偏左展示正面）
      const hitK = e.hitT > 0 ? e.hitT / 0.55 : 0;
      yaw = -0.34 + Math.sin(t * 0.65) * 0.16 + Math.sin(t * 17) * 0.18 * hitK;
      tiltTarget = Math.sin(t * 1.35) * 0.07 + Math.sin(t * 6.5) * 0.012 * (1 + hitK * 6);
      rigY = Math.sin(t * 2.1) * 0.035;
      torsoX = -0.04 + hitK * 0.2; torsoY = Math.sin(t * 1.1) * 0.09;
      armA = -2.35 + Math.sin(t * 1.9) * 0.12; foreA = -0.25; armAz = -0.35;
      armB = 0.22 + Math.sin(t * 1.7 + 1) * 0.1; foreB = -0.45; armBz = 0.25;
      legA = 0.28 + Math.sin(t * 1.8) * 0.12; legB = -0.2 - Math.sin(t * 1.8) * 0.1;
      shinA = 0.45 + Math.sin(t * 1.8) * 0.12; shinB = 0.55;
      headX = -0.05 + Math.sin(t * 1.3) * 0.04; headY = Math.sin(t * 0.8) * 0.22;
      tailWag = Math.sin(t * 2.6) * 0.28; tailLift = 0.25;
      hairT = -0.18 + Math.sin(t * 1.5) * 0.1;
      face = Math.sin(t * 0.5 + 1) > 0.72 ? "happy" : "open";
      if (hitK > 0) {
        face = "tight";
        armA = -2.6 + Math.sin(t * 24) * 0.35;
        armB = -1.2 - Math.sin(t * 24) * 0.4;
        armAz = -0.55; armBz = 0.6;
        legA = 0.5 + Math.sin(t * 22) * 0.2; legB = -0.4 - Math.sin(t * 22) * 0.2;
        hairT = -0.32 + Math.sin(t * 18) * 0.12;
      }
      ghost = false;
    } else if (e.hitT > 0) {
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
    } else if (e.atkRecover > 0) {
      // 出招后的收势（拳/巴掌打出去）
      const k = clamp(e.atkRecover / (e.atkRecoverMax || 0.3), 0, 1);
      const e2 = 1 - k;
      face = "fierce"; ghost = true;
      torsoY = -0.55 * e2; torsoX = 0.24 * e2; tiltTarget = 0.12 * e2;
      armB = -1.7 * e2 - 0.1; foreB = -0.15 - 0.35 * k; armBz = e.kind === "boss" ? 0.65 : 0.4;
      armA = 0.35 * e2; foreA = -0.3;
      legA = -0.35 * e2; legB = 0.28 * e2; shinA = 0.35 * e2; shinB = 0.25 * e2;
      hairT = 0.35 * e2; tailWag = 0.4 * e2; tailLift = 0.28 * e2;
    } else if (e.atkWind > 0) {
      // 出招前摇（蓄力）
      const k = 1 - clamp(e.atkWind / (e.atkMax || 0.3), 0, 1);
      const e2 = k * k * (3 - 2 * k);
      face = "tight";
      torsoY = 0.5 * e2; torsoX = -0.16 * e2; tiltTarget = -0.1 * e2;
      armB = 0.05 + 1.0 * e2; foreB = -0.3 - 0.8 * e2; armBz = 0.14 + 0.3 * e2;
      armA = 0.05 - 0.35 * e2; foreA = -0.3 - 0.2 * e2;
      legA = 0.12 * e2; legB = -0.16 * e2; shinA = 0.2 * e2; shinB = 0.24 * e2;
      hairT = 0.2 * e2; tailWag = 0.3 * e2; tailLift = 0.2 * e2;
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
    } else if (e.kind === "neutral" && e.angerT <= 0 && e.id === 2) {
      // GLM 戴眼罩站着打瞌睡
      rigY = Math.sin(t * 1.15) * 0.012;
      tiltTarget = Math.sin(t * 1.05) * 0.045;
      torsoX = 0.14 + Math.sin(t * 1.1) * 0.05;
      headX = 0.24; headY = Math.sin(t * 1.15) * 0.08;
      armA = 0.05; armB = 0.05; foreA = -0.15; foreB = -0.15;
      legA = 0.06; legB = -0.06; shinA = 0.12; shinB = 0.12;
      tailWag = Math.sin(t * 1.2) * 0.12; tailLift = 0.02;
      face = "open";
    } else if (e.kind === "neutral" && e.angerT <= 0 && e.id === 1) {
      // 豆包呆呆站着流口水
      tiltTarget = Math.sin(t * 1.4) * 0.018;
      armA = 0.12 + Math.sin(t * 2.1) * 0.04; armB = 0.1 - Math.sin(t * 2.1) * 0.04;
      foreA = -0.45; foreB = -0.45;
      headX = 0.08; headY = Math.sin(t * 1.1) * 0.12;
      tailWag = Math.sin(t * 2.2) * 0.16; tailLift = 0.05;
    } else {
      tiltTarget = Math.sin(t * 1.3 + e.id * 1.4) * 0.018;
      armA += Math.sin(t * 2.2 + e.id) * 0.045;
      armB -= Math.sin(t * 2.2 + e.id) * 0.045;
    }
    if (e.jump > 0 || e.vj > 0) {
      if (e.vj > 0) { sy *= 1.06; sx *= 0.95; } else { sy *= 0.97; sx *= 1.03; }
      if (e.kind !== "float") {
        armA = -1.9; armB = -2.05; armAz = -0.5; armBz = 0.5;
        legA = -0.4; legB = 0.3; shinA = 0.8; shinB = 0.6;
      }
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

  if (e.kind === "neutral" && e.angerT <= 0 && e.state === "walk" && e.hitT <= 0 && e.atkRecover <= 0) ghost = false;
  const tilt = e.state === "ko" ? tiltDirect : perf.sTilt.step(tiltTarget, dt);
  const sq = perf.sSquash.step(0, dt);
  const tailY = perf.sTailY.step(tailWag, dt);
  const tailX = perf.sTailX.step(tailLift, dt);
  const hairRX = perf.sHair.step(hairT, dt);
  const twL = perf.sTwinL.step(Math.sin(t * 2.7 + e.id) * 0.2 - 0.1 - tilt * 0.6, dt);
  const twR = perf.sTwinR.step(Math.sin(t * 2.7 + e.id + 1.2) * 0.2 + 0.1 + tilt * 0.6, dt);

  pose.px = WX(e.x);
  pose.py = GROUND_Y + (e.floatY || 0) + Math.max(0, e.jump) * U;
  pose.pz = e.z;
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
  // Hydrogen 的红气球：挂在手边，跟着身体飘、被拽得晃
  if (e.kind === "float") {
    const on = e.state === "walk" && e.ch.root.visible;
    hydrogenBalloon.group.visible = on;
    if (on) {
      const hitK = e.hitT > 0 ? e.hitT / 0.55 : 0;
      hydrogenBalloon.group.position.set(
        WX(e.x) + 0.25 + Math.sin(st.t * 1.25) * 0.04,
        pose.py + 1.3 + Math.sin(st.t * 2.1) * 0.035,
        e.z + 0.13
      );
      hydrogenBalloon.group.rotation.z = -0.17 + Math.sin(st.t * 1.6) * 0.07 + Math.sin(st.t * 7) * 0.03 * (1 + hitK * 4);
      hydrogenBalloon.group.rotation.y = Math.sin(st.t * 0.8) * 0.16;
    }
  }
  // 白闪叠加
  if (e.flash > 0.03) perf.flash.show(pose, Math.min(0.92, e.flash));
  else perf.flash.hide();
  // 残影
  if (ghost) {
    perf.ghostT -= dt;
    if (perf.ghostT <= 0) { perf.ghostT = 0.045; perf.ghosts.push(pose); }
  } else perf.ghostT = 0;

  // 名牌跟随（留在视口内、压在顶部 HUD 下方；横向出屏隐藏；过场期间不显示）
  if (cut.active || e.state === "wait") {
    e.tag.style.display = "none";
    return pose;
  }
  const pr = world.project(WX(e.x), e.tagY + (e.floatY || 0) + Math.max(0, e.jump) * U, e.z);
  const vw = window.innerWidth || 738, vh = window.innerHeight || 431;
  const halfW = 66, minY = e.tagMinY || 140;
  if (pr.x < 20 || pr.x > vw - 20) {
    e.tag.style.display = "none";
  } else {
    if (e.tag.style.display === "none") e.tag.style.display = "";
    e.tag.style.left = clamp(pr.x, halfW, Math.max(halfW, vw - halfW)) + "px";
    e.tag.style.top = Math.min(vh - 6, Math.max(minY, pr.y)) + "px";
    e.tag.style.opacity = e.state === "ko" && e.koT < 0.3 ? Math.max(0, e.koT / 0.3) : 1;
  }
  return pose;
}

// ---------- 鹈鹕骑士姿态（自行车车轮 / 翅膀 / 翻倒） ----------
function pelicanPose(dt) {
  const m = pelicanModel;
  let tilt = 0, bob = 0, sq = 0, flap = 0.12 + Math.sin(st.t * 6.5) * 0.1;
  if (pel.state === "ride") {
    tilt = -0.025 + pel.spin;
    if (pel.hitT > 0) {
      const k = pel.hitT / 0.5;
      sq = 0.14 * k;
      flap = 0.35 + Math.abs(Math.sin(st.t * 26)) * 0.75 * k;
    }
    bob = Math.abs(Math.sin(pel.phase * 5)) * 0.018;
    m.wheels.forEach(function (w) { w.rotation.z = -pel.phase * 7; });
    if (pel.jump > 0) tilt += pel.vj > 0 ? -0.12 : 0.1;
    pel.rigTilt = tilt;
  } else if (pel.state === "ko") {
    tilt = pel.spin;
    sq = 0.06;
    flap = 0.55 + Math.sin(st.t * 30) * 0.35;
    pel.rigTilt = tilt;
  } else {
    // 倒地：横躺、车轮空转、翅膀偶尔扑腾一下
    const lie = pel.lieDir * 1.42;
    pel.rigTilt += (lie - pel.rigTilt) * Math.min(1, dt * 7);
    tilt = pel.rigTilt;
    flap = 0.08 + Math.max(0, Math.sin(st.t * 1.6)) * 0.12;
    m.wheels.forEach(function (w) { w.rotation.z += dt * 0.5; });
  }
  const lift = Math.abs(Math.sin(tilt)) * 0.15;
  m.group.position.set(WX(pel.x), GROUND_Y + Math.max(0, pel.jump) * U + lift, pel.z);
  m.group.rotation.y = pel.face > 0 ? 0 : Math.PI;
  m.tilt.rotation.z = tilt;
  m.rig.position.y = bob;
  m.rig.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
  m.wingL.rotation.x = -flap;
  m.wingR.rotation.x = flap;
  m.head.rotation.z = Math.sin(st.t * 2.2) * 0.035
    + (pel.hitT > 0 ? Math.sin(st.t * 30) * 0.12 * (pel.hitT / 0.5) : 0)
    + (pel.state === "down" ? Math.sin(st.t * 3) * 0.07 : 0);
  // 名牌跟随（留在视口内：横向跟出屏幕则隐藏，纵向压在顶部 HUD 下方）
  if (pel.state === "down") {
    pelTag.style.display = "none";
  } else {
    const pr = world.project(WX(pel.x), GROUND_Y + 1.82 + Math.max(0, pel.jump) * U, pel.z);
    const vw = window.innerWidth || 738, vh = window.innerHeight || 431;
    const halfW = 58, minY = 136;
    if (pr.x < -halfW || pr.x > vw + halfW) {
      pelTag.style.display = "none";
    } else {
      pelTag.style.display = "";
      pelTag.style.left = clamp(pr.x, halfW, Math.max(halfW, vw - halfW)) + "px";
      pelTag.style.top = Math.min(vh - 6, Math.max(minY, pr.y)) + "px";
      pelTag.style.opacity = pel.state === "ko" ? 0.55 : 1;
    }
  }
}

// 开场/标题期间收起战斗角色（主角要坐进车里）
window.__setFightCastVisible = function (v) {
  playerCh.root.visible = v;
  enemies.forEach(function (e) {
    e.ch.root.visible = v && e.state === "walk";
    e.tag.style.display = v && e.state === "walk" ? "" : "none";
  });
  pelicanModel.group.visible = v;
  pelTag.style.display = v ? "" : "none";
  ernieSeat.group.visible = false;
  hydrogenBalloon.group.visible = false;
  if (bossBar) bossBar.style.display = v ? "" : "none";
};

// 开场剧情结束 / 重看 / 重玩时重置战斗状态
function resetGame() {
  if (playerCh.root.parent !== world.scene) world.scene.add(playerCh.root);
  playerCh.root.visible = true;
  playerCh.root.rotation.set(0, 0, 0);
  scenePhase = "1A";
  // 从公园门口的路面开局（与 Intro 下车点一致），往右走到马路/公园交界处打鹈鹕骑士
  p.x = 640 + (-6.04) * 220; p.z = Z_MID; p.jump = 0; p.vj = 0; p.face = 1; p.onGround = true;
  p.atkT = 0; p.atkHit = false; p.step = 0; p.stepTimer = 0; p.moving = false;
  p.hp = p.maxHp; p.energy = 100;
  p.dodgeT = 0; p.dodgeCD = 0; p.dodgeDir = 1;
  p.skillT = 0; p.skillHit = false;
  p.hurtCD = 0; p.hurtT = 0; p.regenDelay = 0;
  if (hpPanel) hpPanel.classList.remove("hurt");
  updateHpHud(); updateCombatHud();
  feel.camX = -5.54; feel.camZ = 0;
  if (world.foreground) world.foreground.visible = true;
  P.sSquash.reset(0); P.sTilt.reset(0); P.sTailY.reset(0); P.sTailX.reset(0); P.sHair.reset(0);
  P.sTwinL.reset(0); P.sTwinR.reset(0);
  P.ghosts.clear(); P.flash.hide();
  // 1B 角色全部收起重置
  cut.active = false; cut.t = 0; cut.hit = false; cut.hidden = true;
  cut.camX = 8.35; cut.ernieX = 8.58; cut.ernieZ = 0.36; cut.ernieY = 0; cut.vx = 0; cut.vy = 0; cut.spin = 0; cut.ang = 0;
  ernieSeat.group.visible = false;
  hydrogenBalloon.group.visible = false;
  ernieSeat.group.position.set(cut.ernieX, GROUND_Y, cut.ernieZ);
  ernieSeat.group.rotation.set(0, 0, 0);
  enemies.forEach(function (e) {
    e.x = e.homeX; e.z = e.homeZ; e.face = -1; e.hp = e.maxHp; e.state = "wait"; e.respawn = 0;
    resetEnemyTransforms(e);
    if (e.kind === "float") e.floatY = e.hoverBase;
    e.ch.root.visible = false; e.tag.style.display = "none"; e.tag.style.opacity = 1;
    refreshHp(e);
    if (e.kind === "neutral") neutralMood(e, false);
  });
  hydrogenBalloon.group.visible = false;
  // 场景 1A：鹈鹕骑士重置 + 1B / 2A 入口重新上锁
  pel.x = PEL_START; pel.z = PEL_Z; pel.face = 1; pel.hp = pel.maxHp; pel.state = "ride";
  pel.hitT = 0; pel.phase = 0.6;
  pel.jump = 0; pel.vj = 0; pel.kvx = 0; pel.kvz = 0; pel.spin = 0; pel.spinV = 0; pel.koT = 0; pel.bounces = 0;
  pel.lieDir = 1; pel.downT = 0; pel.rigTilt = 0;
  pelicanModel.group.visible = true;
  pelTag.style.display = ""; pelTag.style.opacity = 1;
  refreshPelicanHp();
  oneB.unlocked = false; oneB.entered = false; oneB.hintCD = 0;
  twoA.unlocked = false; twoA.entered = false; twoA.hintCD = 0;
  gate1B.reset(); gate2A.reset();
  updateBossHud();
  const banner = document.getElementById("sceneBanner");
  if (banner) banner.hidden = true;
  if (toast) toast.classList.remove("show");
  document.body.classList.remove("toast-on");
  st.combo = 0; st.comboTimer = 0; st.ko = 0; st.hitstop = 0; st.slowmo = 0; st.milestone = 0;
  feel.trauma = 0; feel.punch = 0; feel.followX = 0;
  comboEl.textContent = 0; koEl.textContent = 0;
  attackQueued = false; jumpQueued = false; dodgeQueued = false; skillQueued = false;
  keys.left = false; keys.right = false; keys.up = false; keys.down = false;
  const knob = document.getElementById("joyKnob");
  if (knob) knob.style.transform = "translate(0px,0px)";
  updateBossHud();
}
window.__startFight = resetGame;
window.__resetGame = resetGame;
// 测试用传送（QA 调试）：把大肥鱼送到指定世界坐标
window.__warp = function (x, z) {
  p.x = PX_WX(x);
  if (z != null) p.z = clamp(z, Z_MIN, Z_MAX);
  feel.camX = clamp(x + 0.5, CAM_X_MIN, CAM_X_MAX);
};
// QA：跳过 1A 直接进 1B 过场/战斗（调试用）
window.__qa1B = function () {
  resetGame();
  oneB.unlocked = true; gate1B.setUnlocked(true);
  p.x = PX_WX(5.6); p.z = Z_MID;
  enter1B();
};
window.__qaState = function () {
  return {
    p: { x: WX(p.x), z: p.z, face: p.face, jump: p.jump, atkT: p.atkT, onGround: p.onGround, ghosts: P.ghosts.activeCount() },
    gem: { x: WX(gem.x), z: gem.z, hp: gem.hp, state: gem.state },
    pel: { hp: pel.hp, state: pel.state },
    oneB: { unlocked: oneB.unlocked, entered: oneB.entered },
    twoA: { unlocked: twoA.unlocked, entered: twoA.entered },
    hyd: { x: WX(hydrogen.x), z: hydrogen.z, hp: hydrogen.hp, floatY: hydrogen.floatY, hitT: hydrogen.hitT, state: hydrogen.state, balloon: hydrogenBalloon.group.visible, ghosts: hydrogen.perf.ghosts.activeCount() },
    enemies: enemies.map(function (e) {
      return { id: e.id, kind: e.kind, state: e.state, hp: e.hp, x: +WX(e.x).toFixed(2), z: +e.z.toFixed(2), angerT: +(e.angerT || 0).toFixed(2), hitT: +(e.hitT || 0).toFixed(2), ghosts: e.perf.ghosts.activeCount() };
    }),
    stage: scenePhase, cut: cut.active, cutT: cut.t, camZ: +feel.camZ.toFixed(3), fg: !!(world.foreground && world.foreground.visible)
  };
};

// ================= 主循环 =================
let last = performance.now();
function frame(now) {
  const realDt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (window.STORY_ACTIVE || twoA.entered) { // 开场剧情 / 2A 占位卡显示中，战斗暂停
    requestAnimationFrame(frame);
    return;
  }

  // 时间缩放：慢镜 + 顿帧
  let ts = 1;
  if (st.slowmo > 0) { st.slowmo = Math.max(0, st.slowmo - realDt); ts = 0.3; }
  let dt = realDt * ts;
  if (st.hitstop > 0) { st.hitstop = Math.max(0, st.hitstop - realDt); dt *= 0.08; }

  st.t += dt;
  if (cut.active) {
    // 1B 开场过场：Gemini 揍飞 Ernie → 走向豆包/GLM → 回头发现玩家
    update1BCutscene(dt);
    playerPose(dt);
    P.ghosts.update(realDt);
    updateCamera(realDt);
    world.fx.update(dt);
    world.renderer.render(world.scene, world.camera);
    requestAnimationFrame(frame);
    return;
  }
  updatePlayer(dt);
  updateEnemies(dt, realDt);
  updatePelican(dt, realDt);

  // 姿态 & 特效
  playerPose(dt);
  enemies.forEach(function (e) {
    if (e.state === "dead" || e.state === "wait") return;
    enemyPose(e, dt);
  });
  pelicanPose(dt);

  // 残影淡出用真实时间（顿帧 / 慢镜时依然在消散）
  P.ghosts.update(realDt);
  enemies.forEach(function (e) { e.perf.ghosts.update(realDt); });

  updateCamera(realDt);
  world.fx.update(dt);
  world.renderer.render(world.scene, world.camera);
  requestAnimationFrame(frame);
}
// 同一张地图串起：标题页（戈壁滩）→ 开场（公园门口）→ 1A 鹈鹕骑士 → 1B 公园深处（Gemini）→ 2A 入口
initMapIntro(world, { playerCh: playerCh, enemies: enemies });

// 通关卡上的「重玩关卡 1」按钮
const bannerReplayBtn = document.getElementById("bannerReplay");
if (bannerReplayBtn) bannerReplayBtn.addEventListener("click", function () {
  const banner = document.getElementById("sceneBanner");
  if (banner) banner.hidden = true;
  resetGame();
});

requestAnimationFrame(function (now) { last = now; frame(now); });
