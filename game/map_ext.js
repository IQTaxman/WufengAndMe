// map_ext.js — 标题页：戈壁滩卷轴（向左滚动）+ 巨大的体素标题文字「狂扁小模型」
import * as THREE from "three";
import { makeTextPlane } from "./voxel_kit.js";

function makeBatch(boxes, material, castShadow, receiveShadow) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, boxes.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  boxes.forEach(function (b, i) {
    dummy.position.set(b[0], b[1], b[2]);
    dummy.rotation.set(0, 0, b[7] || 0);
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

// 用 Canvas 采样把一个字符串“像素化”成体素方块（深色衬底 + 亮黄正面）
function buildVoxelText(str, block, fontPx, cell) {
  const cv = document.createElement("canvas");
  const g = cv.getContext("2d");
  const font = '900 ' + fontPx + 'px "Microsoft YaHei","PingFang SC","SimHei",sans-serif';
  g.font = font;
  const tw = Math.ceil(g.measureText(str).width) + 24;
  cv.width = Math.ceil(tw / cell) * cell;
  cv.height = Math.ceil(fontPx * 1.34 / cell) * cell;
  g.font = font;
  g.textBaseline = "middle";
  g.textAlign = "center";
  g.fillStyle = "#000";
  g.fillText(str, cv.width / 2, cv.height * 0.52);
  const data = g.getImageData(0, 0, cv.width, cv.height).data;
  const cols = cv.width / cell, rows = cv.height / cell;
  const occ = [];
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      let sum = 0, n = 0;
      for (let py = 0; py < cell; py += 3) {
        for (let px = 0; px < cell; px += 3) {
          sum += data[((gy * cell + py) * cv.width + (gx * cell + px)) * 4 + 3];
          n++;
        }
      }
      if (sum / n > 62) {
        occ.push([gx, gy]);
        if (gx < minX) minX = gx; if (gx > maxX) maxX = gx;
        if (gy < minY) minY = gy; if (gy > maxY) maxY = gy;
      }
    }
  }
  const w = maxX - minX + 1, h = maxY - minY + 1;
  const group = new THREE.Group();
  const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
  const backMat = new THREE.MeshStandardMaterial({ color: 0x1b2340, roughness: 0.8, metalness: 0 });
  const frontMat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0 });
  const back = new THREE.InstancedMesh(cubeGeo, backMat, occ.length);
  const front = new THREE.InstancedMesh(cubeGeo, frontMat, occ.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const colors = ["#ffe24a", "#ffd83d", "#ffec6e", "#ffdf4c"];
  occ.forEach(function (p, i) {
    const x = (p[0] - minX - w / 2 + 0.5) * block;
    const y = (maxY - p[1] - h / 2 + 0.5) * block;
    dummy.position.set(x, y, -0.07);
    dummy.scale.set(block * 1.2, block * 1.2, 0.16);
    dummy.updateMatrix();
    back.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, y, 0.02);
    dummy.scale.set(block, block, 0.17);
    dummy.updateMatrix();
    front.setMatrixAt(i, dummy.matrix);
    const ci = ((p[0] * 3 + p[1] * 5) % colors.length + colors.length) % colors.length;
    front.setColorAt(i, col.set(colors[ci]));
  });
  back.instanceMatrix.needsUpdate = true;
  front.instanceMatrix.needsUpdate = true;
  if (front.instanceColor) front.instanceColor.needsUpdate = true;
  group.add(back);
  group.add(front);
  group.userData = { w: w * block, h: h * block };
  return group;
}

const L = 9; // 每段戈壁卷轴长度（米）

