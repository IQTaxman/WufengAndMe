// story_fish.js — 大肥鱼（DeepSeek 蓝鲸女仆 Q 版）手绘卡通形象 + 鲸尾
import { INK, wob, inkPath, blobPts, scribble } from "./story_sketch.js";

const HAIR_D = "#233a9e";
const HAIR_M = "#3a75e3";
const HAIR_L = "#86e5ff";
const NAVY = "#2c3d8c";
const NAVY_L = "#4358b8";
const SKIN = "#ffe3c8";

// 鲸尾：原点为尾根，默认向左上翘
export function drawWhaleTail(ctx, px, py, angle, s, seed) {
  const S = 520 + (seed || 0) * 31;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.scale(s, s);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  // 尾身 + 尾鳍
  const tail = [[2, -5], [-22, -12], [-44, -26], [-60, -50], [-84, -68], [-102, -58], [-84, -42], [-68, -47], [-54, -30], [-38, -10], [-14, 8], [2, 8]];
  inkPath(ctx, tail, true, 2.5, S, 6, HAIR_M);
  // 白色肚皮
  inkPath(ctx, [[0, 4], [-16, 0], [-34, -14], [-48, -32], [-62, -48], [-68, -46], [-54, -28], [-36, -8], [-14, 4]], true, 2, S + 3, 4, "#ffffff", INK);
  // 高光
  ctx.strokeStyle = "rgba(160,235,255,.85)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-26, -16); ctx.quadraticCurveTo(-44, -34, -62, -52); ctx.stroke();
  ctx.restore();
}

