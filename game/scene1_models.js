// scene1_models.js — 第 1 幕用的体素模型：梁武锋的菲亚特（橄榄灰小车 + 西藏行李）、梁武锋本人
import * as THREE from "three";
import { VoxSet, buildVoxelGroup, makeTextPlane } from "./voxel_kit.js";

// 菲亚特：车头朝 +X，原点在车底中心地面；V=0.06 米/格，车长约 3.2 米
export function createVoxelFiat() {
  const V = 0.06, PIV = [26.5, 0, 0];
  const BODY = "#6f776a", BODY_D = "#5b6358", BODY_L = "#868e7c", UNDER = "#394039";
  const DARK = "#22262b", CHROME = "#cfd6da", GLASS = "#a9dcf2";
  const c = new VoxSet();

  // 底盘（挡住车内角色下半身）
  c.box(4, 49, -8, 8, 1, 7, UNDER);
  // 车身主体
  c.box(3, 50, -9, 9, 7, 15, BODY);
  // 车头引擎盖
  c.box(36, 51, -8, 8, 16, 17, BODY);
  c.box(48, 52, -8, 8, 10, 16, BODY);
  // 车厢与车顶
  c.box(9, 36, -8, 8, 16, 25, BODY);
  c.box(11, 32, -7, 7, 25, 26, BODY);
  // 后舱
  c.box(4, 9, -8, 8, 15, 23, BODY);
  c.box(5, 9, -7, 7, 23, 25, BODY);
  // 前挡风玻璃（斜块）
  c.box(35, 37, -7, 7, 18, 24, GLASS);
  // 侧窗挖洞（贯通两侧；加高一格，让车里的大肥鱼和梁武锋露出脸）
  c.carve(13, 21, -9, 9, 18, 24);
  c.carve(24, 32, -9, 9, 18, 24);
  // 后侧窗/后风挡玻璃色块（只在车尾上方一点）
  c.box(5, 9, -6, 6, 20, 22, GLASS);
  c.carve(13, 21, -9, 9, 18, 24); // 保持后窗洞干净
  // 窗框/中立柱显色
  for (let zz = 18; zz <= 24; zz++) c.set(22, -9, zz, BODY_D);
  // 侧面明暗与腰线
  for (let x = 4; x <= 49; x++) {
    c.paintIf(x, -9, 10, BODY_L);
    c.paintIf(x, 9, 10, BODY_L);
  }
  for (let x = 4; x <= 49; x++) {
    if (x % 5 === 0) { c.paintIf(x, -9, 8, BODY_D); c.paintIf(x, -9, 9, BODY_D); }
  }
  // 车门缝 + 把手
  for (let z = 8; z <= 17; z++) c.paintIf(23, -9, z, BODY_D);
  for (let z = 8; z <= 17; z++) c.paintIf(34, -9, z, BODY_D);
  c.set(30, -10, 14, CHROME); c.set(31, -10, 14, CHROME);
  // 近/远侧圆大灯（浅黄）+ 转向灯（琥珀）
  [-9, 9].forEach(function (yy) {
    c.box(47, 49, yy, yy, 12, 15, "#fff3b0");
    c.set(49, yy, 15, "#ffffff");
    c.box(49, 50, yy, yy, 10, 11, "#ffb94a");
    // 尾灯
    c.box(4, 5, yy, yy, 12, 14, "#e84c3d");
  });
  // 前格栅/前脸
  c.box(51, 52, -6, 6, 10, 12, DARK);
  for (let y = -5; y <= 5; y += 2) { c.set(52, y, 11, CHROME); }
  // 保险杠
  c.box(50, 53, -9, 9, 6, 8, CHROME);
  c.box(0, 3, -9, 9, 6, 8, CHROME);
  // 泥点
  const MUD = "#5c4632";
  [[7, -9, 8], [11, -9, 7], [17, -9, 8], [39, -9, 8], [43, -9, 7], [29, -9, 8], [46, -9, 8]].forEach(function (p) { c.set(p[0], p[1], p[2], MUD); });
  // 车顶行李架（行李放在后半段，给前排司机梁武锋的脑袋让出位置）
  for (let x = 6; x <= 34; x++) { c.set(x, -6, 27, DARK); c.set(x, 5, 27, DARK); }
  [7, 14, 21, 28, 34].forEach(function (x) { for (let y = -6; y <= 5; y++) c.set(x, y, 27, DARK); });
  // 旧皮箱
  c.box(6, 14, -5, 4, 28, 33, "#c9975b");
  c.box(8, 9, -5, 4, 28, 33, "#8a5a34");
  c.box(12, 13, -5, 4, 28, 33, "#8a5a34");
  c.set(10, -5, 34, "#8a5a34"); c.set(11, -5, 34, "#8a5a34");
  // 蓝旅行袋
  c.box(15, 19, -4, 3, 28, 32, "#3f6bb8");
  c.box(16, 18, -5, 3, 31, 31, "#5c86d0");
  // 绿睡袋卷
  for (let x = 20; x <= 24; x++) {
    for (let dy = -3; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) {
      if (dy * dy + dz * dz <= 9) c.set(x, dy, 29 + dz, "#6ab04c");
    }
  }
  // 车顶积雪（无人区纪念）+ 冰凌
  c.box(36, 43, -6, 6, 26, 26, "#f2fbff");
  c.box(38, 42, -4, 4, 27, 27, "#f2fbff");
  c.box(39, 41, -2, 2, 28, 28, "#dff4ff");
  c.set(38, -5, 25, "#bfeaff"); c.set(41, -5, 24, "#bfeaff");

  const group = new THREE.Group();
  const body = buildVoxelGroup(c, V, PIV, {});
  group.add(body);

  // 车轮（可旋转）：胎 + 银轮毂
  const wheels = [];
  function makeWheel() {
    const w = new VoxSet();
    for (let x = -5; x <= 4; x++) for (let z = -5; z <= 4; z++) {
      const cx = x + 0.5, cz = z + 0.5;
      const r2 = cx * cx + cz * cz;
      if (r2 <= 25.5) {
        const col = r2 <= 7.5 ? "#6b7378" : "#1e2124";
        for (let y = 0; y <= 2; y++) w.set(x, y, z, col);
      }
    }
    // 轮毂中心亮点
    for (let x = -1; x <= 0; x++) for (let z = -1; z <= 0; z++) for (let y = 0; y <= 2; y++) w.set(x, y, z, "#d7dde0");
    // 五颗螺丝点
    [[2, 0], [-3, 0], [0, 2], [0, -3], [2, 2]].forEach(function (p) { w.set(p[0], 2, p[1], "#4a5055"); });
    return buildVoxelGroup(w, V, [0, 0, 0], {});
  }
  const wheelPos = [[12.5, -10.5], [41.5, -10.5], [12.5, 9.5], [41.5, 9.5]];
  wheelPos.forEach(function (p) {
    const g = makeWheel();
    // three: x=(vx-26.5)*V, y=(vz-0)*V, z=-(vy)*V
    g.position.set((p[0] - 26.5) * V, 5.5 * V, -p[1] * V);
    group.add(g);
    wheels.push(g);
  });

  // 侧贴纸：西藏 → 儿童公园
  const sticker = makeTextPlane("西藏→儿童公园", 0.56, 0.115, {
    bg: "#fff8dc", border: "#d9a441", borderW: 10, cw: 512,
    lines: [{ t: "西藏→儿童公园", size: 66, color: "#c0392b" }]
  });
  sticker.position.set(-0.98, 0.68, 9 * V + 0.012);
  sticker.rotation.z = -0.035;
  group.add(sticker);
  // 前牌照
  const plate = makeTextPlane("FIAT 126", 0.28, 0.075, {
    bg: "#f7f4e8", border: "#1b2340", borderW: 8, cw: 256,
    lines: [{ t: "FIAT 126", size: 54, color: "#222" }]
  });
  plate.position.set(54 * V - 26.5 * V + 0.005, 7 * V, -0.05);
  plate.rotation.y = Math.PI / 2;
  group.add(plate);

  return { group, wheels, V, body, sticker, plate };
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