// 单段戈壁（本地坐标 x: 0..9，z: -7..3.5）：沙地 + 沥青路 + 台地/石块/灌木/云
function buildGobiChunk(variant) {
  const grp = new THREE.Group();
  const B = [], NC = [];
  function put(x, y, z, sx, sy, sz, c, rz) { B.push([x, y, z, sx, sy, sz, c, rz || 0]); }

  // 沙色垫层
  put(L / 2, -0.246, -1.75, L + 0.02, 0.5, 11.2, 0xf3dcab);
  const sandCols = [0xf3dcab, 0xefd5a0, 0xf7e3b7, 0xead09a, 0xf1d9a4];
  for (let ix = 0; ix < 18; ix++) {
    for (let iz = -14; iz <= 7; iz++) {
      const c = sandCols[((ix * 61 + iz * 149 + variant * 97 + 400) % 5 + 5) % 5];
      put(ix * 0.5 + 0.25, 0.015, iz * 0.5, 0.49, 0.03, 0.49, c);
    }
  }
  // 同一条沥青路（与公园门口衔接）
  const roadCols = [0x6d7b8d, 0x758396, 0x677587, 0x71808f];
  for (let ix = 0; ix < 18; ix++) {
    [-0.5, 0, 0.5, 1.0].forEach(function (z, j) {
      const c = roadCols[((ix * 37 + j * 17 + variant * 53 + 900) % 4 + 4) % 4];
      put(ix * 0.5 + 0.25, 0.042, z, 0.49, 0.05, 0.49, c);
    });
    // 奶白路沿
    put(ix * 0.5 + 0.25, 0.07, 1.34, 0.48, 0.085, 0.15, ix % 2 ? 0xfff3d9 : 0xf6e8ca);
  }

  // 台地
  const R1 = 0xe8b48c, R2 = 0xd99a7c, R3 = 0xc9856d, R4 = 0xf3cba6;
  function mesa(x, z, w, d, h) {
    put(x, h * 0.28, z, w, h * 0.56, d, R3);
    put(x, h * 0.62, z, w * 1.06, h * 0.34, d * 1.06, R2);
    put(x, h * 0.88, z, w * 0.82, h * 0.26, d * 0.82, R1);
    put(x + w * 0.28, h * 0.99, z, w * 0.34, h * 0.16, d * 0.6, R4);
  }
  function rock(x, z, s, c1, c2) {
    put(x, 0.16 * s, z, 0.36 * s, 0.3 * s, 0.32 * s, c1 || 0xc9a07a);
    put(x - 0.14 * s, 0.09 * s, z + 0.05 * s, 0.24 * s, 0.18 * s, 0.22 * s, c2 || 0xb98b67);
    put(x + 0.15 * s, 0.11 * s, z - 0.04 * s, 0.22 * s, 0.2 * s, 0.2 * s, c1 || 0xc9a07a);
  }
  function shrub(x, z, s) {
    put(x, 0.07 * s, z, 0.14 * s, 0.14 * s, 0.14 * s, 0x9a8a55);
    put(x - 0.1 * s, 0.12 * s, z, 0.1 * s, 0.16 * s, 0.1 * s, 0xb8a06a);
    put(x + 0.1 * s, 0.14 * s, z + 0.02 * s, 0.1 * s, 0.2 * s, 0.1 * s, 0xc9b37d);
    put(x + 0.02 * s, 0.2 * s, z - 0.04 * s, 0.08 * s, 0.16 * s, 0.08 * s, 0xb8a06a);
  }
  function cloud(x, y, z, s) {
    NC.push([x, y, z, 0.86 * s, 0.34 * s, 0.48 * s, 0xffffff]);
    NC.push([x - 0.4 * s, y - 0.07 * s, z, 0.46 * s, 0.26 * s, 0.42 * s, 0xffffff]);
    NC.push([x + 0.42 * s, y - 0.05 * s, z, 0.52 * s, 0.28 * s, 0.44 * s, 0xffffff]);
    NC.push([x + 0.04 * s, y + 0.2 * s, z, 0.46 * s, 0.24 * s, 0.4 * s, 0xf6fbff]);
  }

  if (variant === 0) {
    mesa(2.4, -5.7, 3.0, 2.0, 1.85);
    mesa(7.0, -6.4, 2.1, 1.6, 1.05);
    cloud(2.9, 3.05, -6.2, 1.0);
    rock(7.5, 1.95, 1.05);
    shrub(1.25, 2.15, 1.05);
    // 路牌：儿童公园 → 9km
    put(7.85, 0.68, -0.12, 0.08, 1.36, 0.08, 0xb5793f);
    put(7.85, 1.36, -0.1, 0.08, 0.08, 0.2, 0xa86c35);
    const sign = makeTextPlane("", 0.9, 0.38, {
      cw: 512, ch: 216, bg: "#fff3d6", border: "#b5793f", borderW: 12,
      lines: [
        { t: "儿童公园 →", size: 72, color: "#1f4fa8" },
        { t: "9 km · 前方直行", size: 36, color: "#4a4a4a" }
      ]
    });
    sign.position.set(7.85, 1.42, -0.14);
    sign.rotation.y = -0.12;
    grp.add(sign);
  } else if (variant === 1) {
    mesa(6.4, -5.9, 3.1, 2.0, 2.05);
    mesa(1.5, -6.5, 2.0, 1.5, 0.95);
    cloud(6.0, 2.95, -6.1, 0.9);
    cloud(1.0, 3.1, -6.6, 0.72);
    rock(1.0, 1.85, 0.95, 0xd9b48e, 0xc39a76);
    shrub(7.1, 2.05, 1.0);
  } else {
    mesa(0.95, -5.9, 2.0, 1.6, 1.5);
    mesa(4.3, -6.55, 2.7, 1.7, 1.25);
    cloud(3.3, 3.18, -6.4, 0.95);
    rock(4.2, 2.0, 0.9);
    rock(7.9, 1.9, 0.7, 0xb98b67, 0xa87c5b);
    shrub(2.7, 2.15, 0.95);
    shrub(6.2, -1.9, 0.9);
  }
  // 沙地碎石
  for (let i = 0; i < 5; i++) {
    const px = 0.8 + ((i * 97 + variant * 31) % 72) / 10;
    const pz = i % 2 ? -1.7 - ((i * 53) % 18) / 10 : 1.75 + ((i * 41) % 10) / 10;
    const sz = 0.05 + (i % 3) * 0.024;
    put(px, 0.03 + sz * 0.5, pz, sz, sz, sz, i % 2 ? 0xd8b981 : 0xc7a272, i * 0.4);
  }

  const mat = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 });
  grp.add(makeBatch(B, mat, true, true));
  grp.add(makeBatch(NC, new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), false, false));
  return grp;
}

