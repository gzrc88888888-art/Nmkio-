# 07 · 素材与授权

**本仓库的代码、脚本和文档按 MIT 授权。** 下面这些第三方内容**不在** MIT 范围内，使用和发布前请自行核对。

## 随仓库提供的

| 文件 | 说明 | 授权 |
|---|---|---|
| `project/public/tex/earth_night_4k.jpg` | NASA Black Marble 2016 夜光地图，缩放为 4096×2048 | 公共领域（NASA Earth Observatory / Joshua Stevens；Suomi NPP VIIRS 数据：Miguel Román, NASA GSFC）。不使用 NASA 标志，不暗示背书 |
| `project/src/vo.json` | 旁白逐字时间（对应作者生成的那版配音） | MIT |
| `project/audio/vo.txt`、`vo_en.json` | 旁白稿与英文译文 | MIT |

## 由 `npm run setup` 下载的

| 资源 | 授权 |
|---|---|
| Archivo Variable · Noto Sans SC · Noto Serif SC · JetBrains Mono · Courier Prime（来自 google/fonts 仓库） | SIL OFL 1.1 |

## 需要你自己取得的

| 资源 | 用途 | 说明 |
|---|---|---|
| VSCO-2 Community Edition 采样 | `score.py` 的管弦层 | CC0。见 `03-SOUND.md` §6 |
| 档案卡真实图片 | `Archive.tsx` 的 5 张卡 | **默认是占位卡**。作者的成片使用过下面 5 张，授权各不相同，换用前请核对 |

### 档案卡的来源与授权（作者成片使用过的）

| 卡 | 内容 | 授权 |
|---|---|---|
| turing | Alan Turing 1951 肖像（Elliott & Fry） | Wikimedia Commons 标为公有领域 |
| vax | DEC VAX-11/780（Joe Mabel 摄） | CC BY-SA 3.0，需署名；改编图同样 CC BY-SA 3.0 |
| mark1 | Mark I 感知机操作手册图 2（Hay & Murray, 1960） | 公有领域（美国政府合同报告） |
| alexnet | AlexNet 论文图 2（Krizhevsky, Sutskever, Hinton, NeurIPS 2012） | **版权归作者**；非商业教育用途注明出处，**商用前需取得许可** |
| transformer | Attention Is All You Need 图 1（Vaswani et al., 2017） | CC BY-SA 4.0；论文声明允许在注明出处时用于新闻或学术作品 |

换图方法：把原图放进 `archive_src/`，在 `scripts/make_archive_cards.py` 的 `CARDS` 里填文件名、裁切、标签和来源行，运行该脚本，生成的 `public/archive/card_*.png` 会覆盖占位卡。

## 引用文本

均为一句以内的原文引用，用于历史重建：Turing (1950) 首句与第 2 节两组问答；McCarthy 等 (1955) 达特茅斯提案标题与一句核心表述；Minsky (1967) 一句预言；Vaswani 等 (2017) 论文标题。

## 软件

| 软件 | 授权 |
|---|---|
| **Remotion 4** | Remotion License：个人或 3 人及以下公司免费，否则需购买公司许可。**商用前请自己读一遍** https://www.remotion.dev/license |
| three.js · @react-three/fiber · postprocessing | MIT |
| FFmpeg | LGPL / GPL |
| numpy · scipy · Pillow | BSD / HPND |

## 声音

| 资源 | 授权 |
|---|---|
| 合成器、低频冲击、上升音、呼啸、机械滴答、打字机、冰裂、风声、数据提示音 | `score.py` 程序生成，MIT |
| 旁白 | 取决于你用的 TTS 或真人。作者成片用的是云端 TTS 平台生成，商用以该平台条款为准；本机可用 Qwen3-TTS（Apache-2.0）作替代 |

## 发布提醒

- 这部片子的旁白和画面是 AI 与代码生成的。发布到抖音、小红书、YouTube 等平台时，请勾选"内容由 AI 生成"类声明。
- 引用的历史事实带出处，见 `02-SCRIPT-AND-FACTS.md`。
