// story_ui.js — 手绘对话气泡、标题横幅、致敬计时牌
import { INK, wob, inkPath, blobPts, scribble, roughText } from "./story_sketch.js";

function easeOutBack(k) {
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  const c1 = 2.1, c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
}

// 对话气泡：cx,cy 中心；lines 行数组；tailX,tailY 尾巴尖；opts: {pop, name, color, size, seed}
export function drawBubble(ctx, cx, cy, w, h, lines, tailX, tailY, opts) {
  opts = opts || {};
  const pop = opts.pop != null ? opts.pop : 1;
  if (pop <= 0) return;
  const sc = easeOutBack(pop);
  const seed = opts.seed || 800;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.rotate(wob(seed, 0.018));
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  // 尾巴
  const dx = tailX - cx, dy = tailY - cy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const rx = w / 2, ry = h / 2;
  const tt = 1 / Math.sqrt((ux * ux) / (rx * rx) + (uy * uy) / (ry * ry));
  const ax = ux * tt * 0.86, ay = uy * tt * 0.86;
  const px = -uy, py = ux;
  inkPath(ctx, [[ax - px * 22, ay - py * 22], [tailX - cx, tailY - cy], [ax + px * 22, ay + py * 22]], true, 1.5, seed + 1, 5.5, "#ffffff");
  // 气泡本体
  const pts = blobPts(0, 0, rx, ry, 18, seed + 2, 0.028);
  inkPath(ctx, pts, true, 3.2, seed + 3, 6, "#ffffff");
  // 内侧淡淡阴影涂鸦
  scribble(ctx, -rx + 26, ry - 34, rx - 30, ry - 10, "rgba(160,170,180,.35)", 7, seed + 5, 4, 30);

  // 说话人名牌
  if (opts.name) {
    const name = opts.name;
    const nw = 26 + name.length * 21;
    const nx = -rx + 34, ny = -ry - 4;
    inkPath(ctx, [[nx, ny - 17], [nx + nw, ny - 19], [nx + nw + 2, ny + 17], [nx - 2, ny + 19]], true, 2, seed + 7, 4.5, opts.color || "#2f52c4");
    roughText(ctx, name, nx + nw / 2, ny + 1, 21, { fill: "#ffffff", seed: seed + 9, rotJit: 0.02 });
  }

  // 文字
  const size = opts.size || 27;
  const lh = size * 1.32;
  const total = lines.length * lh;
  for (let i = 0; i < lines.length; i++) {
    const y = -total / 2 + lh * i + lh / 2 + 2;
    roughText(ctx, lines[i], 0, y, size, { fill: "#161616", seed: seed + 11 + i * 17, jit: 1.2, rotJit: 0.012 });
  }
  ctx.restore();
}

// 标题横幅：k 0..1 弹出
export function drawTitle(ctx, k) {
  if (k <= 0) return;
  const sc = easeOutBack(k);
  ctx.save();
  ctx.translate(640, 168);
  ctx.scale(sc, sc);
  ctx.rotate(-0.045);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  // 黄色刷子底
  const banner = [[-352, -92], [-270, -112], [-206, -88], [-128, -110], [-44, -90], [42, -110], [124, -88], [206, -110], [276, -90], [346, -102], [356, -42], [334, 8], [350, 58], [286, 82], [206, 66], [124, 88], [42, 68], [-42, 88], [-124, 66], [-206, 84], [-286, 66], [-350, 76], [-332, 22], [-354, -34]];
  inkPath(ctx, banner, true, 7, 701, 11, "#ffe24a");
  scribble(ctx, -320, 20, 320, 80, "rgba(230,170,20,.55)", 16, 703, 8, 70);
  scribble(ctx, -320, -80, 320, -40, "rgba(255,255,255,.45)", 10, 705, 6, 50);
  // 小字：第 1 关
  roughText(ctx, "第 1 关", 0, -50, 46, { fill: "#c0392b", stroke: "#ffffff", strokeW: 10, seed: 707, rotJit: 0.04 });
  // 大字：儿童公园（黑色投影 + 黄色字黑描边）
  roughText(ctx, "儿童公园", 7, 34, 100, { fill: "#141414", seed: 709, rotJit: 0.045, jit: 3 });
  roughText(ctx, "儿童公园", 0, 26, 100, { fill: "#ffdd3c", stroke: INK, strokeW: 17, seed: 709, rotJit: 0.045, jit: 3 });
  roughText(ctx, "儿童公园", 0, 26, 100, { fill: "#ffdd3c", stroke: "#fff3b0", strokeW: 3, seed: 709, rotJit: 0.045, jit: 3 });
  // 下方副标
  roughText(ctx, "狂扁小模型 · 第 1 幕", 4, 114, 26, { fill: "#ffffff", stroke: INK, strokeW: 8, seed: 711, rotJit: 0.03 });
  // 星星点缀
  function star(x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.3);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const rr = i % 2 ? r * 0.36 : r;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.restore();
  }
  star(-386, -86, 24); star(392, 60, 20); star(352, -104, 15);
  ctx.restore();
}

// 致敬原版的计时牌（右下角黑底绿字）
export function drawTimerBox(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.02);
  inkPath(ctx, [[-62, -28], [62, -28], [62, 28], [-62, 28]], true, 1.5, 733, 5.5, "#111214");
  ctx.fillStyle = "#58e07a";
  ctx.font = '700 38px "Consolas", "Courier New", monospace';
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("4.10", 0, 3);
  ctx.strokeStyle = "rgba(255,255,255,.14)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-56, 0); ctx.lineTo(56, 0); ctx.stroke();
  ctx.restore();
}
