// scene3b.js — 场景 3B：星穹决战（惊破天 Astra 的浮空星穹舞台）+ 体素惊破天形态模型 + 月亮/火球/地刺/流星道具 + 3B 过场/流星 UI
import * as THREE from "three";
import { VoxSet, buildVoxelGroup } from "./voxel_kit.js";
import { MODELS } from "./models_data.js";

export const STAGE3B = {
  x0: 42.0,
  camX: 46.55,
  enterX: 43.55,
  enterZ: 0.42,
  maxX: 51.2,
  zTop: -9.6,
  zBottom: 7.6
};

// ============================================================
// Astra 体素模型：白紫长发 + 龙角 + 蝠翼 + 龙尾 + 蓝白星纹礼裙（参考 arts/astra.avif）
// 生成标准 chibi 骨架 parts，可直接交给 buildVoxelChibi / 程序化表演系统
// ============================================================
const PAL_LIGHT = {
  color: "#7a5cff", skin: "#ffe9e5", skinShade: "#f3cfd8", hair: "#f5f2ff", hairShade: "#d7d0ff", hairDark: "#bdb2ef",
  navy: "#2c3577", navyD: "#1f2757", blue: "#4e5fd0", white: "#ffffff", cream: "#fff7ef", gold: "#f3cf7a", goldD: "#c79a45",
  gem: "#7d4fff", gemLight: "#c5b1ff", eye: "#6a4fe0", eyeDark: "#2f2166", eyeLight: "#b79cff", lash: "#3b2d68",
  blush: "#ffc4da", mouth: "#a95f86", horn: "#f6efdc", hornShade: "#c6b5dd", wing: "#d7ceff", wingDark: "#6757c8", wingBone: "#f3ecff",
  tail: "#efe8ff", tailShade: "#bfb3ec", boot: "#333d86"
};
const PAL_EVIL = {
  color: "#c44dff", skin: "#efdcf2", skinShade: "#cdaed8", hair: "#e6dcff", hairShade: "#a487e8", hairDark: "#6b4bb5",
  navy: "#1a143c", navyD: "#100c2a", blue: "#6d2d9f", white: "#efe6ff", cream: "#d9c9f7", gold: "#ffd15c", goldD: "#c78d2f",
  gem: "#ff4fd8", gemLight: "#ffd1f4", eye: "#ff4fd8", eyeDark: "#3c0f4c", eyeLight: "#ffc2f0", lash: "#2a0d3d",
  blush: "#e59bd8", mouth: "#a53d8c", horn: "#ffd9ef", hornShade: "#9d5ad4", wing: "#5c2a7e", wingDark: "#28113f", wingBone: "#b17be6",
  tail: "#dbc9f5", tailShade: "#7d55a8", boot: "#261a4a"
};

