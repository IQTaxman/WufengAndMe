/* 音频素材清单 / 替换入口
 *
 * 逻辑槽位：
 *   bgm            主菜单 / 结局场景 BGM（8-bit 循环）
 *   battle         战斗场景 BGM（和风祭典 matsuri 循环）
 *   altBgm         备用背景音乐
 *   slap           普攻挥空起手
 *   hit            命中打击
 *   ko             击倒 / KO
 *   stun           眩晕 / 蓄力
 *   jump           跳跃 / 闪避
 *   spawn          重生
 *   pop            木箱 / 气泡 / 镜头小反馈
 *
 * 场景切歌：bgm 与 battle 均为 140 BPM、4/4、以 t=0 为第 1 小节第 1 拍，
 *   故可在同一相位无缝切换。音频模块用 audio.setBgm("battle", { align: true }) 做交叉淡化。
 *
 * 未来替换原创素材：
 *   1. 把音频放进 game/assets/audio/<pack>/（mp3 / wav 均可）；
 *   2. 在下面新增一个 pack（base 可用相对页面路径或完整 URL，sounds 里可填数组做随机变体）；
 *   3. 把 window.AUDIO_PACK 改成新包名；或运行时调用
 *      window.getGameAudio().usePack("original")
 *      或 window.getGameAudio().setSources({ bgm: "./assets/audio/original/bgm.mp3", hit: [...] }, { base: "" })。
 */
window.AUDIO_PACK = "dadnme";

window.AUDIO_PACKS = {
  dadnme: {
    label: "原版《狂扁小朋友》打击音效 · 8-bit / 和风祭典 双 BGM",
    base: "./assets/audio/dadnme/",
    bgmVolume: 0.42,
    sfxVolume: 0.75,
    sounds: {
      bgm: "./assets/audio/dadn-me-8bit-loop.ogg",        // 主菜单 / 结局：8-bit 循环版
      battle: "./assets/audio/dadn-me-matsuri-loop.ogg",  // 战斗场景：和风祭典版（同 140 BPM，可与 bgm 相位对齐无缝切换）
      altBgm: "sound_042.mp3",
      slap: ["sound_033.mp3", "sound_039.mp3", "sound_040.mp3"],
      hit: ["sound_012.mp3", "sound_1988.mp3", "sound_2015.mp3"],
      jump: "sound_2011.mp3",
      ko: "sound_1989.mp3",
      spawn: "sound_1060.mp3",
      pop: "sound_1042.mp3",
      stun: "sound_1054.mp3"
    }
  }
  // 预留示例（复制文件后取消注释并切 window.AUDIO_PACK）：
  // original: {
  //   label: "原创素材",
  //   base: "./assets/audio/original/",
  //   bgmVolume: 0.42,
  //   sfxVolume: 0.75,
  //   sounds: { bgm: "bgm.mp3", hit: ["hit_1.mp3", "hit_2.mp3"], slap: ["slap.mp3"], ko: ["ko.mp3"], ... }
  // }
};
