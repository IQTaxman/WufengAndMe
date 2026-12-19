// 正式版 v0.2：体素公园 2.0（米制）+ soccer-train 体素 AI 娘 + 程序化表演 / 打击感系统
// 表演层全部由规则与参数驱动：弹簧随动、自动肘膝腰关节、挤压拉伸、残影、顿帧、震屏、慢镜、多米诺、可碎木箱
import * as THREE from "three";
import { createWorld } from "./world.js";
import { buildVoxelChibi } from "./chibi_voxel.js";
import { STYLES, Spring, applyPose, createGhostPool, createFlashOverlay } from "./express.js";
import { initMapIntro, INTRO_SPAWN, INTRO_CAM_1A } from "./intro.js";
import { createPelicanBike } from "./scene1_pelican.js";
import { buildPark1B, createWheelchair } from "./scene1_1b_stage.js";
import { STREET2A, MILKTEA2A, buildStreet2A, createTraffic2A } from "./scene2a.js";
import { STAGE2B, buildStage2B, createRoadster2, createProtestSign } from "./scene2b.js";
import { STAGE3A, buildStage3A } from "./scene3a.js";
import { STAGE3B, buildStage3B, ensureAstraModels, createCosmicSkyTexture, createMoonModel, createSolFireball, createTerraSpike, createMeteor, createMeteorWarn, createAstraAura, get3BUI } from "./scene3b.js";
import { createEnding } from "./ending.js";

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
const B2_X_MIN = PX_WX(11.95), B2_X_MAX = PX_WX(STREET2A.maxX), ENTER_2B_PX = PX_WX(STREET2A.enter2BX);
const CAST2_X_MIN = PX_WX(12.45), CAST2_X_MAX = PX_WX(25.35);
const B3_X_MIN = PX_WX(STAGE2B.x0 + 0.1), B3_X_MAX = PX_WX(STAGE2B.maxX), CAST3_X_MIN = PX_WX(25.45), CAST3_X_MAX = PX_WX(39.5);
const GATE_3A_LOCK_PX = PX_WX(STAGE2B.lockX - 0.12), ENTER_3A_PX = PX_WX(STAGE2B.enter3AX);
const CAM_X_MIN = -6.75, CAM_X_MAX = STAGE2B.x1 - 1.5;
// 街机式固定关卡屏幕：每关一屏，镜头不跟人走，玩家被屏幕边缘挡住；清场后走到右缘切下一屏
const STAGE_CAM = {
  "1A": { x: INTRO_CAM_1A.x, dist: 1.0 }, // 与 intro.js 的 INTRO_CAM_1A 共用同一机位，开场交接不跳镜
  "1B": { x: 8.55, dist: 1.0 },
  "2A": { x: 16.95, dist: 1.32 },
  "2B": { x: 28.25, dist: 1.32 },
  "3A": { x: STAGE3A.camX, dist: 1.32 },
  "3B": { x: STAGE3B.camX, dist: 1.32 }
};
// 各关无缝推进时的落点（世界米）：镜头从上一屏平滑扫到下一屏，玩家一路向右跑进新场景
const STAGE_ENTER = {
  "1B": { x: 6.25, z: Z_MID },
  "2A": { x: 14.75, z: 0.15 },
  "2B": { x: 25.45, z: 0.42 },
  "3A": { x: STAGE3A.enterX, z: STAGE3A.enterZ },
  "3B": { x: STAGE3B.enterX, z: STAGE3B.enterZ }
};
// 转场提示用画面地点名（不向玩家暴露 1A/2B 之类的关卡编号）
const STAGE_TITLE = { "1B": "公园深处", "2A": "城市马路", "2B": "Roadster 大街", "3A": "茶园", "3B": "星穹舞台" };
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
    id: cfg.id, kind: cfg.kind, ai: cfg.ai, model: cfg.model, name: cfg.name, cfg: { speed: cfg.speed || 0, startX: hx, startZ: cfg.z }, seller: !!cfg.seller,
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
  id: 0, model: "gemini", name: "Gemini · Boss", kind: "boss", ai: "boss",
  x: 7.75, z: 0.42, scale: 1.18, hp: 10, maxHp: 10, speed: 112, radius: 0.38, atkCD: 1.1,
  html: 'Gemini · Boss<br><span class="hp" style="color:#ff5a7a"></span>'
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
  x: 19.5, z: 1.45, hp: 3, maxHp: 3, speed: 0, radius: 0.24, atkCD: 1.0,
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

// ---------- 场景 2A：Hunyuan（颠绿球的中立）+ 3 个缩小版 Qwen（等车中立） ----------
const hunyuan = makeCastMember({
  id: 4, model: "hunyuan", name: "Hunyuan · 中立", kind: "neutral", ai: "neutral",
  x: 19.2, z: 0.35, scale: 1.04, hp: 3, maxHp: 3, speed: 70, radius: 0.29, atkCD: 1.0,
  html: 'Hunyuan · 中立 <span class="hp" style="color:#ff5a7a"></span><br><span class="sub" style="color:#c0392b">颠球中…</span>'
});
function makeHunyuanBall() {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(0.068, 0.068, 0.068);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0 });
  const cells = [];
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
    if (dx * dx + dy * dy + dz * dz <= 2) cells.push([dx, dy, dz]);
  }
  const mesh = new THREE.InstancedMesh(geo, mat, cells.length);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const cols = [0x55cc77, 0x73df91, 0x46b868, 0x8eeaa6];
  cells.forEach(function (c, i) {
    dummy.position.set(c[0] * 0.074, c[1] * 0.074, c[2] * 0.074);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, col.set(cols[(c[0] + c[1] * 2 + c[2] + 12) % cols.length]));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}
const hunyuanBall = makeHunyuanBall();
hunyuanBall.scale.setScalar(1.35);
hunyuanBall.visible = false;
world.scene.add(hunyuanBall);
const qwenA = makeCastMember({
  id: 5, model: "qwen", name: "Qwen · 中立", kind: "neutral", ai: "neutral",
  x: 14.6, z: -0.65, scale: 0.66, hp: 2, maxHp: 2, speed: 62, radius: 0.2, atkCD: 1.0,
  html: 'Qwen <span class="hp" style="color:#ff5a7a"></span><span class="sub" style="display:none"></span>'
});
const qwenB = makeCastMember({
  id: 6, model: "qwen", name: "Qwen · 中立", kind: "neutral", ai: "neutral",
  x: 14.6, z: 0.85, scale: 0.6, hp: 2, maxHp: 2, speed: 62, radius: 0.19, atkCD: 1.0,
  html: 'Qwen <span class="hp" style="color:#ff5a7a"></span><span class="sub" style="display:none"></span>'
});
const qwenC = makeCastMember({
  id: 7, model: "qwen", name: "Qwen · 中立", kind: "neutral", ai: "neutral",
  x: 14.6, z: 2.18, scale: 0.68, hp: 2, maxHp: 2, speed: 62, radius: 0.2, atkCD: 1.0,
  html: 'Qwen <span class="hp" style="color:#ff5a7a"></span><span class="sub" style="display:none"></span>'
});
// 2A 街边奶茶摊：大号千问（正常体型）在摊后卖奶茶，中立
const qwenShop = makeCastMember({
  id: 8, model: "qwen", name: "千问 · 奶茶摊", kind: "neutral", ai: "neutral",
  x: 14.15, z: 1.35, hp: 3, maxHp: 3, speed: 56, radius: 0.24, atkCD: 1.0, seller: true,
  html: '千问 · 奶茶摊 <span class="hp" style="color:#ff5a7a"></span><br><span class="sub" style="color:#c0568a">卖奶茶中…</span>'
});
[qwenA, qwenB, qwenC].forEach(function (e) { e.tag.style.fontSize = "10px"; e.tag.style.padding = "0 6px"; e.tagHalf = 36; });
qwenShop.tag.style.fontSize = "10px"; qwenShop.tag.style.padding = "0 6px"; qwenShop.tagHalf = 58;
hydrogen.tagHalf = 82; hunyuan.tagHalf = 84;
// 2B：Kimi（举牌中立）、Grok（Boss）、Optimus（机器人打手）
const kimi = makeCastMember({
  id: 9, model: "kimi", name: "Kimi · 中立", kind: "neutral", ai: "neutral",
  x: 28.55, z: -0.92, hp: 3, maxHp: 3, speed: 64, radius: 0.25, atkCD: 1.0,
  html: 'Kimi · 中立 <span class="hp" style="color:#ff5a7a"></span><br><span class="sub" style="color:#5a7cff">路边举牌中…</span>'
});
const grok = makeCastMember({
  id: 10, model: "grok", name: "Grok · Boss", kind: "boss", ai: "boss",
  x: 27.9, z: 0.8, scale: 1.05, hp: 8, maxHp: 8, speed: 104, radius: 0.3, atkCD: 1.1,
  html: 'Grok · Boss <span class="hp" style="color:#ff5a7a"></span>'
});
const optimus = makeCastMember({
  id: 11, model: "optimus", name: "Optimus · 机器人", kind: "robot", ai: "robot",
  x: 29.35, z: 1.35, scale: 1.12, hp: 5, maxHp: 5, speed: 84, radius: 0.32, atkCD: 1.2,
  html: 'Optimus · 机器人 <span class="hp" style="color:#ff5a7a"></span>'
});
kimi.tagHalf = 70; grok.tagHalf = 80; optimus.tagHalf = 84;
// Kimi 举牌时名牌放到脚下（不挡「国模完蛋了」抗议牌）
kimi.tagBelow = true; kimi.tagDyPx = 12;
kimi.tag.style.transform = "translate(-50%, 0)";
// 3A：MiniMax（和 Haiku 对打的友军）、Haiku（和服 + 武士刀 + 短发的 Claude Boss）、Llama（草地吃草中立）
const minimax = makeCastMember({
  id: 12, model: "minimax", name: "MiniMax · 对打中", kind: "ally", ai: "duel",
  x: 36.4, z: 0.34, scale: 1.0, hp: 6, maxHp: 6, speed: 96, radius: 0.28, atkCD: 1.2,
  html: 'MiniMax · 对打中 <span class="hp" style="color:#ff5a7a"></span><br><span class="sub" style="color:#e8607a">正在和 Haiku 对打!</span>'
});
const haiku = makeCastMember({
  id: 13, model: "haiku", name: "Haiku · Boss", kind: "boss", ai: "haiku",
  x: 38.4, z: 0.34, scale: 1.03, hp: 10, maxHp: 10, speed: 108, radius: 0.3, atkCD: 1.35,
  html: 'Haiku · Boss <span class="hp" style="color:#ff5a7a"></span>'
});
const llama = makeCastMember({
  id: 14, model: "llama", name: "Llama · 中立", kind: "neutral", ai: "neutral",
  x: 39.85, z: 1.72, scale: 1.02, hp: 3, maxHp: 3, speed: 66, radius: 0.28, atkCD: 1.0,
  html: 'Llama · 中立 <span class="hp" style="color:#ff5a7a"></span><br><span class="sub" style="color:#6a8fbe">低头吃草中…</span>'
});
minimax.tagHalf = 88; haiku.tagHalf = 86; llama.tagHalf = 78;
minimax.tagDyPx = -42; haiku.tagDyPx = 24; // 对打时两人靠得近，名牌上下错开避免叠在一起
// ---------- 3B：星穹 Boss Astra（白紫星神 → 半血/过场后惊破天形态巨大化） ----------
ensureAstraModels();
STYLES.astra = {
  bounce: 0.86, squish: 0.9, weight: 1.45, energy: 1.08, spin: 0.78,
  tailK: 44, tailD: 7.2, hairK: 34, hairD: 6.2,
  ghost: 0xc4a8ff,
  words: { hit: ["星屑四溅!", "破防了?", "嗡——!", "BONK!"], heavy: ["星穹震颤!", "陨星一击!", "银河都在晃!"], ko: ["星穹…落幕了…", "SOTA…吗…", "光…熄灭了…"] }
};
const astra = makeCastMember({
  id: 15, model: "astra", name: "Astra · 星穹 Boss", kind: "boss", ai: "astra",
  x: 46.55, z: -0.35, scale: 1.0, hp: 18, maxHp: 18, speed: 0, radius: 0.46, atkCD: 1.0,
  html: 'Astra · 星穹 Boss <span class="hp" style="color:#ff5a7a"></span><br><span class="sub" style="color:#c9a2ff">星穹之上…</span>'
});
astra.tagHalf = 92; astra.tagMinY = 128; astra.tagDyPx = -10;
const astraLightCh = astra.ch, astraLightPerf = astra.perf;
const astraEvilCh = buildVoxelChibi({ model: "astra_evil" });
astraEvilCh.root.visible = false;
astraEvilCh.root.scale.setScalar(1.45);
world.scene.add(astraEvilCh.root);
const astraEvilPerf = makePerformer(astraEvilCh, STYLES.astra);
// 3B 开场过场里被 Astra 一脚踹飞的 Claude（复用 Haiku 体素模型）
const claudeCh = buildVoxelChibi({ model: "haiku" });
claudeCh.root.visible = false;
world.scene.add(claudeCh.root);
const astraAura = createAstraAura();
astraAura.visible = false;
world.scene.add(astraAura);
const enemies = [gem, doubao, glm, hydrogen, hunyuan, qwenA, qwenB, qwenC, qwenShop, kimi, grok, optimus, minimax, haiku, llama, astra];
// 接触阴影（贴地软黑椭圆）：浮空/跳跃时也标出脚下位置
const pShadow = world.makeBlobShadow();
enemies.forEach(function (e) { e.shadow = world.makeBlobShadow(); });
const pelShadow = world.makeBlobShadow();
const carShadow = world.makeBlobShadow();
function updateShadows() {
  const liftP = Math.max(0, p.jump) * U;
  pShadow.visible = true;
  pShadow.position.set(WX(p.x) - liftP * 0.3, 0.096, p.z - liftP * 0.2);
  const ps = 0.62 * (1 + liftP * 1.4);
  pShadow.scale.set(ps, ps * 0.92, 1);
  pShadow.material.opacity = Math.max(0.24, 0.72 - liftP * 0.6);
  enemies.forEach(function (e) {
    if (!e.shadow) return;
    const poseOn = (e.state === "walk" || e.state === "ko" || e.state === "fall" || e.state === "getup") && e.ch.root.visible;
    e.shadow.visible = poseOn;
    if (!poseOn) return;
    const lift = (e.state === "fall" && grok.fall ? Math.max(0, grok.fall.y - 0.08) : (e.floatY || 0) + Math.max(0, e.jump) * U);
    const base = Math.max(0.42, (e.radius || 0.27) * 2.25 * (e.scale || 1));
    const s = base * (1 + lift * 1.5);
    e.shadow.position.set(WX(e.x) - lift * 0.32, 0.095, e.z - lift * 0.22);
    e.shadow.scale.set(s, s * 0.94, 1);
    e.shadow.material.opacity = Math.max(0.2, 0.68 - lift * 0.6);
  });
  const pelOn = pel.state === "ride" && pelicanModel.group.visible;
  pelShadow.visible = pelOn;
  if (pelOn) {
    pelShadow.position.set(WX(pel.x) - 0.06, 0.094, pel.z);
    pelShadow.scale.set(1.25, 0.82, 1);
    pelShadow.material.opacity = 0.62;
  }
  const carOn = car2B.group.visible && (twoB.phase === "intro" || twoB.phase === "car");
  carShadow.visible = carOn;
  if (carOn) {
    carShadow.position.set(car2B.x, 0.093, car2B.z);
    carShadow.scale.set(3.4, 1.55, 1);
    carShadow.material.opacity = 0.52;
  }
}
function refreshHp(e) {
  if (!e.hpEl) return;
  let s = "";
  for (let i = 0; i < e.maxHp; i++) s += i < e.hp ? "♥" : "♡";
  e.hpEl.textContent = s;
}

// ---------- 场景 1A：鹈鹕骑士（马路和公园交界处，原地骑公园健身自行车） ----------
const pelicanModel = createPelicanBike();
// 挂在 parkGroup 下：Intro 戈壁→公园滑入时跟着公园一起从右侧进场，不会在 1A 突然出现
world.parkGroup.add(pelicanModel.group);
const pelTag = document.createElement("div");
pelTag.style.cssText = "position:absolute;transform:translate(-50%,-100%);background:#fff;border:2px solid #ef7f1f;border-radius:999px;padding:1px 10px;font-size:12px;font-weight:800;white-space:nowrap;pointer-events:none;text-align:center;line-height:1.25;color:#d9660b";
pelTag.innerHTML = '鹈鹕骑士<br><span class="hp" style="color:#ff5a7a"></span>';
floats.appendChild(pelTag);
const pelHpEl = pelTag.querySelector(".hp");
const PEL_START = PX_WX(-3.0), PEL_Z = 0.45;
const pel = {
  x: PEL_START, z: PEL_Z, face: 1, hp: 3, maxHp: 3, state: "ride",
  hitT: 0, phase: 0.6,
  jump: 0, vj: 0, kvx: 0, kvz: 0, spin: 0, spinV: 0, koT: 0, bounces: 0, lieDir: 1, downT: 0, rigTilt: 0
};
function refreshPelicanHp() {
  let s = "";
  for (let i = 0; i < pel.maxHp; i++) s += i < pel.hp ? "♥" : "♡";
  pelHpEl.textContent = s;
}
refreshPelicanHp();

// ---------- 1B 场景布景与入口 / 2A 场景 / 2A 入口 ----------
buildPark1B(world.parkGroup);
buildStreet2A(world.parkGroup, world.foreground);
const traffic2A = createTraffic2A(world.parkGroup);
buildStage2B(world.parkGroup, world.foreground);
// 3A 布景单独包组：进入 3B 时隐藏，避免樱花园从左侧穿帮
const _pre3ACount = world.parkGroup.children.length;
const _pre3AFgCount = world.foreground ? world.foreground.children.length : 0;
const stage3A = buildStage3A(world.parkGroup, world.foreground);
const stage3AScenery = new THREE.Group();
Array.from(world.parkGroup.children).slice(_pre3ACount).forEach(function (c) {
  world.parkGroup.remove(c); stage3AScenery.add(c);
});
world.parkGroup.add(stage3AScenery);
const stage3AFg = new THREE.Group();
if (world.foreground) {
  Array.from(world.foreground.children).slice(_pre3AFgCount).forEach(function (c) {
    world.foreground.remove(c); stage3AFg.add(c);
  });
  world.foreground.add(stage3AFg);
}
function setStage3ASceneryVisible(v) {
  stage3AScenery.visible = !!v;
  stage3AFg.visible = !!v;
}
const stage3B = buildStage3B(world.parkGroup, world.foreground);
const parkSky = world.scene.background;
const parkFog = world.scene.fog;
const parkExposure = world.renderer.toneMappingExposure;
const cosmicSky = createCosmicSkyTexture();
const ending = createEnding(world);
const ui3b = get3BUI();
const roadsterModel = createRoadster2();
roadsterModel.group.visible = false;
world.scene.add(roadsterModel.group);
const kimiSign = createProtestSign();
kimiSign.group.visible = false;
world.scene.add(kimiSign.group);
const twoA = { unlocked: false, entered: false, hintCD: 0 };
const car2B = {
  model: roadsterModel, group: roadsterModel.group, x: 33.45, z: 0.5, homeX: 27.35,
  hp: 1, maxHp: 1, mode: "intro", timer: 0, dir: -1, hitT: 0, flash: 0, active: false
};
const twoB = { entered: false, phase: "idle", cleared: false, hintCD: 0 };
const threeA = { entered: false, cleared: false, aggroT: 0, hintCD: 0, cheered: false, allyYield: false };
const roadsterTag = makeNameTag("Grok · Roadster", "#ff4fa3");
roadsterTag.innerHTML = 'Grok · Roadster <span class="hp" style="color:#ff5a7a"></span>';
roadsterTag.style.display = "none";
const roadsterHpEl = roadsterTag.querySelector(".hp");
function refreshRoadsterHp() {
  if (!roadsterHpEl) return;
  let s = "";
  for (let i = 0; i < car2B.maxHp; i++) s += i < car2B.hp ? "♥" : "♡";
  roadsterHpEl.textContent = s;
}
const oneB = { unlocked: false, entered: false, hintCD: 0 };
let scenePhase = "1A";