function buildAstraModelData(key, pal) {
  const parts = {};
  function addBox(arr, x0, x1, y0, y1, z0, z1, c) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) arr.push([x, y, z, c]);
  }
  function part(pivot, voxels, slabs, outline) {
    return { pivot: pivot, outline: outline !== false, voxels: voxels || [], slabs: slabs || [], paint: [] };
  }
  function slab(x0, x1, y0, y1, z0, z1, c) { return [x0, x1, y0, y1, z0, z1, c]; }
  const F = -3; // 头部正面（y=-3 外侧）
  function eyeSet(style, evil) {
    const s = [];
    const eyeC = evil ? pal.eye : pal.eye;
    const lightC = pal.eyeLight;
    for (const side of [-1, 1]) {
      const xa = side < 0 ? -2.15 : 0.95;
      const xb = side < 0 ? -0.95 : 2.15;
      const xm = (xa + xb) / 2;
      if (style === "happy") {
        // ^ ^ 弯眼
        s.push(slab(xa, xb, F - 0.14, F - 0.01, 10.15, 10.42, pal.eyeDark));
        s.push(slab(xa, xa + 0.34, F - 0.14, F - 0.01, 9.88, 10.25, pal.eyeDark));
        s.push(slab(xb - 0.34, xb, F - 0.14, F - 0.01, 9.88, 10.25, pal.eyeDark));
      } else if (style === "tight" || style === "fierce") {
        const h = evil ? 0.58 : 0.52;
        s.push(slab(xa, xb, F - 0.16, F - 0.01, 10.02, 10.02 + h, eyeC));
        s.push(slab(xm - 0.3, xm + 0.3, F - 0.18, F - 0.01, 10.08, 10.34, lightC));
        s.push(slab(xa, xb, F - 0.17, F - 0.01, 10.02 + h, 10.2 + h, pal.lash));
        // 斜压眉
        if (side < 0) {
          s.push(slab(xa - 0.1, xb + 0.2, F - 0.17, F - 0.01, 10.86, 11.08, pal.lash));
          s.push(slab(xa - 0.1, xa + 0.8, F - 0.17, F - 0.01, 11.06, 11.28, pal.lash));
        } else {
          s.push(slab(xa - 0.2, xb + 0.1, F - 0.17, F - 0.01, 10.86, 11.08, pal.lash));
          s.push(slab(xb - 0.8, xb + 0.1, F - 0.17, F - 0.01, 11.06, 11.28, pal.lash));
        }
      } else {
        // open：大紫瞳 + 高光
        s.push(slab(xa, xb, F - 0.16, F - 0.01, 9.86, 11.0, eyeC));
        s.push(slab(xm - 0.34, xm + 0.34, F - 0.18, F - 0.01, 9.98, 10.82, pal.eyeDark));
        s.push(slab(xm - 0.26, xm + 0.1, F - 0.2, F - 0.01, 10.34, 10.72, "#ffffff"));
        s.push(slab(xa, xb, F - 0.17, F - 0.01, 10.94, 11.16, pal.lash));
      }
    }
    s.push(slab(-3.08, -2.28, F - 0.12, F - 0.01, 8.62, 8.98, pal.blush));
    s.push(slab(1.28, 2.08, F - 0.12, F - 0.01, 8.62, 8.98, pal.blush));
    if (style === "happy") s.push(slab(-0.55, 0.55, F - 0.15, F - 0.01, 8.2, 8.82, pal.mouth));
    else if (style === "tight" || style === "fierce") s.push(slab(-0.42, 0.42, F - 0.15, F - 0.01, 8.45, 8.62, pal.mouth));
    else s.push(slab(-0.38, 0.38, F - 0.15, F - 0.01, 8.42, 8.62, pal.mouth));
    return s;
  }

  // ---------- body：长裙 + 胸衣 + 星纹 ----------
  const bodyV = [];
  // 裙摆（z=1..5，越往下越宽）
  const skirtLayers = [
    [1, 4, 2, "hem"], [2, 4, 2, "skirt"], [3, 3, 2, "skirt"], [4, 3, 1, "skirt"], [5, 2, 1, "waist"]
  ];
  skirtLayers.forEach(function (ly) {
    const z = ly[0], ext = ly[1], ymax = ly[2];
    for (let x = -ext - 1; x <= ext + 1; x++) {
      for (let y = -2; y <= ymax; y++) {
        if (x < -ext - 1 || x > ext + 1) continue;
        const edge = (x === -ext - 1 || x === ext + 1 || y === ymax || y === -2);
        let col = pal.white;
        const outer = Math.abs(x + 0.5) >= ext - 0.1;
        if (ly[3] === "hem") col = (x % 2 === 0) ? pal.gold : pal.navy;
        else if (outer) col = ((z + x) % 3 === 0) ? pal.goldD : pal.navy;
        else if (y === -2 && Math.abs(x + 0.5) < 1.2) col = (z % 2 === 0) ? pal.blue : pal.white;
        else if (!edge && y < ymax) col = pal.navyD;
        bodyV.push([x, y, z, col]);
      }
    }
  });
  // 胸前星纹 / 腰带宝石
  bodyV.push([-1, -2, 2, pal.gold], [0, -2, 2, pal.gem], [-1, -2, 3, pal.gemLight], [0, -2, 3, pal.gold]);
  // 上身 z=6..7
  addBox(bodyV, -2, 1, -2, 1, 6, 7, pal.white);
  for (let z = 6; z <= 7; z++) {
    for (let y = -2; y <= 1; y++) {
      bodyV.push([-2, y, z, pal.navy]);
      bodyV.push([1, y, z, pal.navy]);
    }
  }
  bodyV.push([-1, -2, 6, pal.gold], [0, -2, 6, pal.navyD], [-1, -2, 7, pal.navyD], [0, -2, 7, pal.gold]);
  // 腰带（覆盖 z=5 外圈）
  addBox(bodyV, -3, 2, -2, 2, 5, 5, pal.navy);
  bodyV.push([-1, -2, 5, pal.gem], [0, -2, 5, pal.gold]);
  const bodySlabs = [
    slab(-2.3, 1.3, -2.25, -2.05, 5.3, 5.8, pal.gold),
    slab(-0.8, -0.2, -2.3, -2.1, 5.35, 5.85, pal.gem),
    slab(-3.2, -2.4, -2.2, -2.05, 1.1, 3.6, pal.blue),
    slab(1.4, 2.2, -2.2, -2.05, 1.1, 3.6, pal.blue)
  ];
  parts.body = part([0, 0.5, 2], bodyV, bodySlabs, true);

  // ---------- 手臂（宽袖） ----------
  const armAV = [], armBV = [], armAS = [], armBS = [];
  addBox(armAV, 2, 2, 0, 0, 5, 7, pal.skin);
  addBox(armBV, -3, -3, 0, 0, 5, 7, pal.skin);
  armAS.push(slab(1.72, 3.22, -0.45, 1.35, 4.68, 7.65, pal.white));
  armAS.push(slab(1.68, 3.26, -0.48, 1.38, 4.5, 4.95, pal.navy));
  armAS.push(slab(1.66, 3.28, -0.5, 1.4, 4.42, 4.62, pal.gold));
  armAS.push(slab(1.7, 3.24, -0.47, 1.36, 6.82, 7.12, pal.navy));
  armAS.push(slab(2.05, 2.55, -0.5, -0.4, 5.55, 6.15, pal.gold));
  armAS.push(slab(2.15, 2.45, -0.52, -0.42, 5.72, 5.98, pal.gem));
  armBS.push(slab(-3.22, -1.72, -0.45, 1.35, 4.68, 7.65, pal.white));
  armBS.push(slab(-3.26, -1.68, -0.48, 1.38, 4.5, 4.95, pal.navy));
  armBS.push(slab(-3.28, -1.66, -0.5, 1.4, 4.42, 4.62, pal.gold));
  armBS.push(slab(-3.24, -1.7, -0.47, 1.36, 6.82, 7.12, pal.navy));
  armBS.push(slab(-2.55, -2.05, -0.5, -0.4, 5.55, 6.15, pal.gold));
  armBS.push(slab(-2.45, -2.15, -0.52, -0.42, 5.72, 5.98, pal.gem));
  parts.armA = part([2.5, 0.5, 7.5], armAV, armAS, true);
  parts.armB = part([-2.5, 0.5, 7.5], armBV, armBS, true);

  // ---------- 靴子 ----------
  const footAV = [], footBV = [], footAS = [], footBS = [];
  addBox(footAV, 1, 1, -1, 0, 0, 1, pal.boot);
  addBox(footBV, -2, -2, -1, 0, 0, 1, pal.boot);
  footAS.push(slab(0.9, 2.1, -1.08, 1.08, 0, 0.3, pal.navyD));
  footAS.push(slab(0.94, 2.06, -1.12, -1.0, 0.3, 0.95, pal.white));
  footAS.push(slab(1.02, 1.98, -1.16, -1.04, 0.42, 0.72, pal.gold));
  footAS.push(slab(1.05, 1.95, -1.2, -1.08, 0.96, 1.28, pal.boot));
  footBS.push(slab(-2.1, -0.9, -1.08, 1.08, 0, 0.3, pal.navyD));
  footBS.push(slab(-2.06, -0.94, -1.12, -1.0, 0.3, 0.95, pal.white));
  footBS.push(slab(-1.98, -1.02, -1.16, -1.04, 0.42, 0.72, pal.gold));
  footBS.push(slab(-1.95, -1.05, -1.2, -1.08, 0.96, 1.28, pal.boot));
  parts.footA = part([1.5, 0.5, 2], footAV, footAS, true);
  parts.footB = part([-1.5, 0.5, 2], footBV, footBS, true);

  // ---------- 头（白发、龙角、脸） ----------
  const headV = [];
  for (let x = -4; x <= 3; x++) {
    for (let y = -3; y <= 3; y++) {
      for (let z = 8; z <= 14; z++) {
        // 削掉四角，让脑袋圆一点
        if (Math.abs(x + 0.5) > 3.2 && Math.abs(y) > 2.3 && (z <= 8 || z >= 14)) continue;
        let col = pal.skin;
        const front = y === -3, back = y === 3, side = x === -4 || x === 3, top = z === 14;
        if (top) col = ((x + y + z) & 1) ? pal.hair : pal.hairShade;
        else if (back) col = ((x + z) & 2) ? pal.hair : pal.hairShade;
        else if (side) {
          if (front && z >= 9 && z <= 12) col = pal.hair;
          else if (z >= 12) col = ((z + y) & 1) ? pal.hair : pal.hairShade;
          else col = pal.skin;
        } else if (front) {
          if (z >= 12) {
            // 刘海：几缕垂下来
            const strand = (x === -4 || x === 3 || x === -1 || x === 0);
            col = strand ? pal.hairShade : pal.hair;
            if (z === 12 && (x === -3 || x === 1)) col = pal.skin;
          } else if (z === 8) col = pal.skin;
          else col = pal.skin;
        } else if (z <= 8) col = pal.skin;
        else if (z >= 13) col = pal.hair;
        else col = pal.hairShade;
        headV.push([x, y, z, col]);
      }
    }
  }
  // 龙角（左右，向上弯；坐标关于 x=-0.5 对称）
  addBox(headV, -4, -3, -1, 0, 14, 15, pal.horn);
  addBox(headV, -4, -3, -1, 0, 16, 17, pal.horn);
  addBox(headV, -5, -4, -1, 0, 17, 18, pal.hornShade);
  addBox(headV, -5, -5, 0, 1, 18, 19, pal.hornShade);
  addBox(headV, 2, 3, -1, 0, 14, 15, pal.horn);
  addBox(headV, 2, 3, -1, 0, 16, 17, pal.horn);
  addBox(headV, 3, 4, -1, 0, 17, 18, pal.hornShade);
  addBox(headV, 4, 4, 0, 1, 18, 19, pal.hornShade);
  // 额前星饰
  const headSlabs = [
    slab(-1.1, 0.1, -3.14, -2.96, 12.2, 12.42, pal.gold),
    slab(-0.75, -0.25, -3.18, -2.98, 12.06, 12.5, pal.gem),
    slab(-3.9, -2.1, -3.16, -2.98, 11.3, 11.55, pal.gold)
  ];
  parts.head = part([0, 0.5, 8], headV, headSlabs, true);

  // ---------- 后发（及腰白发） ----------
  const hairV = [];
  for (let z = 1; z <= 11; z++) {
    const ext = z <= 3 ? 3 : (z <= 8 ? 4 : 3);
    for (let x = -ext; x <= ext - 1; x++) {
      const y = (z <= 5 && Math.abs(x + 0.5) < 1.4) ? 4 : 3;
      const col = ((x + z) % 3 === 0) ? pal.hairShade : (((x + z) % 5 === 0) ? pal.hairDark : pal.hair);
      hairV.push([x, y, z, col]);
      if (z >= 7 && z <= 10 && Math.abs(x + 0.5) > ext - 1.6) hairV.push([x, y + 1, z, pal.hairShade]);
    }
  }
  // 两侧垂发（挂在头部两侧）
  hairV.push([-5, -1, 8, pal.hair], [-5, -1, 9, pal.hairShade], [-5, 0, 10, pal.hair], [-5, 0, 7, pal.hairShade]);
  hairV.push([4, -1, 8, pal.hair], [4, -1, 9, pal.hairShade], [4, 0, 10, pal.hair], [4, 0, 7, pal.hairShade]);
  parts.hairback = part([0, 3.5, 9.5], hairV, [], true);

  // ---------- 蝠翼 + 龙尾（tail 组，挂在身体后侧） ----------
  const tailV = [];
  // 左翼
  for (let z = 3; z <= 9; z++) {
    const reach = z === 8 ? 6 : z === 7 ? 8 : z === 6 ? 9 : z === 5 ? 8 : z === 4 ? 6 : 5;
    for (let x = -4 - reach; x <= -5; x++) {
      const edge = x === -4 - reach;
      const rib = (z === 8 || z === 7 || z === 6 || z === 5) && (x === -5 || x === -7 || x === -9);
      if (z <= 4 && Math.abs(x + 5) > reach - 3) continue;
      if (z >= 9 && Math.abs(x + 5) > reach - 3) continue;
      tailV.push([x, 3, z, rib ? pal.wingBone : (edge ? pal.wingDark : pal.wing)]);
    }
  }
  // 右翼
  for (let z = 3; z <= 9; z++) {
    const reach = z === 8 ? 6 : z === 7 ? 8 : z === 6 ? 9 : z === 5 ? 8 : z === 4 ? 6 : 5;
    for (let x = 4; x <= 3 + reach; x++) {
      const edge = x === 3 + reach;
      const rib = (z === 8 || z === 7 || z === 6 || z === 5) && (x === 4 || x === 6 || x === 8);
      if (z <= 4 && Math.abs(x - 4) > reach - 3) continue;
      if (z >= 9 && Math.abs(x - 4) > reach - 3) continue;
      tailV.push([x, 3, z, rib ? pal.wingBone : (edge ? pal.wingDark : pal.wing)]);
    }
  }
  // 龙尾（从身后向右下弯）
  const tailPath = [[1, 4, 3], [2, 4, 2], [2, 4, 1], [3, 4, 1], [4, 4, 0], [5, 4, 0], [5, 4, 1], [6, 4, 1], [6, 4, 2], [7, 4, 2], [7, 3, 3]];
  tailPath.forEach(function (c, i) {
    tailV.push([c[0], c[1], c[2], i % 3 === 0 ? pal.tailShade : pal.tail]);
    if (i < 7) tailV.push([c[0], c[1] + 1, c[2], pal.tailShade]);
  });
  tailV.push([7, 2, 3, pal.gold], [8, 3, 3, pal.gold], [7, 4, 4, pal.gold]);
  parts.tail = part([0, 3, 5], tailV, [], true);

  // ---------- 表情 ----------
  ["open", "tight", "happy", "fierce"].forEach(function (style) {
    parts["face_" + style] = part([0, 0.5, 8], [], eyeSet(style, key === "astra_evil"), false);
  });

  return { key: key, label: key === "astra_evil" ? "Astra · 惊破天" : "Astra", color: pal.color, hz: 10, scale: 1.0, legH: 2, armLen: 2.5, hairSwing: 1.0, tailRest: 0, parts: parts };
}

