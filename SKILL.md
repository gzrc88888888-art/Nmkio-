---
name: ai-history-film
description: >-
  《人工智能的历史》THE HISTORY OF AI —— 一部代码渲染的 9:16 中英双语电影级短片（185 秒，Remotion + React Three Fiber，
  累积采样景深与运动模糊，六幕：梦想 / 最初的问题 / 漫长寒冬 / 觉醒 / 巨变 / 下一个疆域）的完整可运行工程、设计文档、
  旁白稿与史实来源、声音与质检流程。用途：①复现或修改这部片子；②把同一套引擎和流程换成别的"历史 / 科技史"题材；
  ③需要电影级三维竖屏双语排版、粒子文字、神经网络 / 芯片城市等 GPU 部件时取用。
  触发：用户说"人工智能的历史""AI 历史短片""电影级竖屏双语片""用 ai-history-film""做一部像 AI 历史那样的片子"。
  不用于：16:9 无旁白字幕知识片（用 vibe-knowledge-film）、以 AI 生成视频为主的片子、只要文案不要成片。
---

# ai-history-film

**一个光点，一个问题。** 185 秒，六幕，从图灵的 1950 年问到今天的智能体。全部画面由代码实时渲染。

## 先读哪份文件

| 你要做什么 | 读 |
|---|---|
| 了解这部片子是什么、怎么跑起来 | `README.md` |
| 理解创意与视觉设计（母题、色彩、字体、材质、镜头、转场、逐幕设计） | `docs/01-DESIGN.md` |
| 改旁白稿、核对史实 | `docs/02-SCRIPT-AND-FACTS.md` |
| 配乐、混音、旁白生成、响度与清晰度标准 | `docs/03-SOUND.md` |
| 渲染、质检、交付 | `docs/04-PIPELINE.md` |
| 换成别的题材 | `docs/05-ADAPT.md` |
| 避开已知的坑 | `docs/06-LESSONS.md` |
| 商用 / 发布前核对授权 | `docs/07-ASSETS-AND-LICENSES.md` |

## 快速开始

```bash
cd project
npm install
npm run setup          # 下载 5 个 OFL 字体，生成占位档案卡
npm run studio         # 逐帧预览（Main = 带字幕，Clean = 无字幕）
node scripts/stills.mjs "200 1250 2300" 0.5 out/s_   # 抽静帧检查（COMP=Clean 抽无字幕版）
```

整片：`bash scripts/render_full.sh v1 clean`，再 `bash scripts/finalize.sh in.mp4 out.mp4` 转标准有限范围色彩。

## 工作规则（调用本 skill 时）

1. **先看图再下结论。** 改任何画面后抽静帧用 Read 看图，不要只看代码；整片渲完跑 `scripts/qc.py` 并看联系表。
2. **一条时间轴。** 旁白逐字时间 `src/vo.json` 是唯一主时钟；换配音后重跑 `scripts/place_vo.py`，再检查 `src/type/titles.ts` 里写死的标题时间。
3. **各幕物体只在自己的时间窗内可见**，时间窗不得重叠；相机分支首尾必须相接。
4. **旁白不要说书腔。** 严肃、克制、专业，节奏沉稳；不夸张煽情。
5. **事实必须有来源。** 新增画面或旁白里的事实先联网核对，写进 `docs/02-SCRIPT-AND-FACTS.md`；有争议的不用。
6. **档案卡默认是占位图。** 换成真实照片 / 论文图前先核对授权（见 `docs/07`）。
7. **费用边界。** 本工程画面、配乐、音效全部本地生成；旁白可用任何 TTS，需要付费的平台先报价并取得用户同意。

## 目录

```
project/    可运行的 Remotion 工程（src/ 引擎、六幕场景、双语文字层；scripts/ 声音、渲染、质检；audio/ 旁白稿）
docs/       设计、旁白与史实、声音、流程、改编、经验、授权
assets/     封面图
```
