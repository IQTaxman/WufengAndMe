// scene3a.js — 场景 3A：与 2B 街道右端直接相连的日式茶园草地
// 入口朱红鸟居 → 石板对打庭 → 茶屋 / 樱花树 / 石灯笼；右侧草地留给吃草的 Llama。
import * as THREE from "three";

export const STAGE3A = {
  x0: 33.45,       // 与 2B 街道末端重叠衔接
  camX: 37.55,     // 3A 固定一屏镜头中心（dist 1.32，可见约 34.0 ~ 41.1）
  enterX: 34.75,
  enterZ: 0.42,
  maxX: 41.75,
  zTop: -9.6,
  zBottom: 7.6
};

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

// 茶屋暖帘：「茶」字布帘
function createNoren() {
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 128;
  const g = cv.getContext("2d");
  g.fillStyle = "#c95a34"; g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#a94325"; g.fillRect(0, 0, 256, 12); g.fillRect(0, 116, 256, 12);
  // 中缝布片分割
  g.strokeStyle = "rgba(70,30,20,0.55)"; g.lineWidth = 4;
  g.beginPath(); g.moveTo(86, 8); g.lineTo(86, 120); g.moveTo(170, 8); g.lineTo(170, 120); g.stroke();
  g.fillStyle = "#fff0d6";
  g.beginPath(); g.arc(128, 64, 42, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#5a2c22";
  g.font = "900 62px 'KaiTi','STKaiti','Microsoft YaHei',serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("茶", 128, 68);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(1.28, 0.62),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0, side: THREE.DoubleSide })
  );
}