export function ensureAstraModels() {
  if (!MODELS.astra) MODELS.astra = buildAstraModelData("astra", PAL_LIGHT);
  if (!MODELS.astra_evil) MODELS.astra_evil = buildAstraModelData("astra_evil", PAL_EVIL);
}

// ============================================================
// 星空 / 宇宙天空贴图
// ============================================================
export function createCosmicSkyTexture() {
  const cv = document.createElement("canvas");
  cv.width = 1024; cv.height = 512;
  const g = cv.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, "#0d0924"); grd.addColorStop(0.42, "#1b1342"); grd.addColorStop(0.74, "#382468"); grd.addColorStop(1, "#231545");
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 512);
  // 星云
  for (let i = 0; i < 14; i++) {
    const x = 80 + Math.random() * 880, y = 40 + Math.random() * 300, r = 50 + Math.random() * 130;
    const rg = g.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, ["rgba(160,110,255,0.16)", "rgba(90,180,255,0.12)", "rgba(255,120,220,0.1)"][i % 3]);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 星星
  let seed = 20261219;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  for (let i = 0; i < 280; i++) {
    const x = Math.floor(rnd() * 1024), y = Math.floor(rnd() * 470), s = rnd() < 0.14 ? 2 : 1;
    g.fillStyle = ["#ffffff", "#d9c8ff", "#ffe9b0", "#a8d8ff"][i % 4];
    g.globalAlpha = 0.35 + rnd() * 0.65;
    g.fillRect(x, y, s, s);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 3B 布景专用的透明叠加天空板（左侧渐隐，与全局星空底无缝衔接）
function createBackdropTexture() {
  const cv = document.createElement("canvas");
  cv.width = 1024; cv.height = 512;
  const g = cv.getContext("2d");
  // 左侧 alpha 渐隐，避免与 3A 天空/全局背景出现硬边
  const fade = g.createLinearGradient(0, 0, 1024, 0);
  fade.addColorStop(0, "rgba(20,14,52,0)"); fade.addColorStop(0.2, "rgba(20,14,52,0.6)"); fade.addColorStop(0.34, "rgba(20,14,52,1)");
  fade.addColorStop(1, "rgba(20,14,52,1)");
  g.fillStyle = fade; g.fillRect(0, 0, 1024, 512);
  // 远景星云
  let seed = 7731;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  for (let i = 0; i < 10; i++) {
    const x = 220 + rnd() * 780, y = 60 + rnd() * 240, r = 70 + rnd() * 150;
    const rg = g.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, ["rgba(150,100,255,0.22)", "rgba(255,110,210,0.15)", "rgba(100,200,255,0.16)"][i % 3]);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 160; i++) {
    const x = 100 + rnd() * 924, y = 20 + rnd() * 320, s = rnd() < 0.16 ? 2.2 : 1.2;
    g.globalAlpha = 0.4 + rnd() * 0.6;
    g.fillStyle = ["#ffffff", "#d8c6ff", "#ffe8b0", "#a8d8ff"][i % 4];
    g.fillRect(x, y, s, s);
  }
  g.globalAlpha = 1;
  // 巨大星环 / 弯月（落日在右侧）
  const mx = 720, my = 140, mr = 84;
  const halo = g.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 2.4);
  halo.addColorStop(0, "rgba(255,225,180,0.28)"); halo.addColorStop(0.5, "rgba(190,140,255,0.12)"); halo.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = halo; g.beginPath(); g.arc(mx, my, mr * 2.4, 0, Math.PI * 2); g.fill();
  g.save();
  g.translate(mx, my); g.rotate(-0.28);
  g.strokeStyle = "rgba(255,220,170,0.55)"; g.lineWidth = 7;
  g.beginPath(); g.ellipse(0, 0, mr * 2.1, mr * 0.52, 0, 0.15, Math.PI * 1.72); g.stroke();
  g.strokeStyle = "rgba(200,160,255,0.42)"; g.lineWidth = 3;
  g.beginPath(); g.ellipse(0, 0, mr * 1.7, mr * 0.4, 0, 2.8, 5.9); g.stroke();
  g.restore();
  // 月亮（带一点月蚀缺口）
  g.fillStyle = "#f6e7d2"; g.beginPath(); g.arc(mx - 150, my + 88, 46, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2a1b58"; g.beginPath(); g.arc(mx - 130, my + 74, 42, 0, Math.PI * 2); g.fill();
  // 远星点
  for (let i = 0; i < 34; i++) {
    const x = 140 + rnd() * 840, y = 20 + rnd() * 280;
    g.fillStyle = "rgba(255,255,255,0.7)";
    g.fillRect(x, y, 1.4, 1.4);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================
// 3B 静态布景：星穹浮空舞台（与 3A 右侧衔接），暗紫星盘地砖、金色星图、悬浮星晶、星云背景
// ============================================================
export function buildStage3B(parent, foreground) {
  const B = [], GLOW = [], BF = [];
  function put(x, y, z, sx, sy, sz, c) { B.push([x, y, z, sx, sy, sz, c]); }
  function glow(x, y, z, sx, sy, sz, c) { GLOW.push([x, y, z, sx, sy, sz, c]); }
  function putB(x, y, z, sx, sy, sz, c) { BF.push([x, y, z, sx, sy, sz, c]); }

  // 底座（覆盖 41.9 ~ 53.1）
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(11.2, 0.06, 22.0),
    new THREE.MeshStandardMaterial({ color: 0x17112e, roughness: 0.92, metalness: 0 })
  );
  slab.position.set(47.5, -0.032, -3.6);
  slab.receiveShadow = true;
  parent.add(slab);

  // 星穹地砖（0.5m 格，暗紫蓝宝石色）
  const tileCols = [0x2a2354, 0x26204c, 0x312a61, 0x221c45, 0x2e265a];
  for (let ix = 0; ix < 21; ix++) {
    const x = 42.1 + ix * 0.5;
    for (let iz = 0; iz < 15; iz++) {
      const z = -3.3 + iz * 0.5;
      const c = tileCols[((ix * 53 + iz * 97 + 411) % 5 + 5) % 5];
      put(x, 0.04, z, 0.485, 0.07, 0.485, c);
    }
  }
  // 星盘边沿 & 星轨刻线（在可行走带边缘，不挡脚）
  for (let ix = 0; ix < 21; ix++) {
    const x = 42.1 + ix * 0.5;
    put(x, 0.085, -1.52, 0.49, 0.06, 0.11, ix % 2 ? 0xf3cf7a : 0x7a5cd6);
    put(x, 0.085, 3.42, 0.49, 0.06, 0.11, ix % 2 ? 0x7a5cd6 : 0xf3cf7a);
  }
  // 星图连线（金色星点 + 连线）
  const constellation = [
    [43.1, -0.9], [44.0, -0.2], [44.6, 1.0], [43.6, 2.4], [44.9, 2.9], [45.7, 1.7],
    [44.5, 0.6], [46.6, -0.8], [47.9, 0.1], [48.4, 1.5], [47.0, 2.5], [49.6, 2.8],
    [50.1, 1.0], [49.2, -0.4], [50.8, 0.3], [51.4, 2.1]
  ];
  constellation.forEach(function (p, i) {
    glow(p[0], 0.092, p[1], 0.07, 0.012, 0.07, i % 3 === 0 ? 0xffe08a : 0xb79cff);
    if (i + 1 < constellation.length) {
      const q = constellation[i + 1];
      const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz);
      if (len < 1.7) {
        const cx = (p[0] + q[0]) / 2, cz = (p[1] + q[1]) / 2;
        const ang = Math.atan2(dx, dz);
        // 用小块近似斜线（体素风）
        const steps = Math.max(2, Math.round(len / 0.16));
        for (let s = 0; s < steps; s++) {
          const k = (s + 0.5) / steps;
          glow(p[0] + dx * k, 0.088, p[1] + dz * k, 0.055, 0.008, 0.055, 0xf3cf7a);
        }
        void cx; void cz; void ang;
      }
    }
  });

  // 舞台四周的星宫立柱 / 悬浮星晶（在可行走带后方与两侧）
  [[43.35, -2.65, 1.3], [50.1, -2.65, 1.35], [44.85, -3.2, 0.9], [48.75, -3.2, 0.92]].forEach(function (p, i) {
    const x = p[0], z = p[1], h = p[2];
    put(x, 0.14, z, 0.62, 0.22, 0.62, 0x3b3470);
    put(x, 0.14 + 0.2, z, 0.46, 0.18, 0.46, 0xf3cf7a);
    put(x, h * 0.55, z, 0.24, h, 0.24, 0x4a4288);
    put(x, h * 0.55, z, 0.14, h * 0.8, 0.14, 0x6a5cc0);
    put(x, h + 0.15, z, 0.38, 0.1, 0.38, 0x2c2658);
    put(x, h + 0.34, z, 0.22, 0.22, 0.22, i % 2 ? 0x9f86ff : 0xffe08a);
    glow(x, h + 0.34, z, 0.34, 0.34, 0.34, i % 2 ? 0x8f74ff : 0xffe08a);
    // 悬浮小星屑
    for (let k = 0; k < 3; k++) {
      const yy = 1.1 + k * 0.5 + (i % 2) * 0.18;
      put(x + (k - 1) * 0.34, yy, z + 0.16 * (k % 2 ? 1 : -1), 0.09, 0.09, 0.09, k % 2 ? 0xffd77a : 0xb39aff);
      glow(x + (k - 1) * 0.34, yy, z, 0.16, 0.16, 0.16, k % 2 ? 0xffd77a : 0xb39aff);
    }
  });

  // 星穹牌坊 / 半圆星门（后方装饰，营造“星穹”地标）
  (function starGate() {
    const cx = 47.4, cz = -4.4, c1 = 0x4a3f8c, c2 = 0xf3cf7a, c3 = 0x2a2354;
    for (let i = 0; i < 9; i++) {
      const ang = Math.PI * (i / 8);
      const x = cx - Math.cos(ang) * 2.45, y = 1.35 + Math.sin(ang) * 1.25;
      put(x, y, cz, 0.28, 0.28, 0.28, i % 2 ? c1 : 0x6a5ac2);
      if (i % 2 === 0) glow(x, y, cz + 0.1, 0.36, 0.36, 0.2, c2);
    }
    put(cx - 2.45, 0.65, cz, 0.36, 1.3, 0.36, c3);
    put(cx + 2.45, 0.65, cz, 0.36, 1.3, 0.36, c3);
    put(cx, 2.72, cz, 0.5, 0.5, 0.5, c2);
    glow(cx, 2.72, cz + 0.12, 0.7, 0.7, 0.3, 0xffe08a);
  })();

  // 星云背景板（左侧渐隐）
  const backTex = createBackdropTexture();
  const backMat = new THREE.MeshBasicMaterial({ map: backTex, transparent: true, depthWrite: false, fog: false });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 11.2), backMat);
  back.position.set(51.0, 4.7, -7.4);
  parent.add(back);

  // 地面星尘光斑 + 飘浮星屑粒子
  const motes = [];
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xd9c8ff });
  const moteMatGold = new THREE.MeshBasicMaterial({ color: 0xffe08a });
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), i % 3 === 0 ? moteMatGold : moteMat);
    const px = 42.6 + (i * 37 % 83) / 83 * 8.8;
    const pz = -3.2 + (i * 53 % 61) / 61 * 6.0;
    const baseY = 0.35 + (i * 29 % 43) / 43 * 2.6;
    m.position.set(px, baseY, pz);
    parent.add(m);
    motes.push({ mesh: m, baseY: baseY, ph: i * 1.37, x: px, z: pz });
  }

  // 前景星晶/星花（只放在 3B 前景，不影响 3A）
  if (foreground) {
    const FG = [];
    function putG(x, y, z, sx, sy, sz, c) { FG.push([x, y, z, sx, sy, sz, c]); }
    for (let i = 0; i < 9; i++) {
      const x = 43.2 + i * 0.95 + Math.sin(i * 1.7) * 0.16;
      const z = 3.55 + ((i * 31) % 4) * 0.08;
      const s = 0.75 + (i % 3) * 0.12;
      putG(x, 0.09 * s, z, 0.3 * s, 0.17 * s, 0.24 * s, i % 2 ? 0x3c3276 : 0x4a3f8e);
      putG(x - 0.17 * s, 0.06 * s, z + 0.03, 0.2 * s, 0.12 * s, 0.18 * s, 0x2f2862);
      putG(x + 0.16 * s, 0.06 * s, z - 0.02, 0.2 * s, 0.12 * s, 0.18 * s, 0x5a4fa6);
      const cc = i % 3 === 0 ? 0xffd77a : (i % 3 === 1 ? 0xc4a8ff : 0x8fd8ff);
      putG(x + 0.02 * s, 0.27 * s, z, 0.12 * s, 0.22 * s, 0.12 * s, cc);
      putG(x - 0.11 * s, 0.2 * s, z + 0.06, 0.08 * s, 0.14 * s, 0.08 * s, cc);
      putG(x + 0.13 * s, 0.18 * s, z - 0.03, 0.07 * s, 0.12 * s, 0.07 * s, cc);
    }
    foreground.add(makeInstances(FG, 0xffffff, false, false, 1));
  }

  // 用与其它场景一致的批量构建（局部实现避免额外依赖）
  parent.add(makeInstances(B, 0xffffff, true, true, 0.92));
  parent.add(makeGlowInstances(GLOW));
  parent.add(makeGlowInstances(BF));

  let tt = 0;
  function update(dt) {
    tt += dt;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i].mesh;
      m.position.y = motes[i].baseY + Math.sin(tt * 1.1 + motes[i].ph) * 0.16;
      m.position.x = motes[i].x + Math.sin(tt * 0.6 + motes[i].ph * 1.7) * 0.16;
      m.rotation.x = tt * 0.8 + motes[i].ph;
      m.rotation.y = tt * 1.1 + motes[i].ph * 0.6;
      const sc = 0.8 + Math.abs(Math.sin(tt * 1.6 + motes[i].ph)) * 0.5;
      m.scale.setScalar(sc);
    }
  }
  return { group: parent, update: update, backdrop: back };
}