// ================= 场景 3B：星穹决战（Astra）=================
const ASTRA_X = 46.55, ASTRA_Z = -0.35, ASTRA_MAX_HP = 18;
const threeB = {
  entered: false, started: false, fightStarted: false, cleared: false,
  cine: "", cineT: 0, winT: 0, halfTriggered: false,
  activeSkill: null, skillCD: 1.6, lastSkill: "", castPose: 0, skillHistory: [],
  sols: [], spikes: [], meteors: [], moon: null, moonBeam: null, telegraph: null,
  auraT: 0, flashT: 0, solId: 0,
  meteor: { active: false, started: false, done: false, t: 0, dur: 15, spawnT: 0, wave: 0, hits: 0 },
  beh: { samples: [], sampleT: 0, jumps: [], lastAtk: 0, strafe: 0 },
  cut: { claudeX: 45.85, claudeZ: 0.12, claudeY: 0, launched: false, claudeVx: 0, claudeVy: 0, claudeSpin: 0, claudeRot: 0, dashDone: false },
  lastP: { x: 0, z: 0, atk: 0, jump: 0 }
};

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
  if (scenePhase === "2A" || stageTrans.active) { bossBar.style.display = "none"; return; }
  let inf;
  if (scenePhase === "3B") {
    if (threeB.cleared || astra.hp <= 0) {
      inf = { name: "Astra · 惊破天", hp: 0, maxHp: astra.maxHp, cleared: true, subCleared: "星穹落幕！大肥鱼成为了 SOTA！", subFight: "" };
    } else {
      const st = threeB.meteor.active ? "全屏流星！坚持 15 秒，看准地面预警圈闪避！" : (threeB.halfTriggered ? "惊破天暴走中——小心月光 / 地刺 / 大火球" : "击倒惊破天 Astra，成为 SOTA！");
      inf = { name: "Astra · 惊破天", hp: astra.hp, maxHp: astra.maxHp, cleared: false, subCleared: "", subFight: st };
    }
  } else if (scenePhase === "3A") {
    if (threeA.cleared || haiku.hp <= 0) {
      inf = { name: "Haiku", hp: 0, maxHp: haiku.maxHp, cleared: true, subCleared: "已击倒！继续向右 →", subFight: "" };
    } else {
      inf = { name: "Haiku", hp: haiku.hp, maxHp: haiku.maxHp, cleared: false, subCleared: "", subFight: "击倒 Haiku 才能前进（MiniMax 正在对打）" };
    }
  } else if (scenePhase === "2B") {
    if (twoB.cleared || grok.hp <= 0) {
      inf = { name: "Grok", hp: 0, maxHp: grok.maxHp, cleared: true, subCleared: "已击倒！继续向右 →", subFight: "" };
    } else if (twoB.phase === "car" || twoB.phase === "intro") {
      inf = { name: "Grok · Roadster", hp: car2B.hp, maxHp: car2B.maxHp, cleared: false, subCleared: "", subFight: "Roadster 只剩 1 滴血，打一下逼 Grok 下车" };
    } else {
      inf = { name: "Grok", hp: grok.hp, maxHp: grok.maxHp, cleared: false, subCleared: "", subFight: "击倒 Grok 才能前进（Optimus 也会一起上）" };
    }
  } else {
    const inB = scenePhase === "1B";
    inf = inB ? {
      name: "Gemini", hp: gem.hp, maxHp: gem.maxHp,
      cleared: gem.hp <= 0 || twoA.unlocked,
      subCleared: "已击倒！继续向右 →",
      subFight: "击倒 Gemini 才能继续前进"
    } : {
      name: "鹈鹕骑士", hp: pel.hp, maxHp: pel.maxHp,
      cleared: pel.hp <= 0,
      subCleared: "已击倒！继续向右 →",
      subFight: "打倒鹈鹕骑士才能继续前进"
    };
  }
  if (scenePhase === "3B" && threeB.cine) { bossBar.style.display = "none"; return; }
  if (bossNameEl) bossNameEl.textContent = inf.name;
  bossBar.style.display = "";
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
  dodgeT: 0, dodgeCD: 0, dodgeX: 0, dodgeZ: 0,
  skillT: 0, skillHit: false,
  hurtCD: 0, hurtT: 0, regenDelay: 0, panPhase: 0
};
const st = {
  t: 0, combo: 0, comboTimer: 0, ko: 0,
  hitstop: 0, slowmo: 0, milestone: 0
};
const keys = { left: false, right: false, up: false, down: false };
const joystickAxis = { x: 0, y: 0, active: false }; // 手机摇杆原始方向（任意角度，按住时持续更新，用于不限方向的闪避）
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
const feel = { trauma: 0, punch: 0, camX: -5.54, camZ: 0, camDist: 1, followX: 0, shakeT: 0 };
// 关卡无缝推进：镜头 / 距离 / 玩家位置同步缓动，不再瞬移切屏
const stageTrans = {
  active: false, from: "", to: "", t: 0, dur: 1.2, dustT: 0,
  camFromX: 0, camToX: 0, distFrom: 1, distTo: 1, camX: 0, camDist: 1,
  xFrom: 0, xTo: 0, zFrom: 0, zTo: 0
};
function kickCamera(trauma, punch) {
  feel.trauma = Math.min(1.15, feel.trauma + trauma);
  feel.punch = Math.min(1, feel.punch + (punch || 0));
}
function updateCamera(realDt) {
  const cam = world.camera;
  feel.trauma = Math.max(0, feel.trauma - realDt * 2.2);
  feel.punch = Math.max(0, feel.punch - realDt * 4.0);
  const cfg = STAGE_CAM[scenePhase] || STAGE_CAM["1A"];
  let targetCamX, targetCamZ = 0, dist;
  if (stageTrans.active) {
    // 无缝切关：镜头中心 / 机位距离完全由转场缓动驱动
    targetCamX = stageTrans.camX; dist = stageTrans.camDist;
    feel.camX = targetCamX; feel.camDist = dist;
    feel.camZ += (0 - feel.camZ) * Math.min(1, realDt * 8);
  } else {
    dist = cfg.dist || 1;
    if (cut.active) {
      targetCamX = cut.camX;
    } else {
      // 街机式固定一屏：镜头锁定本关屏幕，不跟玩家横向滚动；保留少量纵向视差
      targetCamX = cfg.x;
      targetCamZ = (p.z - Z_MID) * CAM_Z_FOLLOW * dist;
    }
    feel.camX += (targetCamX - feel.camX) * Math.min(1, realDt * (cut.active ? 3.2 : 100));
    feel.camZ += (targetCamZ - feel.camZ) * Math.min(1, realDt * 3.2);
    feel.camDist += (dist - feel.camDist) * Math.min(1, realDt * 100);
    dist = feel.camDist;
  }
  feel.shakeT += realDt;
  const sh = feel.trauma * feel.trauma;
  const tt = feel.shakeT;
  const sx = (Math.sin(tt * 61) + Math.sin(tt * 97 + 1.3) * 0.6) * 0.032 * sh;
  const sy = (Math.sin(tt * 73 + 2.1) + Math.sin(tt * 113) * 0.6) * 0.028 * sh;
  const zoom = feel.punch;
  cam.fov = camBase.fov - zoom * 2.8;
  cam.updateProjectionMatrix();
  cam.position.set(feel.camX + sx, camBase.y * dist + sy - zoom * 0.02, camBase.z * dist + feel.camZ - zoom * 0.16);
  cam.lookAt(feel.camX + sx * 0.4, camBase.lookY * dist + sy * 0.4, camBase.lookZ * dist + feel.camZ);
  world.setFocus(feel.camX, p.z);
}

// ================= 关卡无缝衔接（镜头平移 + 玩家自动跑进下一屏） =================
function hideCastMember(e) {
  e.state = "wait";
  e.ch.root.visible = false; e.tag.style.display = "none"; e.tag.style.opacity = 1;
  e.perf.ghosts.clear(); e.perf.flash.hide();
}
// keep 可传单关或 [from, to]：转场时起点关的 NPC 留在原地被镜头甩在身后，终点关已就位等待镜头扫入
function stageDynamicsHideExcept(keep) {
  const on = typeof keep === "string" ? [keep] : keep;
  const has = (ph) => on.indexOf(ph) >= 0;
  if (!has("1A")) { pelicanModel.group.visible = false; pelTag.style.display = "none"; }
  if (!has("1B")) {
    [gem, doubao, glm].forEach(hideCastMember);
    cut.active = false; ernieSeat.group.visible = false;
  }
  if (!has("2A")) {
    [qwenA, qwenB, qwenC, qwenShop, hunyuan, hydrogen].forEach(hideCastMember);
    hydrogenBalloon.group.visible = false; hunyuanBall.visible = false;
    traffic2A.cars.forEach(function (c) { c.group.visible = false; });
  }
  if (!has("2B")) {
    [kimi, grok, optimus].forEach(hideCastMember);
    kimiSign.group.visible = false; car2B.group.visible = false; roadsterTag.style.display = "none";
  }
  if (!has("3A")) { [minimax, haiku, llama].forEach(hideCastMember); }
}
function startStagePan(to) {
  if (stageTrans.active || scenePhase === to) return;
  const from = scenePhase;
  const fromCfg = STAGE_CAM[from] || STAGE_CAM["1A"];
  const toCfg = STAGE_CAM[to] || STAGE_CAM["1A"];
  const enter = STAGE_ENTER[to];
  if (!enter) return;
  if (to === "1B") oneB.entered = true;
  else if (to === "2A") twoA.entered = true;
  else if (to === "2B") twoB.entered = true;
  else if (to === "3A") threeA.entered = true;
  else if (to === "3B") threeB.entered = true;
  keys.left = keys.right = keys.up = keys.down = false;
  attackQueued = jumpQueued = dodgeQueued = skillQueued = false;
  p.atkT = 0; p.atkHit = false; p.skillT = 0; p.skillHit = false; p.dodgeT = 0;
  p.jump = 0; p.vj = 0; p.onGround = true; p.moving = false;
  P.sSquash.reset(0); P.sTilt.reset(0);
  stageDynamicsHideExcept([from, to]);
  setStage3ASceneryVisible(to !== "3B"); // 转场途中保留 3A 樱花园，镜头扫入星穹舞台
  if (to === "1B") prepare1B();
  else if (to === "2A") prepare2A();
  else if (to === "2B") prepare2B();
  else if (to === "3A") prepare3A();
  else if (to === "3B") { prepare3B(); threeB.fadeStarted = false; } // 星穹转场：先让镜头扫进星空舞台，临近抵达再暗场切入过场
  const camFromX = feel.camX, distFrom = feel.camDist || fromCfg.dist || 1;
  const camToX = toCfg.x, distTo = toCfg.dist || 1;
  const delta = Math.abs(camToX - camFromX);
  stageTrans.active = true; stageTrans.from = from; stageTrans.to = to;
  stageTrans.t = 0; stageTrans.dustT = 0;
  stageTrans.dur = clamp(0.35 + delta / 9.5, 1.0, 1.65);
  stageTrans.camFromX = camFromX; stageTrans.camToX = camToX; stageTrans.distFrom = distFrom; stageTrans.distTo = distTo;
  stageTrans.camX = camFromX; stageTrans.camDist = distFrom;
  stageTrans.xFrom = WX(p.x); stageTrans.xTo = enter.x; stageTrans.zFrom = p.z; stageTrans.zTo = enter.z;
  if (bossBar) bossBar.style.display = "none";
  audio.sfx("jump");
  showToast("前往" + (STAGE_TITLE[to] || to) + " →", Math.min(1.6, stageTrans.dur));
}
function updateStagePan(dt) {
  const T = stageTrans;
  if (!T.active) return;
  T.t = Math.min(T.dur, T.t + dt);
  const k = T.dur > 0 ? T.t / T.dur : 1;
  const e = k * k * (3 - 2 * k);
  T.camX = T.camFromX + (T.camToX - T.camFromX) * e;
  T.camDist = T.distFrom + (T.distTo - T.distFrom) * e;
  if (T.to === "3B" && k > 0.62 && !threeB.fadeStarted) {
    threeB.fadeStarted = true;
    ui3b.fade(true); // 镜头扫过 3A 樱花园进入星穹舞台后，临走暗场遮掉 3A 布景切换
  }
  p.x = PX_WX(T.xFrom + (T.xTo - T.xFrom) * e);
  p.z = T.zFrom + (T.zTo - T.zFrom) * e;
  p.face = 1; p.moving = true; p.onGround = true; p.jump = 0; p.vj = 0; p.atkT = 0; p.dodgeT = 0; p.skillT = 0;
  p.panPhase += dt * 13.5;
  T.dustT += dt;
  if (T.dustT >= 0.11) { T.dustT = 0; dustAt(p.x - 16, 2, p.z); }
  if (T.from === "2A" || T.to === "2A") traffic2A.update(dt);
  if (T.t >= T.dur) finishStagePan();
}
function finishStagePan() {
  const T = stageTrans;
  if (!T.active) return;
  const to = T.to;
  p.x = PX_WX(T.xTo); p.z = clamp(T.zTo, Z_MIN, Z_MAX); p.moving = false; p.face = 1; p.onGround = true; p.jump = 0; p.vj = 0;
  keys.left = keys.right = keys.up = keys.down = false;
  attackQueued = jumpQueued = dodgeQueued = skillQueued = false;
  const cfg = STAGE_CAM[to] || STAGE_CAM["1A"];
  feel.camX = cfg.x; feel.camDist = cfg.dist || 1; feel.camZ = 0;
  T.active = false;
  if (to === "1B") begin1B();
  else if (to === "2A") begin2A();
  else if (to === "2B") begin2B();
  else if (to === "3A") begin3A();
  else if (to === "3B") begin3B();
  T.from = ""; T.to = ""; T.t = 0; T.camX = cfg.x; T.camDist = cfg.dist || 1;
}

// ---------- 输入 ----------
function press(code, down) {
  if (window.STORY_ACTIVE || cut.active || stageTrans.active || threeB.cine || ending.active) return; // 开场剧情 / 1B 过场 / 无缝转场 / 3B 过场 / 结局期间不响应战斗操作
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
    // 闪避方向用摇杆原始角度（不量化成 8 向）：只要推出中心死区，就记录完整单位方向
    if (Math.hypot(cx, cy) > 8 && len > 0) {
      joystickAxis.x = dx / len;
      joystickAxis.y = dy / len;
      joystickAxis.active = true;
    } else {
      joystickAxis.x = 0;
      joystickAxis.y = 0;
      joystickAxis.active = false;
    }
  }
  function end(ev) {
    if (!ev || pid === null || ev.pointerId !== pid) return;
    pid = null;
    keys.left = false; keys.right = false; keys.up = false; keys.down = false;
    joystickAxis.x = 0; joystickAxis.y = 0; joystickAxis.active = false;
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
  if (e === astra && (threeB.cine || threeB.meteor.active || threeB.cleared)) return false; // 过场 / 全屏流星 / 结算期间 Astra 无敌
  const perf = e.perf, style = e.style;
  const w = 1 / style.weight;
  e.hp -= 1;
  if (e === astra && e.hp > 0 && !threeB.halfTriggered && e.hp <= Math.floor(e.maxHp / 2)) {
    // 半血：触发 15 秒全屏流星（不再出 QTE，纯走位/闪避生存）
    threeB.halfTriggered = true;
    comicAt("星穹半血·全屏流星将临！", e.x, GROUND - 400, "#ff7ad9", 32, e.z);
    updateBossHud();
  }
  if (opts.fromAlly) {
    // 友军 MiniMax 的麦克风只做轻硬直，不打断 Haiku 出刀，避免被无限连到死
    e.hitT = 0.3; e.stun = 0.32;
  } else {
    e.hitT = 0.55; e.stun = 0.95;
    e.atkWind = 0; e.atkRecover = 0; e.atkHit = false; e.atkCD = Math.max(e.atkCD || 0, 0.5);
  }
  if (e.kind === "neutral") { e.angerT = 3.2; neutralMood(e, true); } // 中立单位挨打会反击
  if (e === haiku && !opts.fromAlly) threeA.aggroT = 4.2; // 被玩家打中后优先盯玩家
  // MiniMax 把 Haiku 打到 3 血就收手让玩家补刀（保证最后一击属于玩家，不会场外自动通关）
  if (e === haiku && opts.fromAlly && e.hp <= 3 && !threeA.allyYield) {
    threeA.allyYield = true; threeA.aggroT = 0;
    comicAt("接下来交给你了，大肥鱼!", minimax.x, GROUND - 370, "#ee6780", 30, minimax.z);
    audio.sfx("pop");
  }
  // 打断 Grok 的召唤技能（读条中被打 → 召唤失败，过一会儿重试）
  if (e === grok && e.summonCast > 0) {
    e.summonCast = 0; e.summonCD = 2.8;
    comicAt("召唤被打断!", e.x, GROUND - 330, "#ffd84d", 28, e.z);
    audio.sfx("pop");
  }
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
  if (e.kind !== "ally") { st.ko++; koEl.textContent = st.ko; }
  st.slowmo = Math.max(st.slowmo, e.kind === "ally" ? 0.2 : FEEL.slowmoKO);
  st.hitstop = Math.max(st.hitstop, FEEL.hitstopHeavy);
  kickCamera(e.kind === "ally" ? 0.35 : FEEL.shakeKO, e.kind === "ally" ? 0.18 : FEEL.zoomKO);
  audio.sfx("ko");
  const words = e === astra ? ["星穹……落幕了……", "SOTA……吗……", "光……熄灭了……"] : e === haiku ? ["撒由那拉！"] : e.kind === "ally" ? ["MiniMax 倒下了…", "镜头…交给你了…", "唔…"] : pStyle.words.ko;
  comicAt(words[(Math.random() * words.length) | 0], e.x, GROUND - 340, "#ffb02e", 36, e.z);
  burstBubbles(e.x, GROUND - 200, 8, e.z);
  world.fx.spawnRing(WX(e.x), GROUND_Y + 0.1, e.z, 0xffd84d, { scale: 1.7, life: 0.5 });
  world.fx.spawnDebris(WX(e.x), 0.1, e.z + 0.05, "dust", 8);
  // 1B 通关：击倒 Gemini 开放通往 2A 的屏幕出口
  if (e === gem && !twoA.unlocked) {
    twoA.unlocked = true;
    twoA.hintCD = 0;
    updateBossHud();
    showToast("Gemini 被击倒！继续往右走到屏幕边缘 →", 3.8);
  }
  // 2B 通关：击倒 Grok 后 Optimus 停机，屏幕右侧出口开放
  if (e === grok && !twoB.cleared) {
    twoB.cleared = true;
    twoB.hintCD = 0;
    if (optimus.state === "walk") {
      optimus.hp = 0; optimus.state = "ko"; optimus.koT = 1.05;
      optimus.kvx = (optimus.x >= e.x ? 1 : -1) * 520; optimus.kvz = -0.8;
      optimus.vj = 420; optimus.jump = Math.max(optimus.jump, 2); optimus.flash = 1;
      optimus.spin = 0; optimus.spinV = 720; optimus.bounces = 0;
      refreshHp(optimus);
      comicAt("Optimus 停机！", optimus.x, GROUND - 330, "#9fe8ff", 28, optimus.z);
    }
    updateBossHud();
    showToast("Grok 被击倒！继续往右走到屏幕边缘 →", 4.0);
  }
  // 3A 通关：击倒 Haiku 后开放屏幕右侧出口
  if (e === astra && !threeB.cleared) {
    // 最终 Boss 击破：星穹落幕 → 稍后进入尾声（成为 SOTA → 梦醒 → 开向地平线）
    threeB.cleared = true; threeB.winT = 0; threeB.activeSkill = null;
    clearThreeBHostiles();
    astraAura.visible = false;
    if (bossBar) bossBar.style.display = "none";
    updateBossHud();
    showToast("Astra 被击倒！大肥鱼成为了 SOTA！", 3.8);
    comicAt("SOTA 诞生！", PX_WX(ASTRA_X), GROUND - 370, "#ffe36b", 38, ASTRA_Z);
    kickCamera(0.9, 0.45);
  }
  if (e === haiku && !threeA.cleared) {
    threeA.cleared = true; threeA.hintCD = 0;
    updateBossHud();
    showToast("Haiku 被击倒！MiniMax 赢下了对打，继续往右走到屏幕边缘 →", 4.0);
    if (minimax.state === "walk") {
      minimax.walkPhase = 0; minimax.face = 1;
      comicAt("赢啦！独家头条！", minimax.x, GROUND - 350, "#ee6780", 30, minimax.z);
    }
  }
}

