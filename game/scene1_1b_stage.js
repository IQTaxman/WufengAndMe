// scene1_1b_stage.js — 场景 1B 布景：公园深处（草坪/小路延伸、木栅栏、游乐滑梯、长椅、垃圾桶）
// 以及过场用的轮椅子（Ernie 坐上面被 Gemini 揍飞）
import * as THREE from "three";

function makeBatch(boxes, material, castShadow, receiveShadow) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, boxes.length);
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

export function buildPark1B(parent) {
  const B = [];
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }

  // 草坪延伸（衔接 world.js 里 ix≤14 的草皮）
  const turfCols = [0xb4e9c8, 0xaee5c2, 0xa9e0bc, 0xb0e7c5, 0xa6dcb9];
  for (let ix = 15; ix <= 28; ix++) {
    for (let iz = -16; iz <= 11; iz++) {
      const c = turfCols[((ix * 73 + iz * 131 + 700) % 5 + 5) % 5];
      put(ix * 0.5, 0.015, iz * 0.5 - 0.08, 0.49, 0.03, 0.49, c);
    }
  }

  // 沙色小路延伸（从 1B 入口一直通到 2A 入口）
  for (let x = 5.85; x <= 13.51; x += 0.45) {
    const k = Math.round((x - 5.85) / 0.45);
    put(x, 0.04, 0.18, 0.43, 0.08, 2.08, k % 2 ? 0xffe2b6 : 0xffe9c4);
  }

  // 木栅栏（背景，参考构图里的木板墙）
  const FZ = -1.76;
  let fi = 0;
  for (let x = 5.35; x <= 14.0; x += 0.235) {
    const c = fi++ % 3 === 0 ? 0xb5815a : fi % 3 === 0 ? 0xa8734e : 0xbe8b63;
    put(x, 0.54, FZ, 0.2, 1.08, 0.07, c);
  }
  put(9.7, 0.24, FZ - 0.01, 8.7, 0.07, 0.05, 0x8f5f3f);
  put(9.7, 0.84, FZ - 0.01, 8.7, 0.07, 0.05, 0x8f5f3f);
  put(9.7, 1.1, FZ, 8.7, 0.07, 0.1, 0x9b6947);

  // 游乐滑梯（1B 左侧，黄蓝配色）
  const SLX = 6.52, SLZ = -1.36;
  put(SLX, 0.66, SLZ, 0.62, 0.08, 0.52, 0xffd34d);                 // 平台
  put(SLX - 0.27, 0.34, SLZ - 0.22, 0.09, 0.68, 0.09, 0x4d8fe8);   // 立柱
  put(SLX - 0.27, 0.34, SLZ + 0.22, 0.09, 0.68, 0.09, 0x4d8fe8);
  put(SLX + 0.27, 0.34, SLZ - 0.22, 0.09, 0.68, 0.09, 0x4d8fe8);
  put(SLX + 0.27, 0.34, SLZ + 0.22, 0.09, 0.68, 0.09, 0x4d8fe8);
  put(SLX, 1.32, SLZ, 0.74, 0.08, 0.62, 0xffc93c);                 // 顶棚
  put(SLX, 1.42, SLZ, 0.56, 0.12, 0.44, 0xff8f6b);
  put(SLX - 0.22, 1.04, SLZ - 0.23, 0.07, 0.48, 0.07, 0x3d7ed6);
  put(SLX - 0.22, 1.04, SLZ + 0.23, 0.07, 0.48, 0.07, 0x3d7ed6);
  put(SLX + 0.22, 1.04, SLZ - 0.23, 0.07, 0.48, 0.07, 0x3d7ed6);
  put(SLX + 0.22, 1.04, SLZ + 0.23, 0.07, 0.48, 0.07, 0x3d7ed6);
  // 台阶
  for (let i = 0; i < 4; i++) {
    put(SLX - 0.45, 0.12 + i * 0.15, SLZ, 0.16, 0.07, 0.34, i % 2 ? 0xffe07a : 0xffd34d);
  }
  // 滑道（从平台向 +X 下方滑）
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    put(SLX + 0.4 + i * 0.17, 0.61 - t * 0.44, SLZ, 0.2, 0.07, 0.44, i % 2 ? 0xffd34d : 0xffc93c);
    put(SLX + 0.4 + i * 0.17, 0.66 - t * 0.44, SLZ - 0.22, 0.2, 0.14, 0.05, 0x4d8fe8);
    put(SLX + 0.4 + i * 0.17, 0.66 - t * 0.44, SLZ + 0.22, 0.2, 0.14, 0.05, 0x4d8fe8);
  }
  put(SLX + 1.42, 0.1, SLZ, 0.2, 0.18, 0.44, 0xffc93c);

  // 长椅（GLM 后面）
  const BX = 10.85, BZ = -1.30;
  put(BX, 0.28, BZ, 0.94, 0.07, 0.3, 0xe8c49a);
  put(BX, 0.49, BZ - 0.14, 0.94, 0.26, 0.06, 0xefcfab);
  put(BX - 0.38, 0.14, BZ, 0.07, 0.28, 0.26, 0xb98d64);
  put(BX + 0.38, 0.14, BZ, 0.07, 0.28, 0.26, 0xb98d64);

  // 垃圾桶（前景草地右侧，靠近镜头形成层次）
  const TX = 12.55, TZ = 3.3;
  put(TX, 0.26, TZ, 0.36, 0.48, 0.36, 0x4fae86);
  put(TX, 0.13, TZ, 0.33, 0.06, 0.33, 0x3f9874);
  put(TX, 0.53, TZ, 0.41, 0.08, 0.41, 0x6fc59f);
  put(TX, 0.44, TZ + 0.185, 0.2, 0.2, 0.02, 0xf4fff8);
  put(TX - 0.04, 0.44, TZ + 0.2, 0.08, 0.06, 0.02, 0x4fae86);
  put(TX + 0.05, 0.47, TZ + 0.2, 0.06, 0.07, 0.02, 0x4fae86);

  // 灌木与小花
  function bush(x, z, s) {
    put(x, 0.13 * s, z, 0.28 * s, 0.26 * s, 0.26 * s, 0x8fd9ac);
    put(x - 0.2 * s, 0.09 * s, z + 0.02 * s, 0.22 * s, 0.18 * s, 0.22 * s, 0x84d2a4);
    put(x + 0.2 * s, 0.09 * s, z - 0.02 * s, 0.22 * s, 0.18 * s, 0.22 * s, 0x9fe2b8);
  }
  bush(8.6, -1.48, 1.0);
  bush(12.9, -1.42, 1.1);
  bush(11.7, 3.22, 0.9);
  const petals = [0xffb7d0, 0xffe28a, 0xa9dcff, 0xf0c8ff, 0xffffff];
  function flower(x, z, c) {
    put(x, 0.08, z, 0.028, 0.11, 0.028, 0x7fcf9c);
    put(x, 0.16, z, 0.032, 0.03, 0.032, 0xffd75e);
    put(x + 0.045, 0.16, z, 0.042, 0.03, 0.042, c);
    put(x - 0.045, 0.16, z, 0.042, 0.03, 0.042, c);
  }
  [[5.9, 1.38], [7.3, 1.34], [8.2, 1.42], [10.8, 1.36], [12.4, 1.32], [11.2, -1.34], [7.8, -1.44], [12.2, -1.35]].forEach(function (f, i) {
    flower(f[0], f[1], petals[i % petals.length]);
  });

  parent.add(makeBatch(B, new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), true, true));
}