function makeInstances(boxes, color, castShadow, receiveShadow, roughness) {
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: color, roughness: roughness == null ? 0.9 : roughness, metalness: 0 }),
    boxes.length
  );
  fillInstances(mesh, boxes);
  mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  return mesh;
}
function fillInstances(mesh, boxes) {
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
}
function makeGlowInstances(boxes) {
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    boxes.length
  );
  fillInstances(mesh, boxes);
  mesh.frustumCulled = false;
  return mesh;
}

// ============================================================
// 惊破天道具
// ============================================================
// 月亮（长得像死星的月球）：灰紫体素球 + 正面超级激光碟
export function createMoonModel() {
  const g = new THREE.Group();
  const V = 0.056, s = new VoxSet();
  for (let x = -6; x <= 6; x++) for (let y = -6; y <= 6; y++) for (let z = -6; z <= 6; z++) {
    const d = x * x + y * y + z * z;
    if (d > 38 || d < 22) continue;
    const n = (x * 31 + y * 17 + z * 13) % 7;
    let c = n < 2 ? "#9aa0b8" : (n < 4 ? "#b8bed3" : (n < 6 ? "#8389a3" : "#c7cce0"));
    // 正面（y=-6 方向，+Z）的圆碟凹坑用深色
    if (y <= -5 && Math.hypot(x, z) <= 2.6) c = "#3b3f58";
    if (y <= -5 && Math.hypot(x, z) <= 1.3) c = "#5c6484";
    s.set(x, y, z, c);
  }
  const body = buildVoxelGroup(s, V, [0, 0, 0], {});
  body.rotation.y = 0;
  g.add(body);
  // 超级激光碟（始终朝镜头）
  const dish = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.145, 20), new THREE.MeshBasicMaterial({ color: 0x2b2e44, side: THREE.DoubleSide }));
  const inner = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshBasicMaterial({ color: 0x151726, side: THREE.DoubleSide }));
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), new THREE.MeshBasicMaterial({ color: 0x7fe9a8, transparent: true, opacity: 0.85 }));
  core.position.z = 0.004;
  dish.add(ring); dish.add(inner); dish.add(core);
  dish.position.set(-0.04, 0.02, 0.375);
  g.add(dish);
  g.userData.dish = dish; g.userData.core = core;
  return g;
}