// 多米诺：被打飞的 AI 娘撞到同伴 → 连锁击飞
function tryDomino(e) {
  if (e.state !== "walk" && e.state !== "ko") return;
  if (e.kind === "ally") return; // 友军不会被玩家或 Haiku 当成骨牌撞伤
  if (e.dominoCD > 0) return;
  const speed = Math.abs(e.kvx || 0);
  if (speed < 180) return;
  const dir = e.kvx >= 0 ? 1 : -1;
  for (let i = 0; i < enemies.length; i++) {
    const o = enemies[i];
    if (o === e || o.state !== "walk") continue;
    if (o.kind === "ally") continue;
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

// 2A 过马路：玩家的攻击/技能也能把来往车辆打飞（飞出的车暂时不撞人，落回车道口重新驶入）
function hitTraffic2A(range, zTol, strength) {
  const knocked = [];
  if (scenePhase !== "2A") return knocked;
  traffic2A.cars.forEach(function (c) {
    if (c.flyT > 0) return;
    const cx = PX_WX(c.x), dx = cx - p.x;
    if (Math.abs(dx) > range + 96) return;
    if (Math.abs((c.z - p.z) * PX_PER_M) > zTol + 222) return;
    if (dx * p.face < -60 && strength !== 3) return;
    const dir = dx >= 0 ? 1 : -1;
    if (traffic2A.knock(c, dir, strength)) {
      knocked.push({ x: cx, z: c.z });
      burstStars(cx, GROUND - 210, strength === 3 ? 10 : 6, c.z);
      burstBubbles(cx, GROUND - 160, strength === 3 ? 6 : 4, c.z);
      world.fx.spawnRing(WX(cx), GROUND_Y + 0.55, c.z, 0xffe28a, { scale: strength === 3 ? 1.5 : 1.15, life: 0.34 });
      world.fx.spawnDebris(WX(cx), 0.4, c.z, "dust", 8);
      audio.sfx("hit");
    }
  });
  return knocked;
}

function doHit() {
  const strength = p.step;
  const range = strength === 3 ? 235 : 195;
  const zTol = strength === 3 ? 190 : 105; // 纵深容差（像素当量，1 米 = 220）
  const hitXs = [];
  let elevMiss = null;
  enemies.forEach(function (e) {
    if (e.state !== "walk" || e.kind === "ally") return;
    const dx = e.x - p.x;
    if (Math.abs(dx) > range) return;
    if (Math.abs((e.z - p.z) * PX_PER_M) > zTol) return;
    if (dx * p.face < -30 && strength !== 3) return;
    // 浮空单位：不跳起来打不到（Astra 虽悬浮但体型巨大，站在地面也能打到）
    if (e !== astra && e.floatY > 0.06 && p.jump < ELEV_JUMP_MIN) {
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
  // 2B：Roadster 车体（沿 X 轴横停/冲撞时也能打）
  if (scenePhase === "2B" && twoB.phase === "car" && car2B.active && car2B.hp > 0) {
    const cx = PX_WX(car2B.x), dxc = cx - p.x;
    if (Math.abs(dxc) <= range + 70 && Math.abs((car2B.z - p.z) * PX_PER_M) <= zTol + 38 && !(dxc * p.face < -40 && strength !== 3)) {
      const cdir = dxc >= 0 ? 1 : -1;
      if (damageRoadster(cdir, strength)) hitXs.push(cx);
    }
  }
  // 2A：来往车辆（打飞）
  const carsHit = hitTraffic2A(range, zTol, strength);
  carsHit.forEach(function (c) { hitXs.push(c.x); });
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
    if (carsHit.length) comicAt(heavy ? "车子飞咯——！" : "哐！打飞了！", carsHit[0].x, GROUND - 375, "#ffd84d", 34, p.z);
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
// 8 向 / 任意角度闪避：移动端直接取摇杆角度（不限制方向），键盘按方向键组合（斜向归一化），无输入时朝当前面向
function currentDodgeDir(moveX, moveZ) {
  if (joystickAxis.active) {
    const jl = Math.hypot(joystickAxis.x, joystickAxis.y) || 1;
    return { x: joystickAxis.x / jl, z: joystickAxis.y / jl };
  }
  let dx = moveX, dz = moveZ;
  if (dx === 0 && dz === 0) dx = p.face;
  const len = Math.hypot(dx, dz) || 1;
  return { x: dx / len, z: dz / len };
}
function startDodge(dx, dz) {
  const len = Math.hypot(dx, dz) || 1;
  dx /= len; dz /= len;
  p.dodgeX = dx; p.dodgeZ = dz;
  if (Math.abs(dx) > 0.15) p.face = dx > 0 ? 1 : -1;
  p.dodgeT = DODGE_DUR; p.dodgeCD = DODGE_CD;
  p.atkT = 0; p.atkHit = false;
  P.sSquash.impulse(-3.4);
  P.sTilt.impulse(-dx * 4.6);
  P.sTailY.impulse(-dx * 3.4);
  P.sTailX.impulse(4.2);
  audio.sfx("jump");
  dustAt(p.x - dx * 36, 5, clamp(p.z - dz * 0.16, Z_MIN, Z_MAX));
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
    if (e.state !== "walk" || e.kind === "ally") return;
    const dx = e.x - p.x;
    if (Math.abs(dx) > 300) return;
    if (Math.abs((e.z - p.z) * PX_PER_M) > 235) return;
    if (e !== astra && e.floatY > 0.06 && p.jump < ELEV_JUMP_MIN) {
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
  if (scenePhase === "2B" && twoB.phase === "car" && car2B.active && car2B.hp > 0) {
    const cx = PX_WX(car2B.x);
    if (Math.abs(cx - p.x) <= 360 && Math.abs((car2B.z - p.z) * PX_PER_M) <= 280) {
      const dir = cx >= p.x ? 1 : -1;
      if (damageRoadster(dir, 3)) hits++;
    }
  }
  const carsHit = hitTraffic2A(300, 235, 3);
  if (carsHit.length) {
    hits += carsHit.length;
    comicAt(carsHit.length > 1 ? "车子全飞啦！" : "车子飞咯——！", carsHit[0].x, GROUND - 380, "#ffd84d", 34, p.z);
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
  // 1A 通关：开放屏幕右侧前往 1B 的出口
  if (!oneB.unlocked) {
    oneB.unlocked = true;
    oneB.hintCD = 0;
    updateBossHud();
    showToast("鹈鹕骑士被击倒！继续往右走到屏幕边缘 →", 3.6);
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
const _camDir = new THREE.Vector3();
function arcadeWorldBounds(z) {
  const cam = world.camera;
  cam.getWorldDirection(_camDir);
  const depth = (0.08 - cam.position.y) * _camDir.y + (z - cam.position.z) * _camDir.z;
  const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5)) * cam.aspect;
  const lim = Math.max(0.85, depth * tanH * 0.86 - 0.3);
  let left = cam.position.x - lim;
  // 1A 开场下车点：保证大肥鱼从 Intro 站定的位置原样交接给主游戏（不被屏幕边缘夹走）
  if (scenePhase === "1A") left = Math.min(left, INTRO_SPAWN.x - 0.05);
  return [left, cam.position.x + lim];
}
// 街机式屏幕边界：按当前镜头与玩家纵深实时算可见范围，玩家走不出屏幕
function currentXBounds() {
  const b = arcadeWorldBounds(p.z);
  return [PX_WX(b[0]), PX_WX(b[1])];
}
// 击飞/反弹时各屏敌人的横向夹取范围（大致在屏幕内弹回）
function enemyCastBounds(e) {
  const cfg = STAGE_CAM[scenePhase] || STAGE_CAM["1A"];
  const half = scenePhase === "1A" ? 3.0 : scenePhase === "1B" ? 2.75 : 3.9;
  return [PX_WX(cfg.x - half), PX_WX(cfg.x + half)];
}
// 实体阻挡：角色不能穿过敌人、鹈鹕和彼此
function playerBlockXZ() {
  const bounds = currentXBounds();
  for (let it = 0; it < 2; it++) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.state !== "walk" || e.floatY > 0.06 || e.kind === "ally") continue;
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
    // 2A 街边奶茶摊实体阻挡（矩形）
    if (scenePhase === "2A") {
      const px = WX(p.x), ox = px - MILKTEA2A.x, oz = p.z - MILKTEA2A.z;
      const hw = MILKTEA2A.w / 2 + PLAYER_R, hd = MILKTEA2A.d / 2 + PLAYER_R;
      if (Math.abs(ox) < hw && Math.abs(oz) < hd) {
        if (hw - Math.abs(ox) < hd - Math.abs(oz)) {
          p.x = PX_WX(MILKTEA2A.x + (ox >= 0 ? 1 : -1) * hw);
        } else {
          p.z = clamp(MILKTEA2A.z + (oz >= 0 ? 1 : -1) * hd, Z_MIN, Z_MAX);
        }
      }
    }
    p.x = clamp(p.x, bounds[0], bounds[1]);
    p.z = clamp(p.z, Z_MIN, Z_MAX);
  }
}
function enemyBlockXZ(e) {
  if (e.state !== "walk") return;
  for (let it = 0; it < 2; it++) {
    // 不穿玩家（友军 MiniMax 不挡玩家，方便玩家穿过她直面 Haiku）
    let dx, dz, d;
    if (e.kind !== "ally") {
      const pr = (e.radius || 0.27) + PLAYER_R;
      dx = WX(e.x) - WX(p.x); dz = e.z - p.z; d = Math.hypot(dx, dz);
      if (d < pr) {
        if (d < 1e-4) { dx = e.x >= p.x ? 1 : -1; dz = 0; d = 1; }
        const push = pr - d;
        e.x += (dx / d) * push * PX_PER_M;
        e.z = clamp(e.z + (dz / d) * push, Z_MIN, Z_MAX);
      }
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
    const xb = enemyCastBounds(e);
    e.x = clamp(e.x, xb[0], xb[1]);
    e.z = clamp(e.z, Z_MIN, Z_MAX);
  }
}
function updatePlayer(dt) {
  let moveX = 0, moveZ = 0, wantAttack = attackQueued, wantJump = jumpQueued, wantDodge = dodgeQueued, wantSkill = skillQueued;
  attackQueued = false; jumpQueued = false; dodgeQueued = false; skillQueued = false;
  let target = null, best = 1e9;
  enemies.forEach(function (e) {
    if (e.state !== "walk" || e.kind === "ally") return;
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
  if (wantDodge && p.dodgeCD <= 0 && p.dodgeT <= 0 && p.skillT <= 0 && p.onGround) {
    const dd = currentDodgeDir(moveX, moveZ);
    startDodge(dd.x, dd.z);
  }

  p.moving = (moveX !== 0 || moveZ !== 0) && p.atkT <= 0 && p.dodgeT <= 0 && p.skillT <= 0;
  const bounds = currentXBounds();
  const xMin = bounds[0], xMax = bounds[1];
  // 位移：闪避冲刺 > 技能定身 > 普通行走（左右 + 上下纵深）；闪避按单位方向（8 向或摇杆任意角度）冲刺
  if (p.dodgeT > 0) {
    const dk = p.dodgeT / DODGE_DUR;
    const sp = 760 * (0.4 + 0.6 * dk); // 横向像素/秒当量；纵向按同一米制速度换算（sp * U 米/秒）
    p.x = clamp(p.x + p.dodgeX * sp * dt, xMin, xMax);
    p.z = clamp(p.z + p.dodgeZ * sp * U * dt, Z_MIN, Z_MAX);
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
  // 屏幕右缘出口：未清场只提示；清场后走到右缘切下一屏
  if (oneB.hintCD > 0) oneB.hintCD = Math.max(0, oneB.hintCD - dt);
  if (scenePhase === "1A" && !oneB.unlocked && moveX > 0 && p.x >= xMax - 1 && p.atkT <= 0 && p.dodgeT <= 0 && oneB.hintCD <= 0) {
    oneB.hintCD = 1.8;
    comicAt("先打倒鹈鹕骑士!", p.x, GROUND - 330, "#ffb02e", 26, p.z);
  }
  if (twoA.hintCD > 0) twoA.hintCD = Math.max(0, twoA.hintCD - dt);
  if (scenePhase === "1B" && !twoA.unlocked && moveX > 0 && p.x >= xMax - 1 && p.atkT <= 0 && p.dodgeT <= 0 && twoA.hintCD <= 0) {
    twoA.hintCD = 1.8;
    comicAt("先击倒 Gemini!", p.x, GROUND - 330, "#ffb02e", 26, p.z);
  }
  if (twoB.hintCD > 0) twoB.hintCD = Math.max(0, twoB.hintCD - dt);
  if (scenePhase === "2B" && !twoB.cleared && moveX > 0 && p.x >= xMax - 1 && p.atkT <= 0 && p.dodgeT <= 0 && twoB.hintCD <= 0) {
    twoB.hintCD = 1.8;
    comicAt("先打倒 Grok 才能前进!", p.x, GROUND - 330, "#ffb02e", 26, p.z);
  }
  if (threeA.hintCD > 0) threeA.hintCD = Math.max(0, threeA.hintCD - dt);
  if (scenePhase === "3A" && !threeA.cleared && moveX > 0 && p.x >= xMax - 1 && p.atkT <= 0 && p.dodgeT <= 0 && threeA.hintCD <= 0) {
    threeA.hintCD = 1.8;
    comicAt("先打倒 Haiku 才能前进!", p.x, GROUND - 330, "#ff9a5c", 26, p.z);
  }
  // 屏幕右缘无缝进下一屏：镜头缓动扫过去，玩家一路跑进新场景（1A→1B→2A→2B→3A），3A 清场后走到右缘进 3B 完工卡
  if (scenePhase === "1A" && oneB.unlocked && !oneB.entered && moveX > 0 && p.x >= xMax - 1) { startStagePan("1B"); return; }
  if (scenePhase === "1B" && twoA.unlocked && !twoA.entered && moveX > 0 && p.x >= xMax - 1) { startStagePan("2A"); return; }
  if (scenePhase === "2A" && !twoB.entered && moveX > 0 && p.x >= xMax - 1) { startStagePan("2B"); return; }
  if (scenePhase === "2B" && twoB.cleared && moveX > 0 && p.x >= xMax - 1) { startStagePan("3A"); return; }
  if (scenePhase === "3A" && threeA.cleared && moveX > 0 && p.x >= xMax - 1) { startStagePan("3B"); return; }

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

// 走进已开放的 2A 入口：进入城市马路关卡（4 车道来往车辆 + 对面 Hunyuan / Hydrogen）
function prepare2A() {
  const Q = [qwenA, qwenB, qwenC, hunyuan, hydrogen, qwenShop];
  Q.forEach(function (e, i) {
    e.x = e.homeX; e.z = e.homeZ; e.face = (i < 3) ? 1 : -1; e.hp = e.maxHp; e.state = "wait";
    resetEnemyTransforms(e);
    e.ch.root.visible = true; e.tag.style.display = "none";
    refreshHp(e); neutralMood(e, false);
  });
  hydrogen.floatY = hydrogen.hoverBase;
  hydrogenBalloon.group.visible = false; hunyuanBall.visible = false;
  traffic2A.reset();
  traffic2A.cars.forEach(function (c) { c.group.visible = true; });
}
function begin2A() {
  scenePhase = "2A";
  stageDynamicsHideExcept("2A");
  [qwenA, qwenB, qwenC, hunyuan, hydrogen, qwenShop].forEach(function (e) {
    e.state = "walk"; e.ch.root.visible = true; e.tag.style.display = ""; refreshHp(e); neutralMood(e, false);
  });
  hydrogen.floatY = hydrogen.hoverBase;
  hydrogenBalloon.group.visible = false; hunyuanBall.visible = false;
  traffic2A.reset();
  traffic2A.cars.forEach(function (c) { c.group.visible = true; });
  updateBossHud(); updateCombatHud();
  showToast("小心来往车辆（攻击能把车打飞！），走到马路对面 →", 3.6);
  audio.sfx("pop");
}
// 瞬移版（QA / 调试用；正式流程走 startStagePan 无缝推进）
function enter2A() {
  if (twoA.entered) return;
  twoA.entered = true;
  keys.left = keys.right = keys.up = keys.down = false;
  attackQueued = jumpQueued = dodgeQueued = skillQueued = false;
  p.atkT = 0; p.skillT = 0; p.dodgeT = 0; p.atkHit = false; p.jump = 0; p.vj = 0; p.onGround = true; p.moving = false;
  p.x = PX_WX(STAGE_ENTER["2A"].x); p.z = STAGE_ENTER["2A"].z; p.face = 1;
  feel.camX = STAGE_CAM["2A"].x; feel.camDist = STAGE_CAM["2A"].dist; feel.camZ = 0;
  stageDynamicsHideExcept("2A");
  prepare2A();
  begin2A();
  updateCamera(0.016);
}

// ================= 场景 2B：Kimi 在路边举牌（中立，不被撞飞） → Grok 开着 1 滴血的 Roadster 冲来 → 打爆 Roadster → Grok + Optimus =================
function prepare2B() {
  [kimi, grok, optimus].forEach(function (e) {
    e.state = "wait"; e.ch.root.visible = false; e.tag.style.display = "none";
    e.x = e.homeX; e.z = e.homeZ; e.face = -1; e.hp = e.maxHp; resetEnemyTransforms(e); refreshHp(e);
  });
  // 镜头从 2A 扫过来时：Kimi 先举着「国模完蛋了」站在街边，Grok 的 Roadster 还没冲进来
  kimi.x = PX_WX(28.55); kimi.z = -0.92; kimi.face = -1; kimi.hp = kimi.maxHp; kimi.state = "wait";
  resetEnemyTransforms(kimi); kimi.ch.root.visible = true; kimi.tag.style.display = "none"; refreshHp(kimi); neutralMood(kimi, false);
  grok.x = PX_WX(27.6); grok.z = 0.5; grok.hp = grok.maxHp; grok.state = "wait";
  grok.summonCast = 0; grok.summonCD = 0.4; grok.tag.style.display = "none";
  resetEnemyTransforms(grok); grok.ch.root.visible = false;
  optimus.x = PX_WX(29.3); optimus.z = 1.35; optimus.hp = optimus.maxHp; optimus.state = "wait";
  optimus.ch.root.visible = false; optimus.tag.style.display = "none";
  twoB.phase = "idle"; twoB.cleared = false; twoB.hintCD = 0;
  twoB.optimusSummoned = false; twoB.summonX = null; twoB.summonZ = null; twoB.getupT = 0; twoB.summonPulseT = 0;
  kimiSign.group.visible = true;
  kimiSign.group.position.set(WX(kimi.x) - 0.05, GROUND_Y - 0.02, kimi.z + 0.12);
  kimiSign.group.rotation.z = 0;
  car2B.active = false; car2B.mode = "idle"; car2B.hp = car2B.maxHp; car2B.maxHp = 1; car2B.group.visible = false;
  refreshRoadsterHp(); roadsterTag.style.display = "none";
}
function begin2B() {
  twoB.entered = true; twoB.phase = "intro"; twoB.cleared = false; twoB.hintCD = 0;
  scenePhase = "2B";
  stageDynamicsHideExcept("2B");
  [kimi, grok, optimus].forEach(function (e) { e.ch.root.visible = false; e.tag.style.display = "none"; });
  // Kimi 在场举牌
  kimi.x = PX_WX(28.55); kimi.z = -0.92; kimi.face = -1; kimi.hp = kimi.maxHp; kimi.state = "walk";
  resetEnemyTransforms(kimi); kimi.ch.root.visible = true; kimi.tag.style.display = ""; refreshHp(kimi); neutralMood(kimi, false);
  // Grok 在驾驶座
  grok.x = PX_WX(27.6); grok.z = 0.5; grok.face = -1; grok.hp = grok.maxHp; grok.state = "car";
  grok.summonCast = 0; grok.summonCD = 0.4; grok.tag.style.display = "none";
  resetEnemyTransforms(grok); grok.state = "car"; grok.ch.root.visible = true;
  optimus.x = PX_WX(29.3); optimus.z = 1.35; optimus.hp = optimus.maxHp; optimus.state = "wait";
  optimus.ch.root.visible = false; optimus.tag.style.display = "none";
  twoB.optimusSummoned = false; twoB.summonX = null; twoB.summonZ = null; twoB.summonPulseT = 0;
  kimiSign.group.visible = true; kimiSign.group.position.set(WX(kimi.x) - 0.05, GROUND_Y, kimi.z + 0.1); kimiSign.group.rotation.z = 0;
  // Roadster 从右侧冲入
  car2B.x = 33.45; car2B.z = 0.5; car2B.homeX = 27.35; car2B.hp = car2B.maxHp; car2B.maxHp = 1;
  car2B.mode = "intro"; car2B.timer = 0; car2B.dir = -1; car2B.hitT = 0; car2B.active = false; car2B.wheelSpin = 0;
  car2B.group.visible = true; car2B.group.position.set(car2B.x, 0.085, car2B.z);
  car2B.group.rotation.set(0, Math.PI, 0);
  refreshRoadsterHp(); roadsterTag.style.display = "none";
  updateBossHud(); updateCombatHud();
  showToast("Kimi 在路边举牌，Grok 开着 1 滴血的 Roadster 冲过来了！", 3.4);
  audio.sfx("stun");
}
function enter2B() {
  if (twoB.entered) return;
  twoB.entered = true; twoB.phase = "intro"; twoB.cleared = false; twoB.hintCD = 0;
  scenePhase = "2B";
  keys.left = keys.right = keys.up = keys.down = false;
  attackQueued = jumpQueued = dodgeQueued = skillQueued = false;
  p.atkT = 0; p.skillT = 0; p.dodgeT = 0; p.atkHit = false; p.jump = 0; p.vj = 0; p.onGround = true; p.moving = false;
  p.x = PX_WX(STAGE_ENTER["2B"].x); p.z = STAGE_ENTER["2B"].z; p.face = 1;
  feel.camX = STAGE_CAM["2B"].x; feel.camDist = STAGE_CAM["2B"].dist; feel.camZ = 0;
  stageDynamicsHideExcept("2B");
  prepare2B();
  begin2B();
  updateCamera(0.016);
}

function damageRoadster(dir, strength) {
  if (!car2B.active || car2B.hp <= 0 || twoB.phase !== "car") return false;
  car2B.hp -= 1; car2B.hitT = 0.42;
  car2B.x = clamp(car2B.x + dir * (strength === 3 ? 0.28 : 0.12), 25.7, 38.6);
  refreshRoadsterHp(); updateBossHud();
  kickCamera(strength === 3 ? 0.4 : 0.22, strength === 3 ? 0.3 : 0.12);
  audio.sfx("hit");
  if (Math.random() < 0.55) audio.sfx("slap");
  comicAt(["哐!", "车壳凹了!", "别砸我车!", "咔嚓!"][(Math.random() * 4) | 0], PX_WX(car2B.x), GROUND - 330, "#ff7a9c", 30, car2B.z);
  burstStars(PX_WX(car2B.x), GROUND - 210, strength === 3 ? 9 : 5, car2B.z);
  world.fx.spawnDebris(WX(PX_WX(car2B.x)), 0.55, car2B.z + 0.05, "dust", 5);
  world.fx.spawnRing(WX(PX_WX(car2B.x)), 0.5, car2B.z, 0xfff1dc, { scale: 1.2, life: 0.3 });
  if (car2B.hp <= 0) breakRoadster(dir);
  return true;
}

function grokSeat() {
  const left = car2B.dir < 0;
  return {
    x: car2B.x + (left ? 0.34 : -0.34),
    z: car2B.z + (left ? -0.26 : 0.26),
    yaw: (left ? -1 : 1) * (Math.PI / 2 - 0.18)
  };
}
function grokCarPose(dt) {
  const s = grokSeat(), t = st.t;
  const pose = makePose();
  pose.px = s.x; pose.py = 0.14 + Math.abs(Math.sin(t * 7.5)) * 0.014; pose.pz = s.z;
  pose.yaw = s.yaw; pose.face = "open";
  pose.tiltZ = Math.sin(t * 3.2) * 0.018 + (car2B.mode === "aim" ? Math.sin(t * 34) * 0.03 : 0);
  pose.rigY = 0; pose.sx = 1; pose.sy = 1; pose.sz = 1;
  pose.torso = [0.12, Math.sin(t * 4) * 0.06, 0];
  pose.head = [0.02, Math.sin(t * 2.2) * 0.16, 0];
  pose.armA = [-1.05, 0, -0.22]; pose.armB = [-1.05, 0, 0.22];
  pose.forearmA = [-0.62, 0, 0]; pose.forearmB = [-0.62, 0, 0];
  pose.footA = [-0.2, 0, 0]; pose.footB = [-0.2, 0, 0];
  pose.shinA = [0.3, 0, 0]; pose.shinB = [0.3, 0, 0];
  pose.tailL = [Math.sin(t * 3.1) * 0.18, 0, 0]; pose.tailR = [Math.sin(t * 3.1 + 0.8) * 0.18, 0, 0];
  pose.hairback = [-0.12 + Math.sin(t * 2.4) * 0.05, 0, 0];
  applyPose(grok.ch, pose);
}

function breakRoadster(dir) {
  car2B.active = false; car2B.mode = "wreck"; car2B.group.visible = false;
  roadsterTag.style.display = "none";
  twoB.phase = "fall";
  twoB.optimusSummoned = false; twoB.getupT = 0; twoB.summonPulseT = 0;
  // 爆炸演出
  st.slowmo = Math.max(st.slowmo, FEEL.slowmoFinisher); st.hitstop = Math.max(st.hitstop, FEEL.hitstopHeavy);
  kickCamera(0.95, 0.55);
  audio.sfx("ko"); audio.sfx("hit");
  for (let i = 0; i < 4; i++) {
    world.fx.spawnRing(car2B.x + (Math.random() - 0.5) * 0.8, 0.25 + i * 0.16, car2B.z, [0xffd84d, 0xff8a3d, 0xfff1dc, 0xff5a7a][i], { scale: 1.2 + i * 0.35, life: 0.45 + i * 0.08 });
  }
  burstBubbles(PX_WX(car2B.x), GROUND - 180, 16, car2B.z);
  burstStars(PX_WX(car2B.x), GROUND - 230, 14, car2B.z);
  world.fx.spawnDebris(WX(PX_WX(car2B.x)), 0.5, car2B.z, "dust", 16);
  comicAt("Roadster 报废！Grok 被甩飞了！", PX_WX(car2B.x), GROUND - 360, "#ff8a3d", 34, car2B.z);
  // Grok 从驾驶座被抛飞出去（落地动画后再起身）
  const seat = grokSeat();
  grok.state = "fall"; grok.tag.style.display = "none"; grok.ch.root.visible = true;
  grok.summonCast = 0; grok.summonCD = 0.4;
  resetEnemyTransforms(grok);
  grok.state = "fall";
  grok.fall = {
    t: 0, x: seat.x, z: seat.z, y: 0.2,
    vx: car2B.dir * 2.3, vy: 3.9, vz: -0.95,
    spin: 0, spinV: car2B.dir * 9.5, bounced: false, face: p.x >= PX_WX(seat.x) ? 1 : -1
  };
  grok.x = PX_WX(seat.x); grok.z = seat.z;
  updateBossHud(); updateCombatHud();
  showToast("Roadster 被打爆！Grok 被甩出车外——小心她爬起来放技能！", 3.8);
}

function popToastFor2B() {
  showToast("Grok 发动技能·召唤 Optimus！", 3.0);
}

function hitByRoadster() {
  if (p.hurtCD > 0 || p.dodgeT > 0) return;
  const px = WX(p.x), side = px < car2B.x ? -1 : 1;
  hurtPlayer(12, side);
  p.z = clamp(p.z + (p.z >= car2B.z ? 0.46 : -0.46), Z_MIN, Z_MAX);
  const bounds = currentXBounds();
  p.x = clamp(p.x + side * 0.3 * PX_PER_M, bounds[0], bounds[1]);
  p.jump = 0; p.vj = 0; p.onGround = true; p.atkT = 0; p.atkHit = true; p.dodgeT = 0;
  kickCamera(0.62, 0.32);
  world.fx.spawnRing(px, 0.12, p.z, 0xff9ab5, { scale: 1.5, life: 0.36 });
  world.fx.spawnDebris(px, 0.15, p.z, "dust", 10);
  comicAt("被 Roadster 撞到了!", p.x, GROUND - 390, "#ff5a7a", 34, p.z);
  audio.sfx("stun");
}

function prepare3A() {
  [minimax, haiku, llama].forEach(function (e) {
    e.state = "wait"; e.x = e.homeX; e.z = e.homeZ; e.hp = e.maxHp; e.face = -1;
    resetEnemyTransforms(e);
    e.ch.root.visible = true; e.tag.style.display = "none"; e.tag.style.opacity = 1;
    refreshHp(e); neutralMood(e, false);
  });
  threeA.cleared = false; threeA.aggroT = 0; threeA.hintCD = 0; threeA.cheered = false; threeA.allyYield = false;
  haiku.skillCD = 0; haiku.atkType = "slash";
}
function begin3A() {
  scenePhase = "3A";
  stageDynamicsHideExcept("3A");
  [minimax, haiku, llama].forEach(function (e) {
    e.state = "walk"; e.ch.root.visible = true; e.tag.style.display = ""; e.tag.style.opacity = 1;
    resetEnemyTransforms(e); refreshHp(e);
  });
  minimax.x = minimax.homeX; minimax.z = minimax.homeZ; minimax.face = 1; minimax.atkCD = 0.9;
  haiku.x = haiku.homeX; haiku.z = haiku.homeZ; haiku.face = -1; haiku.atkCD = 1.5; haiku.atkTarget = "ally";
  haiku.skillCD = 3.2; haiku.atkType = "slash";
  llama.x = llama.homeX; llama.z = llama.homeZ; llama.face = -1;
  neutralMood(llama, false);
  updateBossHud(); updateCombatHud();
  showToast("MiniMax 与 Haiku 正在对打！击倒 Haiku 才能前进 →", 4.0);
  comicAt("DOMO，HAIKU DESU！", haiku.x, GROUND - 420, "#ff9a5c", 32, haiku.z);
  audio.sfx("spawn");
}
function enter3A() {
  if (threeA.entered) return;
  threeA.entered = true; threeA.cleared = false; threeA.aggroT = 0; threeA.hintCD = 0; threeA.cheered = false; threeA.allyYield = false;
  scenePhase = "3A";
  keys.left = keys.right = keys.up = keys.down = false;
  attackQueued = jumpQueued = dodgeQueued = skillQueued = false;
  p.atkT = 0; p.skillT = 0; p.dodgeT = 0; p.atkHit = false; p.jump = 0; p.vj = 0; p.onGround = true; p.moving = false;
  p.x = PX_WX(STAGE_ENTER["3A"].x); p.z = STAGE_ENTER["3A"].z; p.face = 1;
  feel.camX = STAGE_CAM["3A"].x; feel.camDist = STAGE_CAM["3A"].dist; feel.camZ = 0;
  stageDynamicsHideExcept("3A");
  prepare3A();
  begin3A();
  updateCamera(0.016);
}
function enter3B() {
  if (scenePhase === "3B") return;
  stageDynamicsHideExcept("3B");
  prepare3B();
  p.x = PX_WX(STAGE_ENTER["3B"].x); p.z = STAGE_ENTER["3B"].z; p.face = 1;
  p.atkT = 0; p.skillT = 0; p.dodgeT = 0; p.atkHit = false; p.jump = 0; p.vj = 0; p.onGround = true; p.moving = false;
  feel.camX = STAGE_CAM["3B"].x; feel.camDist = STAGE_CAM["3B"].dist; feel.camZ = 0;
  begin3B();
  updateCamera(0.016);
}

function summonPulse() {
  const sx = twoB.summonX != null ? twoB.summonX : WX(grok.x) + 1.2;
  const sz = twoB.summonZ != null ? twoB.summonZ : grok.z + 0.4;
  world.fx.spawnRing(sx, 0.11, sz, [0xff7ac8, 0xffd84d, 0xa99cff][(Math.random() * 3) | 0], { scale: 0.55 + Math.random() * 0.45, life: 0.3 });
  if (Math.random() < 0.65) world.fx.spawnBubble(sx + (Math.random() - 0.5) * 0.7, 0.3 + Math.random() * 0.9, sz + 0.2, 0.052);
  if (Math.random() < 0.5) world.fx.spawnStar(sx + (Math.random() - 0.5) * 0.8, 0.35 + Math.random() * 1.0, sz + 0.25, { speed: 0.5, up: 0.4, grav: 1.2, life: 0.45 });
}
function finishOptimusSummon(e) {
  if (twoB.optimusSummoned) return;
  twoB.optimusSummoned = true;
  const sx = twoB.summonX != null ? twoB.summonX : WX(e.x) + 1.3;
  const sz = clamp(twoB.summonZ != null ? twoB.summonZ : e.z + 0.45, Z_MIN, Z_MAX);
  optimus.x = PX_WX(sx); optimus.z = sz; optimus.face = p.x >= optimus.x ? 1 : -1;
  optimus.hp = optimus.maxHp; optimus.state = "walk";
  resetEnemyTransforms(optimus);
  optimus.jump = 330; optimus.vj = 0; optimus.stun = 0.78; optimus.popT = 0.26; optimus.flash = 0.9; optimus.atkCD = 0.8;
  optimus.ch.root.visible = true; optimus.tag.style.display = ""; refreshHp(optimus);
  for (let i = 0; i < 3; i++) world.fx.spawnRing(sx, 0.12 + i * 0.1, sz, [0xff7ac8, 0xffd84d, 0x9fe8ff][i], { scale: 1.3 + i * 0.3, life: 0.45 + i * 0.1 });
  burstBubbles(PX_WX(optimus.x), GROUND - 160, 12, sz);
  burstStars(PX_WX(optimus.x), GROUND - 190, 10, sz);
  kickCamera(0.35, 0.25);
  audio.sfx("spawn"); audio.sfx("pop");
  popToastFor2B();
  comicAt("出来吧，Optimus！", e.x, GROUND - 360, "#ffd84d", 30, e.z);
  updateBossHud();
}

function updateGrokFall(dt) {
  const F = grok.fall; if (!F) return;
  F.t += dt; F.vy -= 9.5 * dt;
  F.x += F.vx * dt; F.z = clamp(F.z + F.vz * dt, Z_MIN, Z_MAX); F.y += F.vy * dt;
  F.spin += F.spinV * dt;
  grok.x = PX_WX(F.x); grok.z = F.z;
  if (F.y <= 0.09 && F.vy < 0) {
    F.y = 0.09;
    if (!F.bounced && F.vy < -2.2) {
      F.bounced = true; F.vy = -F.vy * 0.32; F.vx *= 0.45; F.vz *= 0.45; F.spinV *= 0.4;
      dustAt(PX_WX(F.x), 8, F.z); kickCamera(0.25, 0.1); audio.sfx("pop");
      world.fx.spawnRing(F.x, 0.1, F.z, 0xfff1dc, { scale: 1.0, life: 0.28 });
      comicAt("哎哟!", PX_WX(F.x), GROUND - 300, "#ff9ab5", 28, F.z);
    } else {
      F.x = clamp(F.x, STAGE_CAM["2B"].x - 2.1, STAGE_CAM["2B"].x + 2.1);
      dustAt(PX_WX(F.x), 12, F.z);
      world.fx.spawnRing(F.x, 0.1, F.z, 0xffd84d, { scale: 1.4, life: 0.36 });
      kickCamera(0.4, 0.18); audio.sfx("stun");
      comicAt("我的 Roadster！", PX_WX(F.x), GROUND - 330, "#ffd84d", 30, F.z);
      twoB.phase = "getup"; grok.state = "getup"; twoB.getupT = 0;
      return;
    }
  }
  const pose = makePose();
  pose.px = F.x; pose.py = F.y; pose.pz = F.z;
  pose.yaw = F.spin; pose.tiltZ = Math.sin(F.t * 11) * 0.25; pose.tiltX = F.spin * 0.25;
  pose.sx = 1; pose.sy = 1; pose.sz = 1; pose.face = "tight";
  pose.armA = [-2.2 + Math.sin(F.t * 22) * 0.4, 0, -0.6]; pose.armB = [-2.2 - Math.sin(F.t * 22) * 0.4, 0, 0.6];
  pose.forearmA = [-0.45, 0, 0]; pose.forearmB = [-0.45, 0, 0];
  pose.footA = [0.5 + Math.sin(F.t * 20) * 0.3, 0, 0]; pose.footB = [-0.4 - Math.sin(F.t * 20) * 0.3, 0, 0];
  pose.shinA = [0.7, 0, 0]; pose.shinB = [0.6, 0, 0];
  pose.tailL = [Math.sin(F.t * 18) * 0.5, 0, 0]; pose.tailR = [-Math.sin(F.t * 18) * 0.5, 0, 0];
  applyPose(grok.ch, pose);
}
function updateGrokGetup(dt) {
  const F = grok.fall || { x: WX(grok.x), z: grok.z, face: -1 };
  twoB.getupT += dt;
  const k = Math.min(1, twoB.getupT / 0.62);
  const pose = makePose();
  pose.px = F.x; pose.py = 0.08 + Math.sin(k * Math.PI) * 0.04; pose.pz = F.z;
  pose.yaw = (F.face || -1) * (Math.PI / 2 - 0.22);
  pose.tiltZ = (1 - k) * 0.65 * (F.face || -1); pose.tiltX = (1 - k) * 0.2;
  pose.rigY = (1 - k) * -0.05;
  pose.sx = 1 - (1 - k) * 0.08; pose.sy = 0.72 + 0.28 * k; pose.sz = pose.sx;
  pose.torso = [0.35 * (1 - k), 0, 0];
  pose.head = [-0.15 * (1 - k), Math.sin(st.t * 8) * 0.05, 0];
  pose.armA = [-0.5 - 0.4 * (1 - k), 0, -0.3]; pose.armB = [-0.5 - 0.4 * (1 - k), 0, 0.3];
  pose.forearmA = [-0.6, 0, 0]; pose.forearmB = [-0.6, 0, 0];
  pose.footA = [0.5 * (1 - k), 0, 0]; pose.footB = [-0.4 * (1 - k), 0, 0];
  pose.shinA = [0.7 * (1 - k), 0, 0]; pose.shinB = [0.6 * (1 - k), 0, 0];
  pose.tailL = [Math.sin(k * Math.PI) * 0.35, 0, 0]; pose.tailR = [-Math.sin(k * Math.PI) * 0.35, 0, 0];
  pose.face = "tight";
  applyPose(grok.ch, pose);
  if (k >= 1) {
    grok.x = PX_WX(F.x); grok.z = clamp(F.z, Z_MIN, Z_MAX);
    grok.state = "walk"; grok.face = F.face || -1; grok.hp = grok.maxHp;
    grok.atkCD = 0.3; grok.summonCast = 0; grok.summonCD = 0.35;
    resetEnemyTransforms(grok);
    grok.ch.root.visible = true; grok.tag.style.display = ""; refreshHp(grok);
    twoB.phase = "fight";
    updateBossHud(); updateCombatHud();
    showToast("Grok 爬起来了！小心她的技能·召唤 Optimus（可打断）！", 3.6);
    comicAt("竟敢打爆我的 Roadster！", grok.x, GROUND - 350, "#ffd84d", 30, grok.z);
    audio.sfx("spawn");
  }
}

function update2B(dt) {
  // 抗议牌跟随 Kimi（举着时显示）
  if (scenePhase === "2B" && kimi.state === "walk") {
    kimiSign.group.visible = true;
    kimiSign.group.position.set(WX(kimi.x) - 0.05, GROUND_Y - 0.02 + Math.sin(st.t * 2.2) * 0.015, kimi.z + 0.12);
    kimiSign.group.rotation.z = Math.sin(st.t * 1.6) * 0.035;
  } else {
    kimiSign.group.visible = false;
  }
  // Roadster 名牌
  if (scenePhase === "2B" && (twoB.phase === "intro" || twoB.phase === "car") && car2B.active || (scenePhase === "2B" && twoB.phase === "intro")) {
    const pr = world.project(car2B.x, 1.5, car2B.z);
    const vw = window.innerWidth || 738, vh = window.innerHeight || 431;
    if (pr.x > 20 && pr.x < vw - 20 && pr.y > 0) {
      roadsterTag.style.display = "";
      roadsterTag.style.left = clamp(pr.x, 76, Math.max(76, vw - 76)) + "px";
      roadsterTag.style.top = Math.min(vh - 6, Math.max(148, pr.y)) + "px";
    } else roadsterTag.style.display = "none";
  } else roadsterTag.style.display = "none";

  if (scenePhase !== "2B") return;
  // 车体位置/姿态
  const showCar = (twoB.phase === "intro" || twoB.phase === "car") && car2B.hp > 0;
  car2B.group.visible = showCar;
  if (showCar) {
    car2B.group.position.set(car2B.x + (car2B.hitT > 0 ? Math.sin(st.t * 80) * 0.015 : 0), 0.085, car2B.z);
    car2B.group.rotation.y = car2B.dir > 0 ? 0 : Math.PI;
    const tilt = car2B.mode === "aim" ? Math.sin(st.t * 45) * 0.02 : (car2B.mode === "dash" ? -car2B.dir * 0.035 : 0);
    car2B.group.rotation.z = tilt;
    car2B.wheelSpin += dt * (car2B.mode === "dash" ? 20 : (twoB.phase === "intro" ? 16 : (car2B.mode === "return" ? 11 : 0)));
    car2B.model.wheels.forEach(function (w) { w.spin.rotation.z = car2B.wheelSpin; });
    if (car2B.hitT > 0) car2B.hitT = Math.max(0, car2B.hitT - dt);
  }
  // Grok：开车中 → 被甩飞 → 爬起 → 战斗（施放召唤技能）
  if (twoB.phase === "intro" || twoB.phase === "car") {
    grok.state = "car"; grok.ch.root.visible = true; grok.tag.style.display = "none";
    grokCarPose(dt);
  } else if (twoB.phase === "fall") {
    updateGrokFall(dt);
  } else if (twoB.phase === "getup") {
    updateGrokGetup(dt);
  } else if (twoB.phase === "fight" && grok.state === "walk" && grok.summonCast > 0) {
    twoB.summonPulseT = (twoB.summonPulseT || 0) + dt;
    if (twoB.summonPulseT > 0.11) { twoB.summonPulseT = 0; summonPulse(); }
  }
  if (twoB.phase === "intro") {
    car2B.dir = -1;
    car2B.x -= 6.2 * dt;
    if (car2B.x <= car2B.homeX) {
      car2B.x = car2B.homeX; twoB.phase = "car"; car2B.mode = "idle"; car2B.timer = 0; car2B.active = true; car2B.dir = -1;
      updateBossHud();
      showToast("Roadster 刹停在你面前——只剩 1 滴血，打它逼 Grok 下车！", 3.6);
    }
  } else if (twoB.phase === "car") {
    car2B.timer += dt;
    if (car2B.mode === "idle") {
      car2B.dir = -1;
      if (car2B.timer > 1.75) {
        car2B.mode = "aim"; car2B.timer = 0;
        comicAt("嘀嘀——！", PX_WX(car2B.x), GROUND - 320, "#ff5a7a", 28, car2B.z);
        audio.sfx("stun");
      }
    } else if (car2B.mode === "aim") {
      if (car2B.timer > 0.55) {
        car2B.mode = "dash"; car2B.timer = 0;
        car2B.dir = p.x >= PX_WX(car2B.x) ? 1 : -1;
      }
    } else if (car2B.mode === "dash") {
      car2B.x = clamp(car2B.x + car2B.dir * 6.1 * dt, 25.4, 31.1);
      const px = WX(p.x);
      if (Math.abs(px - car2B.x) <= 1.62 + PLAYER_R && Math.abs(p.z - car2B.z) <= 0.68 + PLAYER_R) hitByRoadster();
      if (car2B.timer > 0.52) {
        car2B.mode = "return"; car2B.timer = 0;
        car2B.dir = car2B.x > car2B.homeX ? -1 : 1;
      }
    } else if (car2B.mode === "return") {
      const dx = car2B.homeX - car2B.x;
      if (Math.abs(dx) < 0.08) {
        car2B.x = car2B.homeX; car2B.mode = "idle"; car2B.timer = 0; car2B.dir = -1;
      } else {
        car2B.dir = dx > 0 ? 1 : -1;
        car2B.x += car2B.dir * 4.4 * dt;
      }
    }
  }
}

// ---------- 2A 车辆：循环行驶 + 撞到玩家判定（闪避无敌帧 / 受伤无敌帧内不重复撞） ----------
function hitByCar(car) {
  if (p.hurtCD > 0 || p.dodgeT > 0 || scenePhase !== "2A") return;
  const px = WX(p.x);
  const side = px < car.x ? -1 : 1;
  hurtPlayer(14, side);
  const bounds = currentXBounds();
  p.z = clamp(p.z + car.dir * 0.42, Z_MIN, Z_MAX);
  p.x = clamp(p.x + side * 0.26 * PX_PER_M, bounds[0], bounds[1]);
  p.jump = 0; p.vj = 0; p.onGround = true;
  p.atkT = 0; p.atkHit = true; p.dodgeT = 0;
  kickCamera(0.58, 0.3);
  world.fx.spawnRing(WX(p.x), 0.1, p.z, 0xfff1dc, { scale: 1.3, life: 0.32 });
  dustAt(p.x, 8, p.z);
  comicAt("看车!", p.x, GROUND - 390, "#ff6b6b", 34, p.z);
  audio.sfx("stun");
}
function updateTraffic2A(dt) {
  traffic2A.update(dt);
  if (scenePhase !== "2A") return;
  if (p.hurtCD > 0 || p.dodgeT > 0) return;
  const px = WX(p.x);
  const cars = traffic2A.cars;
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (c.flyT > 0) continue; // 正被打飞的车不再撞人
    if (Math.abs(px - c.x) <= c.wid * 0.5 + 0.27 && Math.abs(p.z - c.z) <= c.len * 0.5 + 0.27) {
      hitByCar(c);
      break;
    }
  }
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
  if (e.model === "doubao") {
    e.subEl.textContent = angry ? "被惹毛了! 反击!" : "流口水…";
    e.subEl.style.color = angry ? "#e85555" : "#b07a35";
  } else if (e.model === "glm") {
    e.subEl.textContent = angry ? "被吵醒了! 反击!" : "zzz 睡觉中";
    e.subEl.style.color = angry ? "#e85555" : "#6b78b8";
  } else if (e.model === "kimi") {
    e.subEl.textContent = angry ? "举牌呢! 别烦我!" : "路边举牌中…";
    e.subEl.style.color = angry ? "#e85555" : "#5a7cff";
  } else if (e.model === "hunyuan") {
    e.subEl.textContent = angry ? "别抢我的球! 反击!" : "颠球中…";
    e.subEl.style.color = angry ? "#e85555" : "#c0392b";
  } else if (e.seller) {
    e.subEl.textContent = angry ? "别砸我摊子! 反击!" : "卖奶茶中…";
    e.subEl.style.color = angry ? "#e85555" : "#c0568a";
  } else if (e.model === "qwen") {
    e.subEl.textContent = angry ? "等车呢! 别烦我!" : "等车中…";
    e.subEl.style.color = angry ? "#e85555" : "#8a6af2";
  } else if (e.model === "llama") {
    e.subEl.textContent = angry ? "别抢我的草! 反击!" : "低头吃草中…";
    e.subEl.style.color = angry ? "#e85555" : "#6a8fbe";
  }
}
function neutralAmbient(e, dt) {
  if (!e || e.state !== "walk") return;
  e.moodT -= dt;
  if (e.moodT > 0) return;
  e.moodT = 0.85 + Math.random() * 0.65;
  if (e.angerT > 0) return;
  if (e.model === "doubao") {
    // 豆包流口水：嘴边冒小水泡
    const mx = WX(e.x) + (e.face > 0 ? 0.18 : -0.18);
    world.fx.spawnBubble(mx, GROUND_Y + 0.88, e.z + 0.15, 0.032);
    if (Math.random() < 0.5) world.fx.spawnBubble(mx, GROUND_Y + 0.78, e.z + 0.16, 0.024);
  } else if (e.model === "glm") {
    comicAt("z z Z", e.x, GROUND - 360, "#9aa8ff", 22, e.z);
  } else if (e.model === "llama") {
    // Llama 在草地吃草：嘴边偶尔冒小泡泡 + 「嚼嚼…」
    const mx = WX(e.x) + (e.face > 0 ? 0.26 : -0.26);
    world.fx.spawnBubble(mx, GROUND_Y + 0.46, e.z + 0.16, 0.022);
    if (Math.random() < 0.42) comicAt(["嚼嚼…", "咩～", "草真香…"][(Math.random() * 3) | 0], e.x, GROUND - 296, "#7da7d8", 22, e.z);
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

// ---------- 3A：MiniMax（友军）受击 / Haiku 斩击 ----------
function damageAlly(e, dir, amount, source) {
  if (e.state !== "walk" || e.hp <= 0) return false;
  const style = e.style, perf = e.perf;
  const w = 1 / style.weight;
  e.hp = Math.max(0, e.hp - amount);
  e.hitT = 0.55; e.stun = 0.95;
  e.atkWind = 0; e.atkRecover = 0; e.atkHit = false; e.atkCD = Math.max(e.atkCD || 0, 0.6);
  e.kvx = dir * 345 * w;
  e.kvz = (e.z >= (source ? source.z : p.z) ? 1 : -1) * 0.6 * w;
  e.vj = (amount >= 2 ? 330 : 255) * (0.85 + 0.15 * w);
  e.jump = Math.max(e.jump, 2);
  e.spinV = (amount >= 2 ? 720 : 520) * dir * style.spin;
  e.flash = 0.95; e.dominoCD = 0.14;
  perf.sSquash.impulse(4.4 * style.squish);
  perf.sTilt.impulse(-dir * 5.5);
  perf.sTailY.impulse(-dir * 5.5);
  perf.sHair.impulse(-4.8);
  refreshHp(e);
  const hy = GROUND - Math.max(0, e.jump) - 190;
  burstStars(e.x, hy, amount >= 2 ? 9 : 6, e.z);
  burstBubbles(e.x, hy + 20, 4, e.z);
  world.fx.spawnRing(WX(e.x), GROUND_Y + 0.82, e.z, 0xffb27a, { scale: amount >= 2 ? 1.25 : 0.95 });
  world.fx.spawnDebris(WX(e.x), 0.5, e.z + 0.05, "dust", 5);
  audio.sfx("hit");
  comicAt(["铛!", "啪!", "好快!"][(Math.random() * 3) | 0], e.x, GROUND - 330, "#ff9a5c", 28, e.z);
  if (e.hp <= 0) knockOut(e, dir, amount >= 2 ? 2 : 1);
  return true;
}
function strikeMember(e, target, amount, rangePx, zTolM) {
  const dx = target.x - e.x;
  let hit = false;
  if (target.state === "walk" && Math.abs(dx) <= rangePx && Math.abs(target.z - e.z) <= zTolM) {
    const dir = dx >= 0 ? 1 : -1;
    hit = damageAlly(target, dir, amount, e);
  }
  if (hit) {
    comicAt("茶道·斩!", e.x + e.face * 95, GROUND - 320, "#ff9a5c", 29, e.z);
    kickCamera(0.28, 0.12);
  } else {
    comicAt("呼!", e.x + e.face * 80, GROUND - 300, "#ffb37c", 24, e.z);
  }
  return hit;
}

// 走进已开放的 1B 入口：切到 1B 过场（Gemini 揍飞轮椅 Ernie → 还想揍豆包/GLM → 开打）
function prepare1B() {
  cut.active = false; cut.t = 0; cut.hit = false; cut.hidden = true; cut.camX = 8.35;
  cut.ernieX = 8.58; cut.ernieZ = 0.36; cut.ernieY = 0; cut.vx = 0; cut.vy = 0; cut.spin = 0; cut.ang = 0;
  ernieSeat.group.visible = false;
  // Gemini / 豆包 / GLM 就位；镜头从 1A 扫进公园深处时先做待机姿态
  gem.x = PX_WX(7.75); gem.z = 0.42; gem.face = 1; gem.hp = gem.maxHp; gem.state = "wait";
  doubao.x = doubao.homeX; doubao.z = doubao.homeZ; doubao.face = -1; doubao.hp = doubao.maxHp; doubao.state = "wait";
  glm.x = glm.homeX; glm.z = glm.homeZ; glm.face = -1; glm.hp = glm.maxHp; glm.state = "wait";
  [gem, doubao, glm].forEach(function (e) {
    resetEnemyTransforms(e);
    e.ch.root.visible = true; e.tag.style.display = "none";
    refreshHp(e); neutralMood(e, false);
  });
}
function begin1B() {
  scenePhase = "1B";
  stageDynamicsHideExcept("1B");
  P.sSquash.reset(0); P.sTilt.reset(0);
  pelTag.style.display = "none";
  // Gemini / 豆包 / GLM 就位
  gem.x = PX_WX(7.75); gem.z = 0.42; gem.face = 1; gem.hp = gem.maxHp; gem.state = "cut";
  doubao.x = doubao.homeX; doubao.z = doubao.homeZ; doubao.face = -1; doubao.hp = doubao.maxHp; doubao.state = "walk";
  glm.x = glm.homeX; glm.z = glm.homeZ; glm.face = -1; glm.hp = glm.maxHp; glm.state = "walk";
  [gem, doubao, glm].forEach(function (e) {
    resetEnemyTransforms(e);
    e.ch.root.visible = true; e.tag.style.display = "none";
    refreshHp(e); if (e.kind === "neutral") neutralMood(e, false);
  });
  // 其余单位保持隐藏
  enemies.forEach(function (e) {
    if (e === gem || e === doubao || e === glm) return;
    e.state = "wait"; e.ch.root.visible = false; e.tag.style.display = "none";
  });
  hydrogenBalloon.group.visible = false; hunyuanBall.visible = false;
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
  audio.sfx("spawn");
}
// 瞬移版（QA / 调试用；正式流程走 startStagePan 无缝推进）
function enter1B() {
  if (oneB.entered) return;
  oneB.entered = true;
  scenePhase = "1B";
  keys.left = keys.right = keys.up = keys.down = false;
  attackQueued = jumpQueued = dodgeQueued = skillQueued = false;
  p.atkT = 0; p.atkHit = false; p.dodgeT = 0; p.skillT = 0; p.jump = 0; p.vj = 0; p.onGround = true; p.moving = false;
  p.x = PX_WX(STAGE_ENTER["1B"].x); p.z = STAGE_ENTER["1B"].z; p.face = 1;
  feel.camX = STAGE_CAM["1B"].x; feel.camDist = STAGE_CAM["1B"].dist; feel.camZ = 0;
  P.sSquash.reset(0); P.sTilt.reset(0);
  stageDynamicsHideExcept("1B");
  prepare1B();
  begin1B();
  updateCamera(0.016);
}

function finish1BCutscene() {
  cut.active = false;
  ernieSeat.group.visible = false; cut.hidden = true;
  gem.state = "walk"; gem.face = -1; gem.atkCD = 1.6; gem.walkPhase = 0;
  enemies.forEach(function (e) {
    if (e.state === "walk" || e.state === "cut") { e.tag.style.display = ""; e.ch.root.visible = true; }
    else { e.tag.style.display = "none"; e.ch.root.visible = false; }
  });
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
    const xb = enemyCastBounds(e);
    e.x = clamp(e.x, xb[0], xb[1]);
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

    if (e === astra && e.state === "walk") {
      // 3B 专属 AI / 技能在 updateThreeB 中处理，这里只走基础硬直计时
      if (e.hitT > 0) e.hitT = Math.max(0, e.hitT - dt);
      if (e.stun > 0) e.stun = Math.max(0, e.stun - dt);
      return;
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
          if (e === haiku) {
            // Haiku：平时和 MiniMax 对打；被玩家打中后的 4.2 秒内优先盯玩家
            if (e.skillCD > 0) e.skillCD = Math.max(0, e.skillCD - dt);
            let tx, tz, targetIsPlayer = true;
            if (threeA.aggroT > 0 || threeA.allyYield || minimax.state !== "walk" || minimax.hp <= 0) {
              tx = p.x; tz = p.z; targetIsPlayer = true;
            } else {
              tx = minimax.x; tz = minimax.z; targetIsPlayer = false;
            }
            const dx = tx - e.x, dz = tz - e.z;
            if (e.atkRecover > 0) {
              e.atkRecover = Math.max(0, e.atkRecover - dt);
              e.walkPhase = 0;
            } else if (e.atkWind > 0) {
              e.atkWind = Math.max(0, e.atkWind - dt);
              e.walkPhase = 0;
              if (e.atkWind <= 0 && !e.atkHit) {
                e.atkHit = true;
                const iai = e.atkType === "iaido"; // 忍者杀手风技能「茶道·居合斩」：更快更远的强化斩
                e.atkRecover = e.atkRecoverMax || (iai ? 0.48 : 0.38);
                const reach = iai ? 312 : 250, zReach = iai ? 0.66 : 0.58;
                if (e.atkTarget === "ally") {
                  const wasAlive = minimax.state === "walk" && minimax.hp > 0;
                  strikeMember(e, minimax, 2, reach, zReach);
                  if (wasAlive && minimax.state === "ko") {
                    comicAt("吟诵俳句吧！", e.x, GROUND - 435, "#ff4fa3", 34, e.z);
                    audio.sfx("pop");
                  }
                } else {
                  enemyStrike(e, iai ? 12 : 9, reach, zReach);
                }
                world.fx.spawnRing(WX(e.x) + e.face * 0.42, GROUND_Y + 0.74, e.z, iai ? 0xffe6b8 : 0xff9a5c, { scale: iai ? 1.55 : 1.25, life: iai ? 0.36 : 0.28 });
                if (iai) {
                  for (let i = 1; i <= 2; i++) {
                    world.fx.spawnRing(WX(e.x) + e.face * (0.42 + i * 0.34), GROUND_Y + 0.74, e.z, [0xffe6b8, 0xffc48a][i - 1], { scale: 1.25 + i * 0.3, life: 0.26 + i * 0.07 });
                  }
                  kickCamera(0.34, 0.22);
                }
                audio.sfx("slap");
              }
            } else {
              e.face = dx >= 0 ? 1 : -1;
              if (e.atkCD <= 0 && e.skillCD <= 0 && Math.abs(dx) <= 300 && Math.abs(dz) <= 0.58) {
                e.atkTarget = targetIsPlayer ? "player" : "ally";
                startEnemyAttack(e, 0.54, 0.48, "iaido");
                e.skillCD = 4.6;
                world.fx.spawnRing(WX(e.x), GROUND_Y + 0.1, e.z, 0xffd0a0, { scale: 1.45, life: 0.38 });
                world.fx.spawnRing(WX(e.x) + e.face * 0.4, GROUND_Y + 0.72, e.z, 0xffe6b8, { scale: 0.9, life: 0.24 });
                comicAt("咿呀—！茶道·居合斩！", e.x, GROUND - 375, "#ff9a5c", 30, e.z);
                audio.sfx("spawn"); audio.sfx("stun");
              } else if (e.atkCD <= 0 && Math.abs(dx) <= 238 && Math.abs(dz) <= 0.58) {
                e.atkTarget = targetIsPlayer ? "player" : "ally";
                startEnemyAttack(e, 0.4, 0.38, "slash");
                world.fx.spawnRing(WX(e.x), GROUND_Y + 0.1, e.z, 0xff9a5c, { scale: 1.05, life: 0.3 });
                comicAt("咿呀—！", e.x, GROUND - 360, "#ff9a5c", 30, e.z);
                audio.sfx("stun");
              } else {
                const sp = e.cfg.speed;
                if (Math.abs(dx) > 175) { e.x += e.face * sp * dt; e.walkPhase += dt * 8.8 * style.energy; }
                else e.walkPhase = 0;
                if (Math.abs(dz) > 0.05) e.z = clamp(e.z + clamp(dz * 4, -1, 1) * (sp * 0.82 * U) * dt, Z_MIN, Z_MAX);
              }
            }
          } else {
          // Grok 的技能：读条召唤 Optimus（1.3s，期间不攻击；被打中会打断并进入冷却）
          if (e === grok && !twoB.optimusSummoned) {
            if (e.summonCast > 0) {
              e.summonCast -= dt; e.walkPhase = 0; e.atkWind = 0; e.atkRecover = 0;
              if (e.summonCast <= 0) finishOptimusSummon(e);
              return;
            }
            if (e.summonCD > 0) e.summonCD = Math.max(0, e.summonCD - dt);
            else if (e.atkWind <= 0 && e.atkRecover <= 0) {
              e.summonCast = 1.3; e.summonMax = 1.3; e.summonCD = 2.4; e.walkPhase = 0;
              e.face = p.x >= e.x ? 1 : -1;
              twoB.summonX = clamp(WX(e.x) + e.face * 1.35, STAGE_CAM["2B"].x - 2.15, STAGE_CAM["2B"].x + 2.15);
              twoB.summonZ = clamp(e.z + 0.45, Z_MIN, Z_MAX);
              twoB.summonPulseT = 0;
              comicAt("技能·召唤 Optimus!", e.x, GROUND - 350, "#ffd84d", 32, e.z);
              world.fx.spawnRing(WX(e.x), GROUND_Y + 0.1, e.z, 0xff7ac8, { scale: 1.15, life: 0.35 });
              audio.sfx("stun");
              return;
            }
          }
          // Gemini / Grok：追到近身 → 蓄力直拳（不靠碰撞伤害）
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
          }
        } else if (e.kind === "ally") {
          // MiniMax（友军）：和 Haiku 对打；玩家可以直接穿过她去打 Haiku
          if (!threeA.allyYield && haiku.state === "walk" && haiku.hp <= 3) {
            threeA.allyYield = true; threeA.aggroT = 0;
            comicAt("接下来交给你了，大肥鱼!", e.x, GROUND - 370, "#ee6780", 30, e.z);
            audio.sfx("pop");
          }
          if (threeA.allyYield || haiku.state !== "walk") {
            // 收手退到一旁观战，把 Haiku 让给玩家
            const hx = e.homeX;
            e.walkPhase = 0;
            if (Math.abs(hx - e.x) > 14) {
              e.face = hx >= e.x ? 1 : -1;
              e.x += e.face * 74 * dt;
              e.walkPhase = 6.5;
            } else { e.x = hx; e.face = 1; }
            return;
          }
          const dx = haiku.x - e.x, dz = haiku.z - e.z;
          if (e.atkRecover > 0) {
            e.atkRecover = Math.max(0, e.atkRecover - dt);
            e.walkPhase = 0;
          } else if (e.atkWind > 0) {
            e.atkWind = Math.max(0, e.atkWind - dt);
            e.walkPhase = 0;
            if (e.atkWind <= 0 && !e.atkHit) {
              e.atkHit = true;
              e.atkRecover = e.atkRecoverMax || 0.3;
              if (haiku.state === "walk" && Math.abs(haiku.x - e.x) <= 232 && Math.abs(haiku.z - e.z) <= 0.58) {
                const dir = haiku.x >= e.x ? 1 : -1;
                damageEnemy(haiku, dir, 1, { fromAlly: true });
              }
              world.fx.spawnRing(WX(e.x) + e.face * 0.4, GROUND_Y + 0.72, e.z, 0xff8fb0, { scale: 0.92, life: 0.24 });
              audio.sfx("slap");
            }
          } else {
            e.face = dx >= 0 ? 1 : -1;
            if (e.atkCD <= 0 && Math.abs(dx) <= 236 && Math.abs(dz) <= 0.58) {
              startEnemyAttack(e, 0.32, 0.3, "mic");
              e.atkCD = 1.35 + Math.random() * 0.25;
              world.fx.spawnRing(WX(e.x), GROUND_Y + 0.1, e.z, 0xff8fb0, { scale: 0.88, life: 0.28 });
              comicAt(["吃我一麦!", "别挡镜头!"][(Math.random() * 2) | 0], e.x, GROUND - 340, "#f58fa3", 26, e.z);
              audio.sfx("stun");
            } else {
              const sp = e.cfg.speed;
              if (Math.abs(dx) > 178) { e.x += e.face * sp * dt; e.walkPhase += dt * 8.6 * style.energy; }
              else e.walkPhase = 0;
              if (Math.abs(dz) > 0.05) e.z = clamp(e.z + clamp(dz * 4, -1, 1) * (sp * 0.8 * U) * dt, Z_MIN, Z_MAX);
            }
          }
        } else if (e.kind === "robot") {
          // Optimus：机械步追人 → 重拳，数值略低于 Boss
          const dx = p.x - e.x, dz = p.z - e.z;
          if (e.atkRecover > 0) {
            e.atkRecover = Math.max(0, e.atkRecover - dt);
            e.walkPhase = 0;
          } else if (e.atkWind > 0) {
            e.atkWind = Math.max(0, e.atkWind - dt);
            e.walkPhase = 0;
            if (e.atkWind <= 0 && !e.atkHit) {
              e.atkHit = true;
              e.atkRecover = e.atkRecoverMax || 0.32;
              enemyStrike(e, 6, 172, 0.46);
              audio.sfx("hit");
            }
          } else {
            e.face = dx >= 0 ? 1 : -1;
            if (e.atkCD <= 0 && Math.abs(dx) <= 178 && Math.abs(dz) <= 0.44) {
              startEnemyAttack(e, 0.32, 0.32, "punch");
              world.fx.spawnRing(WX(e.x), GROUND_Y + 0.1, e.z, 0x5fd8f5, { scale: 0.9, life: 0.28 });
              comicAt("哐当!", e.x, GROUND - 350, "#35c8f0", 26, e.z);
              audio.sfx("stun");
            } else {
              const sp = e.cfg.speed;
              if (Math.abs(dx) > 138) { e.x += e.face * sp * dt; e.walkPhase += dt * 7.2 * style.energy; }
              else e.walkPhase = 0;
              if (Math.abs(dz) > 0.05) e.z = clamp(e.z + clamp(dz * 4, -1, 1) * (sp * 0.7 * U) * dt, Z_MIN, Z_MAX);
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
            e.x = e.homeX; e.z = e.homeZ; e.face = e.model === "qwen" ? 1 : -1; e.walkPhase = 0;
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
      const xb = enemyCastBounds(e);
      if (e.x < xb[0]) { e.x = xb[0]; if (e.kvx < -60) { e.kvx = -e.kvx * 0.55; kickCamera(0.2, 0); burstStars(e.x, GROUND - 200, 4, e.z); } }
      if (e.x > xb[1]) { e.x = xb[1]; if (e.kvx > 60) { e.kvx = -e.kvx * 0.55; kickCamera(0.2, 0); burstStars(e.x, GROUND - 200, 4, e.z); } }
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
        // 所有单位被击倒后都不再复活（保留字段以兼容 dead 分支）
        e.respawn = Infinity;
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
        comicAt(e.kind === "float" ? "气球又把我拖回来啦…" : e.seller ? "奶茶摊重新开张啦…" : "又回来啦…", e.x, GROUND - 360, "#7fd3ff", 26, e.z);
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
    const ph = t * 11.5 * style.energy + (p.panPhase || 0);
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
    if (stageTrans.active) { torsoX = 0.17; hairT = 0.22; ghost = true; } // 无缝转场：加速小跑 + 残影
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
    // 闪避：贴地前冲的残影（纵向/斜向同样带残影轨迹；横向分量决定左右倾斜）
    const dk = 1 - p.dodgeT / DODGE_DUR;
    sx *= 1.1; sy *= 0.84;
    rigY += -0.03 + Math.abs(p.dodgeZ) * 0.02;
    tiltTarget = p.dodgeX * (0.24 - dk * 0.1);
    torsoX = 0.32; torsoY = -p.dodgeX * 0.18;
    armA = -0.7; armB = -1.25; armAz = -0.42; armBz = 0.42;
    foreA = -0.25; foreB = -0.2;
    legA = -0.78; legB = 0.58; shinA = 0.28; shinB = 0.45;
    tailWag = -p.dodgeX * 0.85; tailLift = 0.42 + Math.abs(p.dodgeZ) * 0.12;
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
    if (e === astra) {
      // 惊破天 Astra：巨大悬浮施法者，施法时双臂高举 / 全屏流星时张臂引群星
      const raining = threeB.meteor.active;
      const casting = Math.max(threeB.castPose, raining ? 1 : 0);
      const hitK = e.hitT > 0 ? e.hitT / 0.55 : 0;
      yaw = -0.2 + Math.sin(t * 0.8) * 0.08;
      rigY = 0.08 + Math.sin(t * 2.1) * 0.035 + casting * 0.06;
      tiltTarget = Math.sin(t * 1.3) * 0.035 - hitK * 0.16;
      torsoY = Math.sin(t * 1.05) * 0.08; torsoX = -0.04 - casting * 0.16 + hitK * 0.24;
      headX = -0.02 + casting * 0.05 - hitK * 0.18; headY = Math.sin(t * 0.75) * 0.16;
      armA = -0.28 - casting * (raining ? 2.25 : 1.8) + Math.sin(t * (raining ? 7.5 : 2.2)) * (raining ? 0.2 : 0.07); armAz = 0.24 + casting * 0.4; foreA = -0.35 - casting * 0.22;
      armB = -0.24 - casting * (raining ? 2.1 : 1.25) - Math.sin(t * (raining ? 7.1 : 2.0)) * (raining ? 0.16 : 0.06); armBz = -(0.24 + casting * 0.4); foreB = -0.35 - casting * 0.2;
      legA = 0.06 + Math.sin(t * 1.4) * 0.03; legB = -0.06 - Math.sin(t * 1.4) * 0.03; shinA = 0.12; shinB = 0.12;
      tailWag = Math.sin(t * 1.6) * 0.3; tailLift = 0.14 + Math.sin(t * 1.4) * 0.05;
      hairT = Math.sin(t * 1.5) * 0.12 + casting * 0.2;
      face = hitK > 0 ? "tight" : (casting > 0.35 || raining ? "fierce" : "open");
      ghost = casting > 0.55;
      if (e.stun > 0) { tiltTarget += Math.sin(t * 24) * 0.08; rigY -= 0.03; face = "tight"; }
    } else if (e.kind === "float") {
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
    } else if (e === haiku && e.atkWind > 0) {
      // Haiku 举刀蓄力（右手 armA 持刀）；茶道·居合斩更低更沉
      const k = 1 - clamp(e.atkWind / (e.atkMax || 0.4), 0, 1);
      const e2 = k * k * (3 - 2 * k);
      const iai = e.atkType === "iaido";
      face = "tight";
      torsoY = (iai ? 0.55 : 0.4) * e2; torsoX = (iai ? -0.2 : -0.12) * e2; tiltTarget = (iai ? -0.16 : -0.1) * e2;
      armA = -0.2 - (iai ? 2.65 : 2.35) * e2; armAz = 0.25 + (iai ? 0.2 : 0.5) * e2; foreA = -0.25 - 0.35 * e2;
      armB = -0.15 - 0.95 * e2; armBz = 0.25; foreB = -0.5;
      legA = (iai ? 0.28 : 0.16) * e2; legB = (iai ? -0.24 : -0.14) * e2; shinA = 0.24 * e2; shinB = 0.22 * e2;
      tailWag = 0.3 * e2; tailLift = 0.2 * e2; hairT = 0.3 * e2; rigY = (iai ? 0.02 : 0.05) * e2;
      ghost = false;
    } else if (e === haiku && e.atkRecover > 0) {
      // Haiku 挥刀斩下（居合斩带更强前倾与残影）
      const k = clamp(e.atkRecover / (e.atkRecoverMax || 0.38), 0, 1);
      const e2 = 1 - k;
      const iai = e.atkType === "iaido";
      face = "tight"; ghost = true;
      torsoY = (iai ? 0.55 : 0.4) - (iai ? 1.25 : 1.0) * e2; torsoX = (iai ? -0.2 : -0.12) + (iai ? 0.42 : 0.3) * e2; tiltTarget = (iai ? -0.16 : -0.1) + (iai ? 0.28 : 0.2) * e2;
      armA = -2.55 + (iai ? 3.35 : 3.05) * e2; armAz = 0.75 - 0.35 * e2; foreA = -0.6 + 0.45 * e2;
      armB = -1.1 + 1.0 * e2; armBz = 0.25; foreB = -0.5 + 0.2 * e2;
      legA = (iai ? 0.28 : 0.16) - (iai ? 0.68 : 0.5) * e2; legB = (iai ? -0.24 : -0.14) + (iai ? 0.52 : 0.36) * e2; shinA = 0.24; shinB = 0.22;
      tailWag = 0.3 - 0.7 * e2; tailLift = 0.2 + 0.1 * e2; hairT = 0.3 - 0.6 * e2;
      rigY = (iai ? 0.02 : 0.05) - 0.03 * e2;
    } else if (e === minimax && e.atkWind > 0) {
      // MiniMax 举麦克风蓄力
      const k = 1 - clamp(e.atkWind / (e.atkMax || 0.32), 0, 1);
      const e2 = k * k * (3 - 2 * k);
      face = "tight";
      torsoY = 0.36 * e2; torsoX = -0.14 * e2; tiltTarget = -0.08 * e2;
      armA = -0.2 - 2.15 * e2; armAz = 0.2 + 0.3 * e2; foreA = -0.3 - 0.3 * e2;
      armB = -0.1 - 0.8 * e2; armBz = 0.22; foreB = -0.45;
      legA = 0.14 * e2; legB = -0.12 * e2; shinA = 0.2 * e2; shinB = 0.18 * e2;
      tailWag = 0.25 * e2; tailLift = 0.18 * e2; hairT = 0.22 * e2; rigY = 0.04 * e2;
      ghost = false;
    } else if (e === minimax && e.atkRecover > 0) {
      // MiniMax 麦克风砸下
      const k = clamp(e.atkRecover / (e.atkRecoverMax || 0.3), 0, 1);
      const e2 = 1 - k;
      face = "tight"; ghost = true;
      torsoY = 0.36 - 0.95 * e2; torsoX = -0.14 + 0.28 * e2; tiltTarget = -0.08 + 0.16 * e2;
      armA = -2.35 + 2.95 * e2; armAz = 0.5 - 0.32 * e2; foreA = -0.6 + 0.42 * e2;
      armB = -0.9 + 0.85 * e2; armBz = 0.22; foreB = -0.45 + 0.15 * e2;
      legA = 0.14 - 0.42 * e2; legB = -0.12 + 0.3 * e2; shinA = 0.2; shinB = 0.18;
      tailWag = 0.25 - 0.5 * e2; tailLift = 0.18 + 0.08 * e2; hairT = 0.22 - 0.42 * e2;
      rigY = 0.04 - 0.02 * e2;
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
    } else if (e === grok && e.summonCast > 0) {
      // Grok 施放召唤技能：双手高举吟唱，脚下法阵涌动
      const k = 1 - e.summonCast / (e.summonMax || 1.3);
      yaw = yawFor(e.face);
      rigY = Math.sin(t * 10) * 0.025 + Math.sin(Math.PI * k) * 0.08;
      tiltTarget = Math.sin(t * 12) * 0.03;
      torsoX = -0.12; torsoY = Math.sin(t * 6) * 0.08;
      armA = -2.5 + Math.sin(t * 11) * 0.14; armB = -2.5 - Math.sin(t * 11) * 0.14;
      armAz = -0.52; armBz = 0.52; foreA = -0.25; foreB = -0.25;
      headX = -0.12; headY = Math.sin(t * 5) * 0.06;
      tailWag = Math.sin(t * 8) * 0.35; tailLift = 0.25; hairT = 0.22;
      face = "fierce"; ghost = false;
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
    } else if (e.kind === "neutral" && e.angerT <= 0 && e.model === "llama") {
      // Llama 在草地低头吃草：前倾 + 点头咀嚼 + 偶尔抬头咩一声
      const lookUp = Math.sin(t * 0.52 + 2.1) > 0.9;
      const chew = Math.sin(t * 6.4 + e.id) * 0.06;
      yaw = -0.28 + Math.sin(t * 0.45 + e.id) * 0.07; // 面向镜头偏左，能看到低头吃草的小脸
      rigY = -0.025 + (lookUp ? 0.03 : 0);
      torsoX = lookUp ? 0.08 : 0.22;
      torsoY = Math.sin(t * 1.05) * 0.06 + (lookUp ? Math.sin(t * 1.7) * 0.16 : 0);
      tiltTarget = Math.sin(t * 0.9) * 0.02;
      headX = lookUp ? 0.02 : 0.3 + chew;
      headY = Math.sin(t * 0.62) * 0.14 + (lookUp ? 0.22 : 0);
      armA = lookUp ? 0.22 : 0.4 + Math.sin(t * 2.1) * 0.05;
      armB = lookUp ? 0.16 : 0.34 - Math.sin(t * 2.1) * 0.05;
      armAz = -0.22; armBz = 0.22;
      foreA = -0.55 + Math.sin(t * 3.2) * 0.08; foreB = -0.46;
      legA = 0.1; legB = -0.08; shinA = 0.16; shinB = 0.12;
      tailWag = Math.sin(t * 2.1) * 0.34; tailLift = 0.18 + Math.sin(t * 1.4) * 0.06;
      hairT = 0.14 + Math.sin(t * 1.8) * 0.05;
      face = lookUp ? "open" : (Math.sin(t * 3.2) > 0.55 ? "happy" : "open");
    } else if (e.kind === "neutral" && e.angerT <= 0 && e.model === "hunyuan") {
      // 混元在马路对面颠绿球：膝盖小颠、双臂托着球
      const bb = Math.sin(t * 3.4);
      rigY = Math.abs(bb) * 0.034;
      tiltTarget = Math.sin(t * 1.4) * 0.024;
      armA = -1.1 + bb * 0.16; armB = -1.28 + Math.sin(t * 3.4 + 0.6) * 0.16;
      armAz = -0.3; armBz = 0.36;
      foreA = -0.5 + bb * 0.2; foreB = -0.55;
      legA = 0.1 + Math.sin(t * 3.4 + 1.2) * 0.16; legB = -0.06; shinA = 0.2; shinB = 0.12;
      headX = 0.12 + bb * 0.04; headY = Math.sin(t * 1.1) * 0.12;
      tailWag = Math.sin(t * 2.5) * 0.2; tailLift = 0.08;
    } else if (e.kind === "neutral" && e.angerT <= 0 && e.model === "kimi") {
      // Kimi 双手举牌：小步左右晃、偶尔抬头看车
      rigY = Math.abs(Math.sin(t * 1.7)) * 0.018;
      tiltTarget = Math.sin(t * 1.4) * 0.025;
      armA = -1.9 + Math.sin(t * 1.7) * 0.08; armB = -1.75 + Math.sin(t * 1.7 + 0.7) * 0.08;
      armAz = -0.38; armBz = 0.38; foreA = -0.55; foreB = -0.55;
      legA = 0.06; legB = -0.06; shinA = 0.1; shinB = 0.1;
      headY = Math.sin(t * 0.8) * 0.24; headX = -0.03;
      tailWag = Math.sin(t * 2.0) * 0.12; tailLift = 0.03;
    } else if (e.kind === "neutral" && e.angerT <= 0 && e.seller) {
      // 大号千问在奶茶摊后招呼客人：面向镜头、轻轻招手张望
      yaw = -0.16 + Math.sin(t * 0.8) * 0.14;
      rigY = Math.sin(t * 2.2) * 0.012;
      tiltTarget = Math.sin(t * 1.2) * 0.024;
      torsoX = 0.05; torsoY = Math.sin(t * 0.7) * 0.1;
      headX = -0.02 + Math.sin(t * 1.1) * 0.03; headY = Math.sin(t * 0.8 + 0.5) * 0.34;
      armA = -0.72 + Math.sin(t * 2.2) * 0.07; foreA = -0.95;
      armB = -0.15 + Math.sin(t * 2.0 + 1.1) * 0.12; foreB = -0.85 + Math.sin(t * 2.0) * 0.1;
      armAz = -0.3; armBz = 0.42;
      tailWag = Math.sin(t * 2.0) * 0.18; tailLift = 0.05;
      face = Math.sin(t * 0.6 + 0.4) > 0.86 ? "happy" : "open";
    } else if (e.kind === "neutral" && e.angerT <= 0 && e.model === "qwen") {
      // 缩小版 Qwen 在路边等车：左右张望、偶尔踮脚
      const tq = t + e.id * 1.37;
      tiltTarget = Math.sin(t * 1.2 + e.id * 0.9) * 0.028;
      headY = Math.sin(t * 0.72 + e.id * 1.3) * 0.42;
      headX = -0.04 + Math.sin(t * 1.1 + e.id) * 0.04;
      armA = 0.1 + Math.sin(t * 1.8 + e.id) * 0.05; armB = 0.08 - Math.sin(t * 1.8 + e.id) * 0.05;
      foreA = -0.35; foreB = -0.35;
      rigY = Math.max(0, Math.sin(tq * 1.5)) * 0.024;
      tailWag = Math.sin(t * 2.0 + e.id) * 0.2; tailLift = 0.06;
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
  // 混元的绿球：跟着颠球节奏在身前上下弹
  if (e.model === "hunyuan") {
    const onBall = e.state === "walk" && e.ch.root.visible;
    hunyuanBall.visible = onBall;
    if (onBall) {
      const bt = st.t;
      const bounce = Math.abs(Math.sin(bt * 3.4)) * 0.52;
      hunyuanBall.position.set(
        WX(e.x) + e.face * (0.42 + Math.sin(bt * 1.3) * 0.05),
        pose.py + 0.42 + bounce + Math.max(0, e.jump) * U,
        e.z + 0.14
      );
      hunyuanBall.rotation.y = bt * 2.4;
      hunyuanBall.rotation.x = bt * 1.3;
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
  const jumpLift = Math.max(0, e.jump) * U;
  // 头上名牌（默认）或脚下名牌（tagBelow，如 Kimi 举牌时避免挡住道具）
  const anchorY = e.tagBelow ? GROUND_Y + 0.02 + (e.floatY || 0) + jumpLift : e.tagY + (e.floatY || 0) + jumpLift;
  const pr = world.project(WX(e.x), anchorY, e.z);
  pr.y += (e.tagDyPx || 0);
  const vw = window.innerWidth || 738, vh = window.innerHeight || 431;
  const halfW = e.tagHalf || 66, minY = e.tagMinY || 140;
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

// Intro 开场：鹈鹕骑士作为公园一部分提前就位、跟着公园滑入并原地骑车
window.__beginIntroAmbient = function () {
  pel.x = PEL_START; pel.z = PEL_Z; pel.face = 1; pel.hp = pel.maxHp; pel.state = "ride";
  pel.hitT = 0; pel.phase = 0.6;
  pel.jump = 0; pel.vj = 0; pel.spin = 0; pel.kvx = 0; pel.kvz = 0; pel.spinV = 0; pel.bounces = 0;
  pel.rigTilt = 0; pel.downT = 0; pel.koT = 0;
  pelicanModel.group.visible = true;
  refreshPelicanHp();
};
window.__introPelicanTick = function (dt, t) {
  st.t = t;
  updatePelican(dt, dt);
  pelicanPose(dt);
};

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
  hunyuanBall.visible = false;
  if (bossBar) bossBar.style.display = v ? "" : "none";
};

// 开场剧情结束 / 重看 / 重玩时重置战斗状态
function resetGame() {
  audio.setBgm("battle", { align: true }); // 进入战斗：8-bit → 和风祭典（相位对齐交叉淡化）
  if (playerCh.root.parent !== world.scene) world.scene.add(playerCh.root);
  playerCh.root.visible = true;
  playerCh.root.rotation.set(0, 0, 0);
  scenePhase = "1A";
  stageTrans.active = false; stageTrans.from = ""; stageTrans.to = ""; stageTrans.t = 0;
  stageTrans.camX = STAGE_CAM["1A"].x; stageTrans.camDist = 1; stageTrans.camZ = 0;
  // 从 Intro 的下车位置直接开局（大肥鱼下车后停在原地，不再二次位移），往右打鹈鹕骑士
  p.x = PX_WX(INTRO_SPAWN.x); p.z = INTRO_SPAWN.z; p.jump = 0; p.vj = 0; p.face = 1; p.onGround = true; p.panPhase = 0;
  p.atkT = 0; p.atkHit = false; p.step = 0; p.stepTimer = 0; p.moving = false;
  p.hp = p.maxHp; p.energy = 100;
  p.dodgeT = 0; p.dodgeCD = 0; p.dodgeX = 0; p.dodgeZ = 0;
  p.skillT = 0; p.skillHit = false;
  p.hurtCD = 0; p.hurtT = 0; p.regenDelay = 0;
  if (hpPanel) hpPanel.classList.remove("hurt");
  updateHpHud(); updateCombatHud();
  feel.camX = STAGE_CAM["1A"].x; feel.camDist = 1; feel.camZ = 0;
  if (world.foreground) world.foreground.visible = true;
  // 3B 星穹 / 尾声状态复位 + 恢复日间公园天空
  setStage3ASceneryVisible(true);
  clearThreeBHostiles();
  astraAura.visible = false;
  claudeCh.root.visible = false;
  astraEvilCh.root.visible = false; astraLightCh.root.visible = false;
  astra.ch = astraLightCh; astra.perf = astraLightPerf;
  setAstraTagForm(false);
  astra.x = astra.homeX; astra.z = astra.homeZ; astra.face = -1; astra.hp = astra.maxHp; astra.state = "wait";
  astra.floatY = 0; astra.scale = 1.0; astra.radius = 0.46; astra.tagY = GROUND_Y + astraLightCh.height + 0.16; astra.stun = 0; astra.hitT = 0;
  astraLightCh.root.scale.setScalar(1); astraLightCh.root.position.set(0, 0, 0); astraLightCh.root.rotation.set(0, 0, 0);
  astra.tag.style.display = "none";
  threeB.entered = false; threeB.started = false; threeB.fightStarted = false; threeB.cleared = false;
  threeB.cine = ""; threeB.cineT = 0; threeB.winT = 0; threeB.halfTriggered = false;
  threeB.activeSkill = null; threeB.skillCD = 1.6; threeB.lastSkill = ""; threeB.castPose = 0; threeB.skillHistory.length = 0;
  threeB.beh.samples.length = 0; threeB.beh.sampleT = 0;
  if (world.scene.background !== parkSky) world.scene.background = parkSky;
  if (world.scene.fog !== parkFog) world.scene.fog = parkFog;
  world.renderer.toneMappingExposure = parkExposure;
  document.body.classList.remove("cine-3b");
  if (ending.active) {
    ending.active = false; ending.group.visible = false; ending.ui.classList.remove("show");
    const endCard = ending.ui.querySelector("#endingCard"); if (endCard) endCard.classList.remove("show");
    const endCap = ending.ui.querySelector("#endingCap"); if (endCap) endCap.classList.remove("show");
    document.body.classList.remove("ending-on");
  }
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
    if (e.kind === "neutral")       neutralMood(e, false);
    });
  hydrogenBalloon.group.visible = false; hunyuanBall.visible = false;
  traffic2A.reset();
  traffic2A.cars.forEach(function (c) { c.group.visible = false; });
  // 场景 1A：鹈鹕骑士重置 + 1B / 2A 入口重新上锁（Intro 中已在骑车时保留车轮相位，交接不抽帧）
  const pelPhase = pel.state === "ride" ? pel.phase : 0.6;
  pel.x = PEL_START; pel.z = PEL_Z; pel.face = 1; pel.hp = pel.maxHp; pel.state = "ride";
  pel.hitT = 0; pel.phase = pelPhase;
  pel.jump = 0; pel.vj = 0; pel.kvx = 0; pel.kvz = 0; pel.spin = 0; pel.spinV = 0; pel.koT = 0; pel.bounces = 0;
  pel.lieDir = 1; pel.downT = 0; pel.rigTilt = 0;
  pelicanModel.group.visible = true;
  pelTag.style.display = ""; pelTag.style.opacity = 1;
  refreshPelicanHp();
  oneB.unlocked = false; oneB.entered = false; oneB.hintCD = 0;
  twoA.unlocked = false; twoA.entered = false; twoA.hintCD = 0;
  twoB.entered = false; twoB.phase = "idle"; twoB.cleared = false; twoB.hintCD = 0;
  twoB.optimusSummoned = false; twoB.summonX = null; twoB.summonZ = null; twoB.getupT = 0; twoB.summonPulseT = 0;
  grok.summonCast = 0; grok.summonCD = 0; grok.fall = null;
  car2B.active = false; car2B.group.visible = false; car2B.mode = "idle"; car2B.hp = car2B.maxHp; car2B.maxHp = 1;
  car2B.x = 33.45; car2B.z = 0.5; car2B.dir = -1; car2B.hitT = 0; car2B.timer = 0; car2B.wheelSpin = 0;
  kimiSign.group.visible = false; roadsterTag.style.display = "none"; refreshRoadsterHp();
  threeA.entered = false; threeA.cleared = false; threeA.aggroT = 0; threeA.hintCD = 0; threeA.cheered = false; threeA.allyYield = false;
  haiku.atkTarget = "ally"; minimax.walkPhase = 0; minimax.atkCD = 1.2; haiku.atkCD = 1.35;
  haiku.skillCD = 3.2; haiku.atkType = "slash";
  updateBossHud();
  if (toast) toast.classList.remove("show");
  document.body.classList.remove("toast-on");
  st.combo = 0; st.comboTimer = 0; st.ko = 0; st.hitstop = 0; st.slowmo = 0; st.milestone = 0;
  feel.trauma = 0; feel.punch = 0; feel.followX = 0;
  comboEl.textContent = 0; koEl.textContent = 0;
  attackQueued = false; jumpQueued = false; dodgeQueued = false; skillQueued = false;
  keys.left = false; keys.right = false; keys.up = false; keys.down = false;
  joystickAxis.x = 0; joystickAxis.y = 0; joystickAxis.active = false;
  const knob = document.getElementById("joyKnob");
  if (knob) knob.style.transform = "translate(0px,0px)";
  updateBossHud();
  updateCamera(0.016);
}
window.__startFight = resetGame;
window.__resetGame = resetGame;
// 测试用传送（QA 调试）：把大肥鱼送到指定世界坐标
window.__warp = function (x, z) {
  p.x = PX_WX(x);
  if (z != null) p.z = clamp(z, Z_MIN, Z_MAX);
};
// QA：跳过 1A 直接进 1B 过场/战斗（调试用）
window.__qa1B = function () {
  resetGame();
  oneB.unlocked = true;
  p.x = PX_WX(6.25); p.z = Z_MID;
  enter1B();
};
// QA：跳过 1A/1B 直接进 2A（调试用）
window.__qa2A = function () {
  resetGame();
  oneB.unlocked = true; oneB.entered = true;
  twoA.unlocked = true;
  p.x = PX_WX(14.75); p.z = 0.15;
  enter2A();
};
// QA：跳过前置直接进 2B（调试用）
window.__qa2B = function () {
  resetGame();
  oneB.unlocked = true; oneB.entered = true; twoA.unlocked = true; twoA.entered = true;
  scenePhase = "2A"; p.x = PX_WX(20.2); p.z = 0.4; p.face = 1;
  enter2B();
};
// QA：跳过前置直接进 3A 茶园对打
window.__qa3A = function () {
  resetGame();
  oneB.unlocked = true; oneB.entered = true; twoA.unlocked = true; twoA.entered = true;
  twoB.entered = true; twoB.cleared = true;
  p.x = PX_WX(STAGE_ENTER["3A"].x); p.z = STAGE_ENTER["3A"].z;
  enter3A();
};
// QA：跳过前置直接进 3B 星穹决战（调试用）
window.__qa3B = function () {
  resetGame();
  oneB.unlocked = true; oneB.entered = true; twoA.unlocked = true; twoA.entered = true;
  twoB.entered = true; twoB.cleared = true;
  threeA.entered = true; threeA.cleared = true;
  p.x = PX_WX(STAGE_ENTER["3B"].x); p.z = STAGE_ENTER["3B"].z;
  enter3B();
};
// QA：直接从尾声开始（调试用）
window.__qaEnding = function () {
  if (ending.active) return false;
  ending.start();
  return ending.active;
};
// QA：从当前关触发一次无缝镜头推进（自动补齐该关解锁条件；用于验证转场过程）
window.__qaPanTo = function (to) {
  if (stageTrans.active) return false;
  if (to === "1B" && scenePhase === "1A") { oneB.unlocked = true; oneB.entered = false; }
  else if (to === "2A" && scenePhase === "1B") { twoA.unlocked = true; twoA.entered = false; cut.active = false; }
  else if (to === "2B" && scenePhase === "2A") { twoB.entered = false; }
  else if (to === "3A" && scenePhase === "2B") { twoB.cleared = true; twoB.entered = true; threeA.entered = false; }
  else if (to === "3B" && scenePhase === "3A") { threeA.cleared = true; threeA.entered = true; threeB.entered = false; }
  else return false;
  const xb = currentXBounds();
  p.x = xb[1] - 36;
  startStagePan(to);
  return stageTrans.active;
};
window.__qaState = function () {
  return {
    p: { x: WX(p.x), z: p.z, face: p.face, jump: p.jump, atkT: p.atkT, onGround: p.onGround, ghosts: P.ghosts.activeCount(), hp: p.hp, hurtCD: p.hurtCD, dodgeT: p.dodgeT, dodgeX: +p.dodgeX.toFixed(3), dodgeZ: +p.dodgeZ.toFixed(3), dodgeCD: +p.dodgeCD.toFixed(2) },
    joy: { x: +joystickAxis.x.toFixed(3), y: +joystickAxis.y.toFixed(3), active: joystickAxis.active },
    cam: { x: +feel.camX.toFixed(2), dist: +feel.camDist.toFixed(3), z: +feel.camZ.toFixed(3) },
    trans: { active: stageTrans.active, from: stageTrans.from, to: stageTrans.to, t: +stageTrans.t.toFixed(2), dur: +stageTrans.dur.toFixed(2), camX: +stageTrans.camX.toFixed(2) },
    threeA: { entered: threeA.entered, cleared: threeA.cleared, aggroT: +threeA.aggroT.toFixed(2), allyYield: threeA.allyYield },
    minimax: { x: +WX(minimax.x).toFixed(2), z: +minimax.z.toFixed(2), hp: minimax.hp, state: minimax.state, atkWind: +minimax.atkWind.toFixed(2) },
    haiku: { x: +WX(haiku.x).toFixed(2), z: +haiku.z.toFixed(2), hp: haiku.hp, state: haiku.state, atkWind: +haiku.atkWind.toFixed(2), atkTarget: haiku.atkTarget || "" },
    llama: { x: +WX(llama.x).toFixed(2), z: +llama.z.toFixed(2), hp: llama.hp, state: llama.state, angerT: +(llama.angerT || 0).toFixed(2) },
    gem: { x: WX(gem.x), z: gem.z, hp: gem.hp, state: gem.state },
    pel: { hp: pel.hp, state: pel.state },
    oneB: { unlocked: oneB.unlocked, entered: oneB.entered },
    twoA: { unlocked: twoA.unlocked, entered: twoA.entered },
    twoB: { entered: twoB.entered, phase: twoB.phase, cleared: twoB.cleared, sign: kimiSign.group.visible },
    car2B: { x: +car2B.x.toFixed(2), z: car2B.z, hp: car2B.hp, maxHp: car2B.maxHp, mode: car2B.mode, active: car2B.active, visible: car2B.group.visible },
    traffic: traffic2A.cars.map(function (c) { return { x: +c.x.toFixed(2), z: +c.z.toFixed(2), dir: c.dir, fly: c.flyT > 0, y: +c.flyY.toFixed(2) }; }),
    hunyuanBall: hunyuanBall.visible,
    hyd: { x: WX(hydrogen.x), z: hydrogen.z, hp: hydrogen.hp, floatY: hydrogen.floatY, hitT: hydrogen.hitT, state: hydrogen.state, balloon: hydrogenBalloon.group.visible, ghosts: hydrogen.perf.ghosts.activeCount() },
    enemies: enemies.map(function (e) {
      return { id: e.id, model: e.model, seller: !!e.seller, kind: e.kind, state: e.state, hp: e.hp, x: +WX(e.x).toFixed(2), z: +e.z.toFixed(2), angerT: +(e.angerT || 0).toFixed(2), hitT: +(e.hitT || 0).toFixed(2), ghosts: e.perf.ghosts.activeCount() };
    }),
    stage: scenePhase, cut: cut.active, cutT: cut.t, camZ: +feel.camZ.toFixed(3), fg: !!(world.foreground && world.foreground.visible),
    threeB: {
      entered: threeB.entered, started: threeB.started, cleared: threeB.cleared, cine: threeB.cine, cineT: +threeB.cineT.toFixed(2),
      winT: +threeB.winT.toFixed(2), half: threeB.halfTriggered,
      activeSkill: threeB.activeSkill ? threeB.activeSkill.type : "", lastSkill: threeB.lastSkill, skillCD: +threeB.skillCD.toFixed(2),
      history: threeB.skillHistory.slice(-6).join(","), sols: threeB.sols.length, spikes: threeB.spikes.length,
      meteor: {
        active: threeB.meteor.active, started: threeB.meteor.started, done: threeB.meteor.done,
        t: +threeB.meteor.t.toFixed(2), dur: threeB.meteor.dur, left: +Math.max(0, threeB.meteor.dur - threeB.meteor.t).toFixed(2),
        waves: threeB.meteor.wave, hits: threeB.meteor.hits, alive: threeB.meteors.length
      },
      astra: { hp: astra.hp, maxHp: astra.maxHp, state: astra.state, x: +WX(astra.x).toFixed(2), z: +astra.z.toFixed(2), scale: astra.scale, floatY: astra.floatY, stun: +(astra.stun || 0).toFixed(2), evil: astra.ch === astraEvilCh, aura: astraAura.visible, rootY: +astra.ch.root.position.y.toFixed(2), rootVis: astra.ch.root.visible },
      claude: { vis: claudeCh.root.visible, x: +claudeCh.root.position.x.toFixed(2), y: +claudeCh.root.position.y.toFixed(2), z: +claudeCh.root.position.z.toFixed(2) }
    },
    ending: { active: ending.active, phase: ending.phase, t: +ending.t.toFixed(2), driveT: +ending.driveT.toFixed(2), card: document.getElementById("endingCard").classList.contains("show"), cap: document.getElementById("endingCap").textContent, body: document.body.className }
  };
};

// ================= 主循环 =================
// 3A 通用更新：樱花花瓣 + Haiku 对玩家仇恨计时
function update3A(dt) {
  stage3A.update(dt);
  if (threeA.aggroT > 0) threeA.aggroT = Math.max(0, threeA.aggroT - dt);
}

// ================= 场景 3B：星穹决战（惊破天 Astra）逻辑 =================
function removeFromScene(o) { if (o && o.parent) o.parent.remove(o); }
function astraWX() { return WX(astra.x); }
// 惊破天形态名牌：白紫星神 → 惊破天·群星之主
function setAstraTagForm(evil) {
  if (!astra.tag) return;
  const nm = astra.tag.firstChild;
  if (nm && nm.nodeType === 3) nm.nodeValue = evil ? "Astra · 惊破天 " : "Astra · 星穹 Boss ";
  if (astra.subEl) {
    astra.subEl.textContent = evil ? "惊破天 · 群星之主" : "星穹之上…";
    astra.subEl.style.color = evil ? "#ff8ad9" : "#c9a2ff";
  }
}

function cleanupSkillVisuals(S) {
  if (!S) return;
  removeFromScene(S.tele); removeFromScene(S.beam); removeFromScene(S.glow); removeFromScene(S.moon);
  S.tele = S.beam = S.glow = S.moon = null;
}
function clearThreeBMeteorVisuals() {
  for (let i = 0; i < threeB.meteors.length; i++) {
    const s = threeB.meteors[i];
    removeFromScene(s.mesh); removeFromScene(s.warn);
  }
  threeB.meteors.length = 0;
}
function resetThreeBMeteor() {
  const m = threeB.meteor;
  m.active = false; m.started = false; m.done = false;
  m.t = 0; m.dur = 15; m.spawnT = 0; m.wave = 0; m.hits = 0;
  clearThreeBMeteorVisuals();
  ui3b.meteor(false);
}
function clearThreeBHostiles() {
  if (threeB.activeSkill) { cleanupSkillVisuals(threeB.activeSkill); threeB.activeSkill = null; }
  removeFromScene(threeB.moon); removeFromScene(threeB.moonBeam); removeFromScene(threeB.telegraph);
  threeB.moon = threeB.moonBeam = threeB.telegraph = null;
  threeB.sols.forEach(function (s) { removeFromScene(s.group); removeFromScene(s.warn); });
  threeB.sols.length = 0;
  threeB.spikes.forEach(function (s) { removeFromScene(s.warn); removeFromScene(s.mesh); });
  threeB.spikes.length = 0;
  resetThreeBMeteor();
  threeB.castPose = 0;
}

function prepare3B() {
  threeB.entered = true; threeB.started = false; threeB.fightStarted = false; threeB.cleared = false;
  threeB.cine = ""; threeB.cineT = 0; threeB.winT = 0; threeB.halfTriggered = false;
  threeB.fadeStarted = false;
  threeB.skillCD = 1.6; threeB.lastSkill = ""; threeB.solId = 0; threeB.castPose = 0;
  threeB.beh.samples.length = 0; threeB.beh.sampleT = 0;
  clearThreeBHostiles();
  astraAura.visible = false;
  claudeCh.root.visible = false;
  astraEvilCh.root.visible = false;
  astraLightCh.root.visible = false;
  astraLightCh.root.position.set(0, 0, 0); astraLightCh.root.rotation.set(0, 0, 0); astraLightCh.root.scale.setScalar(1);
  astra.ch = astraLightCh; astra.perf = astraLightPerf;
  setAstraTagForm(false);
  astra.x = PX_WX(ASTRA_X); astra.homeX = astra.x; astra.z = ASTRA_Z; astra.homeZ = ASTRA_Z;
  astra.face = -1; astra.hp = ASTRA_MAX_HP; astra.maxHp = ASTRA_MAX_HP; astra.state = "wait"; astra.floatY = 0;
  astra.hitT = 0; astra.stun = 0; astra.flash = 0; astra.radius = 0.46; astra.scale = 1.0;
  astra.tagY = GROUND_Y + astraLightCh.height + 0.16;
  refreshHp(astra); updateBossHud();
  if (world.scene.background !== parkSky) world.scene.background = parkSky;
  if (world.scene.fog !== parkFog) world.scene.fog = parkFog;
  world.renderer.toneMappingExposure = parkExposure;
  document.body.classList.remove("cine-3b");
  ui3b.cine(false); ui3b.meteor(false); ui3b.fade(false);
}

function begin3B() {
  scenePhase = "3B";
  stageDynamicsHideExcept("3B");
  setStage3ASceneryVisible(false);
  p.x = PX_WX(STAGE_ENTER["3B"].x); p.z = STAGE_ENTER["3B"].z; p.face = 1;
  p.jump = 0; p.vj = 0; p.onGround = true; p.moving = false; p.atkT = 0; p.atkHit = false; p.dodgeT = 0; p.skillT = 0;
  if (p.hp < 55) p.hp = 55;
  updateHpHud();
  keys.left = keys.right = keys.up = keys.down = false;
  joystickAxis.x = 0; joystickAxis.y = 0; joystickAxis.active = false;
  attackQueued = jumpQueued = dodgeQueued = skillQueued = false;
  // 星穹环境：暗紫星空 + 冷紫雾
  world.scene.background = cosmicSky;
  world.scene.fog = new THREE.Fog(0x181036, 13.5, 30);
  world.renderer.toneMappingExposure = 0.98;
  world.setFocus(STAGE_CAM["3B"].x, p.z);
  // 过场：Astra（白紫星神）一脚踹飞 Claude → 惊破天形态巨大化 → 直接一发大火球
  threeB.started = true; threeB.fightStarted = false; threeB.cleared = false;
  threeB.cine = "intro"; threeB.cineT = 0; threeB.halfTriggered = false;
  threeB.activeSkill = null; threeB.skillCD = 1.5; threeB.lastSkill = ""; threeB.castPose = 0;
  clearThreeBHostiles();
  astra.ch = astraLightCh; astra.perf = astraLightPerf;
  astraLightCh.root.visible = true; astraLightCh.root.position.set(ASTRA_X + 0.35, GROUND_Y + 0.06, ASTRA_Z);
  astraLightCh.root.rotation.set(0, -1.25, 0); astraLightCh.root.scale.setScalar(1.0);
  astra.x = PX_WX(ASTRA_X + 0.35); astra.z = ASTRA_Z; astra.face = -1; astra.state = "wait"; astra.hp = ASTRA_MAX_HP;
  astra.tag.style.display = "none";
  astraEvilCh.root.visible = false;
  claudeCh.root.visible = true;
  const C = threeB.cut;
  C.claudeX = 45.85; C.claudeZ = 0.12; C.claudeY = 0; C.launched = false; C.claudeVx = 0; C.claudeVy = 0; C.claudeSpin = 0; C.claudeRot = 0; C.dashDone = false; C.transformed = false; C.castSol = false;
  claudeCh.root.position.set(C.claudeX, GROUND_Y, C.claudeZ);
  claudeCh.root.rotation.set(0, 1.25, 0);
  astraAura.visible = false;
  threeB.beh.samples.length = 0; threeB.beh.sampleT = 0;
  ui3b.cine(true, "星穹决战", "星穹之上 · Astra", "<b>Claude</b> 刚踏入星穹，<b>Astra</b> 已抬起脚……");
  ui3b.fade(false);
  audio.sfx("spawn");
}

function updateThreeBAura(dt) {
  if (!astraAura.visible) return;
  threeB.auraT += dt;
  astraAura.position.set(astraWX(), GROUND_Y + 0.14, astra.z);
  astraAura.rotation.y += dt * 0.85;
  const s = 1.4 + Math.sin(threeB.auraT * 2.3) * 0.06;
  astraAura.scale.setScalar(s);
  const rings = astraAura.userData.rings;
  if (rings) {
    rings[2].position.y = 0.82 + Math.sin(threeB.auraT * 1.7) * 0.08;
    rings[1].scale.setScalar(1 + Math.sin(threeB.auraT * 1.9) * 0.1);
  }
}

function updateThreeBCine(dt, realDt) {
  const C = threeB.cut;
  threeB.cineT += dt;
  const t = threeB.cineT;
  const rootA = astraLightCh.root, rootE = astraEvilCh.root, rc = claudeCh.root;
  const FACE_L = -1.25, FACE_R = 1.25;
  // Claude 站/被踹飞
  if (!C.launched) {
    rc.visible = true;
    rc.position.set(C.claudeX, GROUND_Y + C.claudeY, C.claudeZ);
    rc.rotation.set(0, FACE_R, 0);
  } else {
    C.claudeVy -= 13 * dt; C.claudeX += C.claudeVx * dt; C.claudeY += C.claudeVy * dt; C.claudeRot += C.claudeSpin * dt;
    if (C.claudeY < 0.05 && C.claudeVy < 0) {
      C.claudeY = 0.05;
      if (C.claudeVy < -1.5) { C.claudeVy = -C.claudeVy * 0.32; dustAt(PX_WX(C.claudeX), 5, C.claudeZ); audio.sfx("pop"); }
      else C.claudeVy = 0;
    }
    rc.visible = C.claudeX > 42.35 && t < 2.5;
    rc.position.set(C.claudeX, GROUND_Y + C.claudeY, C.claudeZ);
    rc.rotation.set(0, FACE_R, C.claudeRot);
  }
  // Astra 动作
  if (t < 0.66) {
    rootA.visible = true; rootE.visible = false;
    rootA.position.set(ASTRA_X + 0.35, GROUND_Y + 0.06 + Math.sin(t * 3.1) * 0.015, ASTRA_Z);
    rootA.rotation.set(0, FACE_L, 0);
    if (claudeCh.footA) claudeCh.footA.rotation.x = 0;
  } else if (t < 1.04) {
    // 冲刺 → 一脚
    const u0 = Math.max(0, Math.min(1, (t - 0.66) / 0.38));
    const u = u0 * u0 * (3 - 2 * u0);
    rootA.visible = true; rootE.visible = false;
    rootA.position.set(ASTRA_X + 0.35 - 0.68 * u, GROUND_Y + 0.1 + Math.sin(Math.PI * u) * 0.12, ASTRA_Z);
    rootA.rotation.set(0, FACE_L, 0.22 * Math.sin(Math.PI * u));
    if (claudeCh.footA) claudeCh.footA.rotation.x = -1.0 * u;
    if (!C.dashDone && u > 0.28) {
      C.dashDone = true;
      dustAt(PX_WX(ASTRA_X), 6, ASTRA_Z);
      world.fx.spawnRing(ASTRA_X + 0.1, GROUND_Y + 0.12, ASTRA_Z, 0xffe08a, { scale: 1.1, life: 0.28 });
    }
  } else {
    if (!C.launched) {
      C.launched = true;
      C.claudeX = 45.95; C.claudeY = 0.12; C.claudeVx = -8.6; C.claudeVy = 4.9; C.claudeSpin = -10; C.claudeRot = 0;
      comicAt("吃我一脚！", PX_WX(45.4), GROUND - 390, "#ffd15c", 36, 0.12);
      burstStars(PX_WX(45.5), GROUND - 220, 12, 0.12);
      burstBubbles(PX_WX(45.5), GROUND - 180, 5, 0.12);
      world.fx.spawnRing(45.55, GROUND_Y + 0.72, 0.12, 0xffe08a, { scale: 1.6, life: 0.34 });
      kickCamera(0.6, 0.3);
      audio.sfx("hit"); audio.sfx("ko");
    }
    if (t < 1.82) {
      const k = Math.min(1, (t - 1.04) / 0.78);
      rootA.visible = true; rootE.visible = false;
      rootA.position.set(ASTRA_X + 0.35 - 0.68 * (1 - k) * 0.25, GROUND_Y + 0.06 + k * 0.14, ASTRA_Z);
      rootA.rotation.set(0, FACE_L, 0.1 * (1 - k));
      if (claudeCh.footA) claudeCh.footA.rotation.x = -1.0 * (1 - k);
      if (k > 0.45) ui3b.cineSub("……一脚把 <b>Claude</b> 踹飞了！<b>Astra</b> 的惊破天正在苏醒……");
    } else {
      // 惊破天觉醒：换成巨大邪恶形态
      rootA.visible = false;
      rootE.visible = true;
      const tk = Math.min(1, (t - 1.82) / 0.52);
      rootE.position.set(ASTRA_X, GROUND_Y + 0.14 + Math.sin(t * 2.2) * 0.03 + (1 - tk) * 0.12, ASTRA_Z);
      rootE.rotation.set(0, FACE_L, Math.sin(t * 1.6) * 0.035);
      rootE.scale.setScalar(1.0 + 0.45 * tk);
      if (!C.transformed) {
        C.transformed = true;
        setAstraTagForm(true);
        astra.x = PX_WX(ASTRA_X); astra.z = ASTRA_Z;
        astraAura.visible = true; astraAura.position.set(ASTRA_X, GROUND_Y + 0.14, ASTRA_Z); astraAura.scale.setScalar(1.3);
        for (let i = 0; i < 3; i++) world.fx.spawnRing(ASTRA_X, GROUND_Y + 0.2 + i * 0.35, ASTRA_Z, [0xff7ad9, 0xffe08a, 0xb79cff][i], { scale: 1.4 + i * 0.3, life: 0.42 + i * 0.08 });
        burstStars(PX_WX(ASTRA_X), GROUND - 260, 20, ASTRA_Z);
        burstBubbles(PX_WX(ASTRA_X), GROUND - 180, 8, ASTRA_Z);
        comicAt("惊破天·觉醒！", PX_WX(ASTRA_X), GROUND - 405, "#ff7ad9", 40, ASTRA_Z);
        kickCamera(0.85, 0.42);
        audio.sfx("spawn"); audio.sfx("ko");
      }
      if (t < 2.58) ui3b.cineSub("<b>惊破天形态 · 群星之主</b> —— Astra 变得巨大又邪恶！");
    }
  }
  // 强化技能起手：先来一发大火球
  if (t >= 2.58 && !C.castSol) {
    C.castSol = true;
    rootE.visible = true; rootA.visible = false;
    const tx = WX(p.x), tz = clamp(p.z, Z_MIN, Z_MAX);
    spawnSol(tx, tz, 1.18);
    comicAt("先接一发大火球！", PX_WX(ASTRA_X), GROUND - 385, "#ff9a3c", 32, ASTRA_Z);
    ui3b.cineSub("变完身直接来一发<b>大火球</b>！快闪开！");
    audio.sfx("stun");
  }
  if (C.castSol && rootE.visible) {
    if (astraEvilCh.armA) astraEvilCh.armA.rotation.x = -2.35 + Math.sin(t * 15) * 0.12;
    if (astraEvilCh.forearmA) astraEvilCh.forearmA.rotation.x = -0.32;
    if (astraEvilCh.armB) astraEvilCh.armB.rotation.x = -1.0;
    if (astraEvilCh.forearmB) astraEvilCh.forearmB.rotation.x = -0.4;
  }
  updateThreeBAura(dt);
  if (t >= 3.55) {
    // 过场结束：切换为惊破天 Astra 战斗状态
    claudeCh.root.visible = false;
    astraLightCh.root.visible = false;
    astraLightCh.root.position.set(0, 0, 0); astraLightCh.root.rotation.set(0, 0, 0); astraLightCh.root.scale.setScalar(1);
    astra.ch = astraEvilCh; astra.perf = astraEvilPerf;
    astraEvilCh.root.visible = true; astraEvilCh.root.scale.setScalar(1.45);
    astraEvilCh.root.position.set(ASTRA_X, GROUND_Y + 0.14, ASTRA_Z);
    astraEvilCh.root.rotation.set(0, FACE_L, 0);
    astra.x = PX_WX(ASTRA_X); astra.z = ASTRA_Z; astra.face = -1; astra.state = "walk"; astra.hp = ASTRA_MAX_HP; astra.maxHp = ASTRA_MAX_HP;
    astra.floatY = 0.14; astra.scale = 1.45; astra.radius = 0.56;
    astra.tagY = GROUND_Y + astraEvilCh.height * 1.45 + 0.14;
    astra.hitT = 0; astra.stun = 0; astra.flash = 0;
    resetEnemyTransforms(astra);
    astraEvilCh.root.visible = true; astra.tag.style.display = "";
    keys.left = keys.right = keys.up = keys.down = false;
    joystickAxis.x = 0; joystickAxis.y = 0; joystickAxis.active = false;
    attackQueued = jumpQueued = dodgeQueued = skillQueued = false;
    threeB.cine = ""; threeB.cineT = 0; threeB.fightStarted = true; threeB.castPose = 0;
    threeB.skillCD = 1.1; threeB.activeSkill = null;
    threeB.beh.samples.length = 0; threeB.beh.sampleT = 0;
    ui3b.cine(false); ui3b.cineSub(""); ui3b.meteor(false);
    document.body.classList.remove("cine-3b");
    refreshHp(astra); updateBossHud(); updateCombatHud();
    showToast("击倒惊破天 Astra，成为 SOTA！", 3.8);
  }
}

// ---------- Astra 行为学习 / 自适应选招 ----------
function astraMetrics() {
  const S = threeB.beh.samples;
  if (S.length < 3) return { xSpan: 1, zSpan: 1, jumpFrac: 0, atkFrac: 0, moveAvg: 0.1, vx: 0, vz: 0 };
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, jumps = 0, atk = 0;
  for (let i = 0; i < S.length; i++) {
    minX = Math.min(minX, S[i].x); maxX = Math.max(maxX, S[i].x);
    minZ = Math.min(minZ, S[i].z); maxZ = Math.max(maxZ, S[i].z);
    jumps += S[i].jump; atk += S[i].atk;
  }
  let move = 0;
  for (let i = 1; i < S.length; i++) move += Math.hypot(S[i].x - S[i - 1].x, S[i].z - S[i - 1].z);
  const n = S.length;
  return {
    xSpan: maxX - minX, zSpan: maxZ - minZ, jumpFrac: jumps / n, atkFrac: atk / n,
    moveAvg: move / Math.max(1, n - 1), vx: (S[n - 1].x - S[0].x) / Math.max(0.1, (n - 1) * 0.1), vz: (S[n - 1].z - S[0].z) / Math.max(0.1, (n - 1) * 0.1)
  };
}
function predictPlayer(dtAhead) {
  const m = astraMetrics();
  return {
    x: clamp(WX(p.x) + clamp(m.vx, -4.5, 4.5) * dtAhead, 43.15, 49.85),
    z: clamp(p.z + clamp(m.vz, -3.2, 3.2) * dtAhead, Z_MIN, Z_MAX)
  };
}
function chooseAstraSkill() {
  const m = astraMetrics();
  const dist = Math.abs(WX(p.x) - astraWX());
  // 针对玩家暴露的破绽：站桩/不跳 → Terra 地刺；单向移动/贴边 → Luna 月光；远距离/爱跳 → Sol 火球
  let scTerra = 1.0 + (m.moveAvg < 0.05 ? 1.25 : 0.15) + (m.jumpFrac < 0.2 ? 0.75 : -0.25) + (dist < 2.2 ? 0.3 : 0);
  let scLuna = 1.0 + (Math.min(m.xSpan, m.zSpan) < 0.85 ? 0.75 : 0.1) + (m.jumpFrac > 0.22 ? 0.3 : 0) + (m.moveAvg > 0.06 ? 0.3 : 0);
  let scSol = 1.0 + (dist > 2.2 ? 0.65 : 0.05) + (m.jumpFrac > 0.3 ? 0.4 : 0) + (m.atkFrac > 0.28 ? 0.15 : 0);
  const last = threeB.lastSkill;
  if (last === "terra") scTerra *= 0.45;
  if (last === "luna") scLuna *= 0.45;
  if (last === "sol") scSol *= 0.45;
  scTerra += Math.random() * 0.3; scLuna += Math.random() * 0.3; scSol += Math.random() * 0.3;
  if (m.jumpFrac > 0.42) scLuna += 0.25; // 一直跳：月光横向/纵向不靠跳躲
  if (m.moveAvg < 0.03) scSol += 0.15;
  if (scTerra >= scLuna && scTerra >= scSol) return "terra";
  if (scLuna >= scSol) return "luna";
  return "sol";
}

// ---------- Sol：大火球 ----------
function spawnSol(tx, tz, dur) {
  const g = createSolFireball();
  world.scene.add(g);
  const sx = astraWX() - 0.25, sy = 1.45, sz = astra.z;
  g.position.set(sx, sy, sz);
  g.scale.setScalar(0.42);
  const warnMat = new THREE.MeshBasicMaterial({ color: 0xff6b3a, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const warn = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.82, 28), warnMat);
  warn.rotation.x = -Math.PI / 2;
  warn.position.set(tx, 0.105, tz);
  world.scene.add(warn);
  const s = { group: g, warn: warn, warnMat: warnMat, sx: sx, sy: sy, sz: sz, tx: tx, tz: tz, t: 0, dur: dur || 1.0, radius: 0.95, arc: 1.55 };
  threeB.sols.push(s);
  return s;
}
function updateThreeBSols(dt) {
  for (let i = threeB.sols.length - 1; i >= 0; i--) {
    const s = threeB.sols[i];
    s.t += dt;
    const u = Math.min(1, s.t / s.dur);
    const wx = s.sx + (s.tx - s.sx) * u, wz = s.sz + (s.tz - s.sz) * u;
    const wy = (1 - u) * s.sy + u * 0.16 + Math.sin(Math.PI * u) * s.arc;
    s.group.position.set(wx, wy, wz);
    s.group.rotation.x += dt * 7; s.group.rotation.y += dt * 5; s.group.rotation.z += dt * 3;
    const sc = 0.42 + u * 0.86;
    s.group.scale.setScalar(sc);
    const pulse = 0.85 + Math.sin(s.t * 22) * 0.13;
    s.warn.scale.setScalar(pulse + u * 0.35);
    s.warnMat.opacity = 0.4 + Math.abs(Math.sin(s.t * 13)) * 0.4;
    if (u >= 1) {
      // 爆炸：范围伤害（闪避无敌帧 / 受伤无敌帧可避）
      if (Math.hypot(WX(p.x) - s.tx, p.z - s.tz) <= s.radius && p.dodgeT <= 0 && p.hurtCD <= 0) {
        hurtPlayer(18, s.tx >= WX(p.x) ? -1 : 1);
      }
      world.fx.spawnRing(s.tx, GROUND_Y + 0.1, s.tz, 0xffb347, { scale: 2.1, life: 0.42 });
      world.fx.spawnRing(s.tx, GROUND_Y + 0.32, s.tz, 0xffe36b, { scale: 1.45, life: 0.32 });
      burstStars(PX_WX(s.tx), GROUND - 150, 16, s.tz);
      burstBubbles(PX_WX(s.tx), GROUND - 110, 6, s.tz);
      world.fx.spawnDebris(s.tx, 0.25, s.tz, "dust", 12);
      kickCamera(0.55, 0.3);
      audio.sfx("ko"); audio.sfx("hit");
      removeFromScene(s.group); removeFromScene(s.warn);
      threeB.sols.splice(i, 1);
    }
  }
}

// ---------- Terra：延迟随机地刺（从下往上刺） ----------
function spawnTerraSpikes() {
  const px = WX(p.x), pz = p.z;
  const pred = predictPlayer(0.85);
  const spots = [
    { x: px, z: pz }, { x: pred.x, z: pred.z },
    { x: clamp(px + (Math.random() - 0.5) * 1.5, 43.2, 49.8), z: clamp(pz + (Math.random() - 0.5) * 1.5, Z_MIN + 0.1, Z_MAX - 0.1) },
    { x: clamp(px + (Math.random() - 0.5) * 2.1, 43.2, 49.8), z: clamp(pz + (Math.random() - 0.5) * 2.1, Z_MIN + 0.1, Z_MAX - 0.1) },
    { x: 43.4 + Math.random() * 6.2, z: Z_MIN + 0.2 + Math.random() * (Z_MAX - Z_MIN - 0.4) },
    { x: 43.4 + Math.random() * 6.2, z: Z_MIN + 0.2 + Math.random() * (Z_MAX - Z_MIN - 0.4) }
  ];
  spots.forEach(function (sp, i) {
    const warnMat = new THREE.MeshBasicMaterial({ color: 0xc06bff, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
    const warn = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.36, 20), warnMat);
    warn.rotation.x = -Math.PI / 2;
    warn.position.set(sp.x, 0.1, sp.z);
    world.scene.add(warn);
    const mesh = createTerraSpike();
    mesh.position.set(sp.x, -0.95, sp.z);
    mesh.visible = false;
    mesh.rotation.y = Math.random() * 1.4;
    world.scene.add(mesh);
    threeB.spikes.push({
      wx: sp.x, wz: sp.z, t: 0, delay: 0.68 + i * 0.04 + Math.random() * 0.16,
      spawned: false, hit: false, warn: warn, warnMat: warnMat, mesh: mesh
    });
  });
}
function updateThreeBSpikes(dt) {
  for (let i = threeB.spikes.length - 1; i >= 0; i--) {
    const s = threeB.spikes[i];
    s.t += dt;
    if (s.t < s.delay) {
      const k = s.t / s.delay;
      s.warn.scale.setScalar(0.72 + k * 0.42 + Math.sin(s.t * 24) * 0.07);
      s.warnMat.opacity = 0.4 + k * 0.35 + Math.abs(Math.sin(s.t * 16)) * 0.2;
      continue;
    }
    if (!s.spawned) { s.spawned = true; s.mesh.visible = true; s.warn.visible = false; audio.sfx("pop"); }
    const rt = s.t - s.delay;
    // 从地下升起（延迟后 0.12s 冲出，停留 0.22s，再缩回）
    let k;
    if (rt < 0.12) k = rt / 0.12;
    else if (rt < 0.36) k = 1;
    else k = Math.max(0, 1 - (rt - 0.36) / 0.2);
    const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    s.mesh.position.y = -0.95 + ease * 1.0;
    s.mesh.rotation.y += dt * 1.4;
    if (rt < 0.34 && !s.hit && k > 0.55) {
      const jumping = p.jump > 20; // 跳起来可以躲过地刺
      if (jumping && p.dodgeT <= 0) {
        if (!s.notedJump) { s.notedJump = true; comicAt("跳过去了!", p.x, GROUND - 320, "#c4a8ff", 26, p.z); }
      } else if (!jumping && p.dodgeT <= 0 && p.hurtCD <= 0 && Math.hypot(WX(p.x) - s.wx, p.z - s.wz) <= 0.38) {
        s.hit = true;
        hurtPlayer(13, s.wx >= WX(p.x) ? -1 : 1);
        world.fx.spawnRing(s.wx, 0.16, s.wz, 0xc06bff, { scale: 1.2, life: 0.3 });
      }
    }
    if (rt > 0.62) {
      removeFromScene(s.mesh); removeFromScene(s.warn);
      threeB.spikes.splice(i, 1);
    }
  }
}

// ---------- Luna：像死星的月亮 + X/Y 轴月光攻击 ----------
function createLunaSkillData() {
  const m = astraMetrics();
  let mode;
  if (m.xSpan - m.zSpan > 0.3) mode = "x";        // 玩家主要在横轴移动 → 沿着 X 轴的横斩月光（锁 z）
  else if (m.xSpan - m.zSpan < -0.3) mode = "z";  // 玩家主要在纵深移动 → 沿 Y（屏幕纵轴）的纵贯月光（锁 x）
  else mode = threeB.lastLuna === "x" ? "z" : "x";
  threeB.lastLuna = mode;
  const pred = predictPlayer(0.6);
  const zBeam = clamp(pred.z, Z_MIN + 0.28, Z_MAX - 0.28);
  const xBeam = clamp(pred.x, 43.35, 49.65);
  return { type: "luna", t: 0, mode: mode, zBeam: zBeam, xBeam: xBeam, moon: null, tele: null, beam: null, glow: null, hitDone: false };
}
function createLunaVisuals(S) {
  const moon = createMoonModel();
  moon.scale.setScalar(1.15);
  world.scene.add(moon);
  S.moon = moon;
  const tgMat = new THREE.MeshBasicMaterial({ color: 0xff6fd6, transparent: true, opacity: 0.55 });
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xa8ffd8, transparent: true, opacity: 0.9 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xb79cff, transparent: true, opacity: 0.36 });
  if (S.mode === "x") {
    S.tele = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.02, 0.58), tgMat); S.tele.position.set(46.55, 0.115, S.zBeam);
    S.beam = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.26, 0.24), beamMat); S.beam.position.set(46.55, 0.72, S.zBeam);
    S.glow = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.52, 0.5), glowMat); S.glow.position.copy(S.beam.position);
  } else {
    S.tele = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.02, 6.7), tgMat); S.tele.position.set(S.xBeam, 0.115, 0.8);
    S.beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 6.7), beamMat); S.beam.position.set(S.xBeam, 0.72, 0.8);
    S.glow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 6.7), glowMat); S.glow.position.copy(S.beam.position);
  }
  S.tele.visible = false; S.beam.visible = false; S.glow.visible = false;
  S.tgMat = tgMat; S.beamMat = beamMat; S.glowMat = glowMat;
  world.scene.add(S.tele); world.scene.add(S.beam); world.scene.add(S.glow);
}
function updateLunaSkill(S, dt) {
  S.t += dt;
  const t = S.t;
  const baseX = clamp(astraWX() - 0.55, 43.6, 49.2), baseY = 2.0 + Math.sin(t * 2.2) * 0.05, baseZ = -0.95;
  // 月亮：召唤出现 → 蓄能 → 发射
  if (S.moon) {
    const mk = Math.min(1, t / 0.42);
    S.moon.position.set(baseX, baseY, baseZ);
    S.moon.rotation.set(-0.05, 0, Math.sin(t * 1.4) * 0.25);
    const ms = (0.2 + 0.95 * mk) * (t > 1.32 && t < 1.7 ? 1.16 + Math.sin(t * 40) * 0.04 : 1);
    S.moon.scale.setScalar(ms);
    if (S.moon.userData.core) S.moon.userData.core.material.color.set(t > 0.75 ? 0x9fffd0 : 0x7fe9a8);
    if (S.moon.userData.core) S.moon.userData.core.material.opacity = 0.5 + Math.abs(Math.sin(t * 9)) * 0.45;
  }
  if (t >= 0.55) S.tele.visible = true;
  if (S.tele.visible) {
    const tk = Math.max(0, Math.min(1, (t - 0.55) / 0.75));
    S.tgMat.opacity = 0.35 + tk * 0.3 + Math.abs(Math.sin(t * 16)) * 0.25;
    if (S.mode === "x") S.tele.scale.set(1, 1, 0.6 + tk * 0.75);
    else S.tele.scale.set(0.6 + tk * 0.75, 1, 1);
  }
  if (t >= 1.32 && t < 1.74) {
    S.tele.visible = false;
    S.beam.visible = true; S.glow.visible = true;
    const k = Math.min(1, (t - 1.32) / 0.12) * Math.min(1, (1.74 - t) / 0.14);
    if (S.mode === "x") {
      S.beam.scale.set(1, 0.5 + k * 0.9, 0.8 + k * 0.5);
      S.glow.scale.set(1, 0.5 + k * 0.9, 0.8 + k * 0.5);
    } else {
      S.beam.scale.set(0.8 + k * 0.5, 0.5 + k * 0.9, 1);
      S.glow.scale.set(0.8 + k * 0.5, 0.5 + k * 0.9, 1);
    }
    if (!S.hitDone) {
      const hit = S.mode === "x" ? Math.abs(p.z - S.zBeam) <= 0.34 : Math.abs(WX(p.x) - S.xBeam) <= 0.36;
      if (hit && p.dodgeT <= 0 && p.hurtCD <= 0) {
        S.hitDone = true;
        hurtPlayer(14, astraWX() >= WX(p.x) ? -1 : 1);
        comicAt(S.mode === "x" ? "月光横斩!" : "月光纵贯!", p.x, GROUND - 350, "#b79cff", 32, p.z);
        kickCamera(0.45, 0.25);
      }
    }
  } else if (t >= 1.74) {
    S.beam.visible = false; S.glow.visible = false;
    S.tele.visible = false;
  }
  if (t >= 2.02) {
    cleanupSkillVisuals(S);
    threeB.activeSkill = null;
    threeB.skillCD = 1.15 + Math.random() * 0.45;
    threeB.castPose = 0;
  }
}

// ---------- 过场 / 战斗：Astra 出招 ----------
function startAstraSkill(type) {
  let S;
  if (type === "luna") {
    S = createLunaSkillData();
    createLunaVisuals(S);
    threeB.activeSkill = S;
    comicAt(S.mode === "x" ? "Luna·月光横斩！" : "Luna·月光纵贯！", astra.x, GROUND - 385, "#b79cff", 32, astra.z);
    audio.sfx("spawn");
    threeB.castPose = 0.85;
  } else if (type === "terra") {
    S = { type: "terra", t: 0, spawned: false };
    threeB.activeSkill = S;
    comicAt("Terra·地刺！", astra.x, GROUND - 385, "#c4a8ff", 32, astra.z);
    audio.sfx("stun");
    threeB.castPose = 0.8;
  } else {
    S = { type: "sol", t: 0, spawned: false };
    threeB.activeSkill = S;
    comicAt("Sol·大火球！", astra.x, GROUND - 380, "#ffbe5e", 32, astra.z);
    audio.sfx("stun");
    threeB.castPose = 0.9;
  }
  threeB.lastSkill = type;
  threeB.skillHistory.push(type);
  if (threeB.skillHistory.length > 6) threeB.skillHistory.shift();
}
function updateAstraSkill(dt) {
  const S = threeB.activeSkill;
  if (!S) return;
  S.t += dt;
  if (S.type === "luna") { updateLunaSkill(S, dt); return; }
  if (S.type === "terra") {
    if (S.t >= 0.16 && !S.spawned) { S.spawned = true; spawnTerraSpikes(); }
    threeB.castPose = Math.max(threeB.castPose, 0.45);
    if (S.t >= 1.15) {
      threeB.activeSkill = null; threeB.skillCD = 1.1 + Math.random() * 0.45; threeB.castPose = 0;
    }
    return;
  }
  // sol
  if (S.t >= 0.4 && !S.spawned) {
    S.spawned = true;
    const pred = predictPlayer(0.5);
    const m = astraMetrics();
    // 玩家贴脸/站桩时直接砸脚下；灵活走位时预判落点
    const tx = m.moveAvg < 0.05 ? WX(p.x) : pred.x;
    const tz = m.moveAvg < 0.05 ? p.z : pred.z;
    spawnSol(clamp(tx, 43.2, 49.8), clamp(tz, Z_MIN, Z_MAX), 0.95);
    threeB.castPose = 1;
  }
  if (S.t >= 1.0) {
    threeB.activeSkill = null; threeB.skillCD = 1.05 + Math.random() * 0.45; threeB.castPose = 0;
  }
}

// ---------- 半血：15 秒全屏流星（不再出 QTE，纯走位 / 闪避生存） ----------
const METEOR_DUR = 15, METEOR_RADIUS = 0.68, METEOR_DMG = 15;
const METEOR_X_MIN = 42.15, METEOR_X_MAX = 52.35;
const _MT_UP = new THREE.Vector3(0, 1, 0), _MT_BACK = new THREE.Vector3();
// 当前镜头可见的整屏横向范围（米）：流星按整屏撒点，宽屏也铺满
function meteorXBounds() {
  const b = arcadeWorldBounds(clamp(p.z, Z_MIN, Z_MAX));
  const lo = clamp(b[0] + 0.12, METEOR_X_MIN, METEOR_X_MAX);
  const hi = clamp(b[1] - 0.12, METEOR_X_MIN, METEOR_X_MAX);
  return hi - lo > 1 ? [lo, hi] : [43.0, 50.1];
}

function startAstraMeteor() {
  clearThreeBHostiles(); // 清掉残留月光/火球/地刺，并重置流星场
  const M = threeB.meteor;
  M.active = true; M.started = true; M.done = false;
  M.t = 0; M.dur = METEOR_DUR; M.spawnT = 0.25; M.wave = 0; M.hits = 0;
  astra.x = PX_WX(ASTRA_X); astra.z = ASTRA_Z; astra.face = -1; astra.state = "walk";
  astra.hp = Math.max(1, astra.hp); astra.stun = 0; astra.hitT = 0; astra.flash = 0;
  astraAura.visible = true;
  threeB.castPose = 1;
  refreshHp(astra); updateBossHud();
  ui3b.meteor(true, 0, METEOR_DUR.toFixed(1));
  comicAt("惊破天·全屏流星！", PX_WX(ASTRA_X), GROUND - 395, "#ff7ad9", 36, ASTRA_Z);
  showToast("全屏流星！坚持 15 秒，看准地面预警圈闪避！", 3.4);
  audio.sfx("stun"); audio.sfx("spawn");
  kickCamera(0.65, 0.32);
}

function spawnMeteor(tx, tz, opts) {
  opts = opts || {};
  tx = clamp(tx, METEOR_X_MIN, METEOR_X_MAX);
  tz = clamp(tz, Z_MIN + 0.02, Z_MAX - 0.02);
  const mesh = createMeteor();
  const warn = createMeteorWarn();
  world.scene.add(mesh); world.scene.add(warn);
  const side = opts.side != null ? opts.side : (Math.random() < 0.5 ? -1 : 1);
  // 起点贴近画面上沿的空中（太高会一直在镜头外），斜向划过整屏砸向落点
  const sx = tx + side * (2.2 + Math.random() * 1.2);
  const sy = 2.55 + Math.random() * 0.35;
  const sz = tz - 1.4 - Math.random() * 0.6;
  const ty = 0.2;
  // 本地 +Y 朝向天空来向（start - target），拖尾留在陨石身后
  _MT_BACK.set(sx - tx, sy - ty, sz - tz).normalize();
  mesh.quaternion.setFromUnitVectors(_MT_UP, _MT_BACK);
  mesh.position.set(sx, sy, sz);
  mesh.scale.setScalar(0.82);
  warn.position.set(tx, 0.112, tz);
  warn.scale.setScalar(1.26);
  const dur = opts.dur || (0.94 + Math.random() * 0.14);
  threeB.meteors.push({
    mesh: mesh, warn: warn, sx: sx, sy: sy, sz: sz, tx: tx, tz: tz, side: side,
    t: 0, dur: dur, radius: opts.radius || METEOR_RADIUS, targeted: !!opts.targeted, hit: false, phase: Math.random() * 6.28
  });
}

function updateAstraMeteors(dt) {
  for (let i = threeB.meteors.length - 1; i >= 0; i--) {
    const s = threeB.meteors[i];
    s.t += dt;
    const u = Math.min(1, s.t / s.dur);
    const fall = u; // 斜向划过整屏（起点在画面上沿外一点，全程可见）
    s.mesh.position.set(
      s.sx + (s.tx - s.sx) * fall,
      s.sy + (0.2 - s.sy) * fall,
      s.sz + (s.tz - s.sz) * fall
    );
    const ud = s.mesh.userData;
    if (ud.rock) { ud.rock.rotation.x += dt * 5.2; ud.rock.rotation.y += dt * 7.4; }
    if (ud.halo) { ud.halo.rotation.x -= dt * 4.2; ud.halo.rotation.z += dt * 3.4; }
    if (ud.hot) ud.hot.rotation.y += dt * 6.5;
    s.mesh.scale.setScalar(0.82 + fall * 0.44);
    // 地面预警圈：由大收拢到落点，快落地时高频闪烁
    s.warn.scale.setScalar(1.26 - fall * 0.26 + Math.sin(s.t * 24 + s.phase) * 0.035);
    if (u >= 1) {
      const dist = Math.hypot(WX(p.x) - s.tx, p.z - s.tz);
      if (dist <= s.radius && p.dodgeT <= 0 && p.hurtCD <= 0) {
        s.hit = true;
        threeB.meteor.hits++;
        hurtPlayer(METEOR_DMG, s.tx >= WX(p.x) ? -1 : 1);
        comicAt("流星砸中!", p.x, GROUND - 350, "#ff9a3c", 28, p.z);
      }
      // 落地爆炸
      world.fx.spawnRing(s.tx, GROUND_Y + 0.09, s.tz, 0xffb347, { scale: 1.45, life: 0.32 });
      world.fx.spawnRing(s.tx, GROUND_Y + 0.2, s.tz, 0xff6b9a, { scale: 1.0, life: 0.26 });
      burstStars(PX_WX(s.tx), GROUND - 150, s.targeted ? 10 : 5, s.tz);
      if (s.targeted || dist < 1.6) {
        world.fx.spawnDebris(s.tx, 0.22, s.tz, "dust", 8);
        burstBubbles(PX_WX(s.tx), GROUND - 110, 3, s.tz);
        kickCamera(0.28, 0.12);
        audio.sfx("hit");
      } else if (Math.random() < 0.3) audio.sfx("pop");
      removeFromScene(s.mesh); removeFromScene(s.warn);
      threeB.meteors.splice(i, 1);
    }
  }
}

function updateAstraMeteor(dt) {
  const M = threeB.meteor;
  if (!M.active) return;
  M.t += dt;
  M.spawnT -= dt;
  // 结束前约 1.1 秒停止出新流星，让最后一批落完
  if (M.t < M.dur - 1.1) {
    while (M.spawnT <= 0) {
      M.wave++;
      // 每隔一波追加一颗盯人流星（预判走位落点，逼迫闪避或变向）
      if (M.wave % 2 === 1) {
        const m = astraMetrics();
        const lead = M.wave % 4 === 1 ? 0.45 : 0.25;
        const xr = meteorXBounds();
        const tx = clamp(WX(p.x) + clamp(m.vx, -4.5, 4.5) * lead + (Math.random() - 0.5) * 0.32, xr[0] + 0.1, xr[1] - 0.1);
        const tz = clamp(p.z + clamp(m.vz, -3.2, 3.2) * lead + (Math.random() - 0.5) * 0.28, Z_MIN + 0.08, Z_MAX - 0.08);
        spawnMeteor(tx, tz, { targeted: true, dur: 0.88 + Math.random() * 0.12 });
      }
      // 全屏随机流星：越往后越密（2 → 3 → 4 颗/波），横向覆盖当前镜头整屏
      const xr = meteorXBounds();
      const count = 2 + (M.t > 5 ? 1 : 0) + (M.t > 10 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        spawnMeteor(
          xr[0] + Math.random() * (xr[1] - xr[0]),
          Z_MIN + 0.05 + Math.random() * (Z_MAX - Z_MIN - 0.1),
          { dur: 0.9 + Math.random() * 0.2 }
        );
      }
      M.spawnT += 0.58 + Math.random() * 0.1;
    }
  }
  updateAstraMeteors(dt);
  threeB.castPose = 1;
  const left = Math.max(0, M.dur - M.t);
  ui3b.meteor(true, Math.min(1, M.t / M.dur), left.toFixed(1));
  if ((M.t >= M.dur && threeB.meteors.length === 0) || M.t > M.dur + 0.5) finishAstraMeteor();
}

function finishAstraMeteor() {
  const M = threeB.meteor;
  M.active = false; M.done = true; M.t = M.dur;
  clearThreeBMeteorVisuals();
  ui3b.meteor(false);
  threeB.castPose = 0;
  threeB.skillCD = 1.5;
  astra.stun = 1.25;
  comicAt("流星雨……停了！", astra.x, GROUND - 385, "#b79cff", 32, astra.z);
  showToast("撑过全屏流星了！趁 Astra 硬直反击！", 3.0);
  audio.sfx("pop");
  updateBossHud();
}

// ---------- 3B 主更新（战斗中） ----------
function updateThreeB(dt, realDt) {
  if (scenePhase !== "3B" || threeB.cine) return;
  // 行为采样（给自适应选招用：跳/站桩/移动轴/攻击频率）
  threeB.beh.sampleT += dt;
  if (threeB.beh.sampleT >= 0.1 && !threeB.cleared) {
    threeB.beh.sampleT = 0;
    threeB.beh.samples.push({ x: WX(p.x), z: p.z, jump: p.jump > 8 ? 1 : 0, atk: p.atkT > 0 ? 1 : 0 });
    if (threeB.beh.samples.length > 26) threeB.beh.samples.shift();
  }
  // 常驻弹幕更新
  updateThreeBSols(dt);
  updateThreeBSpikes(dt);
  updateThreeBAura(dt);
  // 玩家离场保护？3B 不开放右缘出口，只等击倒 Astra
  if (threeB.cleared || astra.hp <= 0 || astra.state !== "walk") {
    if (threeB.cleared) {
      threeB.winT += dt;
      threeB.castPose = Math.max(0, threeB.castPose - dt * 3);
      if (threeB.winT > 1.9 && !ending.active) startEnding();
    }
    return;
  }
  // 半血：15 秒全屏流星（不再出 QTE，纯走位 / 闪避生存）
  if (!threeB.meteor.started && threeB.halfTriggered) {
    startAstraMeteor();
    return;
  }
  if (threeB.meteor.active) { updateAstraMeteor(dt); return; }
  // 技能推进 / 冷却与自适应选招
  if (threeB.activeSkill) {
    updateAstraSkill(dt);
  } else {
    threeB.castPose = Math.max(0, threeB.castPose - dt * 2.4);
    threeB.skillCD -= dt;
    if (threeB.skillCD <= 0 && astra.state === "walk" && astra.stun <= 0) {
      startAstraSkill(chooseAstraSkill());
    }
  }
}

function startEnding() {
  if (ending.active) return;
  threeB.cine = "done";
  clearThreeBHostiles();
  threeB.skillCD = 999;
  astraAura.visible = false;
  ui3b.cine(false); ui3b.meteor(false); ui3b.fade(false);
  document.body.classList.remove("cine-3b");
  if (bossBar) bossBar.style.display = "none";
  audio.setBgm("bgm", { align: true }); // 结局：和风祭典 → 8-bit 收尾（相位对齐交叉淡化）
  ending.start();
}

let last = performance.now();
function frame(now) {
  const realDt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (window.STORY_ACTIVE) { // 开场剧情显示中，战斗暂停
    requestAnimationFrame(frame);
    return;
  }
  if (ending.active) { // 尾声独立镜头：梁武锋的菲亚特驶向地平线
    ending.update(realDt);
    world.renderer.render(world.scene, world.camera);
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
    // 1B 开场过场：Gemini 揍飞 Ernie → 走向豆包/GLM → 回头看玩家
    update1BCutscene(dt);
    playerPose(dt);
    P.ghosts.update(realDt);
    updateCamera(realDt);
    updateShadows();
    stage3A.update(dt);
    stage3B.update(dt);
    world.fx.update(dt);
    world.renderer.render(world.scene, world.camera);
    requestAnimationFrame(frame);
    return;
  }
  if (scenePhase === "3B" && threeB.cine) {
    // 3B 开场电影：Astra 踹飞 Claude → 惊破天觉醒 → 大火球
    updateThreeBCine(dt, realDt);
    playerPose(dt);
    P.ghosts.update(realDt);
    astra.perf.ghosts.update(realDt);
    updateCamera(realDt);
    updateShadows();
    stage3A.update(dt);
    stage3B.update(dt);
    world.fx.update(dt);
    world.renderer.render(world.scene, world.camera);
    requestAnimationFrame(frame);
    return;
  }
  updatePlayer(dt);
  // 无缝切关转场：镜头从上一屏平滑扫到下一屏，玩家自动跑进新场景；期间冻结战斗结算
  if (stageTrans.active) {
    updateStagePan(dt);
    playerPose(dt);
    enemies.forEach(function (e) {
      if (!e.ch.root.visible || e.state === "dead" || e.state === "car" || e.state === "fall" || e.state === "getup") return;
      enemyPose(e, dt);
    });
    if (pelicanModel.group.visible) pelicanPose(dt);
    P.ghosts.update(realDt);
    enemies.forEach(function (e) { e.perf.ghosts.update(realDt); });
    updateCamera(realDt);
    updateShadows();
    stage3A.update(dt);
    stage3B.update(dt);
    world.fx.update(dt);
    world.renderer.render(world.scene, world.camera);
    requestAnimationFrame(frame);
    return;
  }
  updateEnemies(dt, realDt);
  updateTraffic2A(dt);
  update2B(dt);
  updatePelican(dt, realDt);
  update3A(dt);
  updateThreeB(dt, realDt);
  if (ending.active) {
    ending.update(realDt);
    world.renderer.render(world.scene, world.camera);
    requestAnimationFrame(frame);
    return;
  }

  // 姿态 & 特效
  playerPose(dt);
  enemies.forEach(function (e) {
    if (e.state === "dead" || e.state === "wait" || e.state === "car" || e.state === "fall" || e.state === "getup") return;
    enemyPose(e, dt);
  });
  pelicanPose(dt);

  // 残影淡出用真实时间（顿帧 / 慢镜时依然在消散）
  P.ghosts.update(realDt);
  enemies.forEach(function (e) { e.perf.ghosts.update(realDt); });

  updateCamera(realDt);
  updateShadows();
  stage3B.update(dt);
  world.fx.update(dt);
  world.renderer.render(world.scene, world.camera);
  requestAnimationFrame(frame);
}
// 同一张地图串起：标题页（戈壁滩）→ 开场（公园门口）→ 1A 鹈鹕骑士 → 1B 公园深处（Gemini）→ 2A 马路 → 2B Roadster 大街
initMapIntro(world, { playerCh: playerCh, enemies: enemies });
window.__GAME_READY = true;
window.dispatchEvent(new Event("game-ready")); // 通知 loader.js 收起加载进度条

requestAnimationFrame(function (now) { last = now; frame(now); });
