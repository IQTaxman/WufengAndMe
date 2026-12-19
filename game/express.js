// express.js — 程序化表演层：弹簧随动、姿态应用、残影拖尾、白闪叠加
// 不改模型数据，全部靠规则 / 参数驱动，一套系统适配所有 AI 娘
import * as THREE from "three";
import { buildVoxelChibi } from "./chibi_voxel.js";

export const JOINT_KEYS = [
  "body", "torso", "head",
  "armA", "armB", "forearmA", "forearmB",
  "footA", "footB", "shinA", "shinB",
  "tail", "hairback", "tailL", "tailR"
];

// 角色性格 / 物理参数：同一套骨架与动作，手感各不相同
export const STYLES = {
  deepseek: {
    bounce: 1.0, squish: 1.0, weight: 1.0, energy: 1.08, spin: 1.0,
    tailK: 55, tailD: 8.5, hairK: 42, hairD: 7.0,
    ghost: 0x9fdcff,
    words: { hit: ["啪!", "啪叽!", "BONK!", "啵!", "啪叽!"], heavy: ["转圈圈!", "啪叽!", "咕噜噜!", "大象风车!"], ko: ["飞咯!", "好耶!", "三连击!", "上太空咯!"] }
  },
  gemini: {
    bounce: 1.16, squish: 1.12, weight: 0.86, energy: 1.26, spin: 1.22,
    tailK: 46, tailD: 7.2, hairK: 34, hairD: 6.4,
    ghost: 0xff8ad4,
    words: { hit: ["啪!", "哎呀!", "啵!", "BONK!"], heavy: ["咕噜噜!", "转圈圈!"], ko: ["呀啊!", "飞咯!", "救命呀!"] }
  },
  doubao: {
    bounce: 1.05, squish: 1.16, weight: 1.02, energy: 0.95, spin: 1.0,
    tailK: 50, tailD: 8.0, hairK: 38, hairD: 6.8,
    ghost: 0xffc2a8,
    words: { hit: ["唔?", "哎哟!", "啵!", "别打我…"], heavy: ["咕噜噜!", "晕乎乎!"], ko: ["呜哇!", "我的零食…", "飞咯!"] }
  },
  glm: {
    bounce: 0.92, squish: 0.94, weight: 1.08, energy: 0.82, spin: 0.92,
    tailK: 48, tailD: 8.2, hairK: 36, hairD: 7.4,
    ghost: 0xc9d2ff,
    words: { hit: ["唔…?", "谁啊…", "嗷!", "吵醒我…"], heavy: ["咕噜噜!", "还没睡醒…"], ko: ["呼…飞起来了…", "再睡五分钟…"] }
  },
  ernie: {
    bounce: 1.22, squish: 1.1, weight: 0.72, energy: 1.18, spin: 1.15,
    tailK: 52, tailD: 7.4, hairK: 40, hairD: 6.6,
    ghost: 0x9fc6ff,
    words: { hit: ["哎呀!", "啪!", "别揍我!", "啵!"], heavy: ["咕噜噜!", "飞咯!"], ko: ["我还在轮椅上啊!", "飞咯!", "啪叽!"] }
  },
  hydrogen: {
    bounce: 0.8, squish: 0.9, weight: 0.52, energy: 1.0, spin: 0.9,
    tailK: 32, tailD: 5.8, hairK: 26, hairD: 5.4,
    ghost: 0xbfd1ff,
    words: { hit: ["诶?", "轻飘飘…", "啵!", "气球别跑!"], heavy: ["飘走了!", "咕噜噜…"], ko: ["气球带着我飞啦!", "飘走咯…"] }
  },
  qwen: {
    bounce: 1.0, squish: 1.08, weight: 0.78, energy: 0.95, spin: 1.0,
    tailK: 46, tailD: 7.6, hairK: 36, hairD: 6.8,
    ghost: 0xb9a4ff,
    words: { hit: ["诶?", "等车呢…", "呀!", "别推我!"], heavy: ["咕噜噜…", "晕乎乎!"], ko: ["车还没来呢…", "飞咯!"] }
  },
  hunyuan: {
    bounce: 1.12, squish: 1.0, weight: 0.98, energy: 0.9, spin: 1.0,
    tailK: 42, tailD: 6.8, hairK: 40, hairD: 7.0,
    ghost: 0xffb6aa,
    words: { hit: ["呀!", "别撞我的球!", "轻点…", "哎呀!"], heavy: ["咕噜噜…", "球飞了!"], ko: ["球…我的球…", "飞咯!"] }
  },
  kimi: {
    bounce: 1.04, squish: 1.08, weight: 0.9, energy: 1.0, spin: 1.0,
    tailK: 48, tailD: 7.8, hairK: 38, hairD: 6.8,
    ghost: 0x7fb4ff,
    words: { hit: ["别撞我牌子!", "国模…", "呀!", "啵!"], heavy: ["咕噜噜…", "牌子飞了!"], ko: ["我的牌子…", "国模完蛋了…", "飞咯!"] }
  },
  grok: {
    bounce: 1.18, squish: 1.08, weight: 0.9, energy: 1.32, spin: 1.25,
    tailK: 44, tailD: 6.2, hairK: 32, hairD: 5.6,
    ghost: 0x9fe8ff,
    words: { hit: ["啧!", "就这?", "有点东西…", "BONK!"], heavy: ["咕噜噜!", "我的 Roadster!", "转圈圈!"], ko: ["不可能…", "Optimus…救我…", "飞咯!"] }
  },
  optimus: {
    bounce: 0.86, squish: 0.72, weight: 1.34, energy: 0.82, spin: 0.78,
    tailK: 60, tailD: 9.5, hairK: 45, hairD: 8.5,
    ghost: 0xcfe8ff,
    words: { hit: ["系统振铃…", "检测到冲击!", "咔哒!", "活塞卡了!"], heavy: ["关节过载!", "哐当!", "散热中…"], ko: ["系统离线…", "Optimus 停机…", "哐当!"] }
  },
  minimax: {
    bounce: 1.12, squish: 1.08, weight: 0.88, energy: 1.22, spin: 1.1,
    tailK: 50, tailD: 8.2, hairK: 40, hairD: 7.0,
    ghost: 0xffa7bc,
    words: { hit: ["吃我一麦!", "看招!", "砰!", "别挡镜头!"], heavy: ["麦克风重击!", "哐哐!", "头条稳了!"], ko: ["我的独家…", "镜头别切…", "哇啊!"] }
  },
  haiku: {
    bounce: 1.02, squish: 0.98, weight: 1.06, energy: 1.12, spin: 1.05,
    tailK: 46, tailD: 8.0, hairK: 36, hairD: 6.8,
    ghost: 0xff9a5c,
    words: { hit: ["铛!", "太慢了!", "樱花斩!", "破绽!"], heavy: ["袈裟斩!", "看刀!", "茶道·一文字!"], ko: ["茶凉了…", "刀…断了…", "无念…"] }
  },
  llama: {
    bounce: 0.86, squish: 1.02, weight: 1.16, energy: 0.7, spin: 0.9,
    tailK: 44, tailD: 9.0, hairK: 34, hairD: 7.6,
    ghost: 0xf7e8d8,
    words: { hit: ["咩!", "别抢草!", "嚼嚼…", "唔咩!"], heavy: ["羊驼冲撞!", "咩——!", "毛都炸了!"], ko: ["草…还没吃完…", "咩…", "困了…"] }
  }
};

