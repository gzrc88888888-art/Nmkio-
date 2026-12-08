# toolkit：参考实现

这是《复利》成片所用代码的**精选副本**，已去掉本机路径和全部人像素材。它们是**参考实现**，不是开箱即用的一键工程：

| 目录 | 内容 | 使用前要做什么 |
|---|---|---|
| `portrait/particle_portrait.py` | 把一张抠好的 RGBA 人像重绘成 48 万颗、4 层的粒子像，同时输出分层 PNG 和粒子数据 | `PORTRAIT=你的抠像.png python particle_portrait.py stills`。人像必须是你有权使用的 |
| `render/engine.py` | 线稿、粒子点云、文字、ACES 收尾的 numpy 绘制原语 | 字体路径用环境变量 `SERIF_FONT` / `ITALIC_FONT` 指定 |
| `render/time_warp.py` | 旁白换版后，把旧版画面按短语锚点映射到新时间轴 | 看懂后改成你自己的锚点表 |
| `sound/score_lib.py` | 配乐合成工具：VSCO-2 CE（CC0）采样播放、钢琴/弦乐/铺底、混响 | 自己下载 VSCO-2 CE，路径用 `VSCO_SAMPLES` 指定 |
| `qc/qc_seam_and_diff.py` | 相邻帧差、接缝帧、响度的自动质检 | 改 `SEAM` 帧号和成片路径 |
| `finale/*.tsx` | 终章的 Remotion + React Three Fiber 合成（单人粒子像、呼吸、扫光、推镜、标题） | 依赖原工程的 `engine/` 目录，未附带；当作写法参考 |

环境：Python 3.12（numpy、scipy、Pillow）、FFmpeg；GPU 合成部分用 PyTorch CUDA；终章用 Node 20+ 与 Remotion 4。
