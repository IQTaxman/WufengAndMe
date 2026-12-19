// story_sketch.js — 手绘草图工具 + 第 1 幕静态背景（狂扁小朋友式粗黑描边、平涂、涂鸦）
export const INK = "#141414";

export function rnd(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
export function wob(seed, amp) { return (rnd(seed) - 0.5) * 2 * amp; }

// 抖动折线 / 曲线
export function traceRough(ctx, pts, closed, jitter, seed) {
  const n = pts.length;
  const total = closed ? n : n - 1;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] + wob(seed, jitter), pts[0][1] + wob(seed + 1, jitter));
  for (let i = 0; i < total; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const mx = (a[0] + b[0]) / 2 + wob(seed + i * 2 + 10, jitter * 1.35);
    const my = (a[1] + b[1]) / 2 + wob(seed + i * 2 + 11, jitter * 1.35);
    ctx.quadraticCurveTo(mx, my,
      b[0] + wob(seed + i * 2 + 12, jitter * 0.7),
      b[1] + wob(seed + i * 2 + 13, jitter * 0.7));
  }
  if (closed) ctx.closePath();
}
export function inkPath(ctx, pts, closed, jitter, seed, lw, fill, stroke) {
  traceRough(ctx, pts, closed, jitter, seed);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw) {
    ctx.strokeStyle = stroke || INK;
    ctx.lineWidth = lw;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
  }
}
// 椭圆/多边形近似点集
export function blobPts(cx, cy, rx, ry, n, seed, amp) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 1 + wob(seed + i * 3.1, (amp != null ? amp : 0.12));
    pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
  }
  return pts;
}
// 涂鸦排线
export function scribble(ctx, x0, y0, x1, y1, color, n, seed, lw, len) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw || 3;
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd(seed + i * 3.7) * (x1 - x0);
    const y = y0 + rnd(seed + i * 7.3 + 1.1) * (y1 - y0);
    const L = (len || 30) * (0.5 + rnd(seed + i * 1.9));
    const a = -0.5 + rnd(seed + i * 5.1) * 1.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + wob(seed + i, 4), y + Math.sin(a) * L * 0.5 + wob(seed + i + 2, 4), x + Math.cos(a) * L, y + Math.sin(a) * L);
    ctx.stroke();
  }
  ctx.restore();
}
// 手写感文字：逐字抖动、轻微旋转
export function roughText(ctx, text, x, y, size, opts) {
  opts = opts || {};
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(opts.rot || 0);
  ctx.font = (opts.weight || 900) + " " + size + 'px "Comic Sans MS", "幼圆", "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const chars = Array.from(text);
  const widths = chars.map(function (c) { return ctx.measureText(c).width; });
  const total = widths.reduce(function (a, b) { return a + b; }, 0);
  let cur = -total / 2;
  const seedBase = opts.seed || 1;
  for (let i = 0; i < chars.length; i++) {
    const w = widths[i];
    const jx = wob(seedBase + i * 7, 1.2);
    const jy = wob(seedBase + i * 13, opts.jit != null ? opts.jit : 1.6);
    ctx.save();
    ctx.translate(cur + w / 2 + jx, jy);
    ctx.rotate(wob(i * 3 + seedBase, opts.rotJit != null ? opts.rotJit : 0.035));
    if (opts.stroke) {
      ctx.lineWidth = opts.strokeW || Math.max(4, size * 0.16);
      ctx.strokeStyle = opts.stroke;
      ctx.lineJoin = "round";
      ctx.strokeText(chars[i], 0, 0);
    }
    ctx.fillStyle = opts.fill || INK;
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    cur += w + (opts.spacing || 0);
  }
  ctx.restore();
}

