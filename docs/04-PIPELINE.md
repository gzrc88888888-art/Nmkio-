# 04 · 制作流程、渲染与质检

## 1. 环境

| 项 | 配置 |
|---|---|
| Node | 20+（实测 26） |
| 画面 | Remotion 4 · React 19 · @react-three/fiber 9 · three r187 · postprocessing 6 |
| GPU | 支持 WebGL2；Remotion 走 ANGLE（`--gl=angle`）。实测 RTX 4060 Ti |
| 声音与检查 | Python 3.12（numpy、scipy、Pillow）、FFmpeg / ffprobe |
| 可选 | Qwen3-ASR（`split_take.py` 对齐）；任意 TTS |

## 2. 总体数据流

```
audio/vo.txt（旁白稿，26 句）
   │
   ├─ 配音（整稿一次生成） ─► split_take.py：强制对齐 + 句间最安静处切开 ─► audio/vo/<v>/<v>_<编号>.wav + <v>_all.json
   │
   ├─ place_vo.py：按 PLACE 表定位每句，电平对齐 ─► src/vo.json（主时钟） + audio/vo_track.wav
   │      ├─► score.py（读 vo.json） ─► audio/music.wav + audio/sfx.wav
   │      ├─► mix.py ─► public/audio/mix.wav（−14 LUFS）+ out/stems/
   │      ├─► audio_check.py ─► 每句比背景高几 dB（≥ 8）
   │      └─► make_srt.py（vo.json + vo_en.json） ─► 中文 / 英文 / 双语 SRT 与 VTT
   │
   └─ Remotion 画面（读 vo.json）：src/scenes/*.tsx 六幕 + src/type/titles.ts 标题 + 字幕层
          ├─ stills.mjs 抽帧 ─► 用 Read 看图
          ├─ render_samples.sh 三个样片
          └─ render_full.sh 整片两版 ─► finalize.sh 转 BT.709 有限范围 ─► qc.py ─► 联系表复查
```

## 3. 渲染引擎

| 文件 | 作用 |
|---|---|
| `src/Root.tsx` | 三个合成：Main（带字幕）、Clean（无字幕）、Preview；1080×1920，30 fps，185 s |
| `src/Film.tsx` | 加载字体（等字体就绪再渲染），把六幕、后期、文字层、音频装进一个 ThreeCanvas |
| `src/timeline.ts` | 六幕起止时间 `ACTS`；`vo()` / `wordAt()` 读旁白时间；缓动函数；单调三次插值的镜头轨道 `track()` |
| `src/engine/updaters.ts` | 每帧更新机制；全局镜头参数 `LENS`、调色参数 `PIC` |
| `src/engine/Post.tsx` | **累积采样**（运动模糊 + 真实景深）、ACES 调色、辉光、色差 |
| `src/engine/neural.ts` | GPU 神经网络：节点、连线、激活波、误差回流全由 uniform 驱动 |
| `src/engine/chip.ts` | 芯片城市：实例化楼体、微型窗户、多尺度走线与流动脉冲、距离雾 |
| `src/engine/swarm.ts` | GPU 粒子群（数万到十几万） |
| `src/engine/dendrite.ts` | 神经元 → 直角电路的几何变形 |
| `src/engine/geo.ts` | 齿轮、圆环、程序化贴图 |
| `src/engine/points.ts` | 粒子与文字采样（文字 → canvas → 像素 → 粒子） |
| `src/engine/env.ts` | 程序化工作室环境光（PMREM 反射） |
| `src/scenes/*.tsx` | 六幕场景，每幕只在自己的时间窗内可见 |
| `src/scenes/Archive.tsx` | 档案卡：贴在当前镜头对焦面上的实物照片 / 论文图 |
| `src/type/` | 中英标题表（`titles.ts`）与文字层组件（`Overlay.tsx`：解码动画、延迟出现的中文、数据块、字幕底） |

### 累积采样是什么

