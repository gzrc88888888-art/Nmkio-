// 《复利》终章 v7 · 34 秒 —— 只有巴菲特一人的粒子人像，做成全片的视觉高潮。没有芒格、没有星。
// 时间 = 终章内秒数（0 = 主片接点帧）。空间：世界单位 1 = 100 px；px = (540 + 100x, 960 - 100y)。

export const V7_DURATION = 34;

export const T7 = {
  // 0–13 s 与 v6 相同的三样东西：接点帧（城市光点）→ 一生一张纸 → 问句
  sheetFrames: 120,
  sheetFade: [3.4, 4.6] as [number, number],
  qStart: 3.6,
  qPerChar: 0.12,
  qCharFade: 0.65,
  qDim: [11.6, 13.0] as [number, number],
  // ① 13 s 起，画面里的光尘被吸向中心：先是眼镜和面部轮廓（结构线 + 轮廓光），再填满整张脸
  dustIn: [11.8, 13.2] as [number, number], // 散落的光尘先淡淡地出现（与问句淡出交叠）
  lines: [13.0, 1.4] as [number, number], // 开始, 先后跨度
  body: [14.3, 1.9] as [number, number],
  gatherDur: 2.6, // 每粒飞行时长
  // ② 定型后 0.2 Hz 呼吸，边缘少量金尘逸散，一道光从左到右扫过
  breathStart: 17.4,
  escape: 18.4,
  sweep: [19.0, 21.6] as [number, number],
  // ③ 镜头缓推 6%，景深从耳朵移到眼睛
  push: [20.8, 24.0] as [number, number],
  dofIn: [20.6, 21.5] as [number, number],
  focus: [21.5, 23.6] as [number, number], // 焦点：耳朵 → 眼睛
  dofOut: [24.2, 25.6] as [number, number],
  // 24–31 s：人像上移、缩小，继续呼吸；标题逐行浮现
  move: [24.0, 26.8] as [number, number],
  title: 25.3,
  titleOut: [30.6, 32.0] as [number, number],
  // 31–34 s：人像化成金尘向上飘散，淡到黑；最后 0.5 s 纯黑
  dissolve: [30.9, 1.0, 1.7] as [number, number, number], // 开始, 自下而上的先后跨度, 每粒飞行时长
  black: [32.3, 33.5] as [number, number],
};

// portrait.bin（v6 导出：0.782 倍，脸中心在画面 (560, 1260)）里的参考点，世界单位
export const SRC = {
  face: [0.2, -3.0] as [number, number], // 脸中心
  eyeX: -1.0, // 眼睛（镜片中心）
  earX: 2.05, // 耳朵
};

export const LOOK7 = {
  tint: [1.0, 0.66, 0.32] as [number, number, number], // 单一暖金
  gain: 1.45, // 与 v6 巴菲特同一套能量；按缩放倍数² 补偿，屏幕上的面亮度不变
  minSigma: 0.62,
  // 高潮构图：脸中心在画面 (550, 860)，比 v6 放大 1.15 倍（头宽约 700 px）
  climax: { k: 1.15, face: [550, 920] as [number, number] },
  // 标题段构图：缩到 0.8 倍、脸中心上移到 (540, 600)，亮度 × 0.8
  title: { k: 0.8, face: [540, 600] as [number, number], bright: 0.8 },
  pushZoom: 1.06,
  breathAmp: 0.012,
  breathPeriod: 5.0, // 0.2 Hz
  dustGain: 0.45, // 飞来途中光尘的亮度
  escapeRate: 0.16, // 逸散金尘的循环频率
  escapeDist: 0.9, // 每粒逸散的距离（世界单位，乘当前缩放）
  escapeGain: 0.5,
  sweepAmp: 0.6,
  sweepWidth: 0.9,
  dofPx: 3.2, // 失焦最大的附加高斯半径（px）
  fade: [-4.2, -2.4, 0.5, 1.5] as [number, number, number, number], // 胸口以下椭圆渐隐（相对脸中心）：lo, hi, x 系数, x 起点
  rise: 5.5, // 飘散时向上飘的距离
};