// ---------------------------------------------------------------
// 静态背景：儿童公园门口（参照狂扁小朋友场景：歪歪扭扭的粗线、平涂、涂鸦）
// ---------------------------------------------------------------
export function buildStoryBg() {
  const c = document.createElement("canvas");
  c.width = 1280; c.height = 720;
  const g = c.getContext("2d");
  g.lineJoin = "round"; g.lineCap = "round";

  // ---- 天空 ----
  const sky = g.createLinearGradient(0, 0, 0, 440);
  sky.addColorStop(0, "#4fb0ee"); sky.addColorStop(0.55, "#8bd4ff"); sky.addColorStop(1, "#cdefff");
  g.fillStyle = sky; g.fillRect(0, 0, 1280, 460);
  // 天空深色涂抹
  scribble(g, 0, 0, 1280, 120, "rgba(20,90,175,.28)", 46, 3.3, 14, 130);
  scribble(g, 760, 0, 1280, 70, "rgba(10,70,150,.22)", 18, 7.7, 16, 150);
  // 云
  function cloud(cx, cy, s, seed) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = Math.PI + (i / 9) * Math.PI;
      pts.push([cx + Math.cos(a) * 90 * s * (0.9 + wob(seed + i, 0.16)), cy - Math.sin(a) * 42 * s * (0.8 + wob(seed + i + 4, 0.22))]);
    }
    pts.push([cx + 92 * s, cy + 10 * s], [cx - 92 * s, cy + 10 * s]);
    inkPath(g, pts, true, 5, seed, 6, "#ffffff");
    scribble(g, cx - 60 * s, cy - 12 * s, cx + 60 * s, cy + 8 * s, "rgba(120,180,230,.5)", 7, seed + 2, 6, 26);
  }
  cloud(255, 96, 1.15, 11); cloud(720, 74, 0.85, 23); cloud(1045, 150, 1.0, 31);

  // ---- 远处灌木 / 树丛 ----
  const hedge1 = [];
  for (let x = -40; x <= 1320; x += 90) hedge1.push([x, 300 - 30 * Math.abs(Math.sin(x * 0.011 + 1)) - 16 * rnd(x)]);
  hedge1.push([1320, 400], [-40, 400]);
  inkPath(g, hedge1, true, 6, 41, 7, "#3f7c3a");
  const hedge2 = [];
  for (let x = -40; x <= 1320; x += 70) hedge2.push([x, 345 - 24 * Math.abs(Math.sin(x * 0.017 + 4))]);
  hedge2.push([1320, 430], [-40, 430]);
  inkPath(g, hedge2, true, 5, 43, 6, "#5d9e47");
  scribble(g, 0, 300, 1280, 400, "rgba(20,60,25,.55)", 54, 47, 5, 46);
  scribble(g, 0, 330, 1280, 420, "rgba(140,200,90,.55)", 34, 53, 5, 38);
  // 几棵树
  function tree(x, h, seed) {
    inkPath(g, [[x - 12, 360], [x - 8, 360 - h], [x + 8, 360 - h], [x + 12, 360]], true, 3, seed, 6, "#8a5a34");
    const pts = blobPts(x, 360 - h - 34, 54, 48, 12, seed + 5, 0.16);
    inkPath(g, pts, true, 4, seed + 6, 6, "#4f9140");
    scribble(g, x - 40, 360 - h - 66, x + 40, 360 - h - 6, "rgba(25,70,25,.5)", 9, seed + 8, 5, 34);
    scribble(g, x - 34, 360 - h - 70, x + 20, 360 - h - 30, "rgba(150,210,100,.55)", 6, seed + 9, 5, 24);
  }
  tree(430, 120, 71); tree(760, 150, 77); tree(1180, 130, 83);

  // ---- 左侧粉色楼房 ----
  inkPath(g, [[24, 332], [24, 96], [78, 96], [78, 72], [206, 72], [206, 110], [252, 110], [252, 332]], true, 5, 91, 7, "#f2a4c8");
  scribble(g, 34, 90, 244, 320, "rgba(210,110,160,.55)", 22, 93, 7, 50);
  // 屋顶小旗
  g.strokeStyle = INK; g.lineWidth = 6;
  g.beginPath(); g.moveTo(62, 74); g.lineTo(62, 18); g.stroke();
  inkPath(g, [[62, 22], [128, 34], [62, 50]], true, 3, 95, 5, "#ff5a4a");
  // 窗户
  function win(x, y, w, h, seed) {
    inkPath(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true, 3, seed, 6, "#bfe9ff");
    g.strokeStyle = INK; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x + 6, y + h - 8); g.lineTo(x + w * 0.45, y + 8); g.stroke();
  }
  win(48, 120, 42, 44, 101); win(110, 120, 42, 44, 103); win(172, 120, 42, 44, 107);
  win(48, 190, 42, 44, 109); win(110, 190, 42, 44, 113); win(172, 190, 42, 44, 127);
  // 门
  inkPath(g, [[102, 332], [102, 276], [160, 276], [160, 332]], true, 3, 131, 6, "#7b4a2a");
  g.fillStyle = "#ffd84d"; g.beginPath(); g.arc(148, 306, 5, 0, 6.3); g.fill();
  g.strokeStyle = INK; g.lineWidth = 3; g.stroke();

  // ---- 右侧水塔 ----
  g.strokeStyle = INK; g.lineWidth = 6;
  // 支架
  [[1108, 448], [1128, 190]].forEach(function () {});
  inkPath(g, [[1096, 450], [1132, 188], [1148, 188], [1176, 450]], true, 4, 141, 6, "#a2502f");
  inkPath(g, [[1206, 450], [1180, 188], [1164, 188], [1150, 450]], true, 4, 143, 6, "#a2502f");
  g.strokeStyle = INK; g.lineWidth = 5;
  g.beginPath(); g.moveTo(1112, 390); g.lineTo(1168, 330); g.lineTo(1118, 270); g.moveTo(1176, 390); g.lineTo(1150, 330); g.lineTo(1180, 270); g.moveTo(1136, 250); g.lineTo(1164, 250); g.stroke();
  // 水箱
  inkPath(g, [[1080, 188], [1080, 120], [1096, 86], [1162, 74], [1228, 86], [1246, 120], [1246, 188]], true, 4, 151, 7, "#f4f1e8");
  scribble(g, 1088, 100, 1240, 184, "rgba(140,150,160,.45)", 16, 153, 6, 42);
  g.strokeStyle = INK; g.lineWidth = 5;
  g.beginPath(); g.moveTo(1082, 132); g.lineTo(1244, 132); g.moveTo(1082, 168); g.lineTo(1244, 168); g.stroke();
  roughText(g, "水", 1164, 152, 34, { fill: "#e05555", stroke: "#fff", strokeW: 6, seed: 155 });

  // ---- 栅栏（铁丝网，儿童公园）----
  function fenceRun(x0, x1) {
    // 斜网格
    g.save();
    g.beginPath(); g.rect(x0, 258, x1 - x0, 190); g.clip();
    const line = function (a, b, c2, d) { g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); };
    g.strokeStyle = "rgba(18,18,18,.92)"; g.lineWidth = 2.6;
    for (let x = x0 - 220; x < x1 + 220; x += 30) {
      line(x + wob(x, 3), 258, x + 190 + wob(x + 2, 3), 448);
      line(x + 190 + wob(x + 5, 3), 258, x + wob(x + 7, 3), 448);
    }
    g.restore();
    // 横栏与立柱
    g.strokeStyle = INK; g.lineWidth = 8;
    g.beginPath(); g.moveTo(x0, 258); g.lineTo(x1, 258); g.moveTo(x0, 444); g.lineTo(x1, 444); g.stroke();
    for (let x = x0; x <= x1; x += 130) {
      inkPath(g, [[x - 7, 252], [x + 7, 252], [x + 8, 456], [x - 8, 456]], true, 3, x + 3, 5, "#3b3b3b");
    }
  }
  // 栅栏在公园大门处留缺口：900..1050
  fenceRun(0, 900);
  fenceRun(1050, 1280);

  // ---- 公园大门（歪歪扭扭的木牌坊）----
  inkPath(g, [[876, 456], [900, 222], [922, 222], [912, 456]], true, 4, 161, 7, "#9a6335");
  inkPath(g, [[1028, 456], [1034, 222], [1056, 222], [1064, 456]], true, 4, 163, 7, "#9a6335");
  inkPath(g, [[866, 236], [884, 192], [1070, 188], [1088, 232], [1074, 244], [876, 248]], true, 4, 167, 7, "#b5773f");
  // 门匾
  inkPath(g, [[898, 194], [892, 148], [1054, 144], [1050, 190]], true, 4, 171, 7, "#ffe58a");
  roughText(g, "儿童公园", 972, 168, 36, { fill: "#c0392b", stroke: "#fff", strokeW: 5, seed: 173, rotJit: 0.05 });
  // 门里透出的路和灌木
  inkPath(g, [[912, 448], [940, 380], [1016, 380], [1044, 448]], true, 4, 175, 5, "#d8c8a4");
  inkPath(g, blobPts(930, 388, 34, 26, 9, 177, 0.2), true, 4, 179, 5, "#5d9e47");
  inkPath(g, blobPts(1020, 392, 30, 22, 9, 181, 0.2), true, 4, 183, 5, "#4f9140");

  // ---- 紫色三角牌（车）----
  g.strokeStyle = INK; g.lineWidth = 7;
  g.beginPath(); g.moveTo(838, 332); g.lineTo(846, 452); g.stroke();
  inkPath(g, [[836, 250], [782, 332], [890, 336]], true, 4, 191, 8, "#7b3fe4");
  inkPath(g, [[836, 268], [798, 324], [874, 327]], true, 3, 193, 5, "#ffffff");
  // 小汽车图标
  inkPath(g, [[806, 320], [806, 306], [818, 306], [824, 294], [846, 294], [852, 306], [862, 306], [862, 320]], true, 2.5, 197, 4, "#ffffff");
  g.fillStyle = "#7b3fe4";
  g.beginPath(); g.arc(818, 321, 5, 0, 6.3); g.fill();
  g.beginPath(); g.arc(850, 321, 5, 0, 6.3); g.fill();

  // ---- 歪脖子欢迎牌 ----
  inkPath(g, [[1158, 470], [1168, 628], [1196, 628], [1188, 470]], true, 4, 201, 7, "#a9663a");
  g.save();
  g.translate(1184, 414); g.rotate(-0.075);
  inkPath(g, [[-102, -74], [104, -80], [108, 70], [-98, 76]], true, 5, 207, 8, "#f6efd8");
  scribble(g, -88, -60, 92, 60, "rgba(160,130,80,.25)", 10, 211, 5, 44);
  roughText(g, "WELCOME TO", 0, -48, 21, { fill: "#2f2f2f", seed: 213, rotJit: 0.04 });
  roughText(g, "儿童公园", 2, 2, 44, { fill: "#1f4fa8", stroke: "#fff", strokeW: 7, seed: 217, rotJit: 0.05 });
  roughText(g, "KIDS PARK", 0, 46, 22, { fill: "#2f2f2f", seed: 219, rotJit: 0.04 });
  g.restore();

  // ---- 沥青路 ----
  const road = [];
  road.push([-20, 446], [1300, 444], [1300, 606], [-20, 606]);
  inkPath(g, [[-20, 448], [640, 444], [1300, 448], [1300, 602], [640, 600], [-20, 604]], true, 5, 231, 7, "#585d63");
  scribble(g, 0, 460, 1280, 600, "rgba(35,38,42,.5)", 44, 233, 8, 60);
  scribble(g, 0, 460, 1280, 600, "rgba(130,136,142,.35)", 26, 237, 6, 44);
  // 裂缝
  g.strokeStyle = "rgba(20,20,20,.65)"; g.lineWidth = 3.5;
  [[140, 560], [180, 574], [230, 566], [300, 588]].forEach(function () {});
  const cracks = [[[90, 520], [140, 536], [120, 560], [170, 579]], [[660, 578], [700, 566], [742, 590]], [[1010, 500], [1044, 520], [1090, 508]]];
  cracks.forEach(function (c) { g.beginPath(); g.moveTo(c[0][0], c[0][1]); for (let i = 1; i < c.length; i++) g.lineTo(c[i][0], c[i][1]); g.stroke(); });

  // ---- 前景草地 ----
  const grass = [];
  for (let x = -30; x <= 1310; x += 80) grass.push([x, 602 + wob(x, 5)]);
  grass.push([1310, 730], [-30, 730]);
  inkPath(g, grass, true, 5, 241, 7, "#6cc44a");
  scribble(g, 0, 606, 1280, 716, "rgba(35,110,35,.5)", 60, 243, 7, 52);
  scribble(g, 0, 606, 1280, 716, "rgba(160,230,110,.55)", 34, 247, 6, 40);
  // 小花
  function flower(x, y, col) {
    g.fillStyle = col;
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; g.beginPath(); g.arc(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 5, 0, 6.3); g.fill(); }
    g.fillStyle = "#ffe066"; g.beginPath(); g.arc(x, y, 4.4, 0, 6.3); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
  }
  flower(70, 668, "#ffb7d0"); flower(330, 692, "#fff6a8"); flower(600, 664, "#ffd0e4"); flower(980, 688, "#fff6a8"); flower(1240, 660, "#ffb7d0");
  // 左侧小邮箱
  inkPath(g, [[36, 606], [40, 520], [52, 520], [54, 606]], true, 3, 251, 6, "#8a5a34");
  inkPath(g, [[16, 470], [22, 498], [18, 528], [74, 530], [80, 498], [72, 466], [44, 458]], true, 4, 253, 6, "#d9483b");
  roughText(g, "邮", 46, 498, 22, { fill: "#ffffff", seed: 257 });
  // 小草丛
  for (let i = 0; i < 12; i++) {
    const x = 40 + i * 108 + wob(i * 9, 20), y = 646 + wob(i * 5, 14);
    g.strokeStyle = "rgba(25,80,25,.8)"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7, y - 14); g.moveTo(x, y); g.lineTo(x + 2, y - 18); g.moveTo(x, y); g.lineTo(x + 9, y - 12); g.stroke();
  }
  return c;
}