// 体素轮椅：Ernie 坐在上面，整体可被击飞旋转
export function createWheelchair() {
  const group = new THREE.Group();
  const B = [];
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }
  const FRAME = 0xd5dde8, FRAME_D = 0x8e9bb0, SEAT = 0xef5a5a, SEAT_D = 0xc94343, TIRE = 0x2b2f3a;

  // 座椅（面向 -X，靠背在 +X）
  put(0.02, 0.3, 0, 0.34, 0.07, 0.4, SEAT);
  put(0.02, 0.27, 0, 0.31, 0.05, 0.36, SEAT_D);
  put(0.22, 0.52, 0, 0.07, 0.42, 0.4, SEAT);
  put(0.25, 0.52, 0, 0.03, 0.36, 0.32, SEAT_D);
  // 扶手
  put(0.02, 0.48, -0.22, 0.32, 0.05, 0.05, FRAME_D);
  put(0.02, 0.48, 0.22, 0.32, 0.05, 0.05, FRAME_D);
  // 把手
  put(0.3, 0.76, -0.19, 0.05, 0.05, 0.14, FRAME_D);
  put(0.3, 0.76, 0.19, 0.05, 0.05, 0.14, FRAME_D);
  // 车架立柱 / 脚踏
  put(-0.16, 0.18, -0.19, 0.05, 0.36, 0.05, FRAME);
  put(-0.16, 0.18, 0.19, 0.05, 0.36, 0.05, FRAME);
  put(-0.24, 0.1, 0, 0.16, 0.05, 0.16, FRAME_D);
  put(-0.32, 0.13, -0.11, 0.13, 0.04, 0.14, FRAME_D);
  put(-0.32, 0.13, 0.11, 0.13, 0.04, 0.14, FRAME_D);
  // 大轮（体素环，中心 x=0.06, y=0.27, 半径 0.26）
  const WCX = 0.06, WCY = 0.27, R = 0.26;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const wx = WCX + Math.cos(a) * R, wy = WCY + Math.sin(a) * R;
    [-0.235, 0.235].forEach(function (wz) {
      put(wx, wy, wz, 0.07, 0.07, 0.04, TIRE);
    });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    put(WCX + Math.cos(a) * 0.16, WCY + Math.sin(a) * 0.16, 0, 0.025, 0.025, 0.46, FRAME_D);
  }
  put(WCX, WCY, 0, 0.07, 0.07, 0.5, FRAME);
  // 小前轮
  put(-0.28, 0.07, -0.2, 0.12, 0.1, 0.05, TIRE);
  put(-0.28, 0.07, 0.2, 0.12, 0.1, 0.05, TIRE);
  put(-0.28, 0.07, -0.2, 0.05, 0.05, 0.07, FRAME);
  put(-0.28, 0.07, 0.2, 0.05, 0.05, 0.07, FRAME);

  const mesh = makeBatch(B, new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }), true, true);
  group.add(mesh);
  return { group: group };
}