// ---------- 弹簧（半隐式积分 + 子步） ----------
export class Spring {
  constructor(k, d, x0) {
    this.k = k; this.d = d; this.x = x0 || 0; this.v = 0;
  }
  step(target, dt) {
    if (dt <= 0) return this.x;
    const steps = Math.max(1, Math.min(8, Math.ceil(dt / 0.007)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.v += (-this.k * (this.x - target) - this.d * this.v) * h;
      this.x += this.v * h;
    }
    // 防止极端帧跌爆炸
    if (this.x > 3) this.x = 3;
    if (this.x < -3) this.x = -3;
    return this.x;
  }
  impulse(v) { this.v += v; }
  reset(x) { this.x = x || 0; this.v = 0; }
}

// ---------- 姿态对象 ----------
export function defaultPose() {
  return {
    px: 0, py: 0, pz: 0,
    yaw: 0, tiltX: 0, tiltZ: 0,
    rigY: 0, sx: 1, sy: 1, sz: 1, face: "open",
    body: [0, 0, 0], torso: [0, 0, 0], head: [0, 0, 0],
    armA: [0, 0, 0], armB: [0, 0, 0], forearmA: [0, 0, 0], forearmB: [0, 0, 0],
    footA: [0, 0, 0], footB: [0, 0, 0], shinA: [0, 0, 0], shinB: [0, 0, 0],
    tail: [0, 0, 0], hairback: [0, 0, 0], tailL: [0, 0, 0], tailR: [0, 0, 0]
  };
}

export function applyPose(ch, p) {
  ch.root.position.set(p.px || 0, p.py || 0, p.pz || 0);
  if (ch.tilt) ch.tilt.rotation.set(p.tiltX || 0, 0, p.tiltZ || 0);
  if (ch.yaw) ch.yaw.rotation.y = p.yaw || 0;
  ch.rig.position.y = p.rigY || 0;
  ch.rig.scale.set(p.sx, p.sy, p.sz);
  for (let i = 0; i < JOINT_KEYS.length; i++) {
    const k = JOINT_KEYS[i];
    const g = ch[k];
    if (!g) continue;
    const r = p[k];
    if (r) g.rotation.set(r[0] || 0, r[1] || 0, r[2] || 0);
    else g.rotation.set(0, 0, 0);
  }
  if (ch._face !== p.face) {
    ch._face = p.face;
    ch.setFace(p.face);
  }
}

function snapshotPose(p) {
  const s = Object.assign({}, p);
  for (let i = 0; i < JOINT_KEYS.length; i++) {
    const k = JOINT_KEYS[i];
    if (p[k]) s[k] = [p[k][0] || 0, p[k][1] || 0, p[k][2] || 0];
  }
  return s;
}

// ---------- 残影克隆：复用同一构建器与模型数据，材质换成半透明纯色 ----------
function tintClone(ch, colorHex) {
  const clone = buildVoxelChibi({ model: ch.modelKey, voxel: ch.baseVoxel, shadow: false });
  const mats = [];
  clone.root.traverse(function (o) {
    if (o.isMesh) {
      const m = new THREE.MeshBasicMaterial({
        color: colorHex, transparent: true, opacity: 0, depthWrite: false
      });
      o.material = m;
      o.castShadow = false;
      o.receiveShadow = false;
      o.renderOrder = 6;
      mats.push(m);
    }
  });
  clone.root.visible = false;
  return { ch: clone, mats };
}

export function createGhostPool(ch, colorHex, scene, count) {
  count = count || 3;
  const items = [];
  for (let i = 0; i < count; i++) {
    const g = tintClone(ch, colorHex);
    scene.add(g.ch.root);
    items.push({ clone: g, life: 0, max: 0.24, pose: null });
  }
  let cursor = 0;
  return {
    push: function (pose) {
      let target = null;
      for (let i = 0; i < items.length; i++) { if (items[i].life <= 0) { target = items[i]; break; } }
      if (!target) target = items[cursor++ % items.length];
      target.pose = snapshotPose(pose);
      target.max = 0.24;
      target.life = target.max;
      target.clone.ch.root.visible = true;
      applyPose(target.clone.ch, target.pose);
      for (let i = 0; i < target.clone.mats.length; i++) target.clone.mats[i].opacity = 0.32;
    },
    update: function (dt) {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.life <= 0) continue;
        it.life -= dt;
        if (it.life <= 0) { it.clone.ch.root.visible = false; continue; }
        const k = it.life / it.max;
        const op = 0.34 * k * k;
        for (let j = 0; j < it.clone.mats.length; j++) it.clone.mats[j].opacity = op;
      }
    },
    clear: function () {
      for (let i = 0; i < items.length; i++) {
        items[i].life = 0;
        items[i].clone.ch.root.visible = false;
      }
    },
    activeCount: function () {
      let n = 0;
      for (let i = 0; i < items.length; i++) if (items[i].life > 0) n++;
      return n;
    }
  };
}

// ---------- 受击白闪：全身纯白叠加层 ----------
export function createFlashOverlay(ch, scene) {
  const g = tintClone(ch, 0xffffff);
  for (let i = 0; i < g.mats.length; i++) g.mats[i].renderOrder = 7;
  scene.add(g.ch.root);
  return {
    show: function (pose, strength) {
      applyPose(g.ch, pose);
      g.ch.root.visible = true;
      const op = Math.min(0.92, strength);
      for (let i = 0; i < g.mats.length; i++) g.mats[i].opacity = op;
    },
    hide: function () {
      g.ch.root.visible = false;
    }
  };
}
