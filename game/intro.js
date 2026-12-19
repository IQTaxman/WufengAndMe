// intro.js — 同一张地图：标题页（戈壁卷轴向左）→ 公园门口（下车）→ 直接往右走进儿童公园战斗
// 车在标题页与 Intro 保持同一屏幕位置（同一机位、同一车位）；不再有对话，只有下车动作
import * as THREE from "three";
import { createVoxelFiat, createVoxelLiang } from "./scene1_models.js";
import { buildGateSet } from "./scene1_set.js";
import { buildMapExt } from "./map_ext.js";

const GX = -7.5;                       // 公园门口区域在主地图里的 x 中心
const CAR_Z = 0.45, CAR_Y = 0.075;
const CAR_PARK = GX - 0.78;            // 车停在门口的位置（标题页也停这）
const LAND = new THREE.Vector3(GX + 1.46, 0.075, 1.1); // 下车落点（车头右前方路面）
const FISH_SEAT = new THREE.Vector3(-0.56, 0.06, 0.05);
const LIANG_SEAT = new THREE.Vector3(0.1, 0.3, -0.1);
// 公园布景（gateSet）草皮最左缘的局部坐标 → 世界 x（转场时戈壁在它左边被裁掉）
const PARK_LEFT_LOCAL = -7.75;
const PARK_LEFT = GX + PARK_LEFT_LOCAL;
const ARRIVE_V0 = 2.5;                 // 衔接标题页戈壁滚动速度（m/s）
const ARRIVE_T = 1.6;                  // 戈壁→公园滑入时长（秒）
const SETTLE_T = 0.45;                 // 停稳后到下车前的缓冲（秒）

// 标题页和 Intro 共用同一机位（车的位置/大小完全一致）
const TITLE_CAM = { x: GX + 0.35, y: 1.95, z: 7.9, lx: GX + 0.35, ly: 1.0, lz: 0.4, fov: 33 };
const GATE_CAM = TITLE_CAM;
// 交给主游戏时的机位（与 main.js 的斜俯视跟随相机一致：pw=-6.04 → camX=-5.54）
const GAME_CAM_GATE = { x: LAND.x + 0.5, y: 3.0, z: 6.2, lx: LAND.x + 0.5, ly: 0.35, lz: 0.2, fov: 32 };