export function buildStage3A(parent, foreground) {
  const B = [];
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }
  const GLOW = [];
  function glow(x, y, z, sx, sy, sz, c) { GLOW.push([x, y, z, sx, sy, sz, c]); }
  const BF = [];
  function putB(x, y, z, sx, sy, sz, c) { BF.push([x, y, z, sx, sy, sz, c]); }

  // ---------- 底板（覆盖 33.25 ~ 44.45，与 2B 的 33.7 端头叠接） ----------
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(11.2, 0.06, 22.0),
    new THREE.MeshStandardMaterial({ color: 0xb7c9a8, roughness: 0.95, metalness: 0 })
  );
  slab.position.set(38.85, -0.025, -3.6);
  slab.receiveShadow = true;
  parent.add(slab);

  // ---------- 0.5m 草地格 ----------
  const lawn = [0x9fd8ac, 0xa7e0b5, 0x9ad3a7, 0xace4ba, 0x96cfa3];
  for (let ix = 0; ix < 21; ix++) {
    const x = 33.5 + ix * 0.5;
    for (let iz = 0; iz < 19; iz++) {
      const z = -3.1 + iz * 0.5;
      const c = lawn[((ix * 67 + iz * 131 + 500) % 5 + 5) % 5];
      put(x, 0.04, z, 0.49, 0.075, 0.49, c);
    }
  }
  // 对打石庭（x 35.1~41.35，z -1.4~1.35）
  const stone = [0xdcd4c6, 0xd4cbbb, 0xe3dccf, 0xcdc4b4, 0xd8cfbf];
  for (let ix = 0; ix < 13; ix++) {
    const x = 35.1 + ix * 0.5;
    for (let iz = 0; iz < 6; iz++) {
      const z = -1.4 + iz * 0.5;
      const c = stone[((ix * 37 + iz * 91 + 200) % 5 + 5) % 5];
      put(x, 0.05, z, 0.485, 0.068, 0.485, c);
    }
  }
  // 石庭边沿（深色压边石）
  for (let ix = 0; ix < 13; ix++) {
    const x = 35.1 + ix * 0.5;
    put(x, 0.09, -1.68, 0.49, 0.11, 0.13, ix % 2 ? 0x7a5c48 : 0x6b4f3d);
    put(x, 0.09, 1.44, 0.49, 0.11, 0.13, ix % 2 ? 0x6b4f3d : 0x7a5c48);
  }
  // 入口踏石（从 2B 人行道一路踏进石庭）
  [[33.72, 0.48, 0.42, 0.52], [34.22, 0.42, 0.5, 0.6], [34.72, 0.55, 0.46, 0.56], [35.05, 0.48, 0.42, 0.52]].forEach(function (s, i) {
    put(s[0], 0.062, s[1], s[2], 0.085, s[3], i % 2 ? 0xd9d0bf : 0xcfc5b3);
  });
  // 庭前草地里的碎石小径
  for (let i = 0; i < 5; i++) {
    put(35.75 + i * 1.15, 0.066, 2.15 + (i % 2) * 0.16, 0.42, 0.075, 0.36, i % 2 ? 0xd5ccbd : 0xcdc3b2);
  }

  // ---------- 朱红鸟居（街道 → 茶园入口） ----------
  (function torii() {
    const TX = 34.02, RED = 0xd24d38, RED_D = 0xb53b2b, DARK = 0x3a2c30;
    [-0.92, 1.78].forEach(function (z) {
      put(TX, 0.19, z, 0.36, 0.22, 0.36, 0x77736e);
      put(TX, 1.34, z, 0.22, 2.3, 0.22, RED);
      put(TX, 0.56, z, 0.26, 0.3, 0.26, DARK);
      put(TX, 2.46, z, 0.25, 0.1, 0.25, DARK);
    });
    // 贯（下横梁）与岛木（上横梁），沿 Z 跨过踏石路
    put(TX, 2.2, 0.43, 0.16, 0.16, 3.42, RED_D);
    put(TX, 2.42, 0.43, 0.24, 0.18, 3.62, RED);
    put(TX, 2.62, 0.43, 0.3, 0.2, 4.12, DARK);
    put(TX, 2.5, 0.43, 0.26, 0.08, 3.88, RED_D);
    // 两端翘头
    put(TX, 2.68, -1.68, 0.34, 0.22, 0.2, DARK);
    put(TX, 2.68, 2.54, 0.34, 0.22, 0.2, DARK);
    put(TX, 2.74, -1.82, 0.3, 0.12, 0.12, 0xb53b2b);
    put(TX, 2.74, 2.68, 0.3, 0.12, 0.12, 0xb53b2b);
    // 额束木牌（双面）
    put(TX, 2.26, 0.43, 0.34, 0.46, 0.58, 0x36262a);
    put(TX, 2.26, 0.43, 0.4, 0.36, 0.46, 0xfff0d2);
    put(TX, 2.26, 0.43, 0.42, 0.1, 0.3, 0xd24d38);
  })();

  // ---------- 茶屋（背景主体） ----------
  (function teaHouse() {
    const TX = 37.75, TF = -3.0, TD = 2.2, TW = 3.5, WH = 2.05, TZC = TF - TD / 2;
    const WOOD = 0x5c4033, WOOD_D = 0x3f2c24, PLASTER = 0xf7ecd7, ROOF = 0x3b4556;
    // 石基
    putB(TX, 0.18, TZC, TW + 0.55, 0.36, TD + 0.5, 0xa8a093);
    putB(TX, 0.38, TF + 0.08, TW + 0.3, 0.12, 0.36, 0xc8c0b2);
    // 灰泥墙
    putB(TX, 0.4 + WH / 2, TZC, TW, WH, TD, PLASTER);
    putB(TX - TW / 2 - 0.03, 0.4 + WH / 2, TZC, 0.08, WH, TD + 0.06, WOOD_D);
    putB(TX + TW / 2 + 0.03, 0.4 + WH / 2, TZC, 0.08, WH, TD + 0.06, WOOD_D);
    // 前立面木柱 / 横梁
    [-TW / 2, -0.62, 0.62, TW / 2].forEach(function (ox) {
      putB(TX + ox, 0.4 + WH / 2, TF + 0.06, 0.16, WH + 0.08, 0.16, WOOD);
    });
    putB(TX, 0.56, TF + 0.07, TW + 0.16, 0.2, 0.16, WOOD_D);
    putB(TX, 0.4 + WH - 0.08, TF + 0.07, TW + 0.16, 0.18, 0.16, WOOD_D);
    putB(TX, 1.58, TF + 0.07, TW, 0.12, 0.1, WOOD);
    // 两侧障子窗（暖光）
    [-1.78, 1.78].forEach(function (side, si) {
      const bx = TX + side;
      for (let r = 0; r < 2; r++) {
        const wy = 0.98 + r * 0.62;
        putB(bx, wy, TF + 0.05, 0.78, 0.5, 0.06, 0xffe7b5);
        glow(bx, wy, TF + 0.085, 0.68, 0.4, 0.03, 0xffdf9c);
        putB(bx, wy, TF + 0.11, 0.05, 0.5, 0.03, WOOD_D);
        putB(bx, wy, TF + 0.11, 0.78, 0.05, 0.03, WOOD_D);
      }
    });
    // 中央门洞 + 暖帘
    putB(TX, 1.15, TF + 0.04, 1.02, 1.42, 0.06, 0x2e2420);
    glow(TX, 1.12, TF + 0.075, 0.84, 1.18, 0.025, 0xffd089);
    putB(TX, 1.84, TF + 0.06, 1.16, 0.1, 0.12, WOOD_D);
    putB(TX, 1.4, TF + 0.09, 0.05, 1.15, 0.05, 0x6a4a37);
    // 屋檐（三层深灰瓦 + 翘角）
    putB(TX, 2.58, TZC + 0.08, TW + 1.25, 0.14, TD + 1.25, ROOF);
    putB(TX, 2.74, TZC + 0.02, TW + 0.94, 0.2, TD + 0.9, 0x333d4d);
    putB(TX, 2.95, TZC - 0.04, TW + 0.12, 0.22, TD + 0.2, 0x2f3847);
    putB(TX, 3.14, TZC - 0.06, TW - 0.85, 0.2, TD - 0.65, 0x3d4a5e);
    putB(TX, 3.3, TZC, TW - 1.7, 0.16, TD - 1.1, 0x2c3544);
    putB(TX, 3.43, TZC, TW - 1.45, 0.16, 0.32, 0x242b38);
    putB(TX, 3.55, TZC, 0.34, 0.14, 0.42, WOOD_D);
    // 屋檐橙边 + 两端翘角
    putB(TX, 2.52, TZC + (TD + 1.25) / 2 + 0.02, TW + 1.02, 0.09, 0.07, 0xd86a3a);
    [-1, 1].forEach(function (sg) {
      putB(TX + sg * (TW / 2 + 0.7), 2.68, TZC + (TD + 1.25) / 2 - 0.24, 0.26, 0.14, 0.46, 0x262e3b);
      putB(TX + sg * (TW / 2 + 0.84), 2.77, TZC + (TD + 1.25) / 2 - 0.24, 0.18, 0.12, 0.3, 0xd86a3a);
    });
    // 檐下红灯笼两盏
    [-1.28, 1.28].forEach(function (ox) {
      const lx = TX + ox, lz = TF + 0.28;
      putB(lx, 2.3, lz, 0.035, 0.34, 0.035, 0x2f2628);
      putB(lx, 2.1, lz, 0.26, 0.07, 0.26, 0x2f2628);
      putB(lx, 1.86, lz, 0.24, 0.42, 0.24, 0xd85634);
      glow(lx, 1.86, lz + 0.02, 0.18, 0.32, 0.24, 0xffb45c);
      putB(lx, 1.63, lz, 0.22, 0.06, 0.22, 0x2f2628);
      putB(lx, 1.54, lz, 0.05, 0.15, 0.05, 0xe8c36a);
    });
    // 茶屋前石阶
    putB(TX, 0.12, TF + 0.32, 1.5, 0.14, 0.34, 0xbcb4a6);
  })();

  // 茶屋暖帘
  const noren = createNoren();
  noren.position.set(37.75, 1.99, -2.86);
  parent.add(noren);

  // ---------- 木栅栏（背景围合，z = -2.2） ----------
  for (let x = 34.55; x <= 42.9; x += 0.62) {
    putB(x, 0.56, -2.28, 0.12, 1.12, 0.1, ((x * 10) | 0) % 3 === 0 ? 0x8a6047 : 0x73503c);
    putB(x, 1.17, -2.28, 0.16, 0.07, 0.14, 0x5a3e30);
  }
  putB(38.72, 0.46, -2.24, 8.7, 0.09, 0.07, 0x8a6047);
  putB(38.72, 0.93, -2.24, 8.7, 0.09, 0.07, 0x7c5741);
  // 栅栏下矮石基
  putB(38.72, 0.12, -2.3, 8.75, 0.2, 0.18, 0x99948b);

  // ---------- 樱花树 ----------
  function sakura(x, z, s, seed) {
    const t = 0.2 * s;
    put(x, 0.55 * s, z, t, 1.1 * s, t, 0x7b5441);
    put(x, 1.06 * s, z, t * 0.8, 0.16 * s, t * 0.8, 0x6a4738);
    put(x - 0.22 * s, 1.13 * s, z + 0.04, t * 0.62, 0.34 * s, t * 0.62, 0x6f4a3a);
    put(x + 0.25 * s, 1.15 * s, z - 0.02, t * 0.62, 0.36 * s, t * 0.62, 0x6f4a3a);
    const pal = [0xffb7d0, 0xffa5c4, 0xffc6db, 0xffd7e6, 0xf995b8];
    const cr = 0.4 * s;
    const clusters = [
      [0, 1.72, 0, 1.2], [-cr * 1.15, 1.5, 0, 1.0], [cr * 1.15, 1.56, cr * 0.1, 1.0],
      [0, 1.5, cr * 1.1, 0.95], [0, 1.62, -cr * 0.95, 0.92], [-cr * 0.5, 2.1, cr * 0.3, 0.86],
      [cr * 0.62, 2.06, cr * 0.25, 0.84], [0, 2.32, 0, 0.72]
    ];
    clusters.forEach(function (c, ci) {
      const bx = x + c[0], by = c[1] * s, bz = z + c[2], r = cr * c[3] * 0.56;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 2) continue;
        const h = ((ci * 7 + dx * 3 + dy * 5 + dz * 11 + seed * 13) % 5 + 5) % 5;
        putB(bx + dx * r, by + dy * r * 0.86, bz + dz * r, r * 1.02, r * 0.9, r * 1.02, pal[h]);
      }
    });
    // 飘落的几片花瓣（静态点缀在树下）
    for (let i = 0; i < 5; i++) {
      put(x - 0.55 * s + i * 0.28 * s, 0.1, z + 0.55 * s + (i % 2) * 0.16, 0.09, 0.025, 0.07, 0xffc0d8);
    }
  }
  sakura(34.95, -2.45, 1.08, 1);
  sakura(40.9, -2.35, 1.12, 2);
  sakura(42.9, -0.75, 0.94, 3);

  // ---------- 石灯笼 / 庭石 / 灌木 ----------
  function toro(x, z, s) {
    put(x, 0.12 * s, z, 0.4 * s, 0.24 * s, 0.4 * s, 0x9c978d);
    put(x, 0.46 * s, z, 0.16 * s, 0.5 * s, 0.16 * s, 0xaaa49a);
    put(x, 0.77 * s, z, 0.36 * s, 0.12 * s, 0.36 * s, 0x958f85);
    put(x, 0.96 * s, z, 0.27 * s, 0.25 * s, 0.27 * s, 0xaaa49a);
    glow(x, 0.96 * s, z + 0.02, 0.17 * s, 0.16 * s, 0.24 * s, 0xffe2a0);
    put(x, 1.18 * s, z, 0.48 * s, 0.13 * s, 0.48 * s, 0x7f7c76);
    put(x, 1.31 * s, z, 0.22 * s, 0.12 * s, 0.22 * s, 0x8d8981);
    put(x, 1.44 * s, z, 0.1 * s, 0.13 * s, 0.1 * s, 0x969188);
  }
  toro(35.15, -1.95, 1.0);
  toro(41.25, -1.9, 0.96);
  function bush(x, z, s, seed) {
    const cols = [0x70bf8c, 0x7fca97, 0x63b380, 0x8ad5a1];
    put(x, 0.16 * s, z, 0.38 * s, 0.3 * s, 0.32 * s, cols[seed % 4]);
    put(x - 0.26 * s, 0.1 * s, z + 0.03, 0.28 * s, 0.2 * s, 0.26 * s, cols[(seed + 1) % 4]);
    put(x + 0.26 * s, 0.1 * s, z - 0.02, 0.28 * s, 0.2 * s, 0.26 * s, cols[(seed + 2) % 4]);
    put(x + 0.02 * s, 0.35 * s, z, 0.22 * s, 0.18 * s, 0.22 * s, cols[(seed + 3) % 4]);
    put(x - 0.14 * s, 0.32 * s, z + 0.12 * s, 0.06, 0.05, 0.06, 0xffd4e4);
    put(x + 0.16 * s, 0.27 * s, z + 0.12 * s, 0.055, 0.045, 0.055, 0xfff0b0);
  }
  bush(34.65, -1.6, 0.95, 1);
  bush(39.55, -2.18, 1.0, 2);
  bush(41.95, -1.9, 1.05, 3);
  bush(42.55, 1.25, 0.95, 4);
  [[36.1, -1.95, 0.42], [40.0, -1.85, 0.5], [39.1, -2.15, 0.34], [35.65, -2.1, 0.38]].forEach(function (r, i) {
    put(r[0], 0.09 * r[2] * 2, r[1], r[2], r[2] * 0.7, r[2] * 0.8, i % 2 ? 0xb7b2a8 : 0xa8a39a);
    put(r[0] + r[2] * 0.4, 0.07 * r[2] * 2, r[1] + 0.06, r[2] * 0.6, r[2] * 0.45, r[2] * 0.5, 0xc4bfb4);
  });

  // ---------- Llama 脚下的草丛（她就在这里吃草） ----------
  const grass = [0x6fc48b, 0x7ed39a, 0x5eb47b, 0x8bdaa4];
  function grassTuft(x, z, s, seed) {
    for (let i = 0; i < 4; i++) {
      const ox = (i - 1.5) * 0.055 * s, h = (0.2 + ((seed * 7 + i * 5) % 8) * 0.035) * s;
      put(x + ox, h * 0.5, z + ((i % 2) * 0.06 - 0.03), 0.034 * s, h, 0.034 * s, grass[(seed + i) % 4]);
    }
    put(x + 0.02, 0.13 * s, z + 0.03, 0.07 * s, 0.05 * s, 0.07 * s, seed % 2 ? 0xffe57a : 0xffc7dc);
  }
  [[39.0, 1.55, 1.05, 1], [39.4, 1.95, 1.15, 2], [39.85, 1.35, 1.0, 3], [40.3, 1.62, 1.1, 4], [40.72, 1.88, 1.0, 5],
   [38.95, 2.2, 1.0, 6], [40.55, 2.25, 1.05, 7], [39.55, 2.45, 0.95, 8], [40.98, 2.55, 0.95, 9]].forEach(function (g) {
    grassTuft(g[0], g[1], g[2], g[3]);
  });

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  parent.add(makeBatch(B, mat, true, true));
  parent.add(makeBatch(GLOW, new THREE.MeshBasicMaterial({ color: 0xffffff }), false, false));

  // ---------- 远景层：柔和远山 + 远树 + 小塔 ----------
  function farHill(cx, cz, w, h, cMain, cSide) {
    putB(cx, h * 0.2, cz, w, h * 0.4, 2.8, cMain);
    putB(cx - w * 0.16, h * 0.46, cz + 0.12, w * 0.56, h * 0.34, 2.4, cSide);
    putB(cx + w * 0.05, h * 0.72, cz - 0.05, w * 0.36, h * 0.32, 2.1, cMain);
    putB(cx - w * 0.03, h * 0.93, cz, w * 0.15, h * 0.2, 1.9, cSide);
  }
  farHill(35.8, -9.4, 5.8, 1.05, 0x8ec6a9, 0x9ad1b4);
  farHill(40.4, -9.9, 6.2, 1.2, 0x86bfa1, 0x92caac);
  farHill(44.8, -9.3, 5.0, 0.96, 0x93cbae, 0x9fd6b9);
  function farTree(x, z, s) {
    const t = 0.15 * s, h = 0.62 * s, c = 0.26 * s;
    putB(x, h * 0.5, z, t, h, t, 0x8f7c69);
    putB(x - c * 0.72, h + c * 0.25, z, c, c * 0.9, c, 0x78b89b);
    putB(x + c * 0.72, h + c * 0.25, z, c, c * 0.9, c, 0x74b396);
    putB(x, h + c * 0.92, z, c * 1.14, c * 0.95, c, 0x83c3a6);
    putB(x, h + c * 1.52, z, c * 0.72, c * 0.75, c * 0.85, 0x8fceb1);
  }
  [[34.0, -7.6, 1.0], [35.6, -8.0, 1.08], [37.2, -7.5, 0.92], [38.7, -8.1, 1.04], [40.3, -7.6, 0.96],
   [41.9, -8.0, 1.06], [43.4, -7.5, 0.95], [44.9, -8.0, 1.0]].forEach(function (t) { farTree(t[0], t[1], t[2]); });
  // 远景五重塔剪影（茶园地标）
  (function pagoda() {
    const px = 42.25, pz = -10.6, c1 = 0x7e5a54, c2 = 0x4e4a5e, c3 = 0xd6b07a;
    for (let i = 0; i < 4; i++) {
      const y = 0.7 + i * 0.72, w = 1.9 - i * 0.3;
      putB(px, y, pz, w * 0.56, 0.5, 0.9, c1);
      putB(px, y + 0.3, pz, w, 0.16, 1.2, c2);
      putB(px, y + 0.43, pz, w * 0.72, 0.12, 0.95, 0x5c566c);
    }
    putB(px, 3.85, pz, 0.12, 0.9, 0.12, c3);
    putB(px, 4.2, pz, 0.34, 0.1, 0.34, c3);
  })();
  // 云
  function cloud(x, y, z, s) {
    putB(x, y, z, 1.1 * s, 0.42 * s, 0.5 * s, 0xffffff);
    putB(x - 0.55 * s, y - 0.08 * s, z, 0.62 * s, 0.3 * s, 0.44 * s, 0xf7fcff);
    putB(x + 0.58 * s, y - 0.05 * s, z, 0.66 * s, 0.34 * s, 0.46 * s, 0xf7fcff);
  }
  cloud(36.6, 4.35, -8.7, 1.12);
  cloud(41.0, 4.9, -9.3, 1.24);
  parent.add(makeBatch(BF, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), false, false));

  // ---------- 前景层：草丛 / 野花（挂到 world.foreground） ----------
  if (foreground) {
    const FG = [];
    function putG(x, y, z, sx, sy, sz, c) { FG.push([x, y, z, sx, sy, sz, c]); }
    const leaf = [0x5fae7f, 0x6bbb8b, 0x77c697, 0x53a273];
    const petals = [0xffb3cb, 0xffdf6b, 0xffffff, 0xff9fc4, 0xffc78a];
    const gr = [0x6dbb8d, 0x7bc79a, 0x62b184, 0x86d0a2];
    function fgTuft(x, z, s, seed) {
      for (let i = 0; i < 3; i++) {
        const hh = (0.11 + ((seed * 7 + i * 5) % 7) * 0.014) * s;
        putG(x + (i - 1) * 0.055 * s, 0.02 + hh / 2, z + ((i % 2) * 0.045 - 0.02), 0.032 * s, hh, 0.032 * s, gr[(seed + i) % gr.length]);
      }
    }
    function fgFlower(x, z, c, s) {
      putG(x, 0.06 * s, z, 0.024 * s, 0.1 * s, 0.024 * s, 0x6dbb8d);
      putG(x, 0.12 * s, z + 0.005, 0.07 * s, 0.045 * s, 0.07 * s, c);
    }
    function fgBush(x, z, s, seed) {
      const a = leaf[seed % leaf.length], b = leaf[(seed + 1) % leaf.length];
      putG(x, 0.1 * s, z, 0.32 * s, 0.22 * s, 0.22 * s, a);
      putG(x - 0.21 * s, 0.07 * s, z + 0.03, 0.22 * s, 0.15 * s, 0.2 * s, b);
      putG(x + 0.21 * s, 0.07 * s, z - 0.02, 0.22 * s, 0.15 * s, 0.2 * s, a);
      putG(x - 0.1 * s, 0.12 * s, z + 0.12, 0.06, 0.05, 0.06, petals[seed % petals.length]);
      putG(x + 0.14 * s, 0.12 * s, z + 0.11, 0.055, 0.045, 0.055, petals[(seed + 2) % petals.length]);
    }
    for (let i = 0; i < 9; i++) {
      const x = 34.1 + i * 1.12 + Math.sin(i * 1.8) * 0.22;
      const z = 3.45 + ((i * 29) % 5) * 0.08;
      if (i % 3 === 0) fgBush(x, z + 0.05, 0.95 + (i % 2) * 0.12, i + 2);
      else if (i % 3 === 1) { fgTuft(x - 0.16, z, 1.0, i); fgTuft(x + 0.2, z + 0.05, 0.9, i + 3); fgFlower(x + 0.42, z, petals[i % 5], 0.95); }
      else { fgTuft(x - 0.15, z, 0.9, i); fgFlower(x + 0.12, z + 0.04, petals[i % 5], 1.0); fgFlower(x + 0.32, z - 0.02, petals[(i + 2) % 5], 0.86); }
    }
    foreground.add(makeBatch(FG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), false, false));
  }

  // ---------- 樱花花瓣粒子 ----------
  const petalGeo = new THREE.BoxGeometry(0.055, 0.014, 0.075);
  const petalMats = [0xffbfd8, 0xffd9e7, 0xffa8c8, 0xfff0f5].map(function (c) {
    return new THREE.MeshBasicMaterial({ color: c });
  });
  const petals = [];
  for (let i = 0; i < 38; i++) {
    const m = new THREE.Mesh(petalGeo, petalMats[i % petalMats.length]);
    m.castShadow = false;
    const p = {
      mesh: m,
      x: 33.8 + Math.random() * 9.2, y: 0.3 + Math.random() * 3.4, z: -2.4 + Math.random() * 5.2,
      vy: 0.22 + Math.random() * 0.3, phase: Math.random() * 6.28
    };
    m.position.set(p.x, p.y, p.z);
    m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    parent.add(m);
    petals.push(p);
  }
  let pt = 0;
  function update(dt) {
    pt += dt;
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i], m = p.mesh;
      p.y -= p.vy * dt;
      p.x -= (0.12 + Math.sin(pt * 0.9 + p.phase) * 0.16) * dt;
      m.position.set(p.x + Math.sin(pt * 1.4 + p.phase) * 0.18, p.y, p.z + Math.cos(pt * 1.1 + p.phase) * 0.12);
      m.rotation.x += dt * 1.6;
      m.rotation.y += dt * 2.1;
      m.rotation.z += dt * 0.9;
      if (p.y < 0.11 || p.x < 33.6) {
        p.x = 36.5 + Math.random() * 6.5; p.y = 3.0 + Math.random() * 1.3;
        p.z = -2.4 + Math.random() * 5.2;
      }
    }
  }

  return { group: parent, petals: petals, update: update };
}
