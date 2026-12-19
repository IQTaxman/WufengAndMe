// scene1_1b.js — 场景 1B / 2A 入口：红白栏杆横跨可行走带（不立关卡招牌），解锁后栏杆沉入地面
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

export function buildGate1B(parent, opts) {
  opts = opts || {};
  const OX = opts.x || 0, OZ = opts.z || 0;
  const ZA = opts.zMin != null ? opts.zMin : -1.6;
  const ZB = opts.zMax != null ? opts.zMax : 1.26;
  const grp = new THREE.Group();
  grp.position.set(OX, 0, OZ);
  parent.add(grp);

  const WOOD = 0xc79a6b, WOOD_D = 0xb5793f, WOOD_L = 0xd9b07f;
  const B = [];
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }

  // 栏杆两侧短柱
  put(0, 0.4, ZA, 0.2, 0.8, 0.2, WOOD_D);
  put(0, 0.84, ZA, 0.28, 0.1, 0.28, WOOD_L);
  put(0, 0.4, ZB, 0.2, 0.8, 0.2, WOOD_D);
  put(0, 0.84, ZB, 0.28, 0.1, 0.28, WOOD_L);
  grp.add(makeBatch(B, new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), true, true));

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
    },
    reset: function () {
      unlocked = false; openK = 0;
      barrier.visible = true; barrier.position.y = 0;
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