// 站立 Q 版大肥鱼：原点在脚底中心；总高约 170（s=1）
export function drawBigFish(ctx, x, y, s, opts) {
  opts = opts || {};
  const pose = opts.pose || "stand";
  const face = opts.face || "open";
  const boil = opts.boil || 0;
  const S = 600 + boil * 41;
  const t = opts.t || 0;
  const tailAngle = opts.tailAngle != null ? opts.tailAngle : -0.08 + Math.sin(t * 4.5) * 0.16;
  ctx.save();
  ctx.translate(x, y);
  if (opts.tilt) ctx.rotate(opts.tilt);
  ctx.scale(s, s);

  // 鲸尾（在身后）
  drawWhaleTail(ctx, -12, -56, tailAngle, 0.92, seedFor(boil));

  // 后发（深蓝大波浪）+ 发梢挑染
  inkPath(ctx, blobPts(0, -104, 54, 50, 14, S + 1, 0.08), true, 3, S + 2, 6, HAIR_D);
  inkPath(ctx, [[-48, -86], [-58, -58], [-50, -40], [-38, -52], [-40, -78]], true, 2, S + 4, 5, HAIR_M);
  inkPath(ctx, [[48, -86], [58, -58], [50, -40], [38, -52], [40, -78]], true, 2, S + 6, 5, HAIR_M);
  inkPath(ctx, [[-54, -50], [-50, -40], [-42, -48]], true, 1.5, S + 8, 4, HAIR_L);
  inkPath(ctx, [[54, -50], [50, -40], [42, -48]], true, 1.5, S + 10, 4, HAIR_L);

  // 腿与鞋
  function leg(lx) {
    inkPath(ctx, [[lx - 6, -26], [lx + 6, -26], [lx + 5, -8], [lx - 5, -8]], true, 1.5, S + 11 + lx, 4.5, "#ffffff");
    inkPath(ctx, [[lx - 6, -17], [lx + 6, -17], [lx + 6, -13], [lx - 6, -13]], true, 1, S + 13 + lx, 2.5, "#4f8fe8");
    inkPath(ctx, blobPts(lx, -4, 10, 6, 8, S + 15 + lx, 0.08), true, 1.5, S + 17 + lx, 4.5, NAVY);
  }
  leg(-14); leg(14);

  // 裙子（钟形）
  inkPath(ctx, [[-19, -66], [-32, -58], [-48, -26], [-44, -18], [0, -16], [44, -18], [48, -26], [32, -58], [19, -66]], true, 2.5, S + 19, 5.5, NAVY);
  // 白衬裙荷叶边
  for (let i = -3; i <= 3; i++) {
    inkPath(ctx, blobPts(i * 12.5, -17, 8.5, 6, 7, S + 21 + i, 0.1), true, 1.2, S + 23 + i, 3.2, "#ffffff");
  }
  // 裙腰金线
  inkPath(ctx, [[-27, -54], [27, -54], [30, -48], [-30, -48]], true, 1.2, S + 25, 3, "#ffd66b");
  // 白围裙
  inkPath(ctx, [[-14, -62], [14, -62], [23, -30], [0, -24], [-23, -30]], true, 2, S + 27, 4, "#ffffff");
  // 围裙上的小鲸鱼
  inkPath(ctx, blobPts(-1, -42, 7, 5, 8, S + 29, 0.08), true, 1, S + 31, 2.8, "#3b8ff2");
  inkPath(ctx, [[5, -42], [12, -46], [10, -41], [5, -40]], true, 0.8, S + 33, 2.2, "#3b8ff2");
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-3.5, -43.5, 1.4, 0, 6.3); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-3.5, -43.5, 0.7, 0, 6.3); ctx.fill();
  // 领口白领 + 蓝领结
  inkPath(ctx, [[-14, -66], [0, -58], [14, -66], [9, -72], [0, -66], [-9, -72]], true, 1.2, S + 35, 3.5, "#ffffff");
  inkPath(ctx, [[0, -62], [-11, -68], [-10, -55], [0, -61], [10, -55], [11, -68]], true, 1.2, S + 37, 3.2, "#3fa8ff");

  // 手臂（白泡泡袖 + 小手臂）
  const armMode = opts.armMode || (pose === "hop" ? "up" : pose === "cheer" ? "rightUp" : "down");
  function arm(side) {
    // side: -1 左, +1 右
    const sx = side * 29, sy = -62;
    let hx, hy;
    if (armMode === "up") { hx = side * 46; hy = -96; }
    else if (armMode === "rightUp") { hx = side > 0 ? 52 : -40; hy = side > 0 ? -102 : -44; }
    else { hx = side * 42; hy = -40 + Math.sin(t * 3 + side) * 1.5; }
    ctx.strokeStyle = INK; ctx.lineWidth = 12; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = SKIN; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
    // 泡泡袖
    inkPath(ctx, blobPts(sx, sy, 10.5, 9.5, 8, S + 39 + side, 0.08), true, 1.5, S + 41 + side, 4, "#ffffff");
    // 小手
    inkPath(ctx, blobPts(hx, hy, 6.2, 6, 7, S + 43 + side, 0.08), true, 1.2, S + 45 + side, 3.2, SKIN);
  }
  arm(-1); arm(1);

  // 侧发（内扣包脸）
  inkPath(ctx, [[-44, -122], [-52, -100], [-50, -70], [-40, -50], [-32, -66], [-36, -98], [-34, -118]], true, 2, S + 47, 5, HAIR_M);
  inkPath(ctx, [[44, -122], [52, -100], [50, -70], [40, -50], [32, -66], [36, -98], [34, -118]], true, 2, S + 49, 5, HAIR_M);
  inkPath(ctx, [[-48, -68], [-41, -52], [-35, -66]], true, 1.5, S + 51, 4, HAIR_L);
  inkPath(ctx, [[48, -68], [41, -52], [35, -66]], true, 1.5, S + 53, 4, HAIR_L);

  // 鲸鳍耳
  inkPath(ctx, [[-44, -122], [-68, -138], [-66, -114], [-46, -106]], true, 2, S + 55, 4.8, "#5ac8f2");
  inkPath(ctx, [[-52, -120], [-62, -130], [-61, -116]], true, 1, S + 57, 2.5, "#bff0ff");
  inkPath(ctx, [[44, -122], [68, -138], [66, -114], [46, -106]], true, 2, S + 59, 4.8, "#5ac8f2");
  inkPath(ctx, [[52, -120], [62, -130], [61, -116]], true, 1, S + 61, 2.5, "#bff0ff");

  // 脸
  inkPath(ctx, blobPts(0, -108, 46, 43, 14, S + 63, 0.045), true, 2, S + 64, 5.5, SKIN);

  // 腮红
  ctx.save();
  ctx.fillStyle = "rgba(255,140,170,.75)";
  ctx.beginPath(); ctx.ellipse(-31, -90, 9, 5.5, 0, 0, 6.3); ctx.fill();
  ctx.beginPath(); ctx.ellipse(31, -90, 9, 5.5, 0, 0, 6.3); ctx.fill();
  ctx.strokeStyle = "rgba(240,90,130,.75)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
  [-35, -30, 27, 32].forEach(function (bx) {
    ctx.beginPath(); ctx.moveTo(bx, -88); ctx.lineTo(bx + 6, -94); ctx.stroke();
  });
  ctx.restore();

  // 眼睛
  function eye(cx) {
    if (face === "happy") {
      ctx.strokeStyle = INK; ctx.lineWidth = 5.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx - 13, -104); ctx.quadraticCurveTo(cx, -118, cx + 13, -104); ctx.stroke();
      return;
    }
    inkPath(ctx, blobPts(cx, -105, 14, 16.5, 10, S + 67 + cx, 0.05), true, 1.5, S + 69 + cx, 4.5, "#ffffff");
    const grad = ctx.createLinearGradient(0, -120, 0, -88);
    grad.addColorStop(0, "#17359f"); grad.addColorStop(0.55, "#2f8ff5"); grad.addColorStop(1, "#7fd8ff");
    inkPath(ctx, blobPts(cx, -104, 10, 13, 9, S + 71 + cx, 0.04), true, 1, S + 73 + cx, 0, grad);
    inkPath(ctx, blobPts(cx, -103, 4.6, 6.4, 7, S + 75 + cx, 0.06), true, 1, S + 77 + cx, 0, "#111a3a");
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(cx - 4, -110, 4.2, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 5, -97, 2.2, 0, 6.3); ctx.fill();
    // 上睫毛
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(cx - 14, -112); ctx.quadraticCurveTo(cx, -124, cx + 14, -112); ctx.stroke();
    if (face === "determined") {
      ctx.lineWidth = 4.5; ctx.lineCap = "round";
      const s2 = cx < 0 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(cx + s2 * 15, -125); ctx.lineTo(cx - s2 * 10, -119); ctx.stroke();
    }
  }
  eye(-19); eye(19);

  // 嘴
  if (face === "happy") {
    ctx.fillStyle = "#e2604f";
    inkPath(ctx, [[-11, -84], [0, -86], [11, -84], [6, -75], [0, -72], [-6, -75]], true, 1.2, S + 79, 3.5, "#e2604f");
    inkPath(ctx, [[-5, -77], [5, -77], [0, -73]], true, 1, S + 81, 2, "#ff9d8f");
  } else {
    ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-9, -84); ctx.quadraticCurveTo(0, -76, 9, -84); ctx.stroke();
    if (face === "determined") {
      ctx.beginPath(); ctx.moveTo(4, -86); ctx.lineTo(9, -84); ctx.stroke();
    }
  }

  // 刘海（盖住额头的大波浪）
  inkPath(ctx, [[-46, -116], [-48, -134], [-36, -152], [-14, -160], [12, -160], [34, -152], [47, -134], [46, -114], [38, -127], [32, -112], [25, -128], [17, -110], [10, -126], [2, -108], [-5, -124], [-12, -109], [-19, -126], [-27, -111], [-33, -127], [-40, -116]], true, 2.2, S + 83, 5, HAIR_M);
  // 刘海底边深色描线 already; 加浅色挑染
  inkPath(ctx, [[-38, -130], [-28, -146], [-18, -136], [-28, -134], [-36, -138]], true, 1.5, S + 85, 3, HAIR_L);
  inkPath(ctx, [[15, -136], [28, -142], [34, -128], [26, -132]], true, 1.5, S + 87, 3, HAIR_L);
  // 头顶深色发
  inkPath(ctx, blobPts(0, -142, 43, 24, 12, S + 89, 0.07), true, 2, S + 91, 5, HAIR_D);
  ctx.strokeStyle = "rgba(120,170,255,.8)"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-24, -152); ctx.quadraticCurveTo(-6, -160, 14, -156); ctx.stroke();

  // 呆毛
  ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-2, -158); ctx.bezierCurveTo(-6, -182, 16, -190, 26, -176); ctx.stroke();
  ctx.strokeStyle = HAIR_M; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-2, -158); ctx.bezierCurveTo(-6, -182, 16, -190, 26, -176); ctx.stroke();

  // 白色蕾丝发带（一排小圆）
  for (let i = -3; i <= 3; i++) {
    const a = -Math.PI / 2 + i * 0.3;
    const bx = Math.cos(a) * 44, by = -124 + Math.sin(a) * 42;
    inkPath(ctx, blobPts(bx, by, 8, 7.5, 7, S + 93 + i, 0.1), true, 1.2, S + 95 + i, 3.6, "#ffffff");
  }
  // 蓝色蝴蝶结（右侧）
  inkPath(ctx, [[28, -146], [44, -158], [42, -140], [28, -146], [54, -140], [56, -156]], true, 1.5, S + 97, 3.8, "#3fa8ff");
  inkPath(ctx, blobPts(42, -147, 7, 6.5, 7, S + 99, 0.08), true, 1.2, S + 101, 3.4, "#66c2ff");
  // 小鲸鱼发夹（左侧）
  inkPath(ctx, blobPts(-34, -140, 10, 6.5, 8, S + 103, 0.08), true, 1.2, S + 105, 3, "#3b8ff2");
  inkPath(ctx, [[-26, -141], [-18, -148], [-20, -137]], true, 1, S + 107, 2.6, "#3b8ff2");
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-37, -142, 2.2, 0, 6.3); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-37, -142, 1.1, 0, 6.3); ctx.fill();

  ctx.restore();
}

function seedFor(boil) { return 7 + boil * 53; }

// 车内后排：只画从窗口探出来的半身（由调用方裁剪窗口），尾巴单独由调用方在外面画
export function drawBigFishInCar(ctx, t, opts) {
  opts = opts || {};
  const boil = opts.boil || 0;
  const happy = opts.happy !== false;
  // 车内锚点：脚底放在窗口下沿之下，让上半身正好露在窗口里
  drawBigFish(ctx, -142, -98 + Math.sin(t * 2.6) * 1.2, 0.62, {
    boil: boil, face: happy ? "happy" : "open", armMode: "down", t: t, tailAngle: 0
  });
}