const style = document.createElement("style");
style.textContent = `
body.mode-title .game-hud, body.mode-intro .game-hud { display: none !important; }
body.mode-title #floats, body.mode-intro #floats { display: none !important; }
#mapUI { position: absolute; inset: 0; z-index: 30; pointer-events: none; font-family: "Microsoft YaHei","PingFang SC",sans-serif; overflow: hidden; }
#titleScreen { position: absolute; inset: 0; opacity: 1; transition: opacity .38s ease; }
#titleScreen.hide { opacity: 0; }
#startBtn { position: absolute; left: 50%; bottom: 8.5%; transform: translateX(-50%) rotate(-1.6deg); pointer-events: auto; white-space: nowrap;
  font-family: inherit; font-weight: 900; font-size: 34px; letter-spacing: 6px; color: #1b2340; background: #ffdd3c;
  border: 5px solid #1b2340; border-radius: 24px 14px 26px 13px / 14px 24px 13px 26px; padding: 14px 58px 14px 64px;
  box-shadow: 7px 7px 0 #1b2340; cursor: pointer; transition: transform .09s ease, background .12s; }
#startBtn:hover { background: #ffe97a; transform: translateX(-50%) rotate(-2.4deg) translateY(-3px) scale(1.04); }
#startBtn:active { transform: translateX(-50%) translateY(3px); box-shadow: 3px 3px 0 #1b2340; }
#titleTip { position: absolute; left: 50%; bottom: 3.2%; transform: translateX(-50%); font-weight: 800; font-size: 16px; letter-spacing: 2px;
  color: #fffdf7; text-shadow: 2px 2px 0 #1b2340, -2px -2px 0 #1b2340, 2px -2px 0 #1b2340, -2px 2px 0 #1b2340; white-space: nowrap; }
#titleCredits { position: absolute; right: 18px; bottom: 44px; width: 288px; padding: 10px 14px 11px; z-index: 4;
  background: #fff8dc; border: 3px solid #1b2340; border-radius: 16px 10px 18px 11px / 11px 18px 10px 16px;
  box-shadow: 5px 5px 0 #1b2340; color: #1b2340; font-weight: 800; font-size: 12.5px; line-height: 1.55;
  transform: rotate(-1.2deg); pointer-events: auto; text-align: left; }
#titleScreen.hide #titleCredits { pointer-events: none; }
#titleCredits .tc-title { display: inline-block; margin: 0 0 4px; padding: 1px 11px 2px; background: #ffdd3c;
  border: 2px solid #1b2340; border-radius: 999px; font-size: 15px; font-weight: 900; letter-spacing: 2px;
  box-shadow: 2px 2px 0 #1b2340; }
#titleCredits .tc-row { white-space: nowrap; }
#titleCredits b { display: inline-block; min-width: 66px; margin-right: 5px; color: #c0392b; font-weight: 900; }
#titleCredits a { color: #1f4fa8; font-weight: 900; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 2px; }
#titleCredits a:hover { color: #d43a2f; }
@media (max-width: 1023px) {
  #titleCredits { right: 10px; bottom: calc(8.5% + 98px); width: 252px; padding: 8px 10px 9px; font-size: 10.5px; line-height: 1.45; box-shadow: 4px 4px 0 #1b2340; }
  #titleCredits .tc-title { font-size: 13px; letter-spacing: 1.5px; margin-bottom: 2px; }
  #titleCredits b { min-width: 58px; margin-right: 4px; }
}
@media (max-width: 480px) {
  #titleCredits { width: 198px; padding: 7px 9px 8px; font-size: 10px; line-height: 1.4; }
}
#introUI { position: absolute; inset: 0; display: none; }
.s1-btn { position: absolute; font-weight: 800; font-size: 16px; color: #1b2340; background: #fffdf7; border: 4px solid #1b2340;
  border-radius: 16px 10px 18px 9px / 10px 16px 9px 18px; padding: 6px 16px; cursor: pointer; box-shadow: 4px 4px 0 #1b2340;
  pointer-events: auto; font-family: inherit; letter-spacing: .5px; transition: transform .08s ease, background .12s; }
.s1-btn:hover { background: #ffe24a; transform: translate(-1px,-2px) rotate(-1.5deg); }
.s1-btn:active { transform: translate(2px,2px); box-shadow: 1px 1px 0 #1b2340; }
#introSkip { top: 18px; right: 20px; transform: rotate(1.4deg); }
#introBadge { position: absolute; top: 18px; left: 22px; color: #1b2340; background: #bfeaff; border: 3px solid #1b2340;
  border-radius: 12px 8px 14px 7px / 8px 12px 7px 14px; padding: 4px 14px; font-weight: 900; font-size: 16px;
  transform: rotate(-1.5deg); box-shadow: 3px 3px 0 #1b2340; }
`;
document.head.appendChild(style);

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function smooth(k) { k = clamp01(k); return k * k * (3 - 2 * k); }
function lerp(a, b, k) { return a + (b - a) * k; }

