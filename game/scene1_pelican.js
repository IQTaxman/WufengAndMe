// scene1_pelican.js — 场景 1A Boss：骑自行车的鹈鹕骑士（体素低模，车头朝 +X，可被击飞翻倒）
import * as THREE from "three";
import { VoxSet, buildVoxelGroup } from "./voxel_kit.js";

const V = 0.056;   // 米/格
const MID = 11;    // 车体中心（格）：整组绕此点倾斜/翻倒

function tube(v, x0, z0, x1, z1, c) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0), 1);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    v.set(Math.round(x0 + (x1 - x0) * t), 0, Math.round(z0 + (z1 - z0) * t), c);
  }
}

// 公园健身车的大飞轮：实心圆盘 + 外胎 + 红色轮毂（不是公路车的细辐条轮）
function makeFlywheel() {
  const w = new VoxSet();
  const R = 6.3;
  for (let wx = -7; wx <= 6; wx++) {
    for (let wz = -7; wz <= 6; wz++) {
      const cx = wx + 0.5, cz = wz + 0.5;
      const r = Math.hypot(cx, cz);
      if (r > R) continue;
      let col;
      if (r > R - 0.9) col = "#23262d";                 // 外胎/护圈
      else if (r > R - 1.6) col = "#f2b134";            // 橙色飞轮外圈
      else if (Math.abs(cx) < 0.55 || Math.abs(cz) < 0.55) col = "#cfd6da"; // 十字筋
      else if (r < 1.5) col = "#ef5350";                // 红色轮毂
      else if (r < 2.3) col = "#e6ebef";
      else col = "#ffd76b";                             // 黄色盘面
      w.set(wx, 0, wz, col);
    }
  }
  return w;
}

