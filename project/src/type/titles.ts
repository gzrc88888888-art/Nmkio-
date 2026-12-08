// On-screen bilingual text, by time. All English has been spell-checked (see docs/04_英文标题与关键词清单.md).
export type Row = { v: string; en: string; zh: string; hot?: boolean };
export type Title = {
  kind: "chapter" | "epic" | "node" | "label" | "stat";
  t0: number;
  t1: number;
  en: string;
  zh: string;
  y: number;
  x?: number;
  align?: "left" | "center" | "right";
  n?: string;
  year?: string;
  place?: string;
  kicker?: string;
  size?: number;
  weight?: number;
  wdth?: number;
  track?: number;
  stagger?: number;
  color?: string;
  accent?: string;
  hair?: number;
  yearSize?: number;
  zhSize?: number;
  zhWeight?: number;
  zhTrack?: number;
  zhDelay?: number;
  zhGap?: number;
  zhIndent?: number;
  rows?: Row[];
};

const NL = "\n";

export const TITLES: Title[] = [
  // ---------------- ACT 01 · THE DREAM ----------------
  { kind: "chapter", t0: 2.6, t1: 7.4, n: "01", en: "THE DREAM", zh: "梦想", y: 236 },
  { kind: "epic", t0: 10.9, t1: 17.6, en: "THE BEGINNING" + NL + "OF INTELLIGENCE", zh: "智能的起点", y: 250, size: 66, weight: 240, track: 0.17, zhIndent: 360, zhDelay: 1.0 },

  // ---------------- ACT 02 · THE FIRST QUESTION ----------------
  { kind: "chapter", t0: 25.7, t1: 28.7, n: "02", en: "THE FIRST QUESTION", zh: "最初的问题", y: 236 },
  { kind: "node", t0: 28.9, t1: 32.7, year: "1950", place: "ALAN TURING · MIND", en: "COMPUTING MACHINERY" + NL + "AND INTELLIGENCE", zh: "图灵《计算机器与智能》", y: 230, size: 46, accent: "#e9dcc4" },
  { kind: "epic", t0: 33.3, t1: 39.6, kicker: "LATER KNOWN AS THE TURING TEST", en: "THE IMITATION" + NL + "GAME", zh: "模仿游戏：后来被称为“图灵测试”", y: 236, size: 64, weight: 260, track: 0.16, zhSize: 34, zhDelay: 0.9, accent: "rgba(200,215,240,0.9)" },
  { kind: "node", t0: 50.1, t1: 55.0, year: "1956", place: "DARTMOUTH COLLEGE", en: "THE BIRTH OF AI", zh: "人工智能正式诞生", y: 230, size: 56, accent: "#f0c674" },

  // ---------------- ACT 03 · THE LONG WINTER ----------------
  { kind: "chapter", t0: 55.3, t1: 59.0, n: "03", en: "THE LONG WINTER", zh: "漫长寒冬", y: 236 },
  { kind: "label", t0: 57.6, t1: 62.9, en: "“WITHIN A GENERATION … THE PROBLEM OF" + NL + "CREATING ‘ARTIFICIAL INTELLIGENCE’" + NL + "WILL SUBSTANTIALLY BE SOLVED.”" + NL + "— MARVIN MINSKY, 1967", zh: "“一代人之内，创造‘人工智能’的问题将基本解决。”", y: 1000, size: 24, track: 0.06, zhSize: 26, color: "rgba(240,226,200,0.92)" },

  { kind: "stat", t0: 63.6, t1: 68.3, en: "1956 · LOGIC THEORIST", zh: "逻辑理论家程序", y: 236, rows: [{ v: "✓", en: "PROVES THEOREMS", zh: "能证明数学定理", hot: true }, { v: "✗", en: "RECOGNIZES A CAT", zh: "认不出一只猫" }] },
  { kind: "node", t0: 71.0, t1: 76.6, year: "1974", place: "FUNDING CUTS · LIGHTHILL REPORT, 1973", en: "THE FIRST AI WINTER", zh: "第一次人工智能寒冬", y: 230, size: 50, accent: "#ff6a55", color: "#e6ecf5" },
  { kind: "node", t0: 77.1, t1: 83.7, year: "1980s", place: "IF … THEN …", en: "EXPERT SYSTEMS", zh: "专家系统：把知识写成规则", y: 230, size: 52, accent: "#f2b866" },
  { kind: "node", t0: 85.6, t1: 90.2, year: "1987", place: "TO THE EARLY 1990s", en: "THE SECOND AI WINTER", zh: "第二次人工智能寒冬", y: 230, size: 50, accent: "#ff6a55", color: "#e6ecf5" },

  // ---------------- ACT 04 · THE AWAKENING ----------------
  { kind: "chapter", t0: 91.0, t1: 96.4, n: "04", en: "THE AWAKENING", zh: "觉醒", y: 236 },
  { kind: "node", t0: 98.1, t1: 104.9, year: "1986", place: "RUMELHART · HINTON · WILLIAMS", en: "BACKPROPAGATION", zh: "反向传播：从错误中学习", y: 230, size: 54, accent: "#e9c27a" },
  { kind: "node", t0: 105.9, t1: 110.7, year: "2012", place: "IMAGENET · 1.2M IMAGES", en: "BIG DATA × GPU", zh: "海量数据 × 图形处理器", y: 230, size: 54, accent: "#8fc2ff" },
  { kind: "stat", t0: 112.6, t1: 118.9, en: "ILSVRC 2012 · TOP-5 ERROR", zh: "图像识别大赛 · 前五错误率", y: 232, rows: [{ v: "15.3%", en: "ALEXNET", zh: "冠军", hot: true }, { v: "26.2%", en: "2ND PLACE", zh: "第二名" }] },
  { kind: "epic", t0: 120.9, t1: 124.3, en: "THE AGE OF" + NL + "DEEP LEARNING", zh: "深度学习时代", y: 250, size: 70, weight: 300, track: 0.14, align: "center", zhDelay: 0.9, color: "#eef5ff" },

  // ---------------- ACT 05 · THE TRANSFORMATION ----------------
  { kind: "chapter", t0: 124.9, t1: 128.2, n: "05", en: "THE TRANSFORMATION", zh: "巨变", y: 236 },
  { kind: "node", t0: 128.0, t1: 132.2, year: "2017", place: "VASWANI ET AL. · GOOGLE", en: "THE TRANSFORMER", zh: "注意力机制", y: 230, size: 54, accent: "#b9a2ff" },
  { kind: "stat", t0: 132.6, t1: 138.2, en: "MODEL PARAMETERS", zh: "模型参数规模", y: 232, rows: [{ v: "117M", en: "GPT-1 · 2018", zh: "1.17 亿" }, { v: "1.5B", en: "GPT-2 · 2019", zh: "15 亿" }, { v: "175B", en: "GPT-3 · 2020", zh: "1750 亿", hot: true }] },
  { kind: "node", t0: 139.2, t1: 143.0, year: "2022", place: "NOV 30 · OPENAI", en: "CHATGPT", zh: "人工智能走进日常", y: 230, size: 54, accent: "#e9c27a" },
  { kind: "epic", t0: 143.8, t1: 148.6, en: "THE AGE OF" + NL + "GENERATIVE AI", zh: "生成式人工智能时代", y: 760, size: 74, weight: 300, track: 0.12, align: "center", zhDelay: 0.9, color: "#f4efff" },
  { kind: "epic", t0: 149.2, t1: 155.0, kicker: "TEXT · IMAGE · AUDIO · VIDEO", en: "MULTIMODAL", zh: "多模态：在同一个模型里交汇", y: 236, size: 64, weight: 280, track: 0.2, zhSize: 34, zhDelay: 0.8 },

  // ---------------- ACT 06 · THE NEXT FRONTIER ----------------
  { kind: "chapter", t0: 155.9, t1: 158.6, n: "06", en: "THE NEXT FRONTIER", zh: "下一个疆域", y: 236 },
  { kind: "epic", t0: 158.4, t1: 162.6, kicker: "UNDERSTAND · PLAN · ACT", en: "AI AGENTS", zh: "智能体：理解目标 · 规划步骤 · 调用工具", y: 236, size: 66, weight: 280, track: 0.2, zhSize: 30, zhTrack: 0.12, zhDelay: 0.6 },
  { kind: "label", t0: 163.2, t1: 167.6, en: "THE FUTURE IS NOT YET WRITTEN", zh: "以下为展望，而非定论", y: 250, size: 24, track: 0.3, zhSize: 26 },
  { kind: "epic", t0: 178.6, t1: 182.0, en: "", zh: "我们，将成为什么？", y: 1205, zhSize: 40, zhWeight: 300, zhTrack: 0.3, zhDelay: 0, align: "center", zhGap: 0 },
  { kind: "epic", t0: 182.0, t1: 185.0, kicker: "", en: "THE HISTORY OF" + NL + "ARTIFICIAL INTELLIGENCE", zh: "人工智能的历史", y: 780, size: 44, weight: 260, track: 0.22, align: "center", zhSize: 34, zhTrack: 0.6, zhDelay: 0.7 },
];