export function buildMapExt(scene, opts) {
  opts = opts || {};
  const camX = opts.camX !== undefined ? opts.camX : -7.15;
  const titleY = opts.titleY !== undefined ? opts.titleY : 2.98;
  const titleZ = opts.titleZ !== undefined ? opts.titleZ : -3.6;

  // ---------- 戈壁卷轴（3 段不同拼块循环向左滚动）----------
  const gobiRoot = new THREE.Group();
  scene.add(gobiRoot);
  const copies = [];
  for (let i = 0; i < 3; i++) {
    const c = buildGobiChunk(i);
    c.position.x = camX - 8 + i * L;
    gobiRoot.add(c);
    copies.push(c);
  }
  gobiRoot.visible = false;

  // 转场裁剪平面：戈壁在公园左侧被切开，避免和滑入的公园重叠；constant 为世界 x 上限
  const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e6);
  gobiRoot.traverse(function (o) {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach(function (m) {
      m.clippingPlanes = [clipPlane];
      m.clipShadows = true;
    });
  });

  // ---------- 巨大的体素标题文字「狂扁小模型」----------
  const titleGroup = new THREE.Group();
  const vt = buildVoxelText("狂扁小模型", 0.078, 176, 13);
  titleGroup.add(vt);
  titleGroup.position.set(camX, titleY, titleZ);
  scene.add(titleGroup);
  const starGroup = new THREE.Group();
  const starMat = new THREE.MeshStandardMaterial({ color: 0xfff7d0, roughness: 0.6 });
  const starGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
  [[-3.5, 0.55, 0.2], [3.45, 0.5, 0.2], [3.2, -0.5, 0.2], [-3.15, -0.55, 0.2]].forEach(function (p, i) {
    const m = new THREE.Mesh(starGeo, starMat);
    m.position.set(p[0], p[1], p[2]);
    m.rotation.z = i * 0.4;
    starGroup.add(m);
  });
  titleGroup.add(starGroup);

  return {
    titleGroup: titleGroup,
    gobiRoot: gobiRoot,
    titleWidth: vt.userData.w,
    setTitleVisible: function (v) { titleGroup.visible = v; },
    setGobiVisible: function (v) { gobiRoot.visible = v; },
    // 设置戈壁只保留 x <= clipX 的部分；传 null 取消裁剪
    setGobiClipX: function (x) { clipPlane.constant = x == null ? 1e6 : x; },
    // 标题页每帧调用：卷轴整体向左滚动 + 标题漂浮
    updateTitle: function (t, dt, speed) {
      const dx = (speed || 2.4) * dt;
      copies.forEach(function (c) {
        c.position.x -= dx;
        if (c.position.x < camX - 8 - L) c.position.x += 3 * L;
      });
      if (titleGroup.visible) {
        titleGroup.position.y = titleY + Math.sin(t * 1.6) * 0.045;
        starGroup.rotation.z = Math.sin(t * 1.2) * 0.12;
      }
    }
  };
}
