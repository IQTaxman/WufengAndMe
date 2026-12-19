// scene2a.js — 场景 2A（街机一屏）：近侧人行道（Qwen 等车 + 大号千问奶茶摊）→ 四车道马路 → 对面人行道（Hunyuan / Hydrogen）
import * as THREE from "three";

export const STREET2A = {
  startX: 14.0,
  roadX0: 15.02,
  roadX1: 19.0,
  endX: 21.3,
  enter2BX: 20.5,
  maxX: 20.8,
  zTop: -9.6,
  zBottom: 7.6
};
// 街边奶茶摊（大号千问在摊后卖奶茶；与 main.js 的碰撞矩形共用）
export const MILKTEA2A = { x: 14.15, z: 1.78, w: 0.94, d: 0.5 };

function makeBatch(boxes, material, castShadow, receiveShadow) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, boxes.length);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  boxes.forEach(function (b, i) {
    dummy.position.set(b[0], b[1], b[2]);
    dummy.scale.set(b[3], b[4], b[5]);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, col.set(b[6]));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  return mesh;
}

export function buildStreet2A(parent, foreground) {
  const ST = 0xd6d1c5, ST_ALT = 0xcbc5b8, ST_LIGHT = 0xded9cd;
  const ASPH = [0x5f6877, 0x596271, 0x646d7c, 0x555e6c];
  const CURB = [0xeee8dc, 0xe1dacd];
  const B = [];
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }

  // 2A 地面底板（只覆盖一屏街区，右侧接 2B）
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 0.06, 21.0),
    new THREE.MeshStandardMaterial({ color: 0xbfb9ac, roughness: 0.95, metalness: 0 })
  );
  slab.position.set(17.7, -0.025, -4.2);
  slab.receiveShadow = true;
  parent.add(slab);

  // ---------- 0.5m 方格：近侧人行道 / 四车道马路 / 对面人行道 ----------
  const nearCols = [13.75, 14.25, 14.75];
  const roadCols = [15.25, 15.75, 16.25, 16.75, 17.25, 17.75, 18.25, 18.75];
  const farCols = [19.25, 19.75, 20.25, 20.75, 21.25];
  for (let zi = -16; zi <= 11; zi++) {
    const z = zi * 0.5 - 0.08;
    for (let i = 0; i < nearCols.length; i++) {
      const x = nearCols[i];
      put(x, 0.045, z, 0.48, 0.08, 0.48, ((zi * 7 + i * 3) % 3 === 0) ? ST_ALT : (i === 0 ? ST : ST_LIGHT));
    }
    for (let i = 0; i < farCols.length; i++) {
      const x = farCols[i];
      put(x, 0.045, z, 0.48, 0.08, 0.48, ((zi * 5 + i * 7) % 4 === 0) ? ST_ALT : (((zi + i) & 1) ? ST : ST_LIGHT));
    }
    for (let i = 0; i < roadCols.length; i++) {
      put(roadCols[i], 0.035, z, 0.48, 0.08, 0.48, ASPH[((zi * 11 + i * 5 + 900) % 4 + 4) % 4]);
    }
  }
  // 路沿石
  for (let zi = -16; zi <= 11; zi++) {
    const z = zi * 0.5 - 0.08;
    put(15.0, 0.055, z, 0.1, 0.15, 0.49, CURB[(zi % 2 + 2) % 2]);
    put(19.0, 0.055, z, 0.1, 0.15, 0.49, CURB[(zi % 2 + 2) % 2]);
  }

  // ---------- 车道标线（四车道）----------
  // 白虚线：15.99 / 17.92
  [15.99, 17.92].forEach(function (lx) {
    for (let z = -9.5; z <= 5.2; z += 1.1) {
      if (z > 0.0 && z < 1.9) continue;
      put(lx, 0.079, z, 0.065, 0.008, 0.44, 0xf2efe6);
    }
  });
  // 双黄线
  for (let z = -9.7; z <= 5.2; z += 0.5) {
    if (z > 0.0 && z < 1.9) continue;
    put(16.88, 0.079, z, 0.06, 0.008, 0.42, 0xe7c64d);
    put(16.99, 0.079, z, 0.06, 0.008, 0.42, 0xe7c64d);
  }
  // 斑马线（z 0.02~1.75，横跨马路）
  for (let i = 0; i < 7; i++) {
    put(17.0, 0.079, 0.08 + i * 0.27, 3.74, 0.009, 0.16, i % 2 ? 0xf2efe7 : 0xe9e5da);
  }
  // 停止线
  put(16.46, 0.079, 1.94, 1.72, 0.009, 0.09, 0xf2efe6);
  put(17.92, 0.079, -0.26, 1.76, 0.009, 0.09, 0xf2efe6);

  // ---------- 人行道设施 ----------
  const GLOW = [];
  function glow(x, y, z, sx, sy, sz, c) { GLOW.push([x, y, z, sx, sy, sz, c]); }
  function lamp(x, z) {
    put(x, 0.06, z, 0.18, 0.12, 0.18, 0x3e4658);
    put(x, 1.15, z, 0.07, 2.2, 0.07, 0x4b5468);
    put(x, 2.28, z, 0.34, 0.06, 0.12, 0x4b5468);
    put(x + 0.18, 2.22, z, 0.16, 0.1, 0.16, 0xfff3b0);
    glow(x + 0.18, 2.21, z, 0.2, 0.13, 0.2, 0xfff5be);
  }
  lamp(14.35, -2.25);
  lamp(20.35, -2.25);
  lamp(20.35, 2.55);
  function trafficLight(x, z) {
    put(x, 0.06, z, 0.16, 0.12, 0.16, 0x3a4252);
    put(x, 1.08, z, 0.06, 2.0, 0.06, 0x394254);
    put(x, 2.06, z, 0.2, 0.56, 0.14, 0x2c3445);
    put(x - 0.29, 2.22, z, 0.42, 0.06, 0.06, 0x2c3445);
    put(x - 0.52, 1.94, z, 0.18, 0.54, 0.14, 0x2c3445);
    put(x - 0.52, 2.12, z + 0.075, 0.09, 0.09, 0.02, 0xff5f5f);
    put(x - 0.52, 1.94, z + 0.075, 0.09, 0.09, 0.02, 0xffd85a);
    put(x - 0.52, 1.76, z + 0.075, 0.09, 0.09, 0.02, 0x6fe08d);
    glow(x - 0.52, 1.76, z + 0.09, 0.12, 0.12, 0.04, 0x8dffa8);
    put(x, 0.9, z, 0.34, 0.08, 0.2, 0xffe28a);
  }
  trafficLight(14.42, -1.55);
  trafficLight(20.12, -1.55);
  function tree(x, z, s) {
    const t = 0.2 * s;
    put(x, t * 1.5, z, t, t * 3, t, 0xb58b62);
    const cr = 0.33 * s;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      put(x + dx * cr, 0.9 * s + cr * 0.2, z + dz * cr, cr * 1.02, cr * 1.02, cr * 1.02, (dx + dz + 4) % 2 ? 0x8fd4ac : 0x7fc69e);
    }
    put(x, 1.38 * s, z, cr * 0.95, cr * 0.95, cr * 0.95, 0x9ce0b8);
    put(x - cr * 0.7, 1.12 * s, z + cr * 0.2, cr * 0.7, cr * 0.7, cr * 0.7, 0x86cea6);
  }
  tree(19.72, -2.3, 0.9);
  tree(20.82, 2.55, 0.8);
  function planter(x, z, w, c1, c2) {
    put(x, 0.2, z, w, 0.36, 0.5, 0xd9d2c4);
    put(x, 0.4, z, w - 0.12, 0.08, 0.38, 0x7fc79e);
    put(x - w * 0.22, 0.48, z, 0.26, 0.18, 0.28, c1);
    put(x + w * 0.18, 0.46, z + 0.02, 0.24, 0.16, 0.24, c2);
    put(x, 0.54, z - 0.02, 0.1, 0.1, 0.1, 0xffd86a);
  }
  planter(19.55, -2.85, 1.05, 0x8fd4ac, 0xa8e2bd);

  // ---------- 街边奶茶摊：大号千问在摊后卖奶茶 ----------
  (function milkTeaStall() {
    const sx = MILKTEA2A.x, sz = MILKTEA2A.z, hd = MILKTEA2A.d / 2;
    put(sx - 0.31, 0.185, sz, 0.14, 0.21, 0.34, 0x394150);
    put(sx + 0.31, 0.185, sz, 0.14, 0.21, 0.34, 0x394150);
    put(sx, 0.27, sz, 0.84, 0.1, 0.42, 0x7a5a4a);
    put(sx, 0.55, sz, 0.94, 0.46, 0.5, 0xfff1de);
    put(sx, 0.80, sz, 1.0, 0.06, 0.56, 0xe8b98f);
    put(sx, 0.375, sz + hd - 0.02, 0.86, 0.05, 0.04, 0x8fe0d0);
    const fz = sz + hd + 0.005, iz = fz + 0.022;
    put(sx, 0.55, fz, 0.8, 0.34, 0.03, 0xffb7cb);
    put(sx, 0.52, iz, 0.2, 0.2, 0.02, 0xfff6ea);
    put(sx, 0.64, iz, 0.24, 0.045, 0.025, 0x8fe0d0);
    put(sx + 0.055, 0.74, iz, 0.035, 0.15, 0.022, 0xff7aa8);
    put(sx - 0.06, 0.45, iz + 0.006, 0.045, 0.045, 0.018, 0x5a3a2a);
    put(sx + 0.01, 0.45, iz + 0.006, 0.045, 0.045, 0.018, 0x5a3a2a);
    put(sx + 0.07, 0.45, iz + 0.006, 0.045, 0.045, 0.018, 0x5a3a2a);
    function cup(x, z, body, s) {
      const bh = 0.18 * s;
      put(x, 0.83 + bh / 2, z, 0.11 * s, bh, 0.11 * s, body);
      put(x, 0.83 + bh + 0.015 * s, z, 0.125 * s, 0.03 * s, 0.125 * s, 0xfff7ea);
      put(x + 0.02 * s, 0.83 + bh + 0.085 * s, z, 0.025 * s, 0.12 * s, 0.025 * s, 0xff7aa8);
    }
    cup(sx - 0.29, sz + 0.06, 0xd9a66c, 0.9);
    cup(sx - 0.1, sz + 0.12, 0xf0bd8e, 0.85);
    cup(sx + 0.34, sz + 0.02, 0xd9a66c, 1.22);
    put(sx + 0.15, 0.87, sz - 0.06, 0.12, 0.08, 0.12, 0xfff7ea);
    put(sx + 0.15, 0.93, sz - 0.06, 0.10, 0.05, 0.10, 0xfff1de);
  })();

  // ---------- 城市建筑（背景一排店屋 + 远景天际线 + 云） ----------
  const BF = [];
  function putB(x, y, z, sx, sy, sz, c) { BF.push([x, y, z, sx, sy, sz, c]); }
  function building(x, zFront, w, d, h, wall, roof, trim, awning, floors, cols) {
    const zc = zFront - d / 2;
    putB(x, h / 2, zc, w, h, d, wall);
    putB(x, h + 0.14, zc, w + 0.28, 0.28, d + 0.28, roof);
    putB(x, 0.24, zFront + 0.03, w + 0.08, 0.44, 0.08, trim);
    putB(x, h - 0.18, zFront + 0.03, w + 0.12, 0.16, 0.08, trim);
    const gapX = w / (cols + 1), topY = h - 0.55, baseY = 1.65;
    for (let r = 0; r < floors; r++) {
      const y = baseY + r * ((topY - baseY) / Math.max(1, floors - 1)) + (floors === 1 ? 0.3 : 0);
      for (let c = 0; c < cols; c++) {
        const wx = x - w / 2 + gapX * (c + 1);
        putB(wx, y, zFront + 0.035, gapX * 0.52, 0.46, 0.06, 0xa5daf2);
        putB(wx, y, zFront + 0.07, 0.04, 0.46, 0.04, 0xffffff);
        putB(wx, y, zFront + 0.07, gapX * 0.52, 0.04, 0.04, 0xffffff);
      }
    }
    putB(x - w * 0.12, 0.62, zFront + 0.05, 0.5, 1.08, 0.07, 0x594a40);
    putB(x - w * 0.12 + 0.12, 0.76, zFront + 0.09, 0.1, 0.1, 0.03, 0xe8c36a);
    putB(x + w * 0.18, 0.74, zFront + 0.05, 0.38, 0.16, 0.06, trim);
    if (awning) {
      putB(x - w * 0.05, 1.34, zFront + 0.2, w * 0.55, 0.1, 0.4, awning);
      putB(x - w * 0.05, 1.24, zFront + 0.32, w * 0.55, 0.12, 0.08, awning);
      for (let s = -2; s <= 2; s++) putB(x - w * 0.05 + s * w * 0.1, 1.37, zFront + 0.33, w * 0.045, 0.08, 0.24, 0xf7eee4);
    }
  }
  building(14.25, -3.35, 2.5, 2.4, 3.1, 0xc9e5d8, 0x8fcbb6, 0xf5fdf9, 0x59b89d, 2, 2);
  building(17.05, -3.5, 3.25, 2.5, 3.35, 0xf6c9b8, 0xe99683, 0xfff3e2, 0xf27e6f, 2, 3);
  building(20.15, -3.35, 2.9, 2.4, 3.6, 0xf3e2ae, 0xd9bd6e, 0xfffbee, 0xe7a84a, 3, 2);
  // 极远天际线
  [[12.8, -12.2, 4.2, 2.5, 4.6, 0x9fb3cd], [16.4, -13.0, 3.6, 2.7, 5.4, 0x8fa5c2],
   [19.6, -12.5, 4.0, 2.4, 4.5, 0xabbed6], [23.0, -13.1, 3.8, 2.7, 5.0, 0x93a9c5]].forEach(function (b) {
    putB(b[0], b[4] / 2, b[1], b[2], b[4], b[3], b[5]);
    putB(b[0], b[4] + 0.12, b[1], b[2] + 0.2, 0.24, b[3] + 0.2, 0x7f95b2);
  });
  function cloud(x, y, z, s) {
    putB(x, y, z, 1.1 * s, 0.42 * s, 0.5 * s, 0xffffff);
    putB(x - 0.55 * s, y - 0.08 * s, z, 0.62 * s, 0.3 * s, 0.44 * s, 0xf7fcff);
    putB(x + 0.58 * s, y - 0.05 * s, z, 0.66 * s, 0.34 * s, 0.46 * s, 0xf7fcff);
  }
  cloud(15.0, 4.3, -8.4, 1.1);
  cloud(18.7, 4.9, -9.2, 1.2);
  cloud(22.2, 4.4, -8.6, 1.0);

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  parent.add(makeBatch(B, mat, true, true));
  parent.add(makeBatch(BF, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), false, false));
  parent.add(makeBatch(GLOW, new THREE.MeshBasicMaterial({ color: 0xffffff }), false, false));

  // ---------- 2A 前景层（低矮花草，挂到 world.foreground） ----------
  const FG = [];
  function putG(x, y, z, sx, sy, sz, c) { FG.push([x, y, z, sx, sy, sz, c]); }
  const leaf = [0x5fae7f, 0x6bbb8b, 0x77c697, 0x53a273];
  const petals = [0xffb3cb, 0xffdf6b, 0xffffff, 0xff9fc4, 0x9fd8ff];
  const gr = [0x6dbb8d, 0x7bc79a, 0x62b184, 0x86d0a2];
  function fgBush(x, z, s, seed) {
    const a = leaf[seed % leaf.length], b = leaf[(seed + 1) % leaf.length];
    putG(x, 0.1 * s, z, 0.3 * s, 0.2 * s, 0.22 * s, a);
    putG(x - 0.2 * s, 0.07 * s, z + 0.03, 0.22 * s, 0.14 * s, 0.2 * s, b);
    putG(x + 0.2 * s, 0.07 * s, z - 0.02, 0.22 * s, 0.14 * s, 0.2 * s, a);
    putG(x - 0.1 * s, 0.11 * s, z + 0.12, 0.06, 0.045, 0.06, petals[seed % petals.length]);
  }
  function fgTuft(x, z, s, seed) {
    for (let i = 0; i < 3; i++) {
      const h = (0.1 + ((seed * 7 + i * 5) % 7) * 0.012) * s;
      putG(x + (i - 1) * 0.05 * s, 0.015 + h / 2, z + ((i % 2) * 0.04 - 0.02), 0.03 * s, h, 0.03 * s, gr[(seed + i) % gr.length]);
    }
  }
  function fgFlower(x, z, c, s) {
    putG(x, 0.05 * s, z, 0.022 * s, 0.09 * s, 0.022 * s, 0x6dbb8d);
    putG(x, 0.11 * s, z + 0.005, 0.065 * s, 0.04 * s, 0.065 * s, c);
  }
  for (let i = 0; i < 6; i++) {
    const x = 14.15 + i * 1.3 + Math.sin(i * 1.9) * 0.2;
    const z = 3.52 + ((i * 29) % 4) * 0.07;
    if (i % 3 === 0) fgBush(x, z + 0.06, 0.9 + (i % 2) * 0.1, i + 2);
    else if (i % 3 === 1) { fgTuft(x - 0.18, z, 1.0, i); fgTuft(x + 0.22, z + 0.05, 0.9, i + 3); }
    else { fgTuft(x - 0.15, z, 0.9, i); fgFlower(x + 0.15, z + 0.04, petals[i % petals.length], 0.95); fgFlower(x + 0.34, z - 0.02, petals[(i + 2) % petals.length], 0.85); }
  }
  if (foreground) foreground.add(makeBatch(FG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), false, false));

  return { group: parent, glow: GLOW };
}

