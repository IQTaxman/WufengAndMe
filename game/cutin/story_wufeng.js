// story_wufeng.js — 梁武锋（三视图：黑短发、方框眼镜、浓眉、蓝西装白衬衫）手绘卡通形象
import { INK, wob, inkPath, blobPts, scribble } from "./story_sketch.js";

// 原点为躯干底部中心（西装下缘），向上为负；s=1 时头部约 100px 高
export function drawWuFeng(ctx, x, y, s, opts) {
  opts = opts || {};
  const glint = opts.glint || 0;
  const boil = opts.boil || 0;
  const nod = opts.nod || 0;
  ctx.save();
  ctx.translate(x, y + nod);
  ctx.scale(s, s);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  const S = 400 + boil * 37;

  // 西装躯干（宽肩，略呈梯形）
  inkPath(ctx, [[-64, 2], [-68, -50], [-52, -78], [-20, -88], [0, -72], [20, -88], [54, -78], [68, -50], [64, 2]], true, 2.5, S + 1, 6, "#2f52c4");
  // 西装阴影
  scribble(ctx, -56, -70, -20, -8, "rgba(16,32,90,.55)", 9, S + 3, 5, 34);
  scribble(ctx, 24, -68, 58, -8, "rgba(70,105,215,.7)", 6, S + 5, 4, 26);
  // 白衬衫 V 领
  inkPath(ctx, [[-19, -84], [0, -50], [19, -84]], true, 2, S + 7, 4.5, "#ffffff");
  // 衬衫领尖
  inkPath(ctx, [[-22, -84], [-5, -76], [-13, -62]], true, 1.5, S + 9, 4, "#ffffff");
  inkPath(ctx, [[22, -84], [5, -76], [13, -62]], true, 1.5, S + 11, 4, "#ffffff");
  // 西装驳领
  ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-20, -86); ctx.lineTo(-30, -52); ctx.lineTo(-12, -44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, -86); ctx.lineTo(30, -52); ctx.lineTo(12, -44); ctx.stroke();
  // 领带结省略（三视图是敞领衬衫）

  // 脖子
  inkPath(ctx, [[-12, -86], [-13, -104], [13, -104], [12, -86]], true, 1.5, S + 13, 5, "#c9926a");

  // 头（方下巴）
  const head = [[-33, -160], [-40, -138], [-39, -112], [-32, -92], [-20, -82], [2, -78], [24, -84], [37, -102], [39, -134], [32, -162], [12, -174], [-14, -174]];
  inkPath(ctx, head, true, 2, S + 15, 6, "#d9a077");
  // 下颌胡茬阴影
  scribble(ctx, -26, -98, 28, -84, "rgba(60,45,35,.35)", 8, S + 17, 3, 12);
  // 耳朵
  inkPath(ctx, blobPts(-40, -130, 8, 13, 7, S + 19, 0.08), true, 1.5, S + 20, 5, "#d9a077");

  // 头发（黑色乱短发 + 参差刘海）
  inkPath(ctx, [[-38, -140], [-42, -168], [-34, -188], [-18, -202], [6, -208], [28, -200], [42, -184], [44, -160], [36, -166], [34, -148], [24, -168], [16, -150], [4, -172], [-8, -152], [-18, -172], [-28, -152], [-34, -164]], true, 3.5, S + 23, 7, "#17181c");
  // 头发高光
  ctx.strokeStyle = "rgba(80,88,110,.8)"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-22, -188); ctx.quadraticCurveTo(-4, -200, 16, -194); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-32, -166); ctx.lineTo(-26, -142); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(34, -168); ctx.lineTo(28, -144); ctx.stroke();

  // 浓眉（内低外高，严肃）
  ctx.strokeStyle = "#141414"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-31, -146); ctx.lineTo(-6, -136); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(31, -146); ctx.lineTo(6, -136); ctx.stroke();

  // 眼镜（细长方框）
  function lens(lx, ly, lw, lh) {
    inkPath(ctx, [[lx, ly], [lx + lw, ly], [lx + lw, ly + lh], [lx, ly + lh]], true, 1.2, S + 27 + lx, 4.6, "rgba(210,240,255,.35)", "#141414");
  }
  lens(-32, -136, 27, 21);
  lens(6, -136, 27, 21);
  ctx.strokeStyle = INK; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(-5, -126); ctx.lineTo(6, -126); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-32, -126); ctx.lineTo(-40, -124); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(33, -126); ctx.lineTo(40, -124); ctx.stroke();

  // 眼睛（镜片后的小而锐利的眼）
  ctx.fillStyle = "#141414";
  ctx.beginPath(); ctx.ellipse(-17, -125, 5, 4.2, 0, 0, 6.3); ctx.fill();
  ctx.beginPath(); ctx.ellipse(21, -125, 5, 4.2, 0, 0, 6.3); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(-15.5, -126.5, 1.7, 0, 6.3); ctx.fill();
  ctx.beginPath(); ctx.arc(22.5, -126.5, 1.7, 0, 6.3); ctx.fill();

  // 镜片反光
  if (glint > 0.02) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255," + Math.min(1, glint) + ")";
    ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-28, -132); ctx.lineTo(-18, -120); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -134); ctx.lineTo(-12, -122); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -132); ctx.lineTo(20, -120); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, -134); ctx.lineTo(26, -122); ctx.stroke();
    // 闪星
    const sx = 38, sy = -140, r = 8 + glint * 10;
    ctx.fillStyle = "#fff8b0";
    ctx.beginPath();
    ctx.moveTo(sx, sy - r); ctx.lineTo(sx + r * 0.28, sy - r * 0.28); ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx + r * 0.28, sy + r * 0.28); ctx.lineTo(sx, sy + r); ctx.lineTo(sx - r * 0.28, sy + r * 0.28);
    ctx.lineTo(sx - r, sy); ctx.lineTo(sx - r * 0.28, sy - r * 0.28); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  }

  // 鼻子与鼻翼
  ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(2, -124); ctx.quadraticCurveTo(4, -114, 1, -110); ctx.lineTo(-6, -108); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(3, -110); ctx.quadraticCurveTo(8, -108, 10, -112); ctx.stroke();

  // 嘴（紧抿，略下撇）
  ctx.beginPath(); ctx.moveTo(-13, -97); ctx.quadraticCurveTo(2, -95, 15, -99); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, -91); ctx.quadraticCurveTo(2, -90, 9, -93); ctx.stroke();
  // 法令纹（严肃感）
  ctx.strokeStyle = "rgba(60,45,35,.55)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-8, -108); ctx.quadraticCurveTo(-16, -104, -17, -97); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, -108); ctx.quadraticCurveTo(19, -104, 19, -98); ctx.stroke();

  // 握着方向盘的胳膊（右侧）
  ctx.strokeStyle = INK; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(88, -20, 31, 0, 6.3); ctx.stroke(); // 方向盘
  ctx.strokeStyle = "#9aa0a6"; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(88, -20, 31, 0.4, 2.4); ctx.stroke();
  // 袖子
  ctx.strokeStyle = INK; ctx.lineWidth = 28;
  ctx.beginPath(); ctx.moveTo(50, -56); ctx.lineTo(82, -26); ctx.stroke();
  ctx.strokeStyle = "#2f52c4"; ctx.lineWidth = 20;
  ctx.beginPath(); ctx.moveTo(50, -56); ctx.lineTo(82, -26); ctx.stroke();
  ctx.strokeStyle = "rgba(20,35,100,.5)"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(56, -50); ctx.lineTo(78, -30); ctx.stroke();
  // 手
  inkPath(ctx, blobPts(87, -21, 11, 9, 8, S + 31, 0.12), true, 1.5, S + 33, 4.5, "#d9a077");

  if (opts.sweat) {
    // 汗滴（被大肥鱼整无语的时候用）
    inkPath(ctx, [[42, -166], [48, -152], [43, -144], [37, -150]], true, 1.5, S + 35, 4, "#9fe2ff");
  }
  ctx.restore();
}

// 车内司机位：锚点直接按车体局部坐标算
export function drawWuFengInCar(ctx, t, opts) {
  opts = opts || {};
  const glint = opts.glint || 0;
  const boil = opts.boil || 0;
  const talking = opts.talking || 0;
  const nod = talking ? Math.sin(t * 18) * 1.5 : 0;
  drawWuFeng(ctx, 14, -150 + (opts.bounce || 0), 1, { glint: glint, boil: boil, nod: nod + (opts.nod || 0), sweat: opts.sweat });
}
