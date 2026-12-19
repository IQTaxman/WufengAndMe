// scene1_set.js — 第 1 幕 · 儿童公园门口的体素布景（延续体素公园 2.0 粉彩风）
import * as THREE from "three";
import { makeTextPlane } from "./voxel_kit.js";

function makeBatch(boxes, material, castShadow, receiveShadow) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, material, boxes.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  boxes.forEach(function (b, i) {
    dummy.position.set(b[0], b[1], b[2]);
    dummy.scale.set(b[3], b[4], b[5]);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, col.set(b[6]));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  return mesh;
}

export function buildGateSet(scene, opts) {
  const OX = (opts && opts.x) || 0;
  const grp = new THREE.Group();
  grp.position.x = OX;
  scene.add(grp);
  const B = [];       // 受光/投影的静态方块
  const CLOUD = [];   // 云（不投影）
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }
  function cloudPut(x, y, z, sx, sy, sz, c) { CLOUD.push([x, y, z, sx, sy, sz, c || "#ffffff"]); }

  // 体素草皮（0.5m 格；x 范围与主地图公园草皮、戈壁沙地衔接）
  const turfCols = [0xb4e9c8, 0xaee5c2, 0xa9e0bc, 0xb0e7c5, 0xa6dcb9];
  for (let ix = -15; ix <= 8; ix++) {
    for (let iz = -14; iz <= 7; iz++) {
      const c = turfCols[((ix * 73 + iz * 131 + 700) % 5 + 5) % 5];
      put(ix * 0.5, 0.015, iz * 0.5, 0.49, 0.03, 0.49, c);
    }
  }
  // 沥青路（0.5m 格，横贯画面）
  const roadCols = [0x6d7b8d, 0x758396, 0x677587, 0x71808f];
  for (let ix = -15; ix <= 8; ix++) {
    [-0.5, 0, 0.5, 1.0].forEach(function (z, j) {
      const c = roadCols[((ix * 37 + j * 17 + 900) % 4 + 4) % 4];
      put(ix * 0.5, 0.045, z, 0.49, 0.05, 0.49, c);
    });
  }
  // 路沿石（奶白）+ 前景小花
  for (let ix = -15; ix <= 8; ix++) {
    put(ix * 0.5, 0.075, 1.34, 0.48, 0.09, 0.16, ix % 2 ? 0xfff3d9 : 0xf6e8ca);
  }
  const flowerCols = [0xff9fc4, 0xffe066, 0xffffff, 0xffb3d1, 0xffd166];
  for (let i = 0; i < 26; i++) {
    const fx = -4.4 + ((i * 131) % 88) / 10, fz = 1.72 + ((i * 57) % 9) / 10;
    put(fx, 0.075, fz, 0.09, 0.1, 0.09, flowerCols[i % 5]);
  }

  // ---------- 树 ----------
  const canopy = [0x84d2a4, 0x8ad7aa, 0x7fce9f];
  function tree(x, z, s) {
    const t = 0.22 * s;
    put(x, t * 0.5, z, t, t, t, 0xc79a6b);
    put(x, t * 1.5, z, t, t, t, 0xbd8f60);
    put(x, t * 2.5, z, t, t, t, 0xc79a6b);
    const c = 0.3 * s, y1 = 0.86 * s;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      put(x + dx * c, y1, z + dz * c, c * 1.01, c * 1.01, c * 1.01, canopy[(dx + dz + 5) % 3]);
    }
    const y2 = 1.13 * s;
    for (let dx = -0.5; dx <= 0.5; dx++) for (let dz = -0.5; dz <= 0.5; dz++) {
      put(x + dx * c, y2, z + dz * c, c * 1.01, c * 1.01, c * 1.01, 0x93dcb0);
    }
    put(x, y2 + c * 0.92, z, c * 0.88, c * 0.88, c * 0.88, 0xa9e8c1);
  }
  tree(-3.15, -1.95, 1.0);
  tree(-1.72, -2.45, 1.12);
  tree(0.28, -2.55, 1.05);
  tree(2.78, -2.3, 1.02);
  tree(3.72, -1.75, 0.9);
  tree(1.55, -3.2, 1.0);

  // 灌木
  function bush(x, z, s) {
    put(x, 0.12 * s, z, 0.24 * s, 0.24 * s, 0.24 * s, 0x8fd9ac);
    put(x - 0.17 * s, 0.085 * s, z + 0.02 * s, 0.2 * s, 0.17 * s, 0.2 * s, 0x84d2a4);
    put(x + 0.17 * s, 0.085 * s, z - 0.02 * s, 0.2 * s, 0.17 * s, 0.2 * s, 0x9fe2b8);
    put(x + 0.02 * s, 0.27 * s, z + 0.02 * s, 0.18 * s, 0.16 * s, 0.18 * s, 0x93dcb0);
  }
  bush(-2.35, -1.05, 1.0); bush(-0.92, -1.0, 0.95); bush(2.62, -0.98, 0.95); bush(3.95, -1.05, 0.85);
  bush(1.1, -2.35, 0.95); bush(2.05, -2.25, 0.9);

  // ---------- 白色木栅栏（大门在 x 0.98..2.12 处留口）----------
  const FENCE = 0xfff6e2, FENCE_D = 0xe9dcc0;
  function fenceRun(x0, x1) {
    // 横栏
    put((x0 + x1) / 2, 0.42, -1.22, x1 - x0, 0.07, 0.06, FENCE);
    put((x0 + x1) / 2, 0.82, -1.22, x1 - x0, 0.07, 0.06, FENCE_D);
    // 竖向尖桩
    for (let x = x0 + 0.1; x <= x1 - 0.08; x += 0.2) {
      put(x, 0.52, -1.22, 0.085, 0.92, 0.05, FENCE);
    }
    // 立柱
    for (let x = x0; x <= x1 + 0.02; x += (x1 - x0)) {
      put(x, 0.62, -1.22, 0.13, 1.28, 0.13, 0xf3e4c6);
      put(x, 1.28, -1.22, 0.17, 0.08, 0.17, 0xe3c9a0);
    }
  }
  fenceRun(-4.9, 0.94);
  fenceRun(2.16, 4.0);

  // ---------- 公园大门（木牌坊 + 儿童公园匾额）----------
  const WOOD = 0xc79a6b, WOOD_D = 0xb5793f, WOOD_L = 0xd9b07f;
  put(0.98, 0.92, -1.28, 0.17, 1.84, 0.17, WOOD);
  put(0.98, 1.88, -1.28, 0.22, 0.1, 0.22, WOOD_D);
  put(2.12, 0.92, -1.28, 0.17, 1.84, 0.17, WOOD);
  put(2.12, 1.88, -1.28, 0.22, 0.1, 0.22, WOOD_D);
  put(1.55, 1.86, -1.28, 1.72, 0.15, 0.15, WOOD_L);
  put(1.55, 1.96, -1.28, 1.4, 0.07, 0.13, WOOD_D);
  // 门匾（微微歪一点）
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.42, 0.07), new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.85 }));
  board.position.set(1.55, 2.28, -1.28);
  board.rotation.z = -0.035;
  board.castShadow = true;
  grp.add(board);
  const signTex = makeTextPlane("儿童公园", 1.16, 0.36, {
    cw: 640, ch: 200, bg: "#fff3d6", border: "#b5793f", borderW: 12,
    lines: [{ t: "儿童公园", size: 104, color: "#c0392b", stroke: "#ffffff", strokeW: 12 }]
  });
  signTex.position.set(1.55, 2.28, -1.24);
  signTex.rotation.z = -0.035;
  grp.add(signTex);
  // 门内小路 + 迎宾小树丛
  for (let iz = 0; iz < 5; iz++) {
    put(1.55, 0.035, -1.55 - iz * 0.42, 0.74, 0.04, 0.4, iz % 2 ? 0xffe2b6 : 0xffecce);
  }
  // 门柱灯笼
  put(0.98, 1.62, -1.18, 0.11, 0.16, 0.11, 0xff8f7a);
  put(2.12, 1.62, -1.18, 0.11, 0.16, 0.11, 0xff8f7a);

  // ---------- 左侧粉色小楼 ----------
  const PINK = 0xf7b3d0, PINK_D = 0xe79cc0, PINK_L = 0xffd0e2;
  put(-3.35, 1.45, -2.95, 1.9, 2.9, 1.35, PINK);
  put(-3.35, 2.94, -2.95, 2.02, 0.18, 1.47, PINK_D);
  put(-3.35, 3.16, -2.95, 1.5, 0.28, 1.05, PINK_L);
  put(-2.42, 0.92, -2.95, 0.08, 1.84, 1.25, PINK_D);
  // 窗（2×3）
  [[-3.82, 2.3], [-3.35, 2.3], [-2.88, 2.3], [-3.82, 1.45], [-3.35, 1.45], [-2.88, 1.45]].forEach(function (p, i) {
    put(p[0], p[1], -2.25, 0.32, 0.42, 0.05, 0xbfe9ff);
    put(p[0], p[1], -2.22, 0.04, 0.42, 0.04, 0xffffff);
    put(p[0], p[1], -2.22, 0.32, 0.04, 0.04, 0xffffff);
  });
  // 门
  put(-3.35, 0.55, -2.25, 0.42, 1.1, 0.06, 0x9a6335);
  put(-3.22, 0.55, -2.19, 0.06, 0.06, 0.04, 0xffd66b);
  // 屋顶小旗
  put(-3.35, 3.75, -2.95, 0.05, 0.85, 0.05, 0x8a6a4a);
  put(-3.06, 3.98, -2.95, 0.54, 0.3, 0.04, 0xff6b6b);

  // ---------- 右侧水塔 ----------
  const TOWER_LEG = 0xb9774c, TANK = 0xfffaf0, TANK_D = 0xefe6d6;
  [[-0.36, -0.28], [0.36, -0.28], [-0.36, 0.28], [0.36, 0.28]].forEach(function (o) {
    put(3.45 + o[0], 1.05, -3.1 + o[1], 0.1, 2.1, 0.1, TOWER_LEG);
  });
  put(3.45, 1.05, -3.1, 0.86, 0.08, 0.64, TOWER_LEG);
  put(3.45, 1.6, -2.82, 0.86, 0.06, 0.06, TOWER_LEG);
  // 水箱（阶梯方块近似圆桶）
  put(3.45, 2.2, -3.1, 0.82, 0.34, 0.68, TANK_D);
  put(3.45, 2.55, -3.1, 1.06, 0.42, 0.88, TANK);
  put(3.45, 2.94, -3.1, 0.96, 0.36, 0.8, TANK);
  put(3.45, 3.22, -3.1, 0.66, 0.22, 0.56, TANK);
  put(3.45, 3.38, -3.1, 0.26, 0.12, 0.24, TANK_D);
  put(3.45, 2.55, -2.66, 0.12, 0.12, 0.04, 0x7ab8e8);

  // ---------- 紫色三角牌（车）----------
  put(0.48, 0.82, -0.86, 0.055, 1.64, 0.055, 0x3d4254);
  const triCv = document.createElement("canvas");
  triCv.width = 256; triCv.height = 256;
  const tg = triCv.getContext("2d");
  tg.lineJoin = "round";
  tg.beginPath(); tg.moveTo(128, 22); tg.lineTo(240, 224); tg.lineTo(16, 224); tg.closePath();
  tg.fillStyle = "#7b3fe4"; tg.fill();
  tg.lineWidth = 14; tg.strokeStyle = "#ffffff"; tg.stroke();
  tg.lineWidth = 6; tg.strokeStyle = "#1b2340"; tg.stroke();
  // 白色小车图标
  tg.fillStyle = "#ffffff";
  tg.beginPath();
  tg.moveTo(74, 176); tg.lineTo(74, 150); tg.lineTo(100, 150); tg.lineTo(112, 122); tg.lineTo(154, 122);
  tg.lineTo(166, 150); tg.lineTo(184, 150); tg.lineTo(184, 176); tg.closePath(); tg.fill();
  tg.fillStyle = "#7b3fe4";
  tg.beginPath(); tg.arc(100, 182, 16, 0, 6.3); tg.fill();
  tg.beginPath(); tg.arc(160, 182, 16, 0, 6.3); tg.fill();
  tg.fillStyle = "#1b2340";
  tg.beginPath(); tg.arc(100, 182, 7, 0, 6.3); tg.fill();
  tg.beginPath(); tg.arc(160, 182, 7, 0, 6.3); tg.fill();
  const triTex = new THREE.CanvasTexture(triCv);
  triTex.colorSpace = THREE.SRGBColorSpace;
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), new THREE.MeshBasicMaterial({ map: triTex, transparent: true, side: THREE.DoubleSide }));
  tri.position.set(0.48, 1.55, -0.82);
  tri.rotation.z = 0.05;
  grp.add(tri);

  // ---------- 右侧歪脖子欢迎牌 ----------
  put(3.06, 0.85, -0.12, 0.11, 1.7, 0.11, 0xb5793f);
  const wsBoard = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.78, 0.07), new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: 0.85 }));
  wsBoard.position.set(3.06, 1.42, -0.02);
  wsBoard.rotation.z = -0.075;
  wsBoard.castShadow = true;
  grp.add(wsBoard);
  const wsTex = makeTextPlane("", 1.1, 0.72, {
    cw: 512, ch: 336, bg: "#fff6e0", border: "#b5793f", borderW: 14,
    lines: [
      { t: "WELCOME TO", size: 42, color: "#3a3a3a" },
      { t: "幻觉公园", size: 92, color: "#1f4fa8", stroke: "#ffffff", strokeW: 10 },
      { t: "HALLUCINATION PARK", size: 32, color: "#3a3a3a" }
    ]
  });
  wsTex.position.set(3.06, 1.42, 0.02);
  wsTex.rotation.z = -0.075;
  grp.add(wsTex);

  // ---------- 方块云 ----------
  function cloud(x, y, z, s) {
    cloudPut(x, y, z, 0.9 * s, 0.36 * s, 0.5 * s);
    cloudPut(x - 0.42 * s, y - 0.08 * s, z, 0.5 * s, 0.28 * s, 0.44 * s);
    cloudPut(x + 0.44 * s, y - 0.06 * s, z, 0.56 * s, 0.3 * s, 0.46 * s);
    cloudPut(x + 0.05 * s, y + 0.22 * s, z, 0.5 * s, 0.26 * s, 0.42 * s, 0xf6fbff);
  }
  cloud(-3.6, 3.05, -5.6, 1.05);
  cloud(-0.5, 3.35, -6.0, 0.85);
  cloud(2.9, 3.0, -5.8, 1.0);

  const mat = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 });
  const batch = makeBatch(B, mat, true, true);
  batch.receiveShadow = true;
  grp.add(batch);
  const cloudMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  grp.add(makeBatch(CLOUD, cloudMat, false, false));

  // 悬浮光斑（吸取低模样张的氛围）
  const motes = [];
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.045), moteMat);
    m.position.set(-3.6 + i * 1.0, 1.3 + (i % 3) * 0.45, -0.4 - (i % 2) * 0.8);
    m.userData = { baseY: m.position.y, ph: i * 1.3 };
    grp.add(m);
    motes.push(m);
  }

  return {
    group: grp,
    motes,
    update: function (t) {
      motes.forEach(function (m) {
        m.position.y = m.userData.baseY + Math.sin(t * 1.1 + m.userData.ph) * 0.08;
        m.rotation.y = t * 0.6 + m.userData.ph;
      });
    }
  };
}
