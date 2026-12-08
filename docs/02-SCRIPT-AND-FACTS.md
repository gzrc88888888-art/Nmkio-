# 02 · 旁白稿与史实来源

> 旁白稿是整部片的主时钟：先写完整稿，再定时间轴。每一个出现在画面或旁白里的事实都要有出处；存在争议的地方用保守表述，或者不用。

## 中文旁白稿（最终版，见 `audio/vo.txt`；开始时间以 `scripts/place_vo.py` 为准）

配音风格：v8 由 LibTV Seed Audio 1.5 生成，声音为低沉浑厚、胸腔共鸣明显的成熟男声（作者在三条试听中选定"低沉宇宙"）。v7 起的要求不变：严肃、克制、专业的科普纪录片旁白，节奏沉稳、表达清晰，带有引人思考的深度和对宇宙的敬畏感；不用说书式、故事化的演绎，不夸张煽情。开场句由"很久以前，人类就在想象"改为"人类很早就开始追问"，去掉童话式开头。

| 编号 | 开始 | 旁白 |
|---|---|---|
| A01 | 0:01.2 | 人类很早就开始追问： |
| A02 | 0:04.5 | 能不能造出一台，会思考的机器？ |
| A03 | 0:08.7 | 齿轮学会了计算，符号学会了推理。 |
| A04 | 0:18.4 | 可思考本身，能被制造出来吗？ |
| B01 | 0:26.4 | 一九五零年，图灵在论文里，正式提出了这个问题。 |
| B02 | 0:33.0 | 如果你分辨不出，对面是人还是机器，它，算不算在思考？ |
| B03 | 0:40.2 | 六年后，达特茅斯。一群年轻的科学家，为这门新学问起了名字—— |
| B04 | 0:48.9 | 人工智能。 |
| C01 | 0:55.6 | 乐观来得很快：有人预言，一代人之内，问题就能基本解决。 |
| C02 | 1:03.3 | 可机器能证明定理，却认不出一只猫。 |
| C03 | 1:08.5 | 算力不够，数据太少，经费一再削减。人工智能，走进寒冬。 |
| C04 | 1:16.9 | 八十年代，专家系统把知识写成规则，短暂回暖； |
| C05 | 1:24.2 | 可规则写不完。寒冬，再次降临。 |
| D01 | 1:31.4 | 寒冬里，仍有人坚持：让机器，自己学习。 |
| D02 | 1:37.7 | 一九八六年，反向传播，让神经网络学会从错误中修正自己。 |
| D03 | 1:45.8 | 二零一二年，海量数据，遇上图形处理器。 |
| D04 | 1:51.4 | AlexNet 以百分之十五的错误率夺冠，第二名，是百分之二十六。 |
| D05 | 1:59.6 | 深度学习的时代，开始了。 |
| E01 | 2:05.2 | 二零一七年，Transformer 问世：注意力，就是你所需要的一切。 |
| E02 | 2:12.6 | 参数从一亿多，增长到一千七百五十亿。 |
| E03 | 2:19.0 | 二零二二年底，ChatGPT 发布，人工智能走进了普通人的日常。 |
| E04 | 2:28.8 | 文字、图像、声音与视频，在同一个模型里交汇。 |
| F01 | 2:36.2 | 如今，它开始理解目标、规划步骤、调用工具。 |
| F02 | 2:43.0 | 它将走向哪里，还没有答案。 |
| F03 | 2:47.8 | 七十多年前，我们问：机器，能思考吗？ |
| F04 | 2:54.0 | 现在，问题变成了：我们，将和它一起，成为什么？ |

英文译文见 `audio/vo_en.json` 和 `out/final/subtitles_en.srt`。

## 史实与来源

每一个出现在画面或旁白里的事实都有出处。存在争议的地方采用保守表述。

| 事实 | 片中表述 | 来源 |
|---|---|---|
| 图灵 1950 年论文 | "1950 · COMPUTING MACHINERY AND INTELLIGENCE · MIND"；首句 *I propose to consider the question, 'Can machines think?'* | Turing, A. M. (1950). *Mind* 59(236): 433–460. https://doi.org/10.1093/mind/LIX.236.433 |
| 模仿游戏问答 | "Q: Please write me a sonnet on the subject of the Forth Bridge. / A: Count me out on this one. I never could write poetry. / Q: Do you play chess? / A: Yes." | 同上，第 2 节（原文短句引用） |
| 达特茅斯 | 提案日期 1955-08-31，作者 McCarthy、Minsky、Rochester、Shannon；"artificial intelligence"一词出自这份提案；会议于 1956 年夏天举行 | AI Magazine 重刊：https://ojs.aaai.org/index.php/aimagazine/article/view/1904 ；Dartmouth：https://home.dartmouth.edu/about/artificial-intelligence-ai-coined-dartmouth |
| 提案原句 | "…every aspect of learning or any other feature of intelligence can in principle be so precisely described that a machine can be made to simulate it." | 同上（一句引用） |
| 明斯基预言 | "Within a generation … the problem of creating 'artificial intelligence' will substantially be solved." —— 1967 | Minsky, *Computation: Finite and Infinite Machines* (1967), p.2；溯源：https://quoteinvestigator.com/2021/03/04/ai-solved/ （各二手来源语序略有出入） |
| 逻辑理论家 | "1956 · LOGIC THEORIST · 能证明数学定理" | Newell, Simon & Shaw；https://en.wikipedia.org/wiki/Logic_Theorist |
| 第一次寒冬 | "1974"，"FUNDING CUTS · LIGHTHILL REPORT, 1973" | https://en.wikipedia.org/wiki/AI_winter |
| 专家系统 / 第二次寒冬 | "1980s · EXPERT SYSTEMS"；"1987 TO THE EARLY 1990s" | 同上 |
| 反向传播 | "1986 · RUMELHART · HINTON · WILLIAMS" | Nature 323, 533–536 (1986). https://doi.org/10.1038/323533a0 |
| AlexNet | ILSVRC-2012 top-5 错误率 15.3%，第二名 26.2%；ImageNet 训练集约 120 万张；两块 GTX 580 训练 | NeurIPS 2012 论文：https://papers.nips.cc/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html |
| Transformer | "2017 · VASWANI ET AL. · GOOGLE"；论文题目 *Attention Is All You Need* | https://arxiv.org/abs/1706.03762 |
| 参数规模 | GPT-1 117M（2018）、GPT-2 1.5B（2019）、GPT-3 175B（2020） | GPT-3：https://arxiv.org/abs/2005.14165 ；GPT-2：https://openai.com/research/better-language-models |
| ChatGPT | "2022 · NOV 30 · OPENAI" | https://openai.com/blog/chatgpt |
| 智能体 | "理解目标、规划步骤、调用工具"，写成正在发生的趋势，不给具体产品或数字 | —— |
| 展望 | 第六幕 F02 段画面明确标注"THE FUTURE IS NOT YET WRITTEN / 以下为展望，而非定论" | —— |

**刻意没有使用的内容**

- 感知机硬件 Mark I 的建造年份：各来源说法不一（1957–1959），所以全片不出现这个年份。
- 历史人物照片：最初版本因版权和肖像权不清楚，改用论文、提案原句的排版来重建历史现场。后来加入的 5 张档案卡来自公有领域或带署名的来源，本仓库默认只放占位卡，授权见 `07-ASSETS-AND-LICENSES.md`。
- "ChatGPT 两个月用户破亿"：这个数字只是第三方估算，没有采用。
