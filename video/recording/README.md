# 演示视频录制脚本

`video/完整演示-1080p60.mp4` 由本目录脚本一键生成：无头 Edge（CDP）整页 screencast 抓 1920×1080 画面（含 HTML HUD/标题按钮/结局卡），页面内 `AudioContext` 抓取全部游戏音频，自动通关脚本用真实按键从标题打到结局，最后用 ffmpeg 输出恒定 60fps 的 H.264 + AAC 成品。

## 一键录制

环境要求：Windows、Node 22+、Python 3（`http.server`，以及 `pip install imageio-ffmpeg` 提供 ffmpeg）、已安装 Edge 或 Chrome。

```bash
cd d:\Workspace\WufengAndMe
node video/recording/record.mjs
```

- 成功后会覆盖输出 `video/完整演示-1080p60.mp4`，并自动清理临时目录 `video/.rec-tmp`。
- 调试时加 `--keep-temp` 可保留中间文件（`frames.mjpeg`、`audio_rec.m4a`、`rec_meta.json`、`bot.log`）。
- 可选环境变量：`FFMPEG_PATH`（手动指定 ffmpeg）、`EDGE_PATH`（手动指定浏览器）、`PYTHON`、`CDP_PORT`（默认 9222）、`GAME_PORT`（默认 8123）。

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `record.mjs` | 主流程：起本地服务器与无头浏览器 → 注入脚本 → 录制 → 上传音频 → 对齐首帧并转码覆盖成品 → 清理进程与临时文件 |
| `bot_src.js` | 自动通关脚本（在页面内运行，派发真实 `KeyboardEvent`）。按 `__qaState()` 反馈推进：1A 鹈鹕骑士 → 1B Gemini → 2A 车流（会停步把近身车辆打飞）→ 2B Grok/Roadster → 3A Haiku → 3B 惊破天 Astra → 结局卡停留后收尾。3B 会针对读到的施法类型走位：Sol 大火球沿纵深跑开、Luna 月光斜向脱离射线、Terra 地刺起跳；半血后的 15 秒全屏流星阶段用折线跑位 + 冷却就交 `Shift` 闪避 |
| `hook_audio.js` | 劫持 `HTMLMediaElement.prototype.play`，把每个 `new Audio()` 接到共享 `AudioContext` 的 `MediaStreamDestination`，录到全部 BGM/音效 |
| `aud_rec.js` | 页面内纯音频 `MediaRecorder`（优先 AAC/MP4，退回 Opus/WebM），记录页面时钟的起止 epoch 供对齐 |
| `cdp.mjs` | 极简 CDP 客户端（Node 内置 WebSocket）：开 1920×1080 页面、等待 `__GAME_READY`、注入与取值 |

## 音画同步与帧率

- 视频：`Page.startScreencast`（JPEG q80）帧到达时按 60Hz 时隙挑帧，顺序追加写入单个 `frames.mjpeg`（采集不足 60fps 的瞬间重复上一帧补齐，保证恒定 60fps）。录完一次性用 `libx264` CRF 17 转码为 H.264 High + AAC 192k/48kHz 立体声、`+faststart`。录制期间不做编码，避免边录边编的背压拖慢页面采集。
- 音频先启动（`aud_rec.js` 记录 `t0`），首帧 screencast 带 epoch 时间戳，混流时用 `firstTs - audioT0` 裁掉音频起点之前的部分，因此音画对齐不靠猜。
- 标题页先按一次 `pointerdown` 开启 8-bit BGM，2.6 秒后脚本才按 `J` 开始游戏；结尾 SOTA 卡出现后再停留 4.2 秒。
- 输出帧率为严格恒定 60fps；screencast 的采集速率随场景与机器负载波动（实测约 35–70fps），低于 60fps 的瞬间会用上一帧补齐，因此高速画面可能有少量重复帧。需要尽量流畅时请在机器空闲（尤其 GPU 空闲）时录制。

## 校验示例

```bash
FF=$(python -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())")
"$FF" -hide_banner -i video/完整演示-1080p60.mp4
"$FF" -hide_banner -i video/完整演示-1080p60.mp4 -af volumedetect -vn -f null -
```