// ============================================================
// 车辆：四车道沿 Z 轴循环（车宽收窄适配一屏街道）
// ============================================================
export function createTraffic2A(parent) {
  // 车辆只在建筑立面之前的马路上循环（不再穿进背景楼里）；两端淡入淡出
  const Z_TOP = -2.3, Z_BOT = 5.4;
  const SPAN = Z_BOT - Z_TOP;
  const lanes = [
    { x: 15.54, dir: 1, speed: 2.55 },
    { x: 16.48, dir: 1, speed: 2.15 },
    { x: 17.43, dir: -1, speed: 2.75 },
    { x: 18.37, dir: -1, speed: 2.35 }
  ];
  const specs = [
    { lane: 0, z: -1.3, c: 0xf26d6d, roof: 0xffe6de },
    { lane: 1, z: 2.2, c: 0xffd257, roof: 0xfff4c2 },
    { lane: 1, z: -1.5, c: 0x6fb9f0, roof: 0xe5f4ff },
    { lane: 2, z: 5.0, c: 0x6fd6a8, roof: 0xe2fff4 },
    { lane: 2, z: 0.4, c: 0xf5efe2, roof: 0xffffff },
    { lane: 3, z: 3.0, c: 0xb79cf2, roof: 0xf1eaff },
    { lane: 3, z: -1.4, c: 0xf29b5e, roof: 0xffe1cc }
  ];

  function buildCarMesh(color, roof) {
    const boxes = [];
    function put(x, y, z, sx, sy, sz, c) { boxes.push([x, y, z, sx, sy, sz, c]); }
    put(0, 0.36, 0, 0.84, 0.34, 1.92, color);
    put(0, 0.24, 0, 0.86, 0.14, 1.95, 0x303746);
    put(0, 0.68, -0.1, 0.74, 0.33, 1.0, color);
    put(0, 0.86, -0.1, 0.67, 0.05, 0.92, roof);
    put(0, 0.69, 0.44, 0.65, 0.23, 0.05, 0x9ed8f4);
    put(0, 0.69, -0.63, 0.63, 0.21, 0.05, 0x86c8e9);
    put(-0.39, 0.69, -0.1, 0.04, 0.22, 0.76, 0x9ed8f4);
    put(0.39, 0.69, -0.1, 0.04, 0.22, 0.76, 0x9ed8f4);
    put(0, 0.26, 1.0, 0.84, 0.1, 0.08, 0xd6dbe4);
    put(0, 0.26, -1.0, 0.84, 0.1, 0.08, 0xd6dbe4);
    put(-0.26, 0.44, 1.0, 0.16, 0.12, 0.05, 0xfff2b0);
    put(0.26, 0.44, 1.0, 0.16, 0.12, 0.05, 0xfff2b0);
    put(-0.26, 0.46, -1.0, 0.16, 0.11, 0.05, 0xff6b6b);
    put(0.26, 0.46, -1.0, 0.16, 0.11, 0.05, 0xff6b6b);
    [[-0.43, 0.62], [0.43, 0.62], [-0.43, -0.64], [0.43, -0.64]].forEach(function (w) {
      put(w[0], 0.19, w[1], 0.1, 0.34, 0.4, 0x22252e);
      put(w[0] + (w[0] > 0 ? 0.02 : -0.02), 0.19, w[1], 0.12, 0.16, 0.18, 0x9aa3b2);
    });
    const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.05, transparent: true, opacity: 1 });
    const mesh = makeBatch(boxes, material, true, true);
    const group = new THREE.Group();
    group.add(mesh);
    group.userData.material = material;
    return group;
  }

  const cars = specs.map(function (s) {
    const lane = lanes[s.lane];
    const group = buildCarMesh(s.c, s.roof);
    group.position.set(lane.x, 0.079, s.z);
    group.rotation.y = lane.dir < 0 ? Math.PI : 0;
    parent.add(group);
    const mat = group.userData.material;
    const fade = Math.max(0.02, Math.min(1, (s.z - Z_TOP) / 0.9, (Z_BOT - s.z) / 0.9));
    mat.opacity = fade;
    return {
      group: group, material: mat, x: lane.x, lane: s.lane, dir: lane.dir, speed: lane.speed,
      z: s.z, startZ: s.z, len: 2.0, wid: 0.86,
      laneX: lane.x, baseRotY: lane.dir < 0 ? Math.PI : 0,
      flyT: 0, flyY: 0.079, vx: 0, vy: 0, vz: 0, rotX: 0, rotY: 0, rotZ: 0, spinX: 0, spinY: 0, spinZ: 0
    };
  });

  // 被打飞：沿攻击方向横向飞出 + 抛上空中翻滚；飞出画面后回车道口重新驶入
  function knock(c, dir, strength) {
    if (!c || c.flyT > 0) return false;
    const heavy = strength >= 3;
    c.flyT = 0.0001;
    c.flyY = 0.079;
    c.vx = dir * (heavy ? 6.6 : 4.8);
    c.vy = heavy ? 5.2 : 4.3;
    c.vz = c.dir * (heavy ? 2.2 : 1.4);
    c.rotX = 0; c.rotY = c.baseRotY; c.rotZ = 0;
    c.spinX = -c.dir * (heavy ? 11 : 8);
    c.spinY = dir * 2.4;
    c.spinZ = -dir * (heavy ? 7.5 : 5.2);
    c.group.rotation.set(0, c.baseRotY, 0);
    return true;
  }

  function update(dt) {
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (c.flyT > 0) {
        c.flyT += dt;
        c.x += c.vx * dt; c.z += c.vz * dt;
        c.vy -= 13.5 * dt; c.flyY += c.vy * dt;
        if (c.flyY < 0.079) {
          c.flyY = 0.079;
          if (c.vy < -1.4) c.vy = -c.vy * 0.42;
          else { c.vy = 0; c.vx *= Math.max(0, 1 - 2.2 * dt); c.vz *= Math.max(0, 1 - 2.2 * dt); }
        }
        c.rotX += c.spinX * dt; c.rotY += c.spinY * dt; c.rotZ += c.spinZ * dt;
        c.group.position.set(c.x, c.flyY, c.z);
        c.group.rotation.set(c.rotX, c.rotY, c.rotZ);
        c.material.opacity = 1;
        if (c.flyT >= 1.95) {
          // 已飞出画面：回到车道入口淡入，恢复循环
          c.flyT = 0; c.x = c.laneX; c.z = c.dir > 0 ? Z_TOP : Z_BOT;
          c.flyY = 0.079; c.vx = c.vy = c.vz = 0;
          c.rotX = 0; c.rotY = c.baseRotY; c.rotZ = 0; c.spinX = c.spinY = c.spinZ = 0;
          c.group.position.set(c.x, 0.079, c.z);
          c.group.rotation.set(0, c.baseRotY, 0);
          c.material.opacity = Math.max(0.02, Math.min(1, (c.z - Z_TOP) / 0.9, (Z_BOT - c.z) / 0.9));
        }
        continue;
      }
      c.z += c.dir * c.speed * dt;
      if (c.dir > 0 && c.z > Z_BOT) c.z = Z_TOP;
      if (c.dir < 0 && c.z < Z_TOP) c.z = Z_BOT;
      c.group.position.set(c.x, 0.079 + Math.abs(Math.sin((c.z * 0.9 + i) * 2.0)) * 0.012, c.z);
      // 两端淡入淡出（在建筑前的马路上出现/离场，不穿楼）
      c.material.opacity = Math.max(0.02, Math.min(1, (c.z - Z_TOP) / 0.9, (Z_BOT - c.z) / 0.9));
    }
  }
  function reset() {
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c.flyT = 0; c.flyY = 0.079; c.vx = 0; c.vy = 0; c.vz = 0;
      c.rotX = 0; c.rotY = 0; c.rotZ = 0; c.spinX = 0; c.spinY = 0; c.spinZ = 0;
      c.x = c.laneX;
      c.z = c.startZ;
      c.group.position.set(c.x, 0.079, c.z);
      c.group.rotation.set(0, c.baseRotY, 0);
      c.material.opacity = Math.max(0.02, Math.min(1, (c.z - Z_TOP) / 0.9, (Z_BOT - c.z) / 0.9));
    }
  }
  return { cars: cars, update: update, reset: reset, knock: knock, zSpan: SPAN };
}
