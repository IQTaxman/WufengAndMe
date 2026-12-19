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
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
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

  // 灯光
  scene.add(new THREE.HemisphereLight(0xfff8ea, 0x9fd6b4, 1.05));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(2.2, 4.4, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -4; sun.shadow.camera.right = 4;
  sun.shadow.camera.top = 4; sun.shadow.camera.bottom = -2.5;
  sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 16;
  sun.shadow.bias = -0.0008;
  sun.shadow.radius = 3;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x8fd0ff, 0.9);
  rim.position.set(-2.8, 2.0, -2.4);
  scene.add(rim);

  // ---------- 体素场景（静态方块全部收进一个 InstancedMesh） ----------
  const B = []; // [x, y, z, sx, sy, sz, color]
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }

  // 草坪底座（好让远处地平线不露馅）
  const turfMat = new THREE.MeshStandardMaterial({ color: 0xa9e3bf, roughness: 0.92, metalness: 0 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(26, 0.56, 16), turfMat);
  base.position.set(0, -0.28, -4.6);
  base.receiveShadow = true;
  scene.add(base);

  // 体素草皮：0.5 米一格、微弱明暗变化
  const turfCols = [0xb4e9c8, 0xaee5c2, 0xa9e0bc, 0xb0e7c5, 0xa6dcb9];
  for (let ix = -12; ix <= 12; ix++) {
    for (let iz = -12; iz <= 4; iz++) {
      const c = turfCols[((ix * 73 + iz * 131 + 700) % 5 + 5) % 5];
      put(ix * 0.5, 0.015, iz * 0.5 - 0.08, 0.49, 0.03, 0.49, c);
    }
  }
  // 沙色小路：0.45 米一格
  for (let ix = -7; ix <= 7; ix++) {
    put(ix * 0.45, 0.04, 0.32, 0.43, 0.08, 1.16, ix % 2 ? 0xffe2b6 : 0xffe9c4);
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
  bush(-2.15, -1.1, 1.05);
  bush(0.8, -1.15, 0.95);
  bush(2.35, -0.95, 1.0);
  bush(-2.25, 1.3, 0.9);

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
    put(x, 0.05, z, 0.028, 0.1, 0.028, 0x7fcf9c);
    put(x + 0.04, 0.035, z, 0.04, 0.03, 0.04, 0x86d8a4);
    put(x, 0.115, z, 0.032, 0.028, 0.032, 0xffd75e);
    [[0.045, 0], [-0.045, 0], [0, 0.045], [0, -0.045]].forEach(function (o) {
      put(x + o[0], 0.115, z + o[1], 0.042, 0.028, 0.042, c);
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
  lamp(-2.8, -1.15);
  lamp(2.72, -1.15);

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
  })(-2.15, -1.25);

  // 公园长椅（+x 后方）
  (function bench(x, z) {
    put(x, 0.26, z, 0.8, 0.06, 0.26, 0xe8c49a);
    put(x, 0.46, z - 0.12, 0.8, 0.22, 0.05, 0xefcfab);
    put(x - 0.33, 0.13, z, 0.06, 0.26, 0.24, 0xb98d64);
    put(x + 0.33, 0.13, z, 0.06, 0.26, 0.24, 0xb98d64);
  })(1.95, -1.25);

  // 木箱一只（+x 草地）
  (function crate(x, z) {
    put(x, 0.16, z, 0.32, 0.32, 0.32, 0xe2b98c);
    put(x, 0.16, z + 0.165, 0.24, 0.24, 0.02, 0xd4a878);
    put(x + 0.5, 0.11, z - 0.05, 0.22, 0.22, 0.22, 0xe8c49a);
  })(2.4, 1.35);

  const voxMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0 });
  scene.add(makeBatch(B, voxMat, true, true));

  // 路灯灯头（自发光）
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffe08a, emissiveIntensity: 1.1, roughness: 0.4 });
  scene.add(makeBatch(glowBulbs, bulbMat, false, false));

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
  scene.add(makeBatch(C, new THREE.MeshBasicMaterial({ color: 0xffffff }), false, false));

  // 柔和光斑
  const G = [];
  [[-2.1, 1.55, -1.7], [-0.9, 1.85, -2.3], [0.8, 1.65, -1.9], [1.9, 1.95, -2.5], [-1.5, 2.05, -2.9], [2.5, 1.5, -2.0]].forEach(function (p) {
    G.push([p[0], p[1], p[2], 0.04, 0.04, 0.04, 0xfff6c9]);
  });
  scene.add(makeBatch(G, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }), false, false));

  // ---------- 粒子特效池（方块粒子，单位：米） ----------
  const fx = { stars: [], bubbles: [], rings: [] };
  const starGeo = new THREE.BoxGeometry(0.062, 0.062, 0.062);
  const bubbleGeo = new THREE.BoxGeometry(1, 1, 1);
  const ringGeo = new THREE.TorusGeometry(1, 0.022, 6, 28);
  const starMats = {
    yellow: new THREE.MeshStandardMaterial({ color: 0xffd84d, emissive: 0x6b5200, roughness: 0.5 }),
    pink: new THREE.MeshStandardMaterial({ color: 0xff8fb8, emissive: 0x6b1f3a, roughness: 0.5 }),
    sky: new THREE.MeshStandardMaterial({ color: 0x7fd3ff, emissive: 0x1a4a6b, roughness: 0.5 }),
    white: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x555555, roughness: 0.5 })
  };
  const starKeys = ["yellow", "pink", "sky", "white"];

  function spawnStar(x, y, z, opts) {
    opts = opts || {};
    let p = fx.stars.find(function (s) { return !s.alive; });
    if (!p) {
      if (fx.stars.length >= 40) return;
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
    const sp = 0.95 + Math.random() * 1.25;
    p.vx = Math.cos(a) * sp; p.vy = -Math.sin(a) * sp * 0.9 + 0.55; p.vz = (Math.random() - 0.5) * 0.5;
    p.life = p.max = 0.5 + Math.random() * 0.3;
    p.rotX = (Math.random() - 0.5) * 10; p.rotY = (Math.random() - 0.5) * 10;
    p.scale = 0.8 + Math.random() * 0.7;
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
  function spawnRing(x, y, z, color) {
    let p = fx.rings.find(function (s) { return !s.alive; });
    if (!p) {
      if (fx.rings.length >= 6) return;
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
    p.life = p.max = 0.34;
  }
  function updateFx(dt) {
    fx.stars.forEach(function (p) {
      if (!p.alive) return;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; p.mesh.visible = false; return; }
      p.vy -= 3.0 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rotX * dt;
      p.mesh.rotation.y += p.rotY * dt;
      const k = Math.max(0.05, p.life / p.max);
      p.mesh.scale.setScalar(p.scale * (0.5 + k * 0.7));
    });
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
      p.mesh.scale.setScalar(0.12 + (1 - k) * 0.72);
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
    scene, camera, renderer, resize, project,
    fx: { spawnStar, spawnBubble, spawnRing, update: updateFx }
  };
}
