// scene1_models.js — 第 1 幕用的体素模型：梁武锋的菲亚特（橄榄灰小车 + 西藏行李）、梁武锋本人
import * as THREE from "three";
import { VoxSet, buildVoxelGroup, makeTextPlane } from "./voxel_kit.js";

// 菲亚特：车头朝 +X，原点在车底中心地面；V=0.06 米/格，车长约 3.2 米
export function createVoxelFiat() {
  // 银色蓝灰小钢炮（参考菲亚特 Punto 两厢车）：车头朝 +X，原点在车底中心地面；V=0.06 米/格
  const V = 0.06;
  const BODY = "#9aaec4", BODY_L = "#c4d2e1", BODY_D = "#788da5", UNDER = "#2d333d";
  const DARK = "#20252d", CHROME = "#dbe2ea", GLASS = "#3d5064", LIGHT = "#fff4c8", RED = "#e5483f";
  const c = new VoxSet();
  const SEAT = "#2f3442", SEAT_L = "#4b5266", INTERIOR = "#232733";
  // ---------- 底盘 / 侧裙 / 前后保险杠 ----------
  c.box(4, 50, -8, 8, 6, 10, BODY);
  c.box(5, 49, -9, 9, 5, 7, UNDER);
  c.box(0, 4, -9, 9, 7, 11, DARK);
  c.box(50, 53, -9, 9, 6, 10, BODY_L);
  // 引擎盖 + 车头
  c.box(33, 51, -8, 8, 14, 18, BODY);
  c.box(47, 52, -8, 8, 12, 16, BODY);
  c.box(52, 53, -7, 7, 9, 12, DARK);
  // 座舱外壳（抬高车顶给乘员留头部空间：内部顶棚 1.74m，顶盖 1.86m）
  c.box(9, 34, -8, 8, 14, 29, BODY);
  // 尾门 / 后窗
  c.box(4, 9, -8, 8, 8, 27, BODY);
  c.box(4, 5, -7, 7, 19, 27, GLASS);
  c.box(4, 5, -6, 6, 20, 26, "#6e8ea6");
  c.box(4, 5, -7, 7, 28, 28, BODY_D);

  // 掏空座舱：地板顶面 z=11 (0.66m)，顶棚底面 z=29 (1.74m)
  c.carve(10, 33, -7, 7, 11, 28);
  c.carve(34, 34, -7, 7, 18, 28); // 前挡风区域留给阶梯玻璃
  for (let x = 11; x <= 32; x++) for (let y = -7; y <= 7; y++) c.set(x, y, 10, INTERIOR);
  // 车顶
  c.box(9, 34, -8, 8, 29, 29, BODY_L);
  c.box(11, 32, -7, 7, 30, 30, BODY_L);
  c.carve(12, 22, -8, -7, 29, 29); // 近侧后门顶框由可动门补齐，避免重叠
  // 车窗开口：前门窗两侧、后窗远侧；近侧后门留给可动门
  c.carve(24, 32, -8, -8, 17, 28);
  c.carve(24, 32, 8, 8, 17, 28);
  c.carve(13, 21, 8, 8, 17, 28);
  c.carve(12, 22, -8, -8, 11, 29); // 近侧后门洞
  // 前挡风玻璃（阶梯斜面，贴合抬高后的车顶）
  c.box(34, 36, -7, 7, 18, 22, GLASS);
  c.box(33, 35, -7, 7, 22, 26, GLASS);
  c.box(32, 34, -7, 7, 26, 29, GLASS);
  c.box(34, 36, -7, 7, 18, 18, BODY_D);

  // ---------- 座位 + 中控 / 方向盘（透过车窗和打开的车门可见） ----------
  function makeSeat(cx, cy) {
    c.box(cx - 2, cx + 2, cy - 2, cy + 2, 11, 11, SEAT);
    c.box(cx - 2, cx + 2, cy - 2, cy + 2, 11, 11, SEAT); // 坐垫（顶面 0.72m）
    c.box(cx - 3, cx - 2, cy - 2, cy + 2, 11, 19, SEAT); // 靠背
    c.box(cx - 3, cx - 2, cy - 1, cy + 1, 20, 21, SEAT_L); // 头枕
    c.set(cx - 1, cy, 11, SEAT_L); c.set(cx + 1, cy, 11, SEAT_L);
    c.box(cx - 1, cx + 1, cy - 1, cy + 1, 11, 11, SEAT_L);
  }
  makeSeat(28, 4);  // 驾驶位（远侧）
  makeSeat(28, -4); // 副驾（近侧）
  makeSeat(18, 4);  // 后排远侧
  makeSeat(18, -4); // 后排近侧（大肥鱼）
  c.box(31, 34, -7, 7, 16, 19, DARK); // 仪表台
  c.box(30, 31, 2, 4, 17, 18, DARK); // 方向盘（压低，不挡脸）
  c.box(30, 30, 3, 4, 18, 19, SEAT_L);

  // ---------- 侧面细节 ----------
  for (let x = 5; x <= 49; x++) {
    if (x < 12 || x > 22) { c.set(x, -9, 7, DARK); c.set(x, -9, 8, DARK); }
    c.set(x, 9, 7, DARK); c.set(x, 9, 8, DARK);
  }
  // 远侧门缝、把手
  for (let z = 8; z <= 16; z++) {
    c.paintIf(23, 9, z, BODY_D);
    c.paintIf(34, 9, z, BODY_D);
  }
  c.box(28, 29, 9, 9, 14, 14, CHROME);
  c.box(39, 40, 9, 9, 14, 14, CHROME);
  // 近侧前门把手、防擦条局部高光、后视镜
  c.box(27, 29, -9, -9, 14, 14, CHROME);
  c.box(25, 31, -9, -9, 8, 8, BODY_D);
  c.box(31, 33, -10, -9, 18, 20, BODY_D);
  c.box(31, 33, 9, 10, 18, 20, BODY_D);
  // 前大灯（透明圆灯感）+ 转向灯；尾灯
  [-9, 9].forEach(function (yy) {
    c.box(49, 51, yy, yy, 12, 16, LIGHT);
    c.set(51, yy, 13, "#ffffff"); c.set(51, yy, 14, "#ffffff");
    c.set(48, yy, 11, "#ffb347");
    c.box(3, 5, yy, yy, 12, 15, RED);
    c.set(4, yy, 14, "#ff8a6e");
  });
  // 前格栅 + 菲亚特车标
  c.box(51, 52, -5, 5, 11, 13, DARK);
  for (let y = -5; y <= 5; y += 2) { c.set(52, y, 12, CHROME); }
  c.set(53, 0, 13, "#c0392b"); c.set(53, 0, 12, CHROME); c.set(53, 1, 12, CHROME);
  // 车顶小天线
  c.set(12, 0, 31, DARK); c.set(12, 0, 32, DARK);

  // ---------- 可开近侧后门（前铰链，绕竖轴朝镜头一侧打开） ----------
  const dc = new VoxSet();
  // 外板（y=-8，贴车身外沿）/ 内衬（y=-7）
  dc.box(12, 22, -8, -8, 11, 16, BODY);
  dc.box(12, 22, -7, -7, 11, 16, INTERIOR);
  dc.box(12, 22, -8, -8, 11, 12, BODY_D);
  dc.box(13, 21, -8, -8, 14, 15, BODY_L);
  dc.box(12, 22, -9, -9, 11, 11, DARK);
  dc.box(13, 21, -9, -9, 15, 15, BODY);
  // 窗框：两侧细柱 + 顶框（窗洞 x13..21, z17..28）
  dc.box(12, 12, -8, -7, 17, 29, BODY_D);
  dc.box(22, 22, -8, -7, 17, 29, BODY_D);
  dc.box(12, 22, -8, -7, 29, 29, BODY_D);
  dc.box(12, 22, -9, -9, 29, 29, BODY_D);
  // 内门板扶手
  dc.box(14, 20, -7, -7, 13, 14, SEAT_L);
  // 外把手 + 锁眼
  dc.box(14, 16, -9, -9, 14, 15, CHROME);
  dc.box(14, 14, -9, -9, 13, 13, DARK);
  const door = buildVoxelGroup(dc, V, [23, -8, 0], {});
  door.position.set((23 - 26.5) * V, 0, 8 * V);

  const group = new THREE.Group();
  const body = buildVoxelGroup(c, V, [26.5, 0, 0], {});
  group.add(body);
  group.add(door);

  // 车轮（可旋转）：黑胎 + 银色五辐轮毂
  const wheels = [];
  function makeWheel() {
    const w = new VoxSet();
    for (let x = -5; x <= 4; x++) for (let z = -5; z <= 4; z++) {
      const cx = x + 0.5, cz = z + 0.5;
      const r2 = cx * cx + cz * cz;
      if (r2 <= 25.5) {
        const col = r2 <= 7.5 ? "#c6cfda" : "#1c2026";
        for (let y = 0; y <= 2; y++) w.set(x, y, z, col);
      }
    }
    // 五辐银色轮毂
    [[-3, 0], [-2, 0], [-1, 0], [1, 0], [2, 0], [3, 0], [0, -3], [0, -2], [0, 2], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]].forEach(function (p) { w.set(p[0], 2, p[1], "#dfe6ef"); });
    for (let x = -1; x <= 0; x++) for (let z = -1; z <= 0; z++) for (let y = 0; y <= 2; y++) w.set(x, y, z, "#f2f5f9");
    return buildVoxelGroup(w, V, [0, 0, 0], {});
  }
  const wheelPos = [[12.0, -10.5], [42.0, -10.5], [12.0, 9.5], [42.0, 9.5]];
  wheelPos.forEach(function (p) {
    const g = makeWheel();
    g.position.set((p[0] - 26.5) * V, 5.5 * V, -p[1] * V);
    group.add(g);
    wheels.push(g);
  });

  // 前牌照（参考图「有驾」）
  const plate = makeTextPlane("有驾", 0.3, 0.08, {
    bg: "#f7f8fa", border: "#1b2340", borderW: 8, cw: 256,
    lines: [{ t: "有驾", size: 72, color: "#1b2340" }]
  });
  plate.position.set(53.5 * V - 26.5 * V + 0.006, 8 * V, -0.02);
  plate.rotation.y = Math.PI / 2;
  group.add(plate);

  return { group, wheels, V, body, plate, door, doorMaxAngle: 1.05 };
}

