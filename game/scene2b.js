// scene2b.js — 场景 2B：Roadster 横穿的大街 + 街边布景 + 敞篷 Tesla Roadster 2 + 抗议牌
import * as THREE from "three";

export const STAGE2B = {
  x0: 25.15,
  x1: 33.7,
  lockX: 32.9,
  enter3AX: 33.3,
  maxX: 33.7,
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

// ============================================================
// 2B 静态街景：东西向大街（Roadster 沿 X 轴开）+ 对街店屋 + 路灯 + 树 + 前景花草
// ============================================================
export function buildStage2B(parent, foreground) {
  const B = [];
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }
  const Z_BACK = -1.05, Z_FRONT = 3.02;
  const ASPH = [0x5d6675, 0x586170, 0x636c7b, 0x555e6c];

  // 底板（从 2A 街角 21.6 一直铺到 33.7，与 3A 茶园底板叠接）
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(12.1, 0.06, 22.0),
    new THREE.MeshStandardMaterial({ color: 0xbfb9ac, roughness: 0.95, metalness: 0 })
  );
  slab.position.set(27.65, -0.025, -3.6);
  slab.receiveShadow = true;
  parent.add(slab);

  // 2A → 2B 街角衔接口：把 21.5 ~ 22.4 的缝铺成同款人行道砖
  for (let xi = 0; xi < 2; xi++) {
    const x = 21.75 + xi * 0.5;
    for (let zi = -5; zi <= 6; zi++) {
      const z = zi * 0.5 - 0.08;
      const base = ((xi + zi) & 1) ? 0xd6d1c5 : 0xc9c3b6;
      put(x, 0.045, z, 0.49, 0.08, 0.49, (zi * 7 + xi * 3) % 4 === 0 ? 0xded9cd : base);
    }
  }

  // 沥青大街：沿 X 延伸，横向 z -1.05..3.02（0.5m 方格）
  for (let xi = 0; xi < 22; xi++) {
    const x = 22.65 + xi * 0.5;
    for (let zi = 0; zi < 8; zi++) {
      const z = -0.8 + zi * 0.5;
      const c = ASPH[((xi * 7 + zi * 11 + 300) % 4 + 4) % 4];
      put(x, 0.04, z, 0.49, 0.08, 0.49, c);
    }
  }
  // 远侧人行道（背景）：z -2.65..-1.1，0.5m 地砖
  const ST = 0xd6d1c5, ST_ALT = 0xc9c3b6, ST_LIGHT = 0xded9cd;
  for (let xi = 0; xi < 22; xi++) {
    const x = 22.65 + xi * 0.5;
    for (let zi = 0; zi < 4; zi++) {
      const z = -2.6 + zi * 0.5;
      put(x, 0.045, z, 0.48, 0.08, 0.48, ((xi * 5 + zi * 3) % 4 === 0) ? ST_ALT : ((xi + zi) & 1 ? ST : ST_LIGHT));
    }
  }
  // 路沿石
  for (let xi = 0; xi < 22; xi++) {
    const x = 22.65 + xi * 0.5;
    put(x, 0.055, Z_BACK - 0.04, 0.49, 0.15, 0.14, xi % 2 ? 0xeee8dc : 0xe1dacd);
    put(x, 0.055, Z_FRONT + 0.04, 0.49, 0.15, 0.14, xi % 2 ? 0xe1dacd : 0xeee8dc);
  }
  // 车道标线（沿 X 的虚线 + 靠远侧双黄线）
  for (let x = 22.9; x <= 33.0; x += 1.3) {
    put(x, 0.083, 1.95, 0.62, 0.008, 0.08, 0xf2efe6);
  }
  for (let x = 22.8; x <= 33.2; x += 0.55) {
    put(x, 0.083, -0.28, 0.46, 0.008, 0.065, 0xe7c64d);
    put(x, 0.083, -0.18, 0.46, 0.008, 0.065, 0xe7c64d);
  }
  // 路口斑马线（2A 出口延续，x 25.0..25.9）
  for (let zi = 0; zi < 7; zi++) {
    put(25.45, 0.084, 0.12 + zi * 0.42, 0.75, 0.009, 0.18, zi % 2 ? 0xf2efe7 : 0xe9e5da);
  }

  // 路灯 / 红绿灯 / 行道树
  const GLOW = [];
  function glow(x, y, z, sx, sy, sz, c) { GLOW.push([x, y, z, sx, sy, sz, c]); }
  function lamp(x, z) {
    put(x, 0.06, z, 0.18, 0.12, 0.18, 0x3e4658);
    put(x, 1.15, z, 0.07, 2.2, 0.07, 0x4b5468);
    put(x, 2.28, z, 0.34, 0.06, 0.12, 0x4b5468);
    put(x + 0.18, 2.22, z, 0.16, 0.1, 0.16, 0xfff3b0);
    glow(x + 0.18, 2.21, z, 0.2, 0.13, 0.2, 0xfff5be);
  }
  lamp(24.35, -1.55);
  lamp(27.6, -1.55);
  lamp(32.8, -1.55);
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
  trafficLight(26.35, -1.75);
  function tree(x, z, s) {
    const t = 0.2 * s;
    put(x, t * 1.5, z, t, t * 3, t, 0xb58b62);
    const cr = 0.33 * s;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      put(x + dx * cr, 0.95 * s + cr * 0.2, z + dz * cr, cr * 1.02, cr * 1.02, cr * 1.02, (dx + dz + 4) % 2 ? 0x8fd4ac : 0x7fc69e);
    }
    put(x, 1.46 * s, z, cr * 0.95, cr * 0.95, cr * 0.95, 0x9ce0b8);
    put(x - cr * 0.7, 1.18 * s, z + cr * 0.2, cr * 0.7, cr * 0.7, cr * 0.7, 0x86cea6);
  }
  tree(24.7, -2.15, 0.95);
  tree(30.2, -2.1, 1.0);

  // 长椅 + 垃圾桶 + 消防栓
  function bench(x, z) {
    put(x, 0.35, z, 1.1, 0.08, 0.34, 0xc9905a);
    put(x, 0.55, z - 0.16, 1.1, 0.3, 0.07, 0xc9905a);
    put(x - 0.42, 0.2, z, 0.09, 0.32, 0.3, 0x4b5468);
    put(x + 0.42, 0.2, z, 0.09, 0.32, 0.3, 0x4b5468);
  }
  bench(26.1, -2.05);
  put(28.9, 0.26, -1.55, 0.22, 0.4, 0.22, 0xd94b4b);
  put(28.9, 0.34, -1.66, 0.32, 0.1, 0.1, 0xd94b4b);

  // 对街店屋 / 远景建筑 / 天际线
  const BF = [];
  function putB(x, y, z, sx, sy, sz, c) { BF.push([x, y, z, sx, sy, sz, c]); }
  function building(x, zFront, w, d, h, wall, roof, trim, awning, floors, cols) {
    const zc = zFront - d / 2;
    putB(x, h / 2, zc, w, h, d, wall);
    putB(x, h + 0.14, zc, w + 0.28, 0.28, d + 0.28, roof);
    putB(x, 0.24, zFront + 0.03, w + 0.08, 0.44, 0.08, trim);
    putB(x, h - 0.18, zFront + 0.03, w + 0.12, 0.16, 0.08, trim);
    const gapX = w / (cols + 1), topY = h - 0.55, baseY = 1.7;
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
      // 遮阳棚条纹
      for (let s = -2; s <= 2; s++) putB(x - w * 0.05 + s * w * 0.1, 1.37, zFront + 0.33, w * 0.045, 0.08, 0.24, 0xfff7ee);
    }
  }
  // 2A → 2B 街角补位楼：转场时镜头扫过街角，填住两排店屋之间的空隙
  building(22.32, -3.15, 1.92, 2.4, 3.92, 0xf1d8c3, 0xd6a57f, 0xfff8ec, 0xdd8a63, 2, 1);
  building(24.85, -3.05, 3.6, 2.5, 3.2, 0xf3e2ae, 0xd9bd6e, 0xfffbee, 0xe7a84a, 2, 3);
  building(28.4, -2.95, 3.3, 2.6, 3.3, 0xf6c9b8, 0xe99683, 0xfff3e2, 0xf27e6f, 2, 3);
  building(32.0, -3.1, 3.0, 2.6, 3.8, 0xc9e5d8, 0x8fcbb6, 0xf5fdf9, 0x59b89d, 3, 3);
  // 更远的楼与天际线
  [[30.5, -13.0, 4.4, 2.6, 5.6, 0x9fb3cd], [35.2, -13.6, 3.8, 2.8, 6.2, 0x8fa5c2],
   [39.6, -13.2, 4.6, 2.5, 4.8, 0xabbed6], [43.0, -13.8, 3.6, 2.8, 5.4, 0x93a9c5]].forEach(function (b) {
    putB(b[0], b[4] / 2, b[1], b[2], b[4], b[3], b[5]);
    putB(b[0], b[4] + 0.12, b[1], b[2] + 0.2, 0.24, b[3] + 0.2, 0x7f95b2);
  });
  function cloud(x, y, z, s) {
    putB(x, y, z, 1.1 * s, 0.42 * s, 0.5 * s, 0xffffff);
    putB(x - 0.55 * s, y - 0.08 * s, z, 0.62 * s, 0.3 * s, 0.44 * s, 0xf7fcff);
    putB(x + 0.58 * s, y - 0.05 * s, z, 0.66 * s, 0.34 * s, 0.46 * s, 0xf7fcff);
  }
  cloud(28.5, 4.4, -8.6, 1.15);
  cloud(32.4, 5.0, -9.3, 1.2);

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  parent.add(makeBatch(B, mat, true, true));
  parent.add(makeBatch(BF, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), false, false));
  parent.add(makeBatch(GLOW, new THREE.MeshBasicMaterial({ color: 0xffffff }), false, false));

  // ---------- 2B 前景层（挂到 world.foreground） ----------
  if (foreground) {
    const FG = [];
    function putG(x, y, z, sx, sy, sz, c) { FG.push([x, y, z, sx, sy, sz, c]); }
    const leaf = [0x5fae7f, 0x6bbb8b, 0x77c697, 0x53a273];
    const petals = [0xffb3cb, 0xffdf6b, 0xffffff, 0xff9fc4, 0x9fd8ff];
    for (let i = 0; i < 12; i++) {
      const x = 26.0 + i * 1.35 + Math.sin(i * 1.9) * 0.25;
      const z = 3.55 + ((i * 29) % 5) * 0.085;
      putG(x, 0.13, z + 0.08, 0.34, 0.26, 0.26, leaf[i % 4]);
      putG(x - 0.24, 0.09, z + 0.03, 0.26, 0.18, 0.22, leaf[(i + 1) % 4]);
      putG(x + 0.24, 0.09, z - 0.02, 0.26, 0.18, 0.22, leaf[i % 4]);
      putG(x + 0.02, 0.27, z + 0.01, 0.2, 0.16, 0.18, leaf[(i + 2) % 4]);
      putG(x - 0.13, 0.13, z + 0.15, 0.08, 0.06, 0.06, petals[i % 5]);
      for (let k = 0; k < 3; k++) {
        const gx = x + 0.35 + k * 0.07, h = 0.16 + ((i + k) % 4) * 0.03;
        putG(gx, h * 0.5, z, 0.035, h, 0.035, 0x6dbb8d);
        putG(gx, h + 0.04, z, 0.075, 0.05, 0.075, petals[(i + k) % 5]);
      }
    }
    foreground.add(makeBatch(FG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), false, false));
  }
}

