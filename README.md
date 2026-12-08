<div align="center">

# THE HISTORY OF ARTIFICIAL INTELLIGENCE
# 人工智能的历史

**一个光点，一个问题。**
一部由代码渲染的 9:16 竖屏电影级双语短片。185 秒，六幕，从图灵 1950 年的提问，到今天的智能体。

![六幕截图](assets/cover.jpg)

`Remotion 4` · `React Three Fiber` · `three.js r187` · `1080×1920 · 30 fps` · `MIT`

</div>

---

## 这是什么

不是带动画的 PPT，也不是 AI 生成视频。**每一帧都由代码实时渲染**：三维场景、粒子、材质、镜头、双语标题、配乐和音效，全部在这个仓库里。

- **电影感来自累积采样**：每帧在 GPU 上渲染十几次再平均，得到真实的运动模糊和景深。
- **只有一条时间轴**：旁白每个字的时间 `vo.json` 是主时钟，画面提示点、标题、字幕和配乐重击都从它取时间。换配音，全片跟着走。
- **双语不是字幕**：英文负责画面张力，中文负责叙事，两者错位、延迟出现，不机械上下堆叠。
- **每个事实有出处**：有争议的年份和数字不用。

## 六幕

| 幕 | 时间 | 画面 |
|---|---|---|
| 01 梦想 THE DREAM | 0:00 | 光点 → 差分机的数字轮 → 钛环 → 问句 "CAN MACHINES THINK?" |
| 02 最初的问题 THE FIRST QUESTION | 0:25 | 图灵论文 → 模仿游戏的磨砂玻璃 → 达特茅斯粉笔字 → 金色 ARTIFICIAL INTELLIGENCE |
| 03 漫长寒冬 THE LONG WINTER | 0:55 | 认不出猫的视网膜 → 霜冻与经费柱 → 规则塔冻裂 → 只剩一个火花 |
| 04 觉醒 THE AWAKENING | 1:30 | 神经元 → 误差回流 → 电路与芯片 → 坠入深度网络 |
| 05 巨变 THE TRANSFORMATION | 2:04 | 玻璃词元与注意力 → 十几万粒子聚成巨构 → 芯片城市 → 数字宇宙 |
| 06 下一个疆域 THE NEXT FRONTIER | 2:36 | 智能体路径 → 夜间地球 → 缩成光点 → WHAT WILL WE BECOME? |

## 快速开始

```bash
cd project
npm install
npm run setup     # 下载 5 个 OFL 字体，生成占位档案卡
npm run studio    # 在浏览器里逐帧预览（Main = 带字幕，Clean = 无字幕）
```

抽几帧看看：

```bash
COMP=Clean node scripts/stills.mjs "200 1250 2300" 0.5 out/s_
```

整片渲染（约 8–9 fps，两版共 20–25 分钟）：

```bash
bash scripts/render_full.sh v1 clean
bash scripts/finalize.sh out/final/AI_History_v1_clean_1080x1920_30fps.mp4 out/final/final.mp4
python scripts/qc.py out/final/final.mp4
```

> 需要 Node 20+、FFmpeg、Python 3.12（numpy、scipy、Pillow）和支持 WebGL2 的 GPU。仓库里没有旁白和配乐音频：视觉部分开箱可渲染；声音流程见 [docs/03-SOUND.md](docs/03-SOUND.md)。

## 文档

| 文档 | 内容 |
|---|---|
| [01 设计](docs/01-DESIGN.md) | 设计原则、母题、情绪曲线、**逐幕设计**、色彩、字体、安全区、材质、镜头、转场 |
| [02 旁白与史实](docs/02-SCRIPT-AND-FACTS.md) | 26 句旁白稿、逐条史实与出处、刻意不用的内容 |
| [03 声音](docs/03-SOUND.md) | 声音体系、旁白风格与生成、混音、响度与清晰度标准 |
| [04 流程](docs/04-PIPELINE.md) | 数据流、引擎文件、命令、质检、样片关卡 |
| [05 改编](docs/05-ADAPT.md) | 把引擎和流程用到别的题材 |
| [06 踩过的坑](docs/06-LESSONS.md) | 十个版本里发生过的问题与解决 |
| [07 素材与授权](docs/07-ASSETS-AND-LICENSES.md) | 第三方素材、字体、软件授权 |

## 作为 Claude skill 使用

把本仓库放进 `~/.claude/skills/ai-history-film`（或任意 skill 目录）。之后对 Claude 说"用 ai-history-film 做一部……"或"改一下 AI 历史那部片的第四幕"，它会按 [SKILL.md](SKILL.md) 里的规则读文档、改工程、抽帧看图、质检。

## 目录

```
project/
  src/            引擎（Post · neural · chip · swarm · dendrite · geo · points · env）
                  六幕场景 · 档案卡 · 双语文字层 · 时间轴与 vo.json
  scripts/        place_vo · score · mix · audio_check · make_srt · split_take · qc · stills · render_* · setup
  audio/          旁白稿与英文译文
  public/tex/     NASA 夜光地图
docs/             设计 · 旁白与史实 · 声音 · 流程 · 改编 · 经验 · 授权
assets/           封面
```

## 授权

代码、脚本和文档：[MIT](LICENSE)。字体、NASA 贴图、VSCO 采样、档案卡图片、Remotion 本身各有授权，**商用或发布前请读** [docs/07](docs/07-ASSETS-AND-LICENSES.md)。Remotion 对 4 人及以上的公司需要购买许可。

发布到短视频平台时，请勾选"内容由 AI 生成"类声明。
