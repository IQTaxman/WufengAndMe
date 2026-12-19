// scene1_1b.js — 场景 1B 入口：小路尽头的木牌 + 红白栏杆，打倒鹈鹕骑士后栏杆降下、允许进入
// 布局：牌子和门柱在远侧（不挡镜头），栏杆横跨可行走带；解锁后栏杆沉入地面
import * as THREE from "three";
import { makeTextPlane } from "./voxel_kit.js";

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

export function buildGate1B(parent, opts) {
  opts = opts || {};
  const OX = opts.x || 0, OZ = opts.z || 0;
  const ZA = opts.zMin != null ? opts.zMin : -1.6;
  const ZB = opts.zMax != null ? opts.zMax : 1.26;
  const TX = Object.assign({
    title: "1B 入口",
    sub: "儿童公园 · 下一幕",
    locked: "锁住了 · 先打倒鹈鹕骑士",
    open: "入口已开放 · 继续向右 →"
  }, opts.texts || {});
  const grp = new THREE.Group();
  grp.position.set(OX, 0, OZ);
  parent.add(grp);

  const WOOD = 0xc79a6b, WOOD_D = 0xb5793f, WOOD_L = 0xd9b07f;
  const B = [];
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }

  // 栏杆两侧短柱（远侧柱藏在木牌后面，避免挡住状态牌；近侧柱在走道前沿）
  put(0, 0.4, ZA, 0.2, 0.8, 0.2, WOOD_D);
  put(0, 0.84, ZA, 0.28, 0.1, 0.28, WOOD_L);
  put(0, 0.4, ZB, 0.2, 0.8, 0.2, WOOD_D);
  put(0, 0.84, ZB, 0.28, 0.1, 0.28, WOOD_L);

  // 远侧木牌（面向镜头）：两根立柱 + 牌板背板
  // 整体压低 0.30m，让「1B 入口」主标题落在顶部 Boss 血条下方，不被 HUD 挡住
  const SZ = -1.42, SY = 0.30;
  put(-0.5, 0.8 - SY, SZ, 0.08, 1.6, 0.08, WOOD);
  put(0.5, 0.8 - SY, SZ, 0.08, 1.6, 0.08, WOOD);
  put(-0.5, 1.63 - SY, SZ, 0.13, 0.08, 0.13, WOOD_D);
  put(0.5, 1.63 - SY, SZ, 0.13, 0.08, 0.13, WOOD_D);
  put(0, 1.32 - SY, SZ - 0.04, 1.18, 0.64, 0.06, WOOD_D);
  // 小灯
  put(-0.5, 1.5 - SY, SZ + 0.06, 0.1, 0.14, 0.06, 0xff8f7a);
  put(0.5, 1.5 - SY, SZ + 0.06, 0.1, 0.14, 0.06, 0xff8f7a);
  // 牌板下沿的小横杆
  put(0, 0.98 - SY, SZ, 1.12, 0.06, 0.06, WOOD_L);

  grp.add(makeBatch(B, new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), true, true));

  // 门牌「1B 入口」
  const sign = makeTextPlane("", 1.08, 0.54, {
    cw: 640, ch: 320, bg: "#fff3d6", border: "#b5793f", borderW: 14,
    lines: [
      { t: TX.title, size: 96, color: "#1f4fa8", stroke: "#ffffff", strokeW: 10 },
      { t: TX.sub, size: 38, color: "#4a4a4a" }
    ]
  });
  sign.position.set(0, 1.34 - SY, SZ + 0.035);
  grp.add(sign);

  // 状态牌抬高到栏杆最高点之上，避免被红白横杆挡住字；字号收进 640 画布内
  const STATE_Y = 0.99 - SY + 0.05;
  const lockedSign = makeTextPlane("", 0.92, 0.2, {
    cw: 640, ch: 140, bg: "#ffe9e6", border: "#c0392b", borderW: 12,
    lines: [{ t: TX.locked, size: 48, color: "#c0392b" }]
  });
  lockedSign.position.set(0, STATE_Y, SZ + 0.045);
  grp.add(lockedSign);
  const openSign = makeTextPlane("", 0.92, 0.2, {
    cw: 640, ch: 140, bg: "#e6fbea", border: "#2f9e5b", borderW: 12,
    lines: [{ t: TX.open, size: 48, color: "#1f7a45" }]
  });
  openSign.position.set(0, STATE_Y, SZ + 0.045);
  openSign.visible = false;
  grp.add(openSign);

  // 栏杆（横跨可行走带；解锁后向下沉入地面）
  const barrier = new THREE.Group();
  grp.add(barrier);
  const RB = [];
  function bar(x, y, z, sx, sy, sz, c) { RB.push([x, y, z, sx, sy, sz, c]); }
  const RED_C = 0xef5350, CREAM = 0xfff6e2, DARK_C = 0x3d2f28;
  // 上下两道横杆：红白相间（横跨整条可行走纵深，一直到近侧柱）
  const railZ0 = ZA + 0.08, railZ1 = ZB - 0.08;
  const railN = Math.max(4, Math.ceil((railZ1 - railZ0) / 0.3));
  const railStep = (railZ1 - railZ0) / railN;
  [0.28, 0.64].forEach(function (y) {
    for (let i = 0; i < railN; i++) {
      bar(0, y, railZ0 + (i + 0.5) * railStep, 0.13, 0.14, railStep + 0.02, i % 2 ? CREAM : RED_C);
    }
  });
  // 竖栅栏
  for (let i = 0; i < railN; i++) {
    bar(0, 0.44, railZ0 + (i + 0.5) * railStep, 0.09, 0.62, 0.09, i % 2 ? CREAM : 0xffe9c8);
  }
  // 中间小锁牌
  bar(0.1, 0.46, 0, 0.07, 0.26, 0.26, 0xffd83d);
  bar(0.14, 0.56, 0, 0.05, 0.09, 0.14, DARK_C);
  barrier.add(makeBatch(RB, new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }), true, true));

  let unlocked = false, openK = 0;

  return {
    group: grp,
    barrier: barrier,
    setUnlocked: function (v) {
      unlocked = !!v;
      lockedSign.visible = !unlocked;
      openSign.visible = unlocked;
    },
    reset: function () {
      unlocked = false; openK = 0;
      barrier.visible = true; barrier.position.y = 0;
      lockedSign.visible = true; openSign.visible = false;
    },
    update: function (t, dt, isUnlocked) {
      if (isUnlocked != null) unlocked = !!isUnlocked;
      const target = unlocked ? 1 : 0;
      openK += (target - openK) * Math.min(1, dt * 5.2);
      if (openK < 0.001) openK = 0;
      if (openK > 0.998 && target === 1) openK = 1;
      const e = openK * openK * (3 - 2 * openK);
      barrier.position.y = -e * 0.98;
      barrier.visible = e < 0.985;
    }
  };
}
