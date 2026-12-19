// 体素 AI 娘小人：模型来自喵佬 meow-ai-arena / soccer-train 的 voxchars/*.py
// 由 tools/export_soccer_models.py 导出成 models_data.js
// 渲染规则照搬 soccer-train：只画暴露面、面漆、薄贴片、向外推开的反壳描边、顶点色
// v0.2 起在构建时按体素高度自动拆分肘 / 膝 / 腰关节，供程序化表演系统驱动
import * as THREE from "three";
import { MODELS } from "./models_data.js";

// soccer-train 规格：1 世界单位 = 1 米；一格 = 0.07 × CHAR_SCALE(1.4 × char_k 0.7) = 0.0686 米
// 主角 DeepSeek 约 20 格高 ≈ 1.37 米（cfg.voxel 可覆盖）
export const VOX = 0.07 * 1.4 * 0.7;
const OUTLINE_BLOCKS = 0.0125 / 0.07; // 描边厚度：soccer-train 的 0.0125 m ÷ 每格 0.07
const OUTLINE_HEX = "#2E2238";

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const QUAD = [
  [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]],
  [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
  [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]
];

const MAT_VOX = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
const MAT_OUTLINE = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });

const linCache = {};
function hexLin(h) {
  if (linCache[h]) return linCache[h];
  const s = h.replace("#", "");
  const out = [0, 2, 4].map(function (i) {
    const c = parseInt(s.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  linCache[h] = out;
  return out;
}

function buildPartGeometry(pd, voxelW) {
  const piv = pd.pivot;
  const vox = new Map(), paint = new Map();
  pd.voxels.forEach(function (v) { vox.set(v[0] + "," + v[1] + "," + v[2], v[3]); });
  pd.paint.forEach(function (p) { paint.set(p[0] + "," + p[1] + "," + p[2] + "," + p[3], p[4]); });

  const quads = []; // {pts:[[x,y,z]x4], hex, outline:bool}
  const nsum = new Map();
  pd.voxels.forEach(function (v) {
    const x = v[0], y = v[1], z = v[2], base = v[3];
    for (let d = 0; d < 6; d++) {
      const dx = DIRS[d][0], dy = DIRS[d][1], dz = DIRS[d][2];
      if (vox.has((x + dx) + "," + (y + dy) + "," + (z + dz))) continue;
      const pts = QUAD[d].map(function (c) { return [x + c[0], y + c[1], z + c[2]]; });
      quads.push({ pts: pts, hex: paint.get(x + "," + y + "," + z + "," + d) || base, outline: true });
      pts.forEach(function (p) {
        const k = p[0] + "," + p[1] + "," + p[2];
        const a = nsum.get(k) || [0, 0, 0];
        a[0] += DIRS[d][0]; a[1] += DIRS[d][1]; a[2] += DIRS[d][2];
        nsum.set(k, a);
      });
    }
  });
  // 薄贴片（眼睛、裙边等）：六个面全给
  pd.slabs.forEach(function (s) {
    const x0 = s[0], x1 = s[1], y0 = s[2], y1 = s[3], z0 = s[4], z1 = s[5], hex = s[6];
    for (let d = 0; d < 6; d++) {
      const pts = QUAD[d].map(function (c) { return [c[0] ? x1 : x0, c[1] ? y1 : y0, c[2] ? z1 : z0]; });
      quads.push({ pts: pts, hex: hex, outline: false });
    }
  });

  const pos = [], nor = [], col = [], oPos = [], oNor = [], oCol = [];
  const olin = hexLin(OUTLINE_HEX);

  function toWorld(p) {
    // voxkit：Z 向上、面朝 -Y → three：Y 向上、面朝 +Z
    return [(p[0] - piv[0]) * voxelW, (p[2] - piv[2]) * voxelW, -(p[1] - piv[1]) * voxelW];
  }
  function pushQuad(P, N, C, w, hex) {
    const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]];
    const e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1];
    let ny = e1[2] * e2[0] - e1[0] * e2[2];
    let nz = e1[0] * e2[1] - e1[1] * e2[0];
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const c = hexLin(hex);
    [[0, 1, 2], [0, 2, 3]].forEach(function (t) {
      t.forEach(function (i) {
        P.push(w[i][0], w[i][1], w[i][2]);
        N.push(nx, ny, nz);
        C.push(c[0], c[1], c[2]);
      });
    });
  }

  quads.forEach(function (q) {
    const w = q.pts.map(toWorld);
    pushQuad(pos, nor, col, w, q.hex);
    if (q.outline && pd.outline) {
      const oc = hexLin(q.hex);
      const ocStr = "#" + [0, 1, 2].map(function (i) {
        const v = oc[i] * 0.2 + olin[i] * 0.8;
        const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
        return Math.round(Math.max(0, Math.min(1, s)) * 255).toString(16).padStart(2, "0");
      }).join("");
      const wp = q.pts.map(function (p) {
        const o = nsum.get(p[0] + "," + p[1] + "," + p[2]) || [0, 0, 0];
        return toWorld([
          p[0] + Math.max(-1, Math.min(1, o[0])) * OUTLINE_BLOCKS,
          p[1] + Math.max(-1, Math.min(1, o[1])) * OUTLINE_BLOCKS,
          p[2] + Math.max(-1, Math.min(1, o[2])) * OUTLINE_BLOCKS
        ]);
      });
      pushQuad(oPos, oNor, oCol, wp, ocStr);
    }
  });

  function geo(P, N, C) {
    if (!P.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
    return g;
  }
  return { vox: geo(pos, nor, col), outline: geo(oPos, oNor, oCol) };
}

// ---------- 自动拆关节的工具 ----------
function zRange(pd) {
  let mn = Infinity, mx = -Infinity;
  pd.voxels.forEach(function (v) { if (v[2] < mn) mn = v[2]; if (v[2] > mx) mx = v[2]; });
  return [mn, mx];
}
function calcCut(zr, frac) {
  const len = zr[1] - zr[0] + 1;
  let cut = zr[0] + Math.round(len * frac);
  cut = Math.max(zr[0] + 1, Math.min(zr[1], cut));
  return cut;
}
// 取某一高度以上 / 以下的体素子集，pivot 换成关节位置
function subPart(pd, zCut, high, pivotZ) {
  const pred = high ? function (z) { return z >= zCut; } : function (z) { return z < zCut; };
  return {
    pivot: [pd.pivot[0], pd.pivot[1], pivotZ],
    outline: pd.outline,
    voxels: pd.voxels.filter(function (v) { return pred(v[2]); }),
    paint: pd.paint.filter(function (p) { return pred(p[2]); }),
    slabs: pd.slabs.filter(function (s) { return pred((s[4] + s[5]) * 0.5); })
  };
}

export function buildVoxelChibi(cfg) {
  const modelKey = MODELS[cfg.model] ? cfg.model : "deepseek";
  const model = MODELS[modelKey];
  const baseVoxel = cfg.voxel || VOX;
  const voxelW = baseVoxel * model.scale;

  const root = new THREE.Group();
  const tilt = new THREE.Group(); // 屏幕平面内的倾斜/翻滚
  const yaw = new THREE.Group();  // 朝向与转圈
  const rig = new THREE.Group();  // 挤压拉伸与上下起伏
  root.add(tilt); tilt.add(yaw); yaw.add(rig);

  function wp(p) { return new THREE.Vector3(p[0] * voxelW, p[2] * voxelW, -p[1] * voxelW); }
  function meshGroup(pd) {
    const grp = new THREE.Group();
    const g = buildPartGeometry(pd, voxelW);
    if (g.vox) {
      const m = new THREE.Mesh(g.vox, MAT_VOX);
      m.castShadow = cfg.shadow !== false; m.receiveShadow = true;
      grp.add(m);
    }
    if (g.outline) grp.add(new THREE.Mesh(g.outline, MAT_OUTLINE));
    return grp;
  }

  const P = model.parts;
  const groups = {};

  // ---------- 下半身（裙摆等）+ 上半身（腰关节） ----------
  const bodyP = P.body.pivot;
  const bz = zRange(P.body);
  const cutWaist = calcCut(bz, 0.5);
  const bodyGrp = meshGroup(subPart(P.body, cutWaist, false, bodyP[2]));
  bodyGrp.position.copy(wp(bodyP));
  rig.add(bodyGrp);
  groups.body = bodyGrp;

  const torsoPivot = [bodyP[0], bodyP[1], cutWaist];
  const torsoGrp = meshGroup(subPart(P.body, cutWaist, true, cutWaist));
  torsoGrp.position.copy(wp(torsoPivot).sub(wp(bodyP)));
  bodyGrp.add(torsoGrp);
  groups.torso = torsoGrp;

  // ---------- 手臂：肩关节 + 肘关节 ----------
  ["armA", "armB"].forEach(function (nm) {
    const pd = P[nm]; if (!pd) return;
    const zr = zRange(pd);
    const cut = calcCut(zr, 0.6);
    const ap = pd.pivot;
    const upper = meshGroup(subPart(pd, cut, false, ap[2]));
    upper.position.copy(wp(ap).sub(wp(torsoPivot)));
    torsoGrp.add(upper);
    const elbowPivot = [ap[0], ap[1], cut];
    const fore = meshGroup(subPart(pd, cut, true, cut));
    fore.position.copy(wp(elbowPivot).sub(wp(ap)));
    upper.add(fore);
    groups[nm] = upper;
    groups[nm === "armA" ? "forearmA" : "forearmB"] = fore;
  });

  // ---------- 腿：髋关节 + 膝关节 ----------
  ["footA", "footB"].forEach(function (nm) {
    const pd = P[nm]; if (!pd) return;
    const zr = zRange(pd);
    const cut = calcCut(zr, 0.6);
    const hp = pd.pivot;
    const upper = meshGroup(subPart(pd, cut, false, hp[2]));
    upper.position.copy(wp(hp));
    rig.add(upper);
    const kneePivot = [hp[0], hp[1], cut];
    const shin = meshGroup(subPart(pd, cut, true, cut));
    shin.position.copy(wp(kneePivot).sub(wp(hp)));
    upper.add(shin);
    groups[nm] = upper;
    groups[nm === "footA" ? "shinA" : "shinB"] = shin;
  });

  // ---------- 头 ----------
  const headP = P.head.pivot;
  const headGrp = meshGroup(P.head);
  headGrp.position.copy(wp(headP).sub(wp(torsoPivot)));
  torsoGrp.add(headGrp);
  groups.head = headGrp;

  // ---------- 尾巴（挂在下半身） ----------
  if (P.tail) {
    const tailGrp = meshGroup(P.tail);
    tailGrp.position.copy(wp(P.tail.pivot).sub(wp(bodyP)));
    bodyGrp.add(tailGrp);
    groups.tail = tailGrp;
  }

  // ---------- 头挂件：后发、双马尾、表情贴片 ----------
  ["hairback", "tailL", "tailR", "face_open", "face_tight", "face_happy", "face_fierce"].forEach(function (nm) {
    const pd = P[nm]; if (!pd) return;
    const grp = meshGroup(pd);
    grp.position.copy(wp(pd.pivot).sub(wp(headP)));
    headGrp.add(grp);
    groups[nm] = grp;
  });

  const faceNames = ["open", "tight", "happy", "fierce"];
  const faces = {};
  const setFace = function (name) {
    // 没有单独做 face_fierce 的模型（Grok / MiniMax / Haiku / Llama 等）用 tight 顶替，避免表情消失
    if (name === "fierce" && !groups.face_fierce) name = "tight";
    if (!groups["face_" + name]) name = "open";
    faceNames.forEach(function (n) {
      const grp = groups["face_" + n];
      if (grp) grp.visible = (n === name);
    });
  };
  faceNames.forEach(function (n) { faces[n] = groups["face_" + n] || null; });
  setFace("open");

  let maxZ = 0;
  model.parts.head.voxels.forEach(function (v) { if (v[2] > maxZ) maxZ = v[2]; });
  const height = (maxZ + 1) * voxelW;

  return {
    root, tilt, yaw, rig, model, modelKey, baseVoxel, voxelW, height,
    color: model.color,
    body: groups.body || null,
    torso: groups.torso || null,
    head: groups.head || null,
    armA: groups.armA || null,
    armB: groups.armB || null,
    forearmA: groups.forearmA || null,
    forearmB: groups.forearmB || null,
    footA: groups.footA || null,
    footB: groups.footB || null,
    shinA: groups.shinA || null,
    shinB: groups.shinB || null,
    tail: groups.tail || null,
    hairback: groups.hairback || null,
    backHair: groups.hairback || null,
    tailL: groups.tailL || null,
    tailR: groups.tailR || null,
    twinL: groups.tailL || null,
    twinR: groups.tailR || null,
    faces, setFace
  };
}
