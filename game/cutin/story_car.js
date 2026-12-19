// story_car.js — 梁武锋的菲亚特（ dusty 橄榄灰小车 + 西藏自驾行李 + 车顶积雪 ），手绘风
import { INK, wob, inkPath, blobPts, scribble, roughText } from "./story_sketch.js";
import { drawWuFengInCar } from "./story_wufeng.js";
import { drawBigFishInCar, drawWhaleTail } from "./story_fish.js";

// cx, gy: 车底中心（地面）；tilt: 车身俯仰；wheelRot: 车轮转角
export function drawFiat(ctx, cx, gy, tilt, wheelRot, t, opts) {
  opts = opts || {};
  const boil = opts.boil || 0;
  const S = 300 + boil * 53;

  // 地面阴影
  ctx.save();
  ctx.fillStyle = "rgba(25,30,25,.35)";
  ctx.beginPath(); ctx.ellipse(cx, gy + 6, 258, 26, 0, 0, 6.3); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, gy);
  // 绕车身中心俯仰
  ctx.translate(0, -100); ctx.rotate(tilt); ctx.translate(0, 100);
  ctx.lineJoin = "round"; ctx.lineCap = "round";

  const BODY = "#6d7467", BODY_HI = "#8a9381", BODY_SH = "#4d544b";

  // ---------- 车身 ----------
  const bodyPts = [[-238, -38], [-246, -92], [-242, -150], [-228, -196], [-206, -224], [-150, -236], [-20, -240], [62, -236], [104, -214], [138, -168], [176, -140], [236, -128], [250, -102], [248, -56], [222, -38], [176, -34], [110, -34], [-10, -34], [-80, -34], [-206, -34]];
  inkPath(ctx, bodyPts, true, 3, S, 7.5, BODY);
  // 车身亮面 / 暗面
  inkPath(ctx, [[-210, -208], [-140, -228], [-10, -232], [56, -226], [90, -208], [40, -196], [-60, -200], [-160, -190]], true, 2, S + 2, 0, BODY_HI);
  inkPath(ctx, [[-236, -110], [-234, -58], [-200, -42], [-90, -42], [-84, -74], [-160, -96], [-220, -100]], true, 2, S + 4, 0, BODY_SH);
  scribble(ctx, -225, -200, 230, -50, "rgba(30,36,30,.45)", 26, S + 5, 5, 34);
  // 车门缝 & 把手
  ctx.strokeStyle = INK; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(-82, -136); ctx.quadraticCurveTo(-86, -80, -78, -36); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-84, -136); ctx.lineTo(60, -136); ctx.stroke();
  inkPath(ctx, [[-44, -124], [-16, -124], [-16, -116], [-44, -116]], true, 1.2, S + 7, 4, "#d7dde0");
  // 侧饰条
  ctx.strokeStyle = "rgba(220,228,224,.75)"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-220, -112); ctx.lineTo(226, -116); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-220, -107); ctx.lineTo(226, -111); ctx.stroke();

  // ---------- 车窗（黑框 + 深色内舱） ----------
  const winRear = [[-196, -216], [-92, -218], [-92, -140], [-198, -138], [-204, -164], [-202, -196]];
  const winFront = [[-80, -220], [54, -218], [56, -140], [-80, -140]];
  inkPath(ctx, winRear, true, 2, S + 9, 6, "#252b32");
  inkPath(ctx, winFront, true, 2, S + 11, 6, "#252b32");
  // 窗内座椅靠背阴影
  inkPath(ctx, [[-192, -152], [-178, -208], [-160, -208], [-166, -152]], true, 1.5, S + 13, 0, "#3c444d");
  inkPath(ctx, [[-74, -152], [-60, -206], [-44, -206], [-50, -152]], true, 1.5, S + 15, 0, "#3c444d");
  // 挡风玻璃
  inkPath(ctx, [[62, -224], [100, -208], [134, -166], [118, -144], [62, -144]], true, 2, S + 17, 5.5, "#a9dcf2");
  ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(78, -206); ctx.lineTo(106, -168); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(92, -208); ctx.lineTo(118, -174); ctx.stroke();

  // ---------- 车内乘客（裁剪在腰线以上，梁武锋大头能伸出车顶） ----------
  ctx.save();
  ctx.beginPath();
  ctx.rect(-270, -420, 660, 286); // 只显示 y <= -134 的区域
  ctx.clip();
  // 车内后排 大肥鱼（被窗口裁剪）
  if (opts.fishAboard !== false) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-196, -218, 106, 78);
    ctx.clip();
    drawBigFishInCar(ctx, t, { boil: boil, happy: opts.fishHappy !== false });
    ctx.restore();
    // 车窗外甩动的鲸尾（从后窗探出，向左上方翘）
    drawWhaleTail(ctx, -206, -176, 0.15 + Math.sin(t * 5.2) * 0.26, 0.6, boil + 3);
  }
  // 驾驶员 梁武锋
  drawWuFengInCar(ctx, t, { glint: opts.glint || 0, boil: boil, nod: (opts.bounce || 0) * 0.4, talking: opts.talkingWu || 0, sweat: opts.sweat });
  ctx.restore();

  // 窗框线（盖上乘客边缘）
  inkPath(ctx, winRear, true, 2, S + 9, 5.5, null);
  inkPath(ctx, winFront, true, 2, S + 11, 5.5, null);

  // ---------- 车轮（前 150，后 -142） ----------
  function wheel(wx, arch) {
    // 轮拱
    ctx.save();
    ctx.strokeStyle = INK; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(wx, -42, 54, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // 轮胎
    inkPath(ctx, blobPts(wx, -42, 45, 45, 16, S + 21 + wx, 0.025), true, 1.5, S + 23 + wx, 7.5, "#1e2124");
    inkPath(ctx, blobPts(wx, -42, 31, 31, 14, S + 25 + wx, 0.03), true, 1.2, S + 27 + wx, 4, "#c6cdd1");
    // 轮毂辐条
    ctx.save();
    ctx.translate(wx, -42); ctx.rotate(wheelRot);
    ctx.fillStyle = "#6b7378";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.283;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 17, Math.sin(a) * 17, 5, 4, a, 0, 6.3); ctx.fill();
    }
    ctx.fillStyle = "#e9eef0";
    ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, 6.3); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    // 胎面高光
    ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(wx, -42, 39, -2.4, -1.5); ctx.stroke();
  }
  wheel(-142); wheel(150);

  // ---------- 保险杠、灯、格栅、牌照 ----------
  // 前保险杠
  inkPath(ctx, [[236, -72], [264, -72], [264, -46], [236, -46]], true, 2, S + 29, 5.5, "#cfd6da");
  ctx.fillStyle = "#8f989e";
  ctx.beginPath(); ctx.arc(246, -59, 4, 0, 6.3); ctx.fill();
  ctx.beginPath(); ctx.arc(258, -59, 4, 0, 6.3); ctx.fill();
  // 后保险杠
  inkPath(ctx, [[-256, -70], [-232, -70], [-232, -45], [-256, -45]], true, 2, S + 31, 5.5, "#cfd6da");
  // 大灯
  inkPath(ctx, blobPts(212, -112, 21, 21, 12, S + 33, 0.04), true, 1.5, S + 35, 5.5, "#fff3b0");
  inkPath(ctx, blobPts(212, -112, 11, 11, 9, S + 37, 0.06), true, 1.2, S + 39, 3.5, "#ffffff");
  // 转向灯
  inkPath(ctx, blobPts(240, -94, 7, 5, 7, S + 41, 0.1), true, 1.2, S + 43, 3.5, "#ffb94a");
  // 格栅缝
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(230, -84 + i * 7); ctx.lineTo(246, -84 + i * 7); ctx.stroke(); }
  // 尾灯
  inkPath(ctx, [[-244, -124], [-232, -124], [-232, -102], [-244, -102]], true, 1.5, S + 45, 4, "#e84c3d");
  // 前牌照
  ctx.save();
  ctx.translate(222, -40); ctx.rotate(-0.03);
  inkPath(ctx, [[-34, -12], [34, -12], [34, 12], [-34, 12]], true, 1.5, S + 47, 3.5, "#f7f4e8");
  roughText(ctx, "FIAT 126", 0, 1, 13, { fill: "#222", seed: 401, rotJit: 0.03, weight: 800 });
  ctx.restore();
  // 后翼子板贴纸：西藏 → 儿童公园
  ctx.save();
  ctx.translate(-166, -84); ctx.rotate(-0.05);
  inkPath(ctx, [[-58, -15], [58, -17], [60, 14], [-60, 16]], true, 1.5, S + 49, 3, "#fff8dc");
  roughText(ctx, "西藏→儿童公园", 0, 0, 16, { fill: "#c0392b", seed: 403, rotJit: 0.02 });
  ctx.restore();

  // ---------- 车顶行李架 + 行李 + 积雪 ----------
  // 行李架
  ctx.strokeStyle = INK; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-186, -242); ctx.lineTo(34, -244); ctx.stroke();
  ctx.lineWidth = 4.5;
  [[-160, -244], [-90, -244], [-20, -244], [20, -242]].forEach(function (p) {
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + 2, -262); ctx.stroke();
  });
  ctx.beginPath(); ctx.moveTo(-176, -258); ctx.lineTo(30, -260); ctx.stroke();
  // 行李：棕色旧皮箱
  inkPath(ctx, [[-164, -292], [-70, -292], [-68, -246], [-162, -246]], true, 2.5, S + 51, 5.5, "#c9975b");
  ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-142, -292); ctx.lineTo(-142, -246); ctx.moveTo(-92, -292); ctx.lineTo(-92, -246); ctx.stroke();
  ctx.fillStyle = "#8a5a34";
  ctx.fillRect(-148, -300, 28, 8); ctx.strokeRect(-148, -300, 28, 8);
  // 蓝旅行袋
  inkPath(ctx, [[-58, -282], [-4, -286], [8, -272], [4, -246], [-58, -246]], true, 2, S + 53, 5, "#3f6bb8");
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(-52, -266); ctx.lineTo(1, -268); ctx.stroke();
  // 绿色睡袋卷
  inkPath(ctx, [[12, -272], [60, -272], [66, -262], [62, -248], [12, -248]], true, 1.5, S + 55, 4.5, "#6ab04c");
  // 车顶积雪（无人区自驾纪念）
  inkPath(ctx, [[14, -246], [30, -262], [52, -266], [76, -256], [86, -244], [60, -238], [34, -238]], true, 2, S + 57, 4.5, "#f2fbff");
  scribble(ctx, 26, -258, 78, -242, "rgba(120,180,220,.8)", 6, S + 59, 4, 16);
  // 冰凌
  inkPath(ctx, [[22, -240], [28, -222], [32, -240]], true, 1, S + 61, 3, "#bfeaff");
  inkPath(ctx, [[70, -242], [74, -226], [79, -242]], true, 1, S + 63, 3, "#bfeaff");

  // 泥点 & 划痕
  ctx.fillStyle = "rgba(92,70,48,.75)";
  [[-214, -52], [-190, -44], [-30, -40], [120, -40], [204, -52], [178, -48]].forEach(function (p, i) {
    ctx.beginPath(); ctx.ellipse(p[0], p[1], 9 + (i % 3) * 3, 5, 0.2, 0, 6.3); ctx.fill();
  });
  ctx.strokeStyle = "rgba(235,240,235,.6)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(96, -176); ctx.lineTo(130, -160); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-218, -176); ctx.lineTo(-196, -166); ctx.stroke();

  ctx.restore();
}