// 梁武锋：26+ 格高（约 1.86 米），蓝西装、白衬衫、黑短发、方框眼镜，神情严肃
// 原点在脚底中心；front = -y（three +Z）
export function createVoxelLiang() {
  const V = 0.0686;
  const SUIT = "#3459cc", SUIT_D = "#2848b5", SUIT_B = "#2745ad", PANTS = "#2a44a8", PANTS_L = "#3357c2";
  const SKIN = "#d9a077", SKIN_D = "#c9926a", HAIR = "#17181c", SHOE = "#17181c", WHITE = "#ffffff";

  // ---------- 身体：鞋 + 裤子 + 西装上身 ----------
  const b = new VoxSet();
  // 鞋
  b.box(-3, -1, -2, 1, 0, 1, SHOE);
  b.box(1, 3, -2, 1, 0, 1, SHOE);
  // 裤腿
  b.box(-3, -1, -1, 1, 2, 10, PANTS);
  b.box(1, 3, -1, 1, 2, 10, PANTS);
  // 裤线高光
  for (let z = 2; z <= 10; z++) { b.set(-3, -1, z, PANTS_L); b.set(1, -1, z, PANTS_L); }
  // 西装躯干
  b.box(-4, 3, -2, 1, 10, 18, SUIT);
  // 侧面/背面明暗
  for (let z = 10; z <= 18; z++) {
    b.set(-4, -2, z, SUIT_D); b.set(-4, -1, z, SUIT_D); b.set(-4, 0, z, SUIT_D); b.set(-4, 1, z, SUIT_D);
    b.set(3, -2, z, SUIT_D); b.set(3, -1, z, SUIT_D); b.set(3, 0, z, SUIT_D); b.set(3, 1, z, SUIT_D);
    b.set(-3, 1, z, SUIT_B); b.set(-2, 1, z, SUIT_B); b.set(-1, 1, z, SUIT_B); b.set(0, 1, z, SUIT_B); b.set(1, 1, z, SUIT_B); b.set(2, 1, z, SUIT_B);
  }
  // 西装下摆微开
  b.set(-2, -2, 10, SUIT_D); b.set(1, -2, 10, SUIT_D);
  // 白衬衫 + 驳领
  for (let z = 14; z <= 18; z++) {
    const half = z >= 17 ? 2 : 1;
    for (let x = -1 - (half === 2 ? 1 : 0); x <= 0 + (half === 2 ? 1 : 0); x++) b.set(x, -2, z, WHITE);
    b.set(-2 - (half === 2 ? 1 : 0), -2, z, SUIT_D);
    b.set(1 + (half === 2 ? 1 : 0), -2, z, SUIT_D);
  }
  b.set(-1, -2, 13, SUIT); b.set(0, -2, 13, SUIT);
  // 衬衫扣子阴影
  b.set(-1, -2, 16, "#d7dde6"); b.set(-1, -2, 14, "#d7dde6");
  // 衬衫领尖
  b.set(-2, -2, 18, WHITE); b.set(1, -2, 18, WHITE);
  // 脖子
  b.box(-1, 0, -1, 0, 18, 19, SKIN);
  // 领口阴影
  b.set(-2, -2, 18, WHITE);

  // ---------- 头 ----------
  const h = new VoxSet();
  h.box(-4, 3, -3, 2, 19, 25, SKIN);
  // 脸的侧面明暗
  for (let z = 19; z <= 24; z++) { h.set(-4, -3, z, SKIN_D); h.set(3, -3, z, SKIN_D); }
  // 头发（顶部 + 后脑 + 鬓角 + 参差刘海）
  h.box(-4, 3, -3, 2, 25, 25, HAIR);
  h.box(-4, 3, 0, 2, 23, 24, HAIR);
  h.box(-4, -4, -2, 2, 23, 24, HAIR);
  h.box(3, 3, -2, 2, 22, 24, HAIR);
  // 刘海：z24 前额
  [[-4, HAIR], [-3, HAIR], [-2, SKIN], [-1, SKIN], [0, HAIR], [1, SKIN], [2, SKIN], [3, HAIR]].forEach(function (p) { h.set(p[0], -3, 24, p[1]); });
  // 碎发顶
  [[-2, 0], [-1, 1], [1, 0], [2, -1], [0, -1]].forEach(function (p) { h.set(p[0], p[1], 26, HAIR); });
  // 鬓角
  h.set(-4, -3, 22, HAIR); h.set(3, -3, 22, HAIR); h.set(3, -3, 23, HAIR); h.set(-4, -3, 23, HAIR);
  // 耳朵
  h.set(-5, -1, 21, SKIN); h.set(-5, -1, 22, SKIN); h.set(4, -1, 21, SKIN); h.set(4, -1, 22, SKIN);
  // 额头
  h.set(-2, -3, 25, SKIN);
  // 眼镜 + 眼睛（z23 上框，z22 镜片/眼/中梁，z21 下框外侧）
  for (let x = -4; x <= 3; x++) h.set(x, -3, 23, x === -4 || x === 3 ? HAIR : "#141414");
  h.set(-4, -3, 22, "#141414"); h.set(3, -3, 22, "#141414");
  h.set(-3, -3, 22, "#ffffff"); h.set(-2, -3, 22, "#141414");
  h.set(-1, -3, 22, "#141414");
  h.set(0, -3, 22, "#141414"); h.set(1, -3, 22, "#ffffff");
  h.set(2, -3, 22, "#141414");
  h.set(-4, -3, 21, SKIN_D); h.set(3, -3, 21, SKIN_D);
  h.set(-3, -3, 21, SKIN); h.set(-2, -3, 21, SKIN); h.set(1, -3, 21, SKIN); h.set(2, -3, 21, SKIN);
  // 鼻子（略深）
  h.set(-1, -3, 21, SKIN_D); h.set(0, -3, 21, SKIN_D);
  // 嘴（紧抿）
  h.set(-2, -3, 20, SKIN); h.set(2, -3, 20, SKIN);
  h.set(-1, -3, 20, "#7a3f33"); h.set(0, -3, 20, "#7a3f33"); h.set(1, -3, 20, "#7a3f33");
  // 下巴/胡茬
  for (let x = -3; x <= 2; x++) h.set(x, -3, 19, x >= -1 && x <= 0 ? SKIN_D : "#b9835f");

  // ---------- 手臂 ----------
  function makeArm(side) {
    const a = new VoxSet();
    const x0 = side < 0 ? -6 : 4, x1 = side < 0 ? -5 : 5;
    a.box(x0, x1, -2, -1, 10, 11, SKIN);      // 手
    a.box(x0, x1, -2, -1, 12, 12, WHITE);     // 衬衫袖口
    a.box(x0, x1, -2, -1, 13, 18, SUIT);      // 西装袖
    // 袖子阴影
    a.box(side < 0 ? x0 : x1, side < 0 ? x0 : x1, -2, -1, 13, 18, SUIT_D);
    a.box(x0, x1, -2, -2, 13, 18, SUIT);
    return a;
  }

  const group = new THREE.Group();
  const bodyG = buildVoxelGroup(b, V, [0, 0, 0], {});
  group.add(bodyG);
  const headG = buildVoxelGroup(h, V, [0, 0, 19], {});
  headG.position.set(0, 19 * V, 0);
  group.add(headG);
  const armL = buildVoxelGroup(makeArm(-1), V, [-5, -1, 19], {});
  armL.position.set(-5 * V, 19 * V, 1 * V);
  group.add(armL);
  const armR = buildVoxelGroup(makeArm(1), V, [5, -1, 19], {});
  armR.position.set(5 * V, 19 * V, 1 * V);
  group.add(armR);

  return { group, body: bodyG, head: headG, armL: armL, armR: armR, V, height: 27 * V };
}