// ============================================================
// 敞篷 Tesla Roadster 2（银色楔形车身、无车顶、双座、贯穿式尾灯）
// 车头朝 +X；原点在车底中心地面；返回 { group, wheels, bodyGroup }
// ============================================================
export function createRoadster2() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xcbd4e0, roughness: 0.26, metalness: 0.55, clearcoat: 0.9, clearcoatRoughness: 0.15 });
  const paintD = new THREE.MeshStandardMaterial({ color: 0x9aa6b6, roughness: 0.34, metalness: 0.46 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.55, metalness: 0.2 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.42, metalness: 0.35 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1d2836, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.72 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xe7e2d8, roughness: 0.78, metalness: 0 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe6ef, roughness: 0.22, metalness: 0.85 });
  const redLight = new THREE.MeshStandardMaterial({ color: 0xff2a3d, emissive: 0xff1f35, emissiveIntensity: 1.4, roughness: 0.3 });
  const whiteLight = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff4ff, emissiveIntensity: 1.3, roughness: 0.25 });

  function box(x, y, z, sx, sy, sz, mat, rot) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
    m.castShadow = true; m.receiveShadow = true;
    body.add(m);
    return m;
  }
  // 底盘 / 侧裙 / 前铲 / 后扩散器
  box(0, 0.34, 0, 2.96, 0.26, 1.3, paint);
  box(0, 0.22, 0, 2.92, 0.12, 1.36, dark);
  box(1.48, 0.19, 0, 0.22, 0.07, 1.28, dark);
  box(-1.48, 0.22, 0, 0.24, 0.13, 1.24, dark);
  // 车头楔形 / 前保险杠
  box(1.14, 0.47, 0, 0.78, 0.16, 1.2, paint);
  box(1.44, 0.4, 0, 0.3, 0.14, 1.08, paint);
  box(1.57, 0.31, 0, 0.08, 0.16, 1.02, dark);
  box(1.555, 0.47, 0, 0.05, 0.05, 0.78, trim);
  // 引擎盖两条折线
  box(0.98, 0.555, 0.24, 0.68, 0.025, 0.035, paintD);
  box(0.98, 0.555, -0.24, 0.68, 0.025, 0.035, paintD);
  // 座舱侧墙（敞篷：没有车顶）
  box(-0.12, 0.64, 0.54, 1.34, 0.28, 0.12, paint);
  box(-0.12, 0.64, -0.54, 1.34, 0.28, 0.12, paint);
  box(-0.78, 0.68, 0, 0.22, 0.3, 1.2, paint);
  // 座舱内部：黑底 + 仪表台 + 双座 + 头枕
  box(-0.15, 0.57, 0, 1.22, 0.08, 0.95, dark);
  box(0.46, 0.66, 0, 0.16, 0.2, 1.0, trim);
  box(0.56, 0.74, 0, 0.06, 0.08, 0.52, dark);
  [-0.3, 0.3].forEach(function (z) {
    box(-0.26, 0.66, z, 0.46, 0.13, 0.36, seatMat);
    box(-0.52, 0.84, z, 0.12, 0.38, 0.36, seatMat);
    box(-0.58, 1.04, z, 0.1, 0.14, 0.22, seatMat);
    box(-0.6, 0.9, z, 0.04, 0.2, 0.22, dark);
  });
  // 前挡风玻璃（低矮后倾）
  box(0.5, 0.84, 0, 0.035, 0.4, 1.02, glass, [0, 0, 0.52]);
  box(0.4, 1.01, 0, 0.035, 0.035, 1.04, chrome);
  // 后甲板 + 小鸭尾
  box(-1.02, 0.58, 0, 0.86, 0.16, 1.22, paint);
  box(-1.52, 0.64, 0, 0.14, 0.055, 1.2, dark);
  // 灯：前大灯细条 + 贯穿式尾灯
  [-0.43, 0.43].forEach(function (z) {
    box(1.565, 0.49, z, 0.035, 0.055, 0.28, whiteLight, [0, 0, -0.12]);
  });
  box(-1.595, 0.61, 0, 0.035, 0.045, 1.16, redLight);
  box(-1.57, 0.61, 0.57, 0.05, 0.045, 0.12, redLight);
  box(-1.57, 0.61, -0.57, 0.05, 0.045, 0.12, redLight);
  // 后视镜
  box(0.36, 0.83, 0.64, 0.14, 0.07, 0.1, paint);
  box(0.36, 0.83, -0.64, 0.14, 0.07, 0.1, paint);

  // 车轮：黑胎 + 银轮毂 + 五辐
  const wheels = [];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.86, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc7d0dc, roughness: 0.3, metalness: 0.82 });
  [[1.0, 0.62], [1.0, -0.62], [-1.0, 0.62], [-1.0, -0.62]].forEach(function (w) {
    const wg = new THREE.Group();
    wg.position.set(w[0], 0.33, w[1]);
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 18), tireMat);
    tire.rotation.x = Math.PI / 2; tire.castShadow = true;
    spin.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.235, 14), rimMat);
    rim.rotation.x = Math.PI / 2;
    spin.add(rim);
    for (let s = 0; s < 5; s++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.055, 0.245), rimMat);
      sp.rotation.z = s * Math.PI / 5;
      spin.add(sp);
    }
    wg.add(spin);
    group.add(wg);
    wheels.push({ group: wg, spin: spin, z: w[1] });
  });
  // 轮拱阴影边（让车身看起来贴地）
  [[1.0, 0.7], [1.0, -0.7], [-1.0, 0.7], [-1.0, -0.7]].forEach(function (w) {
    box(w[0], 0.46, w[1], 0.82, 0.1, 0.06, dark);
  });
  return { group, body, wheels };
}

// ============================================================
// Kimi 的抗议牌：「国模完蛋了」（白底红字 + 木杆）
// ============================================================
export function createProtestSign() {
  const group = new THREE.Group();
  const cv = document.createElement("canvas");
  cv.width = 512; cv.height = 320;
  const g = cv.getContext("2d");
  g.fillStyle = "#fffdf6"; g.fillRect(0, 0, 512, 320);
  g.strokeStyle = "#c0392b"; g.lineWidth = 16; g.strokeRect(10, 10, 492, 300);
  g.fillStyle = "#c0392b";
  g.font = "900 104px 'Microsoft YaHei','PingFang SC',sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("国模完蛋了", 256, 148);
  g.fillStyle = "#e67e22";
  g.font = "900 34px 'Microsoft YaHei','PingFang SC',sans-serif";
  g.fillText("KIMI 举牌中", 256, 262);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xd8c9a8, roughness: 0.9 });
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.58, 0.06),
    [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, faceMat]
  );
  board.castShadow = true; board.receiveShadow = true;
  board.position.set(0, 1.34, 0.06);
  group.add(board);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 }));
  pole.castShadow = true;
  pole.position.set(0, 0.72, 0);
  group.add(pole);
  return { group, board };
}
