// voxel_kit.js — 通用体素建模工具：VoxSet（整数格上色/挖空）+ 暴露面 + 顶点色 + 反壳描边
// 坐标约定沿用 soccer-train：x 横向（右正）、y 纵深（-y 为正面/朝镜头）、z 向上（米制按 V 缩放）
import * as THREE from "three";

const INK = "#2e2238";
const OUTLINE_PUSH = 0.19; // 体素单位，约等于角色描边的 0.0125 米 / 0.0686 米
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
function mixHex(a, b, t) {
  const A = hexLin(a), Bc = hexLin(b);
  const out = [0, 1, 2].map(function (i) {
    const v = A[i] * (1 - t) + Bc[i] * t;
    const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, s)) * 255).toString(16).padStart(2, "0");
  });
  return "#" + out.join("");
}

export class VoxSet {
  constructor() { this.map = new Map(); }
  static key(x, y, z) { return x + "," + y + "," + z; }
  set(x, y, z, c) { this.map.set(x + "," + y + "," + z, c); return this; }
  del(x, y, z) { this.map.delete(x + "," + y + "," + z); return this; }
  has(x, y, z) { return this.map.has(x + "," + y + "," + z); }
  box(x0, x1, y0, y1, z0, z1, c) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.map.set(x + "," + y + "," + z, c);
    return this;
  }
  carve(x0, x1, y0, y1, z0, z1) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.map.delete(x + "," + y + "," + z);
    return this;
  }
  // 在已有体素表面染色（前/后/侧表面）
  paintIf(x, y, z, c) { if (this.map.has(x + "," + y + "," + z)) this.map.set(x + "," + y + "," + z, c); return this; }
  clone() { const v = new VoxSet(); this.map.forEach(function (val, k) { v.map.set(k, val); }); return v; }
}

// 生成带暴露面 + 反壳描边的 Mesh Group；pivot 为体素顶点坐标（对应 three 原点）
export function buildVoxelGroup(voxSet, V, pivot, opts) {
  opts = opts || {};
  const map = voxSet instanceof VoxSet ? voxSet.map : voxSet;
  const px = pivot ? pivot[0] : 0, py = pivot ? pivot[1] : 0, pz = pivot ? pivot[2] : 0;
  const vox = new Set();
  map.forEach(function (v, k) { vox.add(k); });

  const quads = [];
  const nsum = new Map();
  map.forEach(function (hex, k) {
    const p = k.split(",");
    const x = +p[0], y = +p[1], z = +p[2];
    for (let d = 0; d < 6; d++) {
      const dx = DIRS[d][0], dy = DIRS[d][1], dz = DIRS[d][2];
      if (vox.has((x + dx) + "," + (y + dy) + "," + (z + dz))) continue;
      const pts = QUAD[d].map(function (c) { return [x + c[0], y + c[1], z + c[2]]; });
      quads.push({ pts: pts, hex: hex, outline: opts.outline !== false });
      pts.forEach(function (q) {
        const kk = q[0] + "," + q[1] + "," + q[2];
        const a = nsum.get(kk) || [0, 0, 0];
        a[0] += dx; a[1] += dy; a[2] += dz;
        nsum.set(kk, a);
      });
    }
  });

  function toWorld(p) {
    return [(p[0] - px) * V, (p[2] - pz) * V, -(p[1] - py) * V];
  }
  const pos = [], nor = [], col = [], oPos = [], oNor = [], oCol = [];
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
    if (q.outline) {
      const och = mixHex(q.hex, INK, 0.82);
      const wp = q.pts.map(function (p) {
        const o = nsum.get(p[0] + "," + p[1] + "," + p[2]) || [0, 0, 0];
        return toWorld([
          p[0] + Math.max(-1, Math.min(1, o[0])) * OUTLINE_PUSH,
          p[1] + Math.max(-1, Math.min(1, o[1])) * OUTLINE_PUSH,
          p[2] + Math.max(-1, Math.min(1, o[2])) * OUTLINE_PUSH
        ]);
      });
      pushQuad(oPos, oNor, oCol, wp, och);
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
  const grp = new THREE.Group();
  const gv = geo(pos, nor, col);
  if (gv) {
    const m = new THREE.Mesh(gv, MAT_VOX);
    m.castShadow = opts.castShadow !== false;
    m.receiveShadow = true;
    grp.add(m);
  }
  const go = geo(oPos, oNor, oCol);
  if (go) grp.add(new THREE.Mesh(go, MAT_OUTLINE));
  return grp;
}

// 简易文字贴片（招牌 / 车牌 / 贴纸）：返回朝向 +Z（面向相机）的 PlaneMesh
export function makeTextPlane(text, wM, hM, opt) {
  opt = opt || {};
  const cw = opt.cw || 512, ch = opt.ch || Math.round(cw * hM / wM);
  const cv = document.createElement("canvas");
  cv.width = cw; cv.height = ch;
  const g = cv.getContext("2d");
  if (opt.bg) { g.fillStyle = opt.bg; g.fillRect(0, 0, cw, ch); }
  if (opt.border) {
    g.strokeStyle = opt.border; g.lineWidth = opt.borderW || 14;
    const r = 26;
    g.beginPath();
    g.moveTo(r, 8); g.lineTo(cw - r, 8); g.quadraticCurveTo(cw - 8, 8, cw - 8, r);
    g.lineTo(cw - 8, ch - r); g.quadraticCurveTo(cw - 8, ch - 8, cw - r, ch - 8);
    g.lineTo(r, ch - 8); g.quadraticCurveTo(8, ch - 8, 8, ch - r);
    g.lineTo(8, r); g.quadraticCurveTo(8, 8, r, 8); g.closePath(); g.stroke();
  }
  let lines;
  if (opt.lines) lines = opt.lines;
  else if (Array.isArray(text)) lines = text.map(function (l) { return typeof l === "string" ? { t: l } : l; });
  else lines = [{ t: text, size: opt.size || Math.round(ch * 0.56), color: opt.color || "#1b2340" }];
  const totalH = lines.reduce(function (a, l) { return a + (l.size || 64) * 1.12; }, 0);
  let y = (ch - totalH) / 2;
  lines.forEach(function (l) {
    const size = l.size || 64;
    g.font = (l.weight || 900) + " " + size + 'px "Microsoft YaHei","PingFang SC",sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    if (l.stroke) { g.lineWidth = l.strokeW || 10; g.strokeStyle = l.stroke; g.lineJoin = "round"; g.strokeText(l.t, cw / 2 + (l.dx || 0), y + size * 0.56); }
    g.fillStyle = l.color || "#1b2340";
    g.fillText(l.t, cw / 2 + (l.dx || 0), y + size * 0.56);
    y += size * 1.12;
  });
  if (opt.after) opt.after(g, cw, ch);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: opt.transparent !== false, side: opt.side || THREE.FrontSide, depthWrite: opt.depthWrite !== false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), mat);
  mesh.renderOrder = opt.renderOrder || 0;
  return mesh;
}