export function createSolFireball() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: 0xfff0a8 }));
  const mid = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.78 }));
  const outer = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), new THREE.MeshBasicMaterial({ color: 0xff4d3a, transparent: true, opacity: 0.36 }));
  g.add(core); g.add(mid); g.add(outer);
  // 体素火舌
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  [[-0.3, 0.08, 0], [0.28, -0.06, 0.05], [0.05, 0.28, -0.08], [-0.06, -0.25, 0.1]].forEach(function (p, i) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), i % 2 ? flameMat : new THREE.MeshBasicMaterial({ color: 0xff6b3a }));
    b.position.set(p[0], p[1], p[2]);
    g.add(b);
  });
  g.userData.core = core; g.userData.mid = mid; g.userData.outer = outer;
  return g;
}

// 地刺（地底升起的水晶尖刺）
export function createTerraSpike() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xa98cff, emissive: 0x4d2c9a, emissiveIntensity: 0.6, roughness: 0.35, flatShading: true });
  const matD = new THREE.MeshStandardMaterial({ color: 0x6a4ad6, emissive: 0x2a145e, emissiveIntensity: 0.5, roughness: 0.4, flatShading: true });
  const center = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.78, 4), mat);
  center.position.y = 0.39;
  const s1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.48, 4), matD);
  s1.position.set(-0.2, 0.24, 0.05); s1.rotation.z = 0.2;
  const s2 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 4), matD);
  s2.position.set(0.2, 0.21, -0.04); s2.rotation.z = -0.24;
  g.add(center); g.add(s1); g.add(s2);
  return g;
}