每帧在 GPU 上渲染 N 次再平均（10–16 次）：
- 每次的**时间**偏移一点点（快门 180°–270°）→ 真实运动模糊；
- 每次的**相机**在光圈圆盘上偏移，并修正投影矩阵让对焦面不动 → 真实景深。

这是画面"有电影感"的主要来源。代价是渲染慢：实测约 8–9 fps，两版共 20–25 分钟。

### 每一帧都是时间的纯函数
场景不保存状态，所以可以任意跳帧、多进程并行，结果完全一致。禁用 `Date.now()` / `Math.random()`，随机数用固定种子。

## 4. 命令速查

```bash
npm run setup                                   # 字体 + 占位档案卡
npx remotion studio src/index.ts                # 预览
node scripts/stills.mjs "300 1500 3600" 0.5 out/stills/x_   # 抽帧（COMP=Clean 抽无字幕版）
bash scripts/render_samples.sh S01 S02 S03      # 三个样片
bash scripts/render_full.sh v1 clean            # 整片（带字幕 + 无字幕）
bash scripts/finalize.sh in.mp4 out.mp4         # 全范围 yuvj420p → 有限范围 yuv420p，BT.709
python scripts/qc.py out/final/<成片>_final.mp4 # 自动质检 + 逐秒联系表
python scripts/sheet.py out.jpg a.jpg b.jpg     # 截图拼表
```

## 5. 画面检查循环

1. 改代码。
2. `stills.mjs` 渲几张关键帧（每张约 1 秒）。
3. 拼成一排，看图。
4. 满意后渲样片或整片（后台运行）。
5. 渲完跑 `qc.py`，看联系表复查。有问题就改代码重渲。

**不能以"代码运行成功"作为完成标准。**

## 6. 自动质检（`scripts/qc.py`）

| 项目 | 标准 |
|---|---|
| 规格 | 1080×1920、30 fps、H.264、时长、音画差 < 0.1 s |
| 黑帧 | 按画面内容判断（看最亮像素并识别有限范围），"黑底上一个光点"这种设计好的暗画面不算 |
| 冻帧 | 没有超过 1 秒完全不动的画面 |
| 单帧闪烁 | 没有 A-B-A 式亮度跳变 |
| 整体跳位 / 亮画面一帧切黑 / 运动中重复帧 | 都要报；设计好的闪光和幕间渐暗按时间登记在 `qc.py` 的 `DESIGNED` 和 `DIPS` |
| 响度 | −14 LUFS ±1；真峰值 ≤ −1 dBTP |
| 联系表 | 每 30 秒一张逐秒缩略图，人工看一遍 |

改旁白时间后，`DESIGNED` / `DIPS` 里的时间要同步更新。

## 7. 人工验收清单（每个镜头）

构图有没有电影感 · 是否符合 9:16 · 有没有真实纵深 · 光影是否自然 · 材质是否精细 · 动画是否流畅 · 镜头运动有没有逻辑 · 中英文排版 · 字幕是否清晰 · 有没有廉价 AI 模板感 · 与上下镜头是否连贯 · 声音是否同步。

## 8. 三个样片关卡

全片开工前，先做三个 10–15 秒样片，各验证一种能力，七个维度打 10 分制，**综合 ≥ 8.5 才开工**：

| 样片 | 位置 | 验证 |
|---|---|---|
| S01 THE ORIGIN | 0:00–0:15 | 光影、金属、机械、运镜、双语字 |
| S02 THE NEURAL REVOLUTION | 1:50–2:04 | 粒子、神经网络、GPU、纵深 |
| S03 THE AGE OF AI | 2:17–2:31 | 宏大数字空间、场景转换、双语排版、高潮 |

原版得分 8.71 / 8.63 / 8.60，每个返工 2–4 轮。

## 9. 交付物

成片两版（带字幕 / 无字幕）· 中文、英文、双语 SRT 与 VTT · 人声、音乐、音效分轨（已含避让，相加即成片混音）· 三个样片及评估截图 · 质检报告与联系表。
