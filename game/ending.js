// ending.js — 尾声：SOTA 之梦醒来 → 梁武锋的菲亚特行驶在伸向地平线的马路上 → 完
import * as THREE from "three";
import { createVoxelFiat, createVoxelLiang } from "./scene1_models.js";
import { buildVoxelChibi } from "./chibi_voxel.js";

export function createEnding(world) {
  const scene = world.scene, camera = world.camera, renderer = world.renderer;
  const OX = 120; // 远离公园地图的独立尾声道
  const group = new THREE.Group();
  group.position.set(OX, 0, 0);
  group.visible = false;
  scene.add(group);

  // ---------- 黄昏天空背景（屏幕渐变） ----------
  const skyCv = document.createElement("canvas");
  skyCv.width = 1024; skyCv.height = 512;
  const sg = skyCv.getContext("2d");
  const grad = sg.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#100d30"); grad.addColorStop(0.34, "#2b1e5e"); grad.addColorStop(0.52, "#6d3d8f");
  grad.addColorStop(0.64, "#e77d86"); grad.addColorStop(0.72, "#ffb47a"); grad.addColorStop(0.8, "#3a2558"); grad.addColorStop(1, "#140e30");
  sg.fillStyle = grad; sg.fillRect(0, 0, 1024, 512);
  // 星星
  let seed = 5051;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  for (let i = 0; i < 130; i++) {
    const x = Math.floor(rnd() * 1024), y = Math.floor(rnd() * 270);
    sg.globalAlpha = 0.3 + rnd() * 0.65;
    sg.fillStyle = i % 5 === 0 ? "#ffe7b0" : "#ffffff";
    sg.fillRect(x, y, rnd() < 0.15 ? 2 : 1, rnd() < 0.15 ? 2 : 1);
  }
  sg.globalAlpha = 1;
  // 落日 / 大星
  const sunG = sg.createRadialGradient(590, 365, 8, 590, 365, 170);
  sunG.addColorStop(0, "rgba(255,240,190,0.98)"); sunG.addColorStop(0.18, "rgba(255,205,130,0.9)");
  sunG.addColorStop(0.5, "rgba(255,140,150,0.36)"); sunG.addColorStop(1, "rgba(255,120,150,0)");
  sg.fillStyle = sunG; sg.beginPath(); sg.arc(590, 365, 170, 0, Math.PI * 2); sg.fill();
  sg.fillStyle = "#fff3cf"; sg.beginPath(); sg.arc(590, 365, 46, 0, Math.PI * 2); sg.fill();
  // 晚霞云带
  for (let i = 0; i < 12; i++) {
    const x = 80 + rnd() * 860, y = 300 + rnd() * 70, w = 60 + rnd() * 150;
    sg.fillStyle = i % 2 ? "rgba(255,180,160,0.18)" : "rgba(120,90,200,0.16)";
    sg.fillRect(x, y, w, 8 + rnd() * 8);
  }
  const skyTex = new THREE.CanvasTexture(skyCv);
  skyTex.colorSpace = THREE.SRGBColorSpace;

  // ---------- 马路：从近处（屏幕下方）延伸到远处地平线（-Z） ----------
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x2b2d46, roughness: 0.94, metalness: 0 });
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x1b1738, roughness: 1, metalness: 0 });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0x4a4068, roughness: 0.92, metalness: 0 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffe9b0 });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xd9d0ff });
  const box = function (w, h, d, mat, x, y, z, rough) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = !!rough; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  box(8.4, 0.1, 108, roadMat, 0, -0.06, -40);          // 沥青主路（x -4.2..4.2, z 14..-94）
  box(8.0, 0.16, 108, sideMat, -8.2, -0.1, -40);       // 左侧草地
  box(8.0, 0.16, 108, sideMat, 8.2, -0.1, -40);        // 右侧草地
  box(1.1, 0.2, 108, walkMat, -4.85, -0.02, -40);      // 左侧人行道
  box(1.1, 0.2, 108, walkMat, 4.85, -0.02, -40);       // 右侧人行道
  // 路沿石
  box(0.16, 0.24, 108, new THREE.MeshStandardMaterial({ color: 0x7c709c, roughness: 0.9 }), -4.24, 0.02, -40);
  box(0.16, 0.24, 108, new THREE.MeshStandardMaterial({ color: 0x7c709c, roughness: 0.9 }), 4.24, 0.02, -40);
  // 车道线：两侧实线 + 中央虚线
  box(0.12, 0.014, 108, edgeMat, -3.55, -0.004, -40);
  box(0.12, 0.014, 108, edgeMat, 3.55, -0.004, -40);
  for (let z = 6; z > -94; z -= 4.6) box(0.16, 0.016, 2.1, lineMat, 0, -0.002, z);
  // 路旁路灯（暖光）与树影
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x42335f, roughness: 0.8 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffdf9a });
  for (let z = 4, i = 0; z > -92; z -= 11, i++) {
    for (const sx of [-4.7, 4.7]) {
      box(0.1, 2.3, 0.1, poleMat, sx, 1.15, z);
      box(0.34, 0.07, 0.12, poleMat, sx + (sx < 0 ? 0.17 : -0.17), 2.3, z);
      box(0.2, 0.1, 0.2, lampMat, sx + (sx < 0 ? 0.32 : -0.32), 2.22, z);
    }
  }
  // 远处城市剪影（地平线两侧，中间留出公路尽头）
  const cityMat = new THREE.MeshBasicMaterial({ color: 0x251c48 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd489 });
  for (let i = 0; i < 22; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (9 + (i * 7 % 17) * 0.9);
    const z = -68 - (i * 13 % 9) * 1.6;
    const w = 2.2 + (i * 5 % 4) * 0.8, h = 3.2 + (i * 7 % 6) * 1.2;
    box(w, h, 2.4, cityMat, x, h / 2, z);
    for (let k = 0; k < 4; k++) {
      box(0.18, 0.22, 0.05, winMat, x + ((k * 3 + i) % 5 - 2) * w * 0.16, 0.8 + (k % 3) * h * 0.26, z + 1.22);
    }
  }
  // 地平线远山
  const hillMat = new THREE.MeshBasicMaterial({ color: 0x3a2b66 });
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 7.5, w = 11, h = 2.4 + (i * 3 % 4) * 1.1;
    box(w, h, 2.0, hillMat, x, h / 2 - 0.2, -79 - (i % 3) * 2);
  }
  // 远处路尽头的暖光门
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffcf8a, transparent: true, opacity: 0.55 });
  const horizonGlow = new THREE.Mesh(new THREE.CircleGeometry(10, 24), glowMat);
  horizonGlow.position.set(0, 3.2, -87);
  group.add(horizonGlow);

  // ---------- 菲亚特 + 梁武锋 + 睡着的大肥鱼 ----------
  const carGroup = new THREE.Group();
  group.add(carGroup);
  const fiat = createVoxelFiat();
  carGroup.add(fiat.group);
  const liang = createVoxelLiang();
  liang.group.position.set(0.12, 0.144, 0.2);
  liang.group.rotation.y = 0.82;
  liang.group.scale.setScalar(0.84);
  carGroup.add(liang.group);
  const fishCh = buildVoxelChibi({ model: "deepseek" });
  fishCh.root.position.set(-0.48, 0.24, 0.24);
  fishCh.root.scale.setScalar(1);
  fishCh.root.rotation.set(0, 0, 0);
  fishCh.yaw.rotation.set(0, 0.1, 0);
  fishCh.tilt.rotation.set(0, 0, 0);
  fishCh.rig.position.set(0, 0, 0);
  fishCh.setFace("happy");
  carGroup.add(fishCh.root);
  carGroup.scale.setScalar(1.35);
  // 车灯（前方两盏暖灯，跑起来映在路面上）
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff0b0 });
  [0.3, -0.3].forEach(function (zz) {
    const hm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.15), headMat);
    hm.position.set(1.6, 0.36, zz);
    carGroup.add(hm);
  });

  // ---------- 尾声 DOM UI ----------
  const style = document.createElement("style");
  style.textContent = `
#endingUI { position:absolute; inset:0; pointer-events:none; font-family:"Microsoft YaHei","PingFang SC",sans-serif; z-index:70; opacity:0; transition:opacity .5s ease; overflow:hidden; }
#endingUI.show { opacity:1; }
body.ending-on .game-hud, body.ending-on #floats, body.ending-on #ui3B, body.ending-on #cine3B { display:none !important; }
#endingUI .cap { position:absolute; left:50%; bottom:7%; transform:translateX(-50%); max-width:88%; text-align:center;
  padding:10px 24px 11px; background:rgba(15,10,38,0.82); border:2px solid rgba(255,225,160,0.55); border-radius:14px 9px 16px 10px;
  color:#fff6e6; font-weight:800; font-size:21px; letter-spacing:1.5px; line-height:1.5; text-shadow:2px 2px 0 #1a1038; opacity:0; transition:opacity .35s ease; white-space:nowrap; }
#endingUI .cap.show { opacity:1; }
#endingUI .cap b { color:#ffdd3c; }
#endingUI .cap .small { display:block; margin-top:2px; font-size:14px; color:#cbb8ff; letter-spacing:1px; font-weight:700; }
#endingSkip { position:absolute; top:16px; right:18px; pointer-events:auto; cursor:pointer; font-family:inherit; font-weight:900; font-size:15px;
  color:#1b2340; background:#ffdd3c; border:3px solid #1b2340; border-radius:12px 8px 14px 7px; padding:5px 15px; box-shadow:3px 3px 0 #1b2340;
  display:none; }
#endingSkip.show { display:block; }
#endingSkip:hover { background:#ffe97a; }
#endingCard { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;
  background:radial-gradient(circle at 50% 42%, rgba(44,29,92,0.72) 0%, rgba(10,7,26,0.94) 72%); opacity:0; pointer-events:none; transition:opacity .7s ease; }
#endingCard.show { opacity:1; pointer-events:auto; }
#endingCard .ek { padding:3px 16px 4px; background:#ffdd3c; color:#1b2340; border:3px solid #1b2340; border-radius:999px; font-weight:900; font-size:16px; letter-spacing:3px; transform:rotate(-1.5deg); box-shadow:3px 3px 0 #1b2340; }
#endingCard .et { margin:14px 0 2px; font-weight:900; font-size:96px; letter-spacing:10px; line-height:1;
  color:#ffe36b; text-shadow:5px 5px 0 #1b2340, 0 0 34px rgba(255,190,90,0.55); transform:rotate(-1.5deg); }
#endingCard .es { color:#f4e9ff; font-weight:800; font-size:18px; letter-spacing:2px; text-shadow:2px 2px 0 #120c2e; }
#endingCard .ep { margin:18px 0 22px; color:#cbb8ff; font-weight:700; font-size:14px; line-height:1.75; letter-spacing:1px; text-shadow:1px 1px 0 #120c2e; }
#endingCard .ebtns { display:flex; gap:16px; }
#endingCard button { pointer-events:auto; cursor:pointer; font-family:inherit; font-weight:900; font-size:19px; letter-spacing:2px; color:#1b2340;
  background:#ffdd3c; border:4px solid #1b2340; border-radius:18px 11px 20px 10px; padding:10px 30px; box-shadow:5px 5px 0 #1b2340;
  transition:transform .08s ease, background .12s; }
#endingCard button.alt { background:#bfeaff; }
#endingCard button:hover { background:#ffe97a; transform:translateY(-2px) rotate(-1deg); }
#endingCard button.alt:hover { background:#d8f3ff; }
#endingCard button:active { transform:translateY(2px); box-shadow:2px 2px 0 #1b2340; }
`;
  document.head.appendChild(style);
  const stage = document.getElementById("stage") || document.body;
  const root = document.createElement("div");
  root.id = "endingUI";
  root.innerHTML =
    '<button id="endingSkip" type="button">跳过结局 ▶</button>' +
    '<div class="cap" id="endingCap"></div>' +
    '<div id="endingCard">' +
      '<div class="ek">尾声 · 完</div>' +
      '<div class="et">SOTA</div>' +
      '<div class="es">大肥鱼打败了 Astra，成为了 SOTA。</div>' +
      '<div class="ep">梦醒了，梁武锋的车还在开，长长的路一路通向地平线。<br>下一场梦，还在前面。</div>' +
      '<div class="ebtns"><button id="endingAgain" type="button">再玩一次</button><button id="endingCardSkip" class="alt" type="button">重看结局</button></div>' +
    '</div>';
  stage.appendChild(root);
  const capEl = root.querySelector("#endingCap");
  const cardEl = root.querySelector("#endingCard");
  const skipBtn = root.querySelector("#endingSkip");
  const againBtn = root.querySelector("#endingAgain");
  const cardSkipBtn = root.querySelector("#endingCardSkip");

  const E = {
    active: false, phase: "wake", t: 0, driveT: 0,
    group: group, ui: root,
    prevBg: null, prevFog: null, prevExposure: 1.16
  };

  function setCap(html) {
    if (!html) { capEl.classList.remove("show"); return; }
    if (capEl.dataset.html !== html) { capEl.dataset.html = html; capEl.innerHTML = html; }
    capEl.classList.add("show");
  }
  function resetVisuals() {
    group.visible = true;
    carGroup.position.set(0.1, 0.03, 3.0);
    carGroup.rotation.set(0, Math.PI / 2 - 0.22, 0);
    fishCh.root.position.set(-0.48, 0.24, 0.24);
    fishCh.tilt.rotation.set(0, 0, 0.26);
    fishCh.yaw.rotation.set(0, 0.1, 0);
    fishCh.setFace("happy");
    cardEl.classList.remove("show");
    capEl.classList.remove("show"); capEl.dataset.html = "";
    skipBtn.classList.add("show");
  }
  function start() {
    if (E.active) return;
    E.active = true; E.phase = "wake"; E.t = 0; E.driveT = 0;
    E.prevBg = scene.background; E.prevFog = scene.fog; E.prevExposure = renderer.toneMappingExposure;
    scene.background = skyTex;
    scene.fog = new THREE.Fog(0x3a2558, 26, 100);
    renderer.toneMappingExposure = 1.02;
    group.visible = true;
    resetVisuals();
    root.classList.add("show");
    document.body.classList.add("ending-on");
    world.setFocus(OX, 0);
    camera.fov = 36; camera.updateProjectionMatrix();
    camera.position.set(OX + 3.65, 2.15, 8.85);
    camera.lookAt(OX + 0.02, 0.95, 2.45);
    setCap('<b>SOTA！</b>大肥鱼打败了惊破天 Astra，成为了 SOTA！');
  }
  function beginDrive() {
    E.phase = "drive"; E.driveT = 0;
    fishCh.tilt.rotation.set(0, 0, 0);
    fishCh.yaw.rotation.set(0, 0.1, 0);
    fishCh.setFace("open");
    setCap('沿着马路，一路开向地平线……<span class="small">梦醒了，梁武锋还在稳稳地开着车。</span>');
  }
  function finish() {
    E.phase = "finish";
    capEl.classList.remove("show");
    skipBtn.classList.remove("show");
    carGroup.position.z = -71;
    carGroup.rotation.y = Math.PI / 2;
    cardEl.classList.add("show");
    camera.position.set(OX, 2.9, 7.8);
    camera.lookAt(OX, 1.0, -16);
  }
  function restart() {
    E.phase = "wake"; E.t = 0; E.driveT = 0;
    resetVisuals();
    camera.position.set(OX + 3.65, 2.15, 8.85);
    camera.lookAt(OX + 0.02, 0.95, 2.45);
    setCap('<b>SOTA！</b>大肥鱼打败了惊破天 Astra，成为了 SOTA！');
  }
  function update(realDt) {
    if (!E.active) return;
    const dt = Math.min(0.05, realDt || 0.016);
    if (E.phase === "wake") {
      E.t += dt;
      const k = Math.min(1, E.t / 3.4);
      camera.position.set(OX + 3.65 - k * 0.3, 2.15 - k * 0.12, 8.85 - k * 0.42);
      camera.lookAt(OX + 0.02, 0.95 + k * 0.05, 2.45);
      const bob = Math.sin(E.t * 2.4) * 0.006;
      carGroup.position.y = 0.03 + bob;
      // 醒来：睡歪的脑袋慢慢抬起来
      const wake = Math.max(0, Math.min(1, (E.t - 1.25) / 0.8));
      fishCh.tilt.rotation.z = 0.26 * (1 - wake);
      if (E.t >= 1.3 && E.t < 2.45) {
        fishCh.setFace("tight");
        setCap('……咦？我怎么还在梁武锋车上？<span class="small">刚刚的星穹、月光、大火球……</span>');
      } else if (E.t >= 2.45) {
        fishCh.setFace("happy");
        setCap('原来刚刚都是梦。<span class="small">可 SOTA 的感觉，还留在心里。</span>');
      }
      if (E.t >= 3.55) beginDrive();
    } else if (E.phase === "drive") {
      E.driveT += dt;
      const t = E.driveT;
      // 镜头从车侧后方的醒来机位，一边升高一边摇到正后方，正对延伸至地平线的马路
      const ck = Math.min(1, t / 1.55);
      const ce = ck * ck * (3 - 2 * ck);
      const cx = OX + 3.35 * (1 - ce), cy = 2.03 + 0.87 * ce, cz = 8.43 - 0.63 * ce;
      camera.position.set(cx, cy, cz);
      camera.lookAt(OX, 0.98 + 0.02 * ce, 2.45 * (1 - ce) - 16 * ce);
      // 车加速驶向地平线
      const du = Math.min(1, t / 5.3);
      const dz = 3.0 - 74 * Math.pow(du, 1.55);
      carGroup.position.set(0.1 * (1 - Math.min(1, t / 0.6)), 0.03 + Math.sin(t * 18) * 0.004, dz);
      carGroup.rotation.y = (Math.PI / 2 - 0.22) + 0.22 * Math.min(1, t / 0.45);
      fiat.wheels.forEach(function (w) { w.rotation.z -= dt * (4 + du * 24) / 0.3; });
      // 车灯变小、消失在晨昏线
      const fade = Math.min(1, du * 1.15);
      carGroup.scale.setScalar(1.35 * (1 - fade * 0.12));
      if (t > 2.1) setCap('沿着马路，一路开向地平线……<span class="small">梦醒了，梁武锋还在稳稳地开着车。</span>');
      if (t >= 5.7) finish();
    } else if (E.phase === "finish") {
      E.t += dt;
      fishCh.rig.position.y = Math.sin(E.t * 2) * 0.004;
    }
  }
  function skip() {
    if (!E.active || E.phase === "finish") return;
    E.phase = "drive"; E.driveT = 5.4;
    // 直接跳到结尾卡
    finish();
  }
  skipBtn.addEventListener("click", function (ev) { ev.stopPropagation(); skip(); });
  againBtn.addEventListener("click", function () { window.location.reload(); });
  cardSkipBtn.addEventListener("click", function () { restart(); });

  E.start = start;
  E.update = update;
  E.skip = skip;
  E.restart = restart;
  E.finish = finish;
  return E;
}