// ---------- 半血全屏流星：陨石（火核 + 熔岩壳 + 拖尾）与地面预警圈 ----------
let _meteorAssets = null;
function meteorAssets() {
  if (_meteorAssets) return _meteorAssets;
  _meteorAssets = {
    box: new THREE.BoxGeometry(1, 1, 1),
    rockGeo: new THREE.DodecahedronGeometry(0.23, 0),
    hotGeo: new THREE.IcosahedronGeometry(0.14, 0),
    haloGeo: new THREE.IcosahedronGeometry(0.36, 0),
    rockMat: new THREE.MeshStandardMaterial({ color: 0x5b3b57, emissive: 0xff4d2a, emissiveIntensity: 0.6, roughness: 0.72, flatShading: true }),
    hotMat: new THREE.MeshBasicMaterial({ color: 0xfff3b0 }),
    haloMat: new THREE.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: 0.5, depthWrite: false }),
    trailA: new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.72, depthWrite: false }),
    trailB: new THREE.MeshBasicMaterial({ color: 0xff5a8c, transparent: true, opacity: 0.5, depthWrite: false }),
    warnRingGeo: new THREE.RingGeometry(0.58, 0.72, 28),
    warnFillGeo: new THREE.CircleGeometry(0.58, 24),
    warnRingMat: new THREE.MeshBasicMaterial({ color: 0xff6b9a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
    warnFillMat: new THREE.MeshBasicMaterial({ color: 0xffa24d, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
  };
  return _meteorAssets;
}
// 流星本体：拖尾沿本地 +Y（朝向天空来向），调用方把 +Y 对齐到来向，陨石头朝落点
export function createMeteor() {
  const A = meteorAssets();
  const g = new THREE.Group();
  const rock = new THREE.Mesh(A.rockGeo, A.rockMat);
  const hot = new THREE.Mesh(A.hotGeo, A.hotMat);
  hot.position.set(0, -0.06, 0.07);
  const halo = new THREE.Mesh(A.haloGeo, A.haloMat);
  g.add(rock); g.add(hot); g.add(halo);
  for (let i = 0; i < 6; i++) {
    const sc = 0.22 - i * 0.026;
    const b = new THREE.Mesh(A.box, i % 2 ? A.trailB : A.trailA);
    b.scale.set(sc, sc, sc);
    b.position.set(Math.sin(i * 1.7) * 0.07, 0.22 + i * 0.23, Math.cos(i * 1.3) * 0.06);
    g.add(b);
  }
  g.userData = { rock: rock, hot: hot, halo: halo };
  return g;
}
// 地面预警圈（XZ 平面）
export function createMeteorWarn() {
  const A = meteorAssets();
  const g = new THREE.Group();
  const ring = new THREE.Mesh(A.warnRingGeo, A.warnRingMat);
  ring.rotation.x = -Math.PI / 2;
  const fill = new THREE.Mesh(A.warnFillGeo, A.warnFillMat);
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.002;
  g.add(ring); g.add(fill);
  g.userData = { ring: ring, fill: fill };
  return g;
}

// Astra 脚下的星穹光环
export function createAstraAura() {
  const g = new THREE.Group();
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 6, 28), new THREE.MeshBasicMaterial({ color: 0xb79cff, transparent: true, opacity: 0.85 }));
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.016, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.65 }));
  const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.034, 6, 22), new THREE.MeshBasicMaterial({ color: 0xff5ad6, transparent: true, opacity: 0.55 }));
  r1.rotation.x = Math.PI / 2; r2.rotation.x = Math.PI / 2; r3.rotation.x = Math.PI / 2;
  r3.position.y = 0.9; r3.rotation.x = 0.5;
  g.add(r1); g.add(r2); g.add(r3);
  g.userData.rings = [r1, r2, r3];
  return g;
}