export function createPelicanBike() {
  const WHITE = "#fbf8f0", WHITE_D = "#e3e8f0", WHITE_S = "#cfd8e6";
  const PINK = "#f4c2cf", ORANGE = "#ffa62e", ORANGE_D = "#ee7f1f";
  const BEAK = "#ffb833", BEAK_D = "#f39a1c", POUCH = "#ff8f3a", POUCH_L = "#ffbe5c";
  const RED = "#ef5350", RED_D = "#c23c3a", DARK = "#262b38", CHROME = "#d5dce2", SADDLE = "#3a2f3a";
  const INK = "#1b2340";

  const core = new VoxSet();

  // ---------- 自行车车架 ----------
  tube(core, 0, 6, 9, 6, DARK);          // 后下叉
  tube(core, 0, 6, 6, 12, RED_D);        // 后上叉
  tube(core, 9, 6, 6, 13, RED);          // 立管
  tube(core, 9, 6, 19, 12, RED);         // 下管
  tube(core, 6, 13, 18, 15, RED);        // 上管
  tube(core, 18, 15, 20, 11, RED_D);     // 头管
  tube(core, 20, 11, 22, 6, DARK);       // 前叉
  tube(core, 6, 13, 6, 14, CHROME);      // 座杆
  core.box(4, 8, -1, 1, 14, 14, SADDLE);// 车座
  tube(core, 19, 15, 20, 17, DARK);      // 把立
  core.box(19, 20, -4, 4, 17, 17, DARK); // 车把
  core.box(19, 20, -4, -4, 17, 17, INK);
  core.box(19, 20, 4, 4, 17, 17, INK);
  [[0, 6], [22, 6]].forEach(function (h) {
    core.box(h[0] - 1, h[0] + 1, -1, 1, h[1] - 1, h[1] + 1, CHROME);
  });
  // 固定式健身车底座：前后两根横向稳定脚 + 橡胶脚垫
  core.box(0, 1, -6, 6, 0, 1, DARK);
  core.box(20, 21, -5, 5, 0, 1, DARK);
  core.box(0, 1, -7, -6, 0, 1, "#15181e");
  core.box(0, 1, 6, 7, 0, 1, "#15181e");
  core.box(20, 21, -6, -5, 0, 1, "#15181e");
  core.box(20, 21, 5, 6, 0, 1, "#15181e");
  core.box(4, 5, -1, 1, 1, 6, DARK);                 // 座管落地支撑
  core.box(19, 22, -2, 2, 2, 5, RED_D);              // 飞轮护壳
  core.box(20, 21, -2, 2, 5, 12, RED);               // 车头立管外壳
  // 车尾小三角旗（红色，和围巾呼应）
  core.box(-2, -2, 0, 0, 12, 21, DARK);
  core.box(-5, -2, 0, 0, 17, 20, RED);
  core.box(-4, -4, 0, 0, 18, 19, "#fff3d6");

  // ---------- 鹈鹕身体 ----------
  core.box(5, 10, -2, 2, 12, 12, WHITE_D);   // 腹底
  core.box(4, 11, -3, 3, 13, 13, WHITE);     // 下腹
  core.box(3, 12, -3, 3, 14, 16, WHITE);     // 圆肚子
  core.box(3, 11, -3, 3, 17, 18, WHITE);     // 胸背
  core.box(4, 10, -3, 3, 19, 19, WHITE_D);   // 肩
  core.box(5, 10, -2, 2, 20, 20, WHITE_D);
  // 远侧（背面）阴影
  core.box(3, 11, 3, 3, 14, 18, WHITE_D);
  core.box(4, 10, 3, 3, 19, 19, WHITE_D);
  // 尾巴
  core.box(0, 2, -2, 2, 15, 16, WHITE_D);
  core.box(-1, 0, -1, 1, 15, 16, PINK);
  core.set(-2, 0, 16, PINK);
  // 红围巾（绕脖子一圈 + 身后飘带）
  core.box(7, 12, -3, 3, 20, 21, RED);
  core.box(8, 11, -3, 3, 21, 21, RED_D);
  core.box(3, 7, 1, 3, 20, 21, RED_D);
  core.box(4, 6, 2, 3, 21, 21, RED);
  // 腿（橙色，踩在脚踏上）
  core.box(7, 9, -4, -2, 9, 12, ORANGE);     // 近侧大腿
  core.box(8, 10, -4, -2, 5, 8, ORANGE_D);   // 近侧小腿
  core.box(10, 13, -4, -1, 3, 4, ORANGE);    // 近侧脚蹼
  core.box(6, 8, 1, 3, 9, 12, ORANGE);       // 远侧大腿
  core.box(7, 9, 1, 3, 5, 8, ORANGE_D);      // 远侧小腿
  core.box(5, 8, 1, 4, 3, 4, ORANGE);        // 远侧脚蹼
  // 曲柄与脚踏
  core.box(8, 10, -1, 1, 5, 7, CHROME);
  core.box(10, 12, -4, -2, 3, 3, DARK);
  core.box(5, 7, 2, 4, 3, 3, DARK);

  // ---------- 近侧翅膀（可扇动） ----------
  const wingL = new VoxSet();
  wingL.box(4, 9, -4, -3, 17, 19, WHITE_D);
  wingL.box(5, 10, -4, -3, 15, 16, WHITE_D);
  wingL.box(7, 10, -4, -3, 14, 14, WHITE_S);
  wingL.box(9, 10, -4, -3, 15, 15, PINK);
  wingL.box(4, 6, -4, -3, 16, 17, WHITE);

  // ---------- 远侧翅膀 ----------
  const wingR = new VoxSet();
  wingR.box(4, 9, 3, 4, 17, 19, WHITE_D);
  wingR.box(5, 10, 3, 4, 15, 16, WHITE_D);
  wingR.box(7, 10, 3, 4, 14, 14, WHITE_S);
  wingR.box(9, 10, 3, 4, 15, 15, PINK);
  wingR.box(4, 6, 3, 4, 16, 17, WHITE);

  // ---------- 脖子 + 头 + 大嘴 + 喉囊 + 叼着的小鱼 ----------
  const hd = new VoxSet();
  hd.box(8, 11, -2, 2, 20, 24, WHITE);
  hd.box(8, 11, 2, 2, 20, 24, WHITE_D);
  hd.box(9, 15, -3, 3, 24, 28, WHITE);       // 头
  hd.box(10, 14, -2, 2, 28, 28, WHITE);      // 头顶圆角
  hd.box(9, 15, 3, 3, 24, 28, WHITE_D);
  // 冠羽
  hd.box(8, 9, -1, 1, 28, 30, PINK);
  hd.box(7, 8, -1, 0, 29, 30, PINK);
  hd.set(8, 0, 31, PINK);
  // 眼睛 + 怒眉（近侧受光面 / 远侧）
  hd.set(13, -3, 26, INK); hd.set(13, 3, 26, INK);
  hd.set(12, -3, 27, INK); hd.set(13, -3, 27, INK);
  hd.set(12, 3, 27, INK); hd.set(13, 3, 27, INK);
  // 上喙
  hd.box(15, 26, -2, 2, 25, 25, BEAK);
  hd.box(15, 24, -2, 2, 26, 26, BEAK);
  hd.box(25, 27, -1, 1, 25, 25, BEAK_D);
  hd.set(27, 0, 24, BEAK_D);
  // 喉囊（鹈鹕标志性大口袋）
  hd.box(14, 23, -2, 2, 23, 24, POUCH);
  hd.box(15, 21, -2, 2, 21, 22, POUCH);
  hd.box(16, 19, -2, 2, 20, 20, POUCH);
  hd.box(15, 22, -2, 2, 24, 24, POUCH_L);
  hd.box(17, 19, -2, 2, 20, 20, POUCH_L);
  // 口袋里露出的小鱼尾巴
  hd.box(23, 25, -1, 1, 22, 23, "#7fd3ff");
  hd.box(25, 26, -2, 2, 22, 22, "#5cb6e6");

  // ---------- 组装 ----------
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  const rig = new THREE.Group();
  group.add(tilt);
  tilt.add(rig);

  rig.add(buildVoxelGroup(core, V, [MID, 0.5, 0], {}));

  // 体素 pivot → 以车体中心为原点的世界坐标
  function place(pivot) {
    return new THREE.Vector3((pivot[0] - MID) * V, pivot[2] * V, -(pivot[1] - 0.5) * V);
  }

  const wheels = [];
  // 只保留车头的大飞轮；后部是固定底座（公园健身自行车）
  const fw = buildVoxelGroup(makeFlywheel(), V, [0, 0.5, 0], {});
  fw.position.set((22 - MID) * V, 6.3 * V, 0);
  rig.add(fw);
  wheels.push(fw);
  const wl = buildVoxelGroup(wingL, V, [5, -3, 19], {});
  wl.position.copy(place([5, -3, 19]));
  rig.add(wl);
  const wr = buildVoxelGroup(wingR, V, [5, 3, 19], {});
  wr.position.copy(place([5, 3, 19]));
  rig.add(wr);
  const head = buildVoxelGroup(hd, V, [9, 0, 20], {});
  head.position.copy(place([9, 0, 20]));
  rig.add(head);

  return { group, tilt, rig, wheels, wingL: wl, wingR: wr, head, height: 31.5 * V, V };
}
