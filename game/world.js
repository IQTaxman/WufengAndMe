// 样张 C 场景（体素公园 2.0）：全部按米制（1 世界单位 = 1 米）
// 体素小人每格 0.0686 米、DeepSeek 约 1.37 米高；相机距约 5.7 米，可视约 5.8m × 3.3m
// 氛围借用低模样张：渐变天空、雾、柔和光斑、低饱和粉彩；场景物件全部是方块
import * as THREE from "three";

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

export function createWorld(mount) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  mount.insertBefore(renderer.domElement, mount.firstChild);

  const scene = new THREE.Scene();

  // 渐变天空 + 雾（借低模样张的柔和氛围）
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 16; skyCanvas.height = 256;
  const sg = skyCanvas.getContext("2d");
  const grad = sg.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#a9e2ff"); grad.addColorStop(0.55, "#dff5ff"); grad.addColorStop(1, "#fff6e6");
  sg.fillStyle = grad; sg.fillRect(0, 0, 16, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;
  scene.fog = new THREE.Fog(0xe6f6ff, 10, 22);

  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 60);
  camera.position.set(0, 1.81, 5.68);
  camera.lookAt(0, 0.98, 0);

  // 灯光：暖色主光（跟随镜头、高分辨率软阴影）+ 冷色轮廓光 + 天空/地面半球补光
  scene.add(new THREE.HemisphereLight(0xfff8ea, 0x86c9b5, 0.92));
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.55);
  sun.position.set(2.2, 4.8, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12;
  sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 26;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3.5;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0x8fd0ff, 1.0);
  rim.position.set(-2.8, 2.4, -2.4);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe6c9, 0.42);
  fill.position.set(-1.4, 1.6, 3.4);
  scene.add(fill);
  let lightFocusX = -999, lightFocusZ = -999;
  function setFocus(x, z) {
    x = Math.round(x * 4) / 4; z = Math.round((z || 0) * 4) / 4;
    if (x === lightFocusX && z === lightFocusZ) return;
    lightFocusX = x; lightFocusZ = z;
    sun.target.position.set(x, 0, z);
    sun.position.set(x + 2.2, 4.8, z + 3.4);
    sun.target.updateMatrixWorld();
  }
  setFocus(0, 0);

  // 接触阴影（贴地软黑椭圆，给浮空的 Hydrogen / 跳跃中的单位也标出脚下格子）
  const blobCv = document.createElement("canvas");
  blobCv.width = 128; blobCv.height = 128;
  const bg = blobCv.getContext("2d");
  const grd = bg.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, "rgba(18,26,38,0.82)");
  grd.addColorStop(0.55, "rgba(18,26,38,0.42)");
  grd.addColorStop(1, "rgba(18,26,38,0)");
  bg.fillStyle = grd; bg.fillRect(0, 0, 128, 128);
  const blobTex = new THREE.CanvasTexture(blobCv);
  const blobGeo = new THREE.PlaneGeometry(1, 1);
  function makeBlobShadow() {
    const mat = new THREE.MeshBasicMaterial({
      map: blobTex, transparent: true, opacity: 0.85, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    const m = new THREE.Mesh(blobGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 2;
    m.visible = false;
    scene.add(m);
    return m;
  }

  // ---------- 体素场景（静态方块全部收进一个 InstancedMesh） ----------
  // 公园区静态布景总组（标题页戈壁卷轴时先隐藏）
  const parkGroup = new THREE.Group();
  scene.add(parkGroup);
  const B = []; // [x, y, z, sx, sy, sz, color]
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }

  // 草坪底座（好让远处地平线不露馅）
  const turfMat = new THREE.MeshStandardMaterial({ color: 0xa9e3bf, roughness: 0.92, metalness: 0 });
  // 整张地图的地基底座：戈壁（左）→ 公园门口（中）→ 儿童公园（右）连成一片
  const base = new THREE.Mesh(new THREE.BoxGeometry(50, 0.56, 22), turfMat);
  base.position.set(-7, -0.28, -4.6);
  base.receiveShadow = true;
  parkGroup.add(base);

  // 体素草皮：0.5 米一格、微弱明暗变化（向后延伸到远景、向前延伸到前景草地）
  const turfCols = [0xb4e9c8, 0xaee5c2, 0xa9e0bc, 0xb0e7c5, 0xa6dcb9];
  for (let ix = -6; ix <= 14; ix++) {
    for (let iz = -16; iz <= 11; iz++) {
      const c = turfCols[((ix * 73 + iz * 131 + 700) % 5 + 5) % 5];
      put(ix * 0.5, 0.015, iz * 0.5 - 0.08, 0.49, 0.03, 0.49, c);
    }
  }
  // 沙色小路：0.45 米一格（加宽到 2 米可行走带，一直通到 1B 入口，可上下走位）
  for (let ix = -7; ix <= 12; ix++) {
    put(ix * 0.45, 0.04, 0.18, 0.43, 0.08, 2.08, ix % 2 ? 0xffe2b6 : 0xffe9c4);
  }
  // 水洼（小块蓝色方块拼成）
  [[-0.26, -0.12], [0, -0.12], [0.26, -0.12], [-0.26, 0.12], [0, 0.12], [0.26, 0.12]].forEach(function (o, i) {
    put(-1.75 + o[0], 0.017, 1.08 + o[1], 0.24, 0.022, 0.22, i % 2 ? 0xd0f1ff : 0xbfeaff);
  });
  put(-1.82, 0.03, 1.04, 0.08, 0.012, 0.08, 0xffffff);

  // 体素树：树干 3 格 + 树冠三层
  const canopyDark = [0x84d2a4, 0x8ad7aa, 0x7fce9f];
  function tree(x, z, s) {
    const t = 0.22 * s;
    put(x, t * 0.5, z, t, t, t, 0xc79a6b);
    put(x, t * 1.5, z, t, t, t, 0xbd8f60);
    put(x, t * 2.5, z, t, t, t, 0xc79a6b);
    const c = 0.3 * s;
    const y1 = 0.86 * s;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        put(x + dx * c, y1, z + dz * c, c * 1.01, c * 1.01, c * 1.01, canopyDark[(dx + dz + 5) % 3]);
      }
    }
    const y2 = 1.13 * s;
    for (let dx = -0.5; dx <= 0.5; dx++) {
      for (let dz = -0.5; dz <= 0.5; dz++) {
        put(x + dx * c, y2, z + dz * c, c * 1.01, c * 1.01, c * 1.01, 0x93dcb0);
      }
    }
    put(x, y2 + c * 0.92, z, c * 0.88, c * 0.88, c * 0.88, 0xa9e8c1);
  }
  tree(-2.55, -1.85, 1.12);
  tree(-1.45, -2.35, 0.92);
  tree(0.15, -2.45, 1.05);
  tree(1.75, -2.3, 0.9);
  tree(2.7, -1.75, 1.12);
  tree(-3.35, -1.5, 0.82);

  // 灌木
  function bush(x, z, s) {
    put(x, 0.12 * s, z, 0.24 * s, 0.24 * s, 0.24 * s, 0x8fd9ac);
    put(x - 0.17 * s, 0.085 * s, z + 0.02 * s, 0.2 * s, 0.17 * s, 0.2 * s, 0x84d2a4);
    put(x + 0.17 * s, 0.085 * s, z - 0.02 * s, 0.2 * s, 0.17 * s, 0.2 * s, 0x9fe2b8);
    put(x + 0.02 * s, 0.27 * s, z + 0.02 * s, 0.18 * s, 0.16 * s, 0.18 * s, 0x93dcb0);
  }
  bush(-2.15, -1.9, 1.05);
  bush(0.8, -1.92, 0.95);
  bush(2.35, -1.85, 1.0);
  bush(-2.25, 3.25, 0.9);

  // 石头
  function rock(x, z, s) {
    put(x, 0.08 * s, z, 0.16 * s, 0.16 * s, 0.16 * s, 0xcdd6e6);
    put(x + 0.12 * s, 0.06 * s, z + 0.02 * s, 0.12 * s, 0.12 * s, 0.12 * s, 0xbcc8de);
    put(x - 0.1 * s, 0.05 * s, z - 0.03 * s, 0.1 * s, 0.1 * s, 0.1 * s, 0xd8e0ee);
  }
  rock(1.75, 1.05, 1.0);
  rock(-0.45, -0.75, 0.9);
  rock(-2.85, 0.35, 0.85);

  // 小花
  const petalCols = [0xffb7d0, 0xffe28a, 0xa9dcff, 0xf0c8ff, 0xffffff];
  function flower(x, z, c) {
    put(x, 0.085, z, 0.028, 0.11, 0.028, 0x7fcf9c);
    put(x + 0.04, 0.07, z, 0.04, 0.032, 0.04, 0x86d8a4);
    put(x, 0.165, z, 0.032, 0.03, 0.032, 0xffd75e);
    [[0.045, 0], [-0.045, 0], [0, 0.045], [0, -0.045]].forEach(function (o) {
      put(x + o[0], 0.165, z + o[1], 0.042, 0.03, 0.042, c);
    });
  }
  [[-2.8, 0.85], [-1.1, 1.35], [-0.35, 0.75], [0.55, 1.28], [1.3, 0.8], [2.55, 0.95], [-2.5, -0.55], [-0.9, -1.35], [1.35, -1.5], [2.9, -0.6], [-1.55, -0.6], [0.2, -0.95]].forEach(function (f, i) {
    flower(f[0], f[1], petalCols[i % petalCols.length]);
  });

  // 白色木栅栏（z = -1.55，在树和小人之间）
  for (let i = 0; i <= 20; i++) {
    put(-3.0 + i * 0.3, 0.22, -1.55, 0.06, 0.44, 0.06, 0xfff4e2);
  }
  put(0, 0.16, -1.55, 6.08, 0.05, 0.035, 0xf6ead6);
  put(0, 0.33, -1.55, 6.08, 0.05, 0.035, 0xf6ead6);

  // 路灯（灯头单独发光）
  const glowBulbs = [];
  function lamp(x, z) {
    put(x, 0.025, z, 0.16, 0.05, 0.16, 0x4b5a7a);
    put(x, 0.72, z, 0.06, 1.4, 0.06, 0x52627f);
    put(x, 1.455, z, 0.2, 0.04, 0.2, 0x3f4c68);
    glowBulbs.push([x, 1.58, z, 0.15, 0.16, 0.15, 0xfff3b0]);
  }
  lamp(-2.8, -1.9);
  lamp(2.72, -1.9);

  // 自动售货机（-x 后方）
  (function vending(x, z) {
    put(x, 0.44, z, 0.5, 0.88, 0.32, 0x9fd3f0);
    put(x, 0.94, z, 0.5, 0.12, 0.34, 0xffb7d0);
    put(x, 0.58, z + 0.17, 0.38, 0.42, 0.03, 0xf4fbff);
    put(x, 0.24, z + 0.17, 0.3, 0.09, 0.03, 0x3b4a64);
    put(x - 0.17, 0.025, z, 0.08, 0.05, 0.26, 0x4b5a7a);
    put(x + 0.17, 0.025, z, 0.08, 0.05, 0.26, 0x4b5a7a);
    const drinks = [0xff8fb8, 0xffd84d, 0x9fe0a8, 0x9fd8ff];
    let k = 0;
    for (let cx = -0.135; cx <= 0.14; cx += 0.09) {
      for (let ry = 0; ry < 2; ry++) {
        put(x + cx, 0.68 - ry * 0.11, z + 0.19, 0.06, 0.078, 0.03, drinks[k++ % 4]);
      }
    }
  })(-2.15, -1.85);

  // 公园长椅（+x 后方）
  (function bench(x, z) {
    put(x, 0.26, z, 0.8, 0.06, 0.26, 0xe8c49a);
    put(x, 0.46, z - 0.12, 0.8, 0.22, 0.05, 0xefcfab);
    put(x - 0.33, 0.13, z, 0.06, 0.26, 0.24, 0xb98d64);
    put(x + 0.33, 0.13, z, 0.06, 0.26, 0.24, 0xb98d64);
  })(1.95, -1.88);

  // 木箱一只（+x 草地）
  (function crate(x, z) {
    put(x, 0.16, z, 0.32, 0.32, 0.32, 0xe2b98c);
    put(x, 0.16, z + 0.165, 0.24, 0.24, 0.02, 0xd4a878);
    put(x + 0.5, 0.11, z - 0.05, 0.22, 0.22, 0.22, 0xe8c49a);
  })(2.4, 1.35);

  const voxMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0 });
  parkGroup.add(makeBatch(B, voxMat, true, true));

  // 路灯灯头（自发光）
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffe08a, emissiveIntensity: 1.1, roughness: 0.4 });
  parkGroup.add(makeBatch(glowBulbs, bulbMat, false, false));

  // ---------- 远景层：低矮远山 + 远树列（真 3D 纵深，镜头纵移时与近景自然产生视差）----------
  const F = [];
  function putF(x, y, z, sx, sy, sz, c) { F.push([x, y, z, sx, sy, sz, c]); }
  function farHill(cx, cz, w, h, cMain, cSide) {
    putF(cx, h * 0.2, cz, w, h * 0.4, 2.8, cMain);
    putF(cx - w * 0.16, h * 0.46, cz + 0.12, w * 0.56, h * 0.34, 2.4, cSide);
    putF(cx + w * 0.05, h * 0.72, cz - 0.05, w * 0.36, h * 0.32, 2.1, cMain);
    putF(cx - w * 0.03, h * 0.93, cz, w * 0.15, h * 0.2, 1.9, cSide);
  }
  farHill(-13.2, -8.05, 6.4, 0.95, 0x8fc8ab, 0x99d0b4);
  farHill(-7.4, -8.55, 6.0, 1.1, 0x88c1a4, 0x92caad);
  farHill(-1.6, -8.1, 5.8, 0.88, 0x93ccaf, 0x9dd4b8);
  farHill(4.1, -8.6, 6.2, 1.15, 0x86bfa2, 0x90c8ac);
  farHill(9.9, -8.05, 6.0, 0.92, 0x8ec7aa, 0x98d0b3);
  farHill(14.6, -8.55, 5.4, 1.08, 0x89c2a5, 0x93cbae);
  function farTree(x, z, s) {
    const t = 0.15 * s, h = 0.62 * s, c = 0.26 * s;
    putF(x, h * 0.5, z, t, h, t, 0x8f7c69);
    putF(x - c * 0.72, h + c * 0.25, z, c, c * 0.9, c, 0x78b89b);
    putF(x + c * 0.72, h + c * 0.25, z, c, c * 0.9, c, 0x74b396);
    putF(x, h + c * 0.92, z - 0.05, c * 1.14, c * 0.95, c, 0x83c3a6);
    putF(x, h + c * 1.52, z, c * 0.72, c * 0.75, c * 0.85, 0x8fceb1);
  }
  [[-15.2, -6.9, 1.0], [-13.9, -7.35, 0.88], [-12.3, -6.75, 0.96], [-10.7, -7.3, 1.08], [-9.2, -6.85, 0.9],
   [-7.6, -7.45, 1.05], [-6.05, -6.8, 0.94], [-4.5, -7.35, 1.1], [-2.95, -6.85, 0.86], [-1.35, -7.4, 1.0],
   [0.3, -6.9, 0.92], [1.95, -7.35, 1.06], [3.6, -6.75, 0.94], [5.2, -7.3, 1.1], [6.8, -6.85, 0.9],
   [8.45, -7.4, 1.05], [10.05, -6.8, 0.93], [11.65, -7.35, 1.08], [13.25, -6.85, 0.9], [14.85, -7.35, 1.02]]
    .forEach(function (t) { farTree(t[0], t[1], t[2]); });
  parkGroup.add(makeBatch(F, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), false, false));

  // ---------- 前景层：灌木 / 草丛 / 野花（在可行走带外侧 z≈3.3~3.9，玩家走到前景时从画面底部涌入）----------
  const foreground = new THREE.Group();
  foreground.visible = false;
  parkGroup.add(foreground);
  const FG = [];
  function putG(x, y, z, sx, sy, sz, c) { FG.push([x, y, z, sx, sy, sz, c]); }
  const fgLeaf = [0x5fae7f, 0x6bbb8b, 0x77c697, 0x53a273];
  const fgGrass = [0x6dbb8d, 0x7bc79a, 0x62b184, 0x86d0a2];
  const fgPetal = [0xffb3cb, 0xffdf6b, 0xffffff, 0xff9fc4];
  function fgBush(x, z, s, seed) {
    const cA = fgLeaf[seed % fgLeaf.length], cB = fgLeaf[(seed + 1) % fgLeaf.length];
    putG(x, 0.13 * s, z, 0.34 * s, 0.26 * s, 0.26 * s, cA);
    putG(x - 0.24 * s, 0.09 * s, z + 0.03, 0.26 * s, 0.18 * s, 0.22 * s, cB);
    putG(x + 0.24 * s, 0.09 * s, z - 0.02, 0.26 * s, 0.18 * s, 0.22 * s, cA);
    putG(x + 0.02 * s, 0.27 * s, z + 0.01, 0.2 * s, 0.16 * s, 0.18 * s, cB);
    putG(x - 0.13 * s, 0.25 * s, z + 0.11, 0.07, 0.05, 0.05, fgPetal[seed % fgPetal.length]);
    putG(x + 0.16 * s, 0.2 * s, z + 0.1, 0.06, 0.05, 0.05, fgPetal[(seed + 2) % fgPetal.length]);
  }
  function fgGrassTuft(x, z, s, seed) {
    for (let i = 0; i < 4; i++) {
      const ox = (i - 1.5) * 0.055 * s, h = (0.14 + ((seed * 7 + i * 5) % 9) * 0.016) * s;
      putG(x + ox, 0.015 + h * 0.5, z + ((i % 2) * 0.05 - 0.025), 0.035 * s, h, 0.035 * s, fgGrass[(seed + i) % fgGrass.length]);
    }
  }
  function fgFlower(x, z, c, s) {
    putG(x, 0.06 * s, z, 0.025 * s, 0.1 * s, 0.025 * s, 0x6dbb8d);
    putG(x, 0.13 * s, z + 0.005, 0.075 * s, 0.045 * s, 0.075 * s, c);
  }
  for (let i = 0; i < 18; i++) {
    const fx = -14.2 + i * 1.63 + Math.sin(i * 1.7) * 0.38;
    const fz = 3.35 + ((i * 29) % 5) * 0.09;
    if (i % 3 === 0) fgBush(fx, fz + 0.08, 0.9 + (i % 2) * 0.15, i);
    else if (i % 3 === 1) { fgGrassTuft(fx - 0.25, fz, 1.0, i); fgGrassTuft(fx + 0.3, fz + 0.06, 0.9, i + 3); }
    else { fgGrassTuft(fx - 0.2, fz, 0.9, i); fgFlower(fx + 0.2, fz + 0.04, fgPetal[i % fgPetal.length], 1.0); fgFlower(fx + 0.42, fz - 0.03, fgPetal[(i + 1) % fgPetal.length], 0.85); }
    if (i % 4 === 2) fgBush(fx + 0.55, fz + 0.1, 0.75, i + 5);
  }
  foreground.add(makeBatch(FG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), false, false));

  // 方块云
  const C = [];
  function cloud(x, y, z, s) {
    const c = 0.26 * s;
    [[0, 0, 0, 0.52], [-0.34, -0.05, 0, 0.36], [0.36, -0.04, 0, 0.4], [0.06, 0.22, 0, 0.3], [-0.12, 0.12, 0.02, 0.28]].forEach(function (p, i) {
      C.push([x + p[0] * s, y + p[1] * s, z + p[2] * s, p[3] * s, p[3] * s * 0.8, p[3] * s * 0.85, i === 0 || i === 3 ? 0xffffff : 0xf7fcff]);
    });
  }
  cloud(-1.85, 2.45, -5.4, 1.25);
  cloud(0.35, 2.72, -6.0, 1.1);
  cloud(2.15, 2.38, -5.2, 1.0);
  parkGroup.add(makeBatch(C, new THREE.MeshBasicMaterial({ color: 0xffffff }), false, false));

  // 柔和光斑
  const G = [];
  [[-2.1, 1.55, -1.7], [-0.9, 1.85, -2.3], [0.8, 1.65, -1.9], [1.9, 1.95, -2.5], [-1.5, 2.05, -2.9], [2.5, 1.5, -2.0]].forEach(function (p) {
    G.push([p[0], p[1], p[2], 0.04, 0.04, 0.04, 0xfff6c9]);
  });
  parkGroup.add(makeBatch(G, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }), false, false));

  // ---------- 可击碎木箱（独立 Mesh，可被攻击 / 击飞的 AI 娘撞碎，过几秒重生） ----------
  const crateMatA = new THREE.MeshStandardMaterial({ color: 0xe6bd8f, roughness: 0.86, metalness: 0 });
  const crateMatB = new THREE.MeshStandardMaterial({ color: 0xd4a878, roughness: 0.86, metalness: 0 });
  const crates = [];
  function makeCrate(x, z, s) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMatA);
    box.castShadow = true; box.receiveShadow = true;
    g.add(box);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(s * 1.03, s * 0.2, s * 1.03), crateMatB);
    g.add(b1);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(s * 1.03, s * 0.2, s * 1.03), crateMatB);
    b2.rotation.z = Math.PI / 2;
    g.add(b2);
    g.position.set(x, 0.08 + s / 2, z);
    parkGroup.add(g);
    return { grp: g, x: x, z: z, s: s, baseY: 0.08 + s / 2, alive: true, respawn: 0, popT: -1 };
  }
  makeCrate(2.32, 0.52, 0.34);
  makeCrate(2.02, 0.6, 0.24);
  makeCrate(-2.38, 0.56, 0.3);

  // ---------- 粒子特效池（方块粒子，单位：米） ----------
  const fx = { stars: [], bubbles: [], rings: [] };
  const starGeo = new THREE.BoxGeometry(0.062, 0.062, 0.062);
  const bubbleGeo = new THREE.BoxGeometry(1, 1, 1);
  const ringGeo = new THREE.TorusGeometry(1, 0.022, 6, 28);
  const starMats = {
    yellow: new THREE.MeshStandardMaterial({ color: 0xffd84d, emissive: 0x6b5200, roughness: 0.5 }),
    pink: new THREE.MeshStandardMaterial({ color: 0xff8fb8, emissive: 0x6b1f3a, roughness: 0.5 }),
    sky: new THREE.MeshStandardMaterial({ color: 0x7fd3ff, emissive: 0x1a4a6b, roughness: 0.5 }),
    white: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x555555, roughness: 0.5 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xe2b98c, roughness: 0.86 }),
    dust: new THREE.MeshStandardMaterial({ color: 0xf6fbf2, roughness: 1 })
  };
  const starKeys = ["yellow", "pink", "sky", "white"];

  function spawnStar(x, y, z, opts) {
    opts = opts || {};
    let p = fx.stars.find(function (s) { return !s.alive; });
    if (!p) {
      if (fx.stars.length >= 90) return;
      const m = new THREE.Mesh(starGeo, starMats.yellow);
      m.castShadow = false;
      scene.add(m);
      p = { mesh: m };
      fx.stars.push(p);
    }
    p.alive = true;
    p.mesh.visible = true;
    p.mesh.material = starMats[opts.color || starKeys[(Math.random() * 4) | 0]];
    p.mesh.position.set(x, y, z);
    p.mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const sp = opts.speed != null ? opts.speed * (0.75 + Math.random() * 0.6) : (0.95 + Math.random() * 1.25);
    p.vx = Math.cos(a) * sp; p.vy = -Math.sin(a) * sp * 0.9 + (opts.up != null ? opts.up : 0.55); p.vz = (Math.random() - 0.5) * (opts.vz != null ? opts.vz : 0.5);
    p.grav = opts.grav != null ? opts.grav : 3.0;
    p.life = p.max = opts.life != null ? opts.life * (0.85 + Math.random() * 0.3) : (0.5 + Math.random() * 0.3);
    p.rotX = (Math.random() - 0.5) * 10; p.rotY = (Math.random() - 0.5) * 10;
    p.scale = (opts.size || 1) * (0.8 + Math.random() * 0.7);
  }
  function spawnDebris(x, y, z, kind, n) {
    for (let i = 0; i < n; i++) {
      if (kind === "wood") {
        spawnStar(x, y, z, { color: "wood", size: 1.6 + Math.random() * 1.0, speed: 1.0 + Math.random() * 0.5, up: 0.75 + Math.random() * 0.85, vz: 0.9, grav: 5.6, life: 0.5 + Math.random() * 0.3 });
      } else if (kind === "dust") {
        spawnStar(x, y, z, { color: "dust", size: 0.6 + Math.random() * 0.5, speed: 0.28 + Math.random() * 0.3, up: 0.22 + Math.random() * 0.28, vz: 0.35, grav: 0.7, life: 0.32 + Math.random() * 0.24 });
      } else {
        spawnStar(x, y, z, { color: "white", size: 1.0 + Math.random() * 0.6, speed: 0.7 + Math.random() * 0.6, up: 0.4 + Math.random() * 0.5, vz: 0.5, grav: 2.4, life: 0.45 + Math.random() * 0.3 });
      }
    }
  }
  function hitCrates(xm, radius, dir, power, zm, zRadius) {
    let hits = 0;
    for (let i = 0; i < crates.length; i++) {
      const c = crates[i];
      if (!c.alive) continue;
      if (zm != null && Math.abs(c.z - zm) > (zRadius || 0.62)) continue;
      if (Math.abs(c.x + (dir || 0) * 0.06 - xm) > radius) continue;
      c.alive = false; c.respawn = 4.2; c.grp.visible = false;
      spawnDebris(c.x, c.baseY + 0.05, c.z, "wood", 11);
      spawnDebris(c.x, 0.12, c.z, "dust", 8);
      spawnRing(c.x, 0.1, c.z, 0xf2d6a6, { scale: 0.85, life: 0.32 });
      hits++;
    }
    return hits;
  }
  function spawnBubble(x, y, z, r) {
    let p = fx.bubbles.find(function (s) { return !s.alive; });
    if (!p) {
      if (fx.bubbles.length >= 28) return;
      const m = new THREE.Mesh(bubbleGeo, new THREE.MeshStandardMaterial({
        color: 0xc8efff, transparent: true, opacity: 0.55, roughness: 0.2, metalness: 0
      }));
      m.castShadow = false;
      scene.add(m);
      p = { mesh: m };
      fx.bubbles.push(p);
    }
    p.alive = true;
    p.mesh.visible = true;
    p.mesh.position.set(x + (Math.random() - 0.5) * 0.3, y + (Math.random() - 0.5) * 0.14, z + (Math.random() - 0.5) * 0.16);
    p.vx = (Math.random() - 0.5) * 0.5; p.vy = 0.35 + Math.random() * 0.6; p.vz = 0.04;
    p.life = p.max = 0.9 + Math.random() * 0.4;
    p.scale = (r || 0.045) + Math.random() * 0.04;
  }
  function spawnRing(x, y, z, color, opts) {
    opts = opts || {};
    let p = fx.rings.find(function (s) { return !s.alive; });
    if (!p) {
      if (fx.rings.length >= 8) return;
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
      scene.add(m);
      p = { mesh: m };
      fx.rings.push(p);
    }
    p.alive = true;
    p.mesh.visible = true;
    p.mesh.material.color.set(color || 0xffffff);
    p.mesh.position.set(x, y, z);
    p.mesh.rotation.set(Math.PI / 2, 0, 0);
    p.baseScale = opts.scale || 1;
    p.life = p.max = opts.life || 0.34;
  }
  function updateFx(dt) {
    fx.stars.forEach(function (p) {
      if (!p.alive) return;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; p.mesh.visible = false; return; }
      p.vy -= (p.grav != null ? p.grav : 3.0) * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rotX * dt;
      p.mesh.rotation.y += p.rotY * dt;
      const k = Math.max(0.05, p.life / p.max);
      p.mesh.scale.setScalar(p.scale * (0.5 + k * 0.7));
    });
    // 木箱重生
    for (let i = 0; i < crates.length; i++) {
      const c = crates[i];
      if (!c.alive) {
        c.respawn -= dt;
        if (c.respawn <= 0) {
          c.alive = true; c.grp.visible = true; c.popT = 0;
          c.grp.scale.setScalar(0.3);
        }
        continue;
      }
      if (c.popT >= 0) {
        c.popT += dt;
        const k = Math.min(1, c.popT / 0.26);
        const e = 1 - Math.pow(1 - k, 3);
        c.grp.scale.setScalar(0.3 + e * 0.7 + Math.sin(k * Math.PI) * 0.14);
        if (k >= 1) { c.popT = -1; c.grp.scale.setScalar(1); }
      }
    }
    fx.bubbles.forEach(function (p) {
      if (!p.alive) return;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; p.mesh.visible = false; return; }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      const k = p.life / p.max;
      const s = p.scale * Math.sin(Math.min(1, (1 - k) * 2.2 + 0.2) * Math.PI * 0.5);
      p.mesh.scale.set(s, s, s);
      p.mesh.material.opacity = Math.min(0.6, k * 0.9);
    });
    fx.rings.forEach(function (p) {
      if (!p.alive) return;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; p.mesh.visible = false; return; }
      const k = p.life / p.max;
      p.mesh.scale.setScalar((0.12 + (1 - k) * 0.72) * (p.baseScale || 1));
      p.mesh.material.opacity = k * 0.65;
    });
  }

  const size = { w: 1280, h: 720 };
  function resize() {
    const w = mount.clientWidth || 1280, h = mount.clientHeight || 720;
    size.w = w; size.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(mount);
  window.addEventListener("resize", resize);

  const tmp = new THREE.Vector3();
  function project(x, y, z) {
    tmp.set(x, y, z).project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * size.w, y: (-tmp.y * 0.5 + 0.5) * size.h, visible: tmp.z < 1 };
  }

  return {
    scene, camera, renderer, resize, project, parkGroup, foreground, setFocus, makeBlobShadow,
    fx: { spawnStar, spawnDebris, spawnBubble, spawnRing, hitCrates, update: updateFx }
  };
}