// ============================================================
// 3B 过场 / 半血流星倒计时 / 星穹转场 DOM UI
// ============================================================
let ui3b = null;
export function get3BUI() {
  if (ui3b) return ui3b;
  const style = document.createElement("style");
  style.textContent = `
#ui3B { position:absolute; inset:0; pointer-events:none; font-family:"Microsoft YaHei","PingFang SC",sans-serif; z-index:45; overflow:hidden; }
#ui3B * { box-sizing:border-box; }
body.cine-3b .game-hud { display:none !important; }
#cosmicFade3B { position:absolute; inset:0; z-index:34; opacity:0; pointer-events:none; transition:opacity .4s ease;
  background:radial-gradient(circle at 50% 42%, #2a1c5e 0%, #120c2e 58%, #070514 100%); }
#cosmicFade3B.show { opacity:1; }
body.cine-3b #cosmicFade3B { display:none; }
#cine3B { position:absolute; inset:0; opacity:0; transition:opacity .28s ease; }
#cine3B.show { opacity:1; }
#cine3B .bar { position:absolute; left:0; right:0; height:9%; background:#0b0818; }
#cine3B .bar.top { top:0; }
#cine3B .bar.bottom { bottom:0; }
#cine3B .cap { position:absolute; top:11.5%; left:50%; transform:translateX(-50%); text-align:center; color:#fff8e8; text-shadow:2px 2px 0 #1a1238; white-space:nowrap; }
#cine3B .cap .kick { display:inline-block; margin-right:10px; padding:2px 12px; border-radius:999px; background:#ffdd3c; color:#1b2340; font-weight:900; font-size:15px; letter-spacing:1px; }
#cine3B .cap .ttl { font-weight:900; font-size:24px; letter-spacing:3px; color:#ffe9ff; text-shadow:2px 2px 0 #3b1766, -1px -1px 0 #3b1766; }
#cine3B .sub { position:absolute; bottom:11.5%; left:50%; transform:translateX(-50%); color:#e8dcff; font-weight:800; font-size:16px; letter-spacing:1.5px; text-shadow:2px 2px 0 #120c2e; white-space:nowrap; }
#cine3B .sub b { color:#ffdd3c; }
#meteor3B { position:absolute; left:50%; bottom:14%; transform:translateX(-50%); width:min(480px, 82%); padding:10px 16px 11px;
  background:rgba(22,12,44,0.9); border:3px solid #ff9a3c; border-radius:16px 10px 18px 11px; box-shadow:5px 5px 0 rgba(8,5,20,0.8); display:none; text-align:center; }
#meteor3B.show { display:block; }
#meteor3B .mt-title { color:#fff4d0; font-weight:900; font-size:19px; letter-spacing:1.5px; text-shadow:2px 2px 0 #2a145e; }
#meteor3B .mt-title b { color:#ffdd3c; font-size:23px; }
#meteor3B .mt-bar { margin:7px auto 5px; height:13px; background:#2a1c5e; border:2px solid #120c2e; border-radius:999px; overflow:hidden; }
#meteor3B .mt-fill { height:100%; width:0%; background:linear-gradient(90deg, #ff7ad9, #ff9a3c, #ffe36b); transition:width .08s linear; }
#meteor3B .mt-tip { color:#cbb8ff; font-weight:800; font-size:12.5px; letter-spacing:1px; }
@media (max-width: 520px), (hover: none) and (max-width: 900px) {
  /* 手机端：倒计时面板抬到方向键/摇杆上方，避免挡住闪避与普攻按钮 */
  #meteor3B { bottom: 30%; width: 88%; padding: 7px 10px 8px; }
  #meteor3B .mt-title { font-size: 16px; letter-spacing: 1px; }
  #meteor3B .mt-title b { font-size: 19px; }
  #meteor3B .mt-tip { font-size: 11px; letter-spacing: 0; white-space: normal; line-height: 1.35; }
}
`;
  document.head.appendChild(style);
  const stage = document.getElementById("stage") || document.body;
  const root = document.createElement("div");
  root.id = "ui3B";
  root.innerHTML =
    '<div id="cosmicFade3B"></div>' +
    '<div id="cine3B"><div class="bar top"></div><div class="bar bottom"></div>' +
      '<div class="cap"><span class="kick">星穹决战</span><span class="ttl">星穹之上 · Astra</span></div>' +
      '<div class="sub"></div>' +
    '</div>' +
    '<div id="meteor3B"><div class="mt-title">全屏流星！坚持 <b class="mt-time">15.0</b> 秒</div>' +
      '<div class="mt-bar"><div class="mt-fill"></div></div>' +
      '<div class="mt-tip">看准地面预警圈，用闪避（Shift / 手机闪避键）穿过去！</div></div>';
  stage.appendChild(root);
  const fadeEl = root.querySelector("#cosmicFade3B");
  const cineEl = root.querySelector("#cine3B");
  const kickEl = root.querySelector("#cine3B .kick");
  const ttlEl = root.querySelector("#cine3B .ttl");
  const subEl = root.querySelector("#cine3B .sub");
  const meteorEl = root.querySelector("#meteor3B");
  const mFill = meteorEl.querySelector(".mt-fill");
  const mTime = meteorEl.querySelector(".mt-time");
  ui3b = {
    fade: function (on) { fadeEl.classList.toggle("show", !!on); },
    cine: function (on, kicker, title, sub) {
      cineEl.classList.toggle("show", !!on);
      document.body.classList.toggle("cine-3b", !!on);
      if (kicker != null) kickEl.textContent = kicker;
      if (title != null) ttlEl.textContent = title;
      if (sub != null) subEl.innerHTML = sub;
    },
    cineSub: function (sub) { subEl.innerHTML = sub || ""; },
    meteor: function (on, ratio, remain) {
      meteorEl.classList.toggle("show", !!on);
      if (ratio != null) mFill.style.width = Math.max(0, Math.min(1, ratio)) * 100 + "%";
      if (remain != null) mTime.textContent = remain;
    }
  };
  return ui3b;
}