export function initMapIntro(world, ctx) {
  const stage = document.getElementById("stage");
  const scene = world.scene, camera = world.camera;
  const playerCh = ctx.playerCh;
  const enemies = ctx.enemies || [];
  const audio = new window.GameAudio();
  const origFog = scene.fog;
  const introFog = new THREE.Fog(0xe6f6ff, 12, 42);
  world.renderer.localClippingEnabled = true; // 戈壁转场裁剪用

  const gateSet = buildGateSet(scene, { x: GX });
  const mapExt = buildMapExt(scene, { camX: TITLE_CAM.x, titleY: 2.98, titleZ: -3.6 });

  const carGroup = new THREE.Group();
  carGroup.position.set(CAR_PARK, CAR_Y, CAR_Z);
  scene.add(carGroup);
  const fiat = createVoxelFiat();
  carGroup.add(fiat.group);
  const liang = createVoxelLiang();
  liang.group.position.copy(LIANG_SEAT);
  liang.group.rotation.y = 0.82;
  carGroup.add(liang.group);

  // 眼镜反光星
  const glintCv = document.createElement("canvas");
  glintCv.width = 128; glintCv.height = 128;
  const gg = glintCv.getContext("2d");
  gg.fillStyle = "#fffbe0"; gg.strokeStyle = "#1b2340"; gg.lineWidth = 6;
  gg.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, rr = i % 2 ? 16 : 58;
    if (i === 0) gg.moveTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr);
    else gg.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr);
  }
  gg.closePath(); gg.fill(); gg.stroke();
  const glintTex = new THREE.CanvasTexture(glintCv);
  glintTex.colorSpace = THREE.SRGBColorSpace;
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), new THREE.MeshBasicMaterial({ map: glintTex, transparent: true, depthTest: false }));
  glint.position.set(0.06, 0.25, 0.24);
  glint.renderOrder = 20;
  liang.head.add(glint);
  glint.scale.setScalar(0.001);

  // 尾气粒子池
  const puffs = [];
  const puffGeo = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 24; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xe9eef0, roughness: 1, transparent: true, opacity: 0 });
    const m = new THREE.Mesh(puffGeo, mat);
    m.visible = false;
    scene.add(m);
    puffs.push({ m: m, life: -1, max: 1, vx: 0, vy: 0, vz: 0, size: 0.1 });
  }
  let puffIdx = 0;
  function spawnPuff(x, y, z, vx, vy, vz, size, color) {
    const p = puffs[puffIdx++ % puffs.length];
    p.m.visible = true;
    p.m.material.color.set(color || 0xe9eef0);
    p.m.position.set(x, y, z);
    p.m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    p.m.scale.setScalar(size);
    p.life = 0; p.max = 0.55 + Math.random() * 0.35;
    p.vx = vx; p.vy = vy; p.vz = vz; p.size = size;
  }
  function updatePuffs(dt) {
    puffs.forEach(function (p) {
      if (p.life < 0) return;
      p.life += dt;
      if (p.life >= p.max) { p.life = -1; p.m.visible = false; return; }
      const k = p.life / p.max;
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      p.vx *= (1 - 1.8 * dt); p.vz *= (1 - 1.8 * dt);
      p.m.scale.setScalar(p.size * (1 + k * 1.3));
      p.m.material.opacity = (1 - k) * 0.85;
    });
  }

  // ---------- DOM ----------
  const ui = document.createElement("div");
  ui.id = "mapUI";
  ui.innerHTML =
    '<div id="titleScreen">' +
      '<button id="startBtn">开始游戏 ▶</button>' +
      '<div id="titleTip">梁武锋开着菲亚特，带大肥鱼去儿童公园 · 体素版</div>' +
      '<aside id="titleCredits" aria-label="借物表">' +
        '<div class="tc-title">借物表</div>' +
        '<div class="tc-row"><b>原作</b>狂扁小朋友</div>' +
        '<div class="tc-row"><b>部分3D模型</b><a href="https://space.bilibili.com/3747560994900534" target="_blank" rel="noopener noreferrer">喵了个猫了个咪了个猫</a></div>' +
        '<div class="tc-row"><b>AI娘设定</b><a href="https://space.bilibili.com/4168597" target="_blank" rel="noopener noreferrer">ZipZipPipe</a></div>' +
        '<div class="tc-row"><b>音效 / BGM</b>原版《狂扁小朋友》</div>' +
      '</aside>' +
    '</div>' +
    '<div id="introUI">' +
      '<div id="introBadge">第 1 幕 · 儿童公园门口</div>' +
      '<button id="introSkip" class="s1-btn">跳过 ▶</button>' +
    '</div>';
  stage.appendChild(ui);
  const titleScreen = ui.querySelector("#titleScreen");
  const startBtn = ui.querySelector("#startBtn");
  const introUI = ui.querySelector("#introUI");
  const btnSkip = ui.querySelector("#introSkip");

  // ---------- 状态 ----------
  const S = {
    active: false, mode: "title", t: 0, modeT: 0,
    carX: CAR_PARK, settleT: 0, shake: 0, last: 0, arrived: false, arriveW: 0,
    hopFrom: new THREE.Vector3(), hopK: 0, hopDone: false, landT: 0
  };

  function setCam(c) {
    camera.position.set(c.x, c.y, c.z);
    camera.fov = c.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(c.lx, c.ly, c.lz);
  }
  function camLerp(a, b, k) {
    setCam({
      x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k),
      lx: lerp(a.lx, b.lx, k), ly: lerp(a.ly, b.ly, k), lz: lerp(a.lz, b.lz, k),
      fov: lerp(a.fov, b.fov, k)
    });
  }
  function setBodyMode(m) {
    document.body.classList.remove("mode-title", "mode-intro");
    if (m) document.body.classList.add(m);
  }

  function resetPlayerCarPose() {
    playerCh.root.position.copy(FISH_SEAT);
    playerCh.root.rotation.set(0, 0, 0);
    playerCh.yaw.rotation.set(0, 0.36, 0);
    playerCh.tilt.rotation.set(0, 0, 0);
    playerCh.rig.position.set(0, 0, 0);
    playerCh.rig.scale.set(1, 1, 1);
    playerCh.setFace("open");
  }
  function attachPlayerToCar() {
    if (playerCh.root.parent !== carGroup) carGroup.add(playerCh.root);
    playerCh.root.visible = true;
    resetPlayerCarPose();
  }
  function idleInCar(face) {
    playerCh.rig.position.y = Math.sin(S.t * 3.1) * 0.012;
    if (playerCh.head) playerCh.head.rotation.z = Math.sin(S.t * 2.2 + 1.2) * 0.045;
    if (playerCh.tail) playerCh.tail.rotation.z = Math.sin(S.t * 5.2) * 0.12;
    playerCh.setFace(face || "open");
  }

  // 公园整体位移（戈壁不是闪白切走，而是继续向左滚，公园从画面右边滑进来）
  function applyParkOffset(offset) {
    gateSet.group.position.x = GX + offset;
    world.parkGroup.position.x = offset;
    mapExt.setGobiClipX(PARK_LEFT + offset);
  }
  // 进度曲线：起点速度 = 标题页戈壁滚动速度，终点速度 = 0（三次 Hermite）
  function arriveCurve(u, c) {
    const a = c - 2, b = 3 - 2 * c;
    return {
      p: ((a * u + b) * u + c) * u,
      dp: (3 * a * u + 2 * b) * u + c
    };
  }

  function startGame() {
    if (!S.active || S.mode !== "title") return;
    audio.unlock(); audio.sfx("pop");
    S.mode = "arrive"; S.modeT = 0; S.arrived = false; S.carX = CAR_PARK;
    titleScreen.classList.add("hide");
    introUI.style.display = "block";
    setBodyMode("mode-intro");
    btnSkip.style.display = "";
    // 公园先摆在画面右侧外，随滚动一起向左滑入
    const halfW = Math.tan(THREE.MathUtils.degToRad(TITLE_CAM.fov / 2)) * TITLE_CAM.z * camera.aspect;
    S.arriveW = Math.max(6, TITLE_CAM.x + halfW + 0.8 - PARK_LEFT);
    gateSet.group.visible = true;
    world.parkGroup.visible = true;
    if (world.foreground) world.foreground.visible = false;
    applyParkOffset(S.arriveW);
  }

  function startHop() {
    // 从车侧跳下车（起点在车外侧，避免被车身挡住）
    const wp = new THREE.Vector3(CAR_PARK + FISH_SEAT.x, LAND.y, CAR_Z + 1.05);
    carGroup.remove(playerCh.root);
    scene.add(playerCh.root);
    playerCh.root.visible = true;
    playerCh.root.position.copy(wp);
    playerCh.root.rotation.set(0, 0, 0);
    playerCh.yaw.rotation.set(0, 0.48, 0);
    playerCh.tilt.rotation.set(0, 0, 0);
    playerCh.rig.position.set(0, 0, 0);
    playerCh.rig.scale.set(1, 1, 1);
    playerCh.setFace("happy");
    S.hopFrom.copy(wp);
    S.hopK = 0; S.hopDone = false; S.landT = 0;
    S.mode = "hop"; S.modeT = 0;
    audio.sfx("jump");
    for (let i = 0; i < 5; i++) {
      spawnPuff(wp.x + (i - 2) * 0.1, wp.y + 0.1, wp.z, (i - 2) * 0.25, 0.4, 0.2, 0.1, 0xf1ead8);
    }
  }

  let leaveCarHidden = false;
  function startLeave() {
    S.mode = "leave"; S.modeT = 0;
    leaveCarHidden = false;
    carGroup.visible = true;
    audio.sfx("jump");
  }

  function placePlayerAtGate() {
    if (playerCh.root.parent !== scene) {
      carGroup.remove(playerCh.root);
      scene.add(playerCh.root);
    }
    playerCh.root.position.set(LAND.x, LAND.y, 0);
    playerCh.root.rotation.set(0, 0, 0);
    playerCh.tilt.rotation.set(0, 0, 0);
    playerCh.rig.position.set(0, 0, 0);
    playerCh.rig.scale.set(1, 1, 1);
    playerCh.yaw.rotation.set(0, Math.PI / 2 - 0.36, 0);
    playerCh.setFace("open");
  }

  function finishIntro() {
    if (S.mode === "done") return;
    placePlayerAtGate();
    carGroup.visible = false;
    glint.scale.setScalar(0.001);
    applyParkOffset(0);
    mapExt.setGobiClipX(null);
    mapExt.titleGroup.position.x = TITLE_CAM.x;
    mapExt.setGobiVisible(false);
    mapExt.setTitleVisible(false);
    gateSet.group.visible = true;
    world.parkGroup.visible = true;
    titleScreen.style.display = "none";
    introUI.style.display = "none";
    scene.fog = origFog;
    setCam(GAME_CAM_GATE);
    setBodyMode(null);
    S.mode = "done";
    S.active = false;
    window.STORY_ACTIVE = false;
    audio.unlock();
    if (window.__startFight) window.__startFight();
  }

  function replayFromTitle() {
    if (window.__setFightCastVisible) window.__setFightCastVisible(false);
    else enemies.forEach(function (e) { e.ch.root.visible = false; e.tag.style.display = "none"; });
    carGroup.visible = true;
    carGroup.position.set(CAR_PARK, CAR_Y, CAR_Z);
    carGroup.rotation.z = 0;
    S.carX = CAR_PARK;
    fiat.wheels.forEach(function (w) { w.rotation.z = 0; });
    liang.group.position.copy(LIANG_SEAT);
    liang.group.rotation.y = 0.82;
    glint.scale.setScalar(0.001);
    attachPlayerToCar();
    // 布景：只显示戈壁卷轴 + 标题文字
    gateSet.group.visible = false;
    world.parkGroup.visible = false;
    if (world.foreground) world.foreground.visible = false;
    applyParkOffset(0);
    mapExt.setGobiClipX(null);
    mapExt.titleGroup.position.x = TITLE_CAM.x;
    mapExt.setGobiVisible(true);
    mapExt.setTitleVisible(true);
    S.mode = "title"; S.t = 0; S.modeT = 0;
    S.settleT = 0; S.shake = 0; S.arrived = false; S.arriveW = 0;
    S.hopK = 0; S.hopDone = false; S.landT = 0;
    leaveCarHidden = false;
    puffs.forEach(function (p) { p.life = -1; p.m.visible = false; });
    titleScreen.style.display = "";
    titleScreen.classList.remove("hide");
    introUI.style.display = "none";
    scene.fog = introFog;
    setBodyMode("mode-title");
    setCam(TITLE_CAM);
    window.STORY_ACTIVE = true;
    S.active = true;
    S.last = performance.now();
    requestAnimationFrame(loop);
  }

  // ---------- 按钮 / 输入 ----------
  startBtn.addEventListener("click", function (ev) { ev.stopPropagation(); startGame(); });
  btnSkip.addEventListener("click", function (ev) { ev.stopPropagation(); audio.unlock(); finishIntro(); });
  window.addEventListener("keydown", function (ev) {
    if (!S.active) return;
    if (S.mode === "title" && (ev.code === "Space" || ev.code === "Enter")) {
      ev.preventDefault(); startGame();
    } else if (S.mode !== "title" && ev.code === "Escape") {
      ev.preventDefault(); finishIntro();
    }
  });

  // ---------- 每帧更新 ----------
  function carDriveVisual(dt, speed, speed01, exhaust) {
    fiat.wheels.forEach(function (w) { w.rotation.z -= speed * dt / 0.3; });
    carGroup.position.set(S.carX, CAR_Y + Math.abs(Math.sin(S.t * 22)) * 0.018 * (0.4 + speed01), CAR_Z);
    carGroup.rotation.z = -0.014 * speed01 + Math.sin(S.t * 17) * 0.006 * speed01;
    if (exhaust && Math.random() < 0.5) {
      spawnPuff(S.carX - 1.62, CAR_Y + 0.34, CAR_Z - 0.3, -1.6 - Math.random() * 0.5, 0.45 + Math.random() * 0.25, -0.3, 0.09 + Math.random() * 0.05);
    }
  }

  function updateTitle(dt) {
    // 车停在和 Intro 完全相同的位置，戈壁卷轴向左滚动
    S.carX = CAR_PARK;
    carDriveVisual(dt, 2.5, 0.55, true);
    mapExt.updateTitle(S.t, dt, 2.5);
    setCam(TITLE_CAM);
    idleInCar(S.t % 5.5 > 4.8 ? "happy" : "open");
    liang.head.rotation.x = Math.sin(S.t * 1.7) * 0.02;
    glint.scale.setScalar(0.001);
    gateSet.update(S.t);
  }

  function updateArrive(dt) {
    if (!S.arrived) {
      // 戈壁继续向左滚，公园从右侧滑入并减速停在车旁；中间不闪白
      const u = clamp01(S.modeT / ARRIVE_T);
      const c = ARRIVE_V0 * ARRIVE_T / S.arriveW;
      const pr = arriveCurve(u, c);
      const scrollS = S.arriveW * pr.p;
      const offset = Math.max(0, S.arriveW - scrollS);
      const speed = (S.arriveW / ARRIVE_T) * Math.max(0, pr.dp);
      applyParkOffset(offset);
      // 标题大字跟着戈壁世界一起向左滚出画面
      mapExt.titleGroup.position.x = TITLE_CAM.x - scrollS;
      mapExt.updateTitle(S.t, dt, speed);
      carDriveVisual(dt, speed, Math.min(1, speed / 4), speed > 0.35);
      setCam(TITLE_CAM);
      idleInCar("open");
      liang.head.rotation.x = Math.sin(S.t * 1.7) * 0.02;
      glint.scale.setScalar(0.001);
      gateSet.update(S.t);
      if (u >= 1) {
        S.arrived = true;
        S.settleT = 0;
        S.shake = 0.45;
        applyParkOffset(0);
        mapExt.setGobiVisible(false);
        mapExt.setTitleVisible(false);
        mapExt.setGobiClipX(null);
        audio.sfx("stun");
        for (let i = 0; i < 5; i++) spawnPuff(CAR_PARK - 1.2 + i * 0.4, CAR_Y + 0.08, CAR_Z + 0.55, (i - 2) * 0.3, 0.35, 0.2, 0.11, 0xf1ead8);
      }
      return;
    }
    // 停在门口：车身回弹 + 镜头余震，然后大肥鱼下车
    S.settleT += dt;
    const settle = 0.05 * Math.exp(-S.settleT * 5.5) * Math.sin(S.settleT * 19);
    const bounce = 1.8 * Math.exp(-S.settleT * 6.5) * Math.sin(S.settleT * 21);
    carGroup.position.set(CAR_PARK, CAR_Y + bounce, CAR_Z);
    carGroup.rotation.z = settle;
    const sh = S.shake;
    setCam({
      x: TITLE_CAM.x + (sh ? Math.sin(S.t * 61) * 0.05 * sh : 0),
      y: TITLE_CAM.y + (sh ? Math.sin(S.t * 47 + 1) * 0.04 * sh : 0),
      z: TITLE_CAM.z, lx: TITLE_CAM.lx, ly: TITLE_CAM.ly, lz: TITLE_CAM.lz, fov: TITLE_CAM.fov
    });
    idleInCar("open");
    liang.head.rotation.x = Math.sin(S.t * 1.6) * 0.012;
    gateSet.update(S.t);
    if (S.settleT >= SETTLE_T) startHop();
  }

  function updateHop(dt) {
    if (!S.hopDone) {
      S.hopK += dt / 0.92;
      const k = clamp01(S.hopK);
      const e = smooth(k);
      playerCh.root.position.set(
        lerp(S.hopFrom.x, LAND.x, e),
        lerp(S.hopFrom.y, LAND.y, e) + Math.sin(Math.PI * k) * 0.92,
        lerp(S.hopFrom.z, LAND.z, e)
      );
      playerCh.tilt.rotation.z = -k * Math.PI * 2;
      playerCh.yaw.rotation.y = 0.48 - k * 0.1;
      if (S.hopK >= 1) {
        S.hopDone = true; S.landT = 0;
        playerCh.root.position.copy(LAND);
        playerCh.tilt.rotation.z = 0;
        S.shake = 0.6;
        audio.sfx("pop"); audio.sfx("stun");
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          spawnPuff(LAND.x + Math.cos(a) * 0.16, LAND.y + 0.06, LAND.z + Math.sin(a) * 0.1, Math.cos(a) * 0.8, 0.35, Math.sin(a) * 0.5, 0.11, 0xf1ead8);
        }
      }
    } else {
      S.landT += dt;
      const sq = Math.max(0, 1 - S.landT / 0.24);
      playerCh.rig.scale.set(1 + sq * 0.2, 1 - sq * 0.24, 1 + sq * 0.2);
      playerCh.tilt.rotation.z = Math.sin(S.t * 3.4) * 0.035;
      if (playerCh.head) playerCh.head.rotation.z = Math.sin(S.t * 2.6) * 0.04;
      if (playerCh.tail) playerCh.tail.rotation.z = Math.sin(S.t * 6.2) * 0.2;
      if (S.landT > 0.42) startLeave();
    }
    const sh = S.shake;
    setCam({
      x: GATE_CAM.x + (sh ? Math.sin(S.t * 61) * 0.06 * sh : 0),
      y: GATE_CAM.y + (sh ? Math.sin(S.t * 47 + 1) * 0.05 * sh : 0),
      z: GATE_CAM.z, lx: GATE_CAM.lx, ly: GATE_CAM.ly, lz: GATE_CAM.lz, fov: GATE_CAM.fov
    });
    liang.head.rotation.x = Math.sin(S.t * 1.6) * 0.012;
    gateSet.update(S.t);
  }

  function updateLeave(dt) {
    const t = S.modeT;
    // 梁武锋把车开走（往右直到移出屏幕）
    if (!leaveCarHidden) {
      const prevCarX = S.carX;
      S.carX = CAR_PARK + 1.25 * t + 2.1 * t * t;
      const dx = S.carX - prevCarX;
      if (S.carX > -1.25) {
        leaveCarHidden = true;
        carGroup.visible = false;
      } else {
        const speed01 = Math.min(1, 0.3 + t * 1.0);
        fiat.wheels.forEach(function (w) { w.rotation.z -= dx / 0.3; });
        carGroup.position.set(S.carX, CAR_Y + Math.abs(Math.sin(S.t * 22)) * 0.02 * speed01, CAR_Z);
        carGroup.rotation.z = -0.016 * speed01 + Math.sin(S.t * 17) * 0.005;
        if (Math.random() < 0.55) {
          spawnPuff(S.carX - 1.62, CAR_Y + 0.34, CAR_Z - 0.3, -0.8 - Math.random() * 0.5, 0.45 + Math.random() * 0.3, -0.35, 0.09 + Math.random() * 0.05);
        }
      }
    }
    // 大肥鱼往游戏平面（z=0.2，可行走带中线）迈半步并站定，面向右侧公园
    const settleK = smooth(t / 0.55);
    const zz = lerp(LAND.z, 0.2, settleK);
    const hop = Math.sin(Math.PI * settleK) * 0.14;
    playerCh.root.position.set(LAND.x, LAND.y + hop, zz);
    playerCh.yaw.rotation.y = Math.PI / 2 - 0.36;
    playerCh.tilt.rotation.z = Math.sin(S.t * 3) * 0.03 * (1 - settleK) - Math.sin(Math.PI * settleK) * 0.08;
    playerCh.rig.position.y = 0;
    const sq = Math.max(0, 1 - (t - 0.55) / 0.2);
    playerCh.rig.scale.set(1 + sq * 0.14, 1 - sq * 0.16, 1 + sq * 0.14);
    if (playerCh.head) playerCh.head.rotation.z = Math.sin(S.t * 2.4) * 0.04;
    if (playerCh.tail) playerCh.tail.rotation.z = Math.sin(S.t * 4.6) * 0.18;
    playerCh.setFace("open");
    // 镜头：从门口机位平滑过渡到主游戏门口机位（与 main.js 相机跟随一致）
    camLerp(GATE_CAM, GAME_CAM_GATE, smooth(t / 0.7));
    S.shake = 0;
    gateSet.update(S.t);
    if (t >= 1.8) finishIntro();
  }

  function update(dt) {
    S.t += dt; S.modeT += dt;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 2.4);
    if (S.mode === "title") updateTitle(dt);
    else if (S.mode === "arrive") updateArrive(dt);
    else if (S.mode === "hop") updateHop(dt);
    else if (S.mode === "leave") updateLeave(dt);
  }

  function loop(now) {
    if (!S.active) return;
    const dt = Math.min(0.04, (now - S.last) / 1000);
    S.last = now;
    update(dt);
    if (!S.active) return;
    updatePuffs(dt);
    world.renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  const storyBtn = document.getElementById("storyBtn");
  if (storyBtn) storyBtn.addEventListener("click", replayFromTitle);
  window.__replayIntro = replayFromTitle;

  replayFromTitle();
  return { replay: replayFromTitle };
}
