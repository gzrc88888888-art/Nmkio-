// v7 的 HTML 层：一生一张纸（public/contact_v7，接点帧由 v7_join.json 决定）、问句（多停一会儿）、标题卡（与 v6 同字体）、淡到黑。
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { FPS, lerp, smooth, smoother } from "../../params";
import { TYPE } from "../fparams";
import { T7 } from "./v7params";

// 第 0 帧 = public/contact_v7/zoom/0000.png（= v7_join.json 的 join，逐像素）；缩回开始前的几帧是无损 PNG
const SHEET_PNG_HEAD = 4;
export const ContactSheetV7: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  if (t > T7.sheetFade[1] + 0.05) return null;
  const f = Math.min(frame, T7.sheetFrames - 1);
  const src = `contact_v7/zoom/${String(f).padStart(4, "0")}.${f <= SHEET_PNG_HEAD ? "png" : "jpg"}`;
  const op = 1 - smoother(T7.sheetFade[0], T7.sheetFade[1], t);
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <Img src={staticFile(src)} style={{ width: 1080, height: 1920, display: "block" }} />
    </AbsoluteFill>
  );
};

const QUESTION = "有人问他，希望怎样被记住。";
const Q_Y = 250;
export const QuestionV7: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  if (t < T7.qStart - 0.1 || t > T7.qDim[1] + 0.1) return null;
  const dim = lerp(1, 0, smoother(T7.qDim[0], T7.qDim[1], t));
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: Q_Y, left: 0, width: "100%", height: 0, display: "flex", justifyContent: "center", alignItems: "center", fontFamily: "LXGW WenKai", fontSize: 58, letterSpacing: 4, paddingLeft: 4, boxSizing: "border-box", lineHeight: 1, color: TYPE.ivory, opacity: 0.92 * dim }}>
        {Array.from(QUESTION).map((c, i) => {
          const a = smooth(T7.qStart + i * T7.qPerChar, T7.qStart + i * T7.qPerChar + T7.qCharFade, t);
          return (
            <span key={i} style={{ opacity: a, filter: `blur(${(1 - a) * 5}px)`, transform: `translateY(${(1 - a) * 8}px)`, display: "inline-block" }}>
              {c}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Line: React.FC<{ y: number; a: number; dy?: number; children: React.ReactNode; style: React.CSSProperties }> = ({ y, a, dy = 10, children, style }) => (
  <div style={{ position: "absolute", top: y, left: 0, width: "100%", height: 0, display: "flex", justifyContent: "center", alignItems: "center", opacity: a, transform: `translateY(${(1 - a) * dy}px)` }}>
    <div style={{ whiteSpace: "nowrap", ...style }}>{children}</div>
  </div>
);

// 与 v6 相同的字体、字号和行距；整体位置：名字 y 1130（人像下沿约 y 930 之下）
const TY = 310;
export const TitleCardV7: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const T0 = T7.title;
  if (t < T0 - 0.05) return null;
  const out = 1 - smoother(T7.titleOut[0], T7.titleOut[1], t);
  if (out <= 0) return null;
  const aName = smoother(T0, T0 + 1.0, t);
  const rule = smoother(T0 + 0.5, T0 + 1.4, t);
  const aLine = smoother(T0 + 0.8, T0 + 1.8, t);
  const aEn = smoother(T0 + 1.2, T0 + 2.1, t);
  const aDate = smoother(T0 + 1.5, T0 + 2.5, t);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <Line y={820 + TY} a={aName} style={{ fontFamily: "Source Han Serif SC Heavy", fontSize: 92, color: TYPE.ivory, letterSpacing: 6, display: "flex", alignItems: "center" }}>
        沃伦<span style={{ display: "inline-block", width: 14, height: 14, borderRadius: 7, background: TYPE.ivory, margin: "0 20px 0 14px" }} />巴菲特
      </Line>
      <div style={{ position: "absolute", top: 899 + TY, left: 540 - 100 * rule, width: 200 * rule, height: 2, background: TYPE.gold }} />
      <Line y={990 + TY} a={aLine} style={{ fontFamily: "LXGW WenKai", fontSize: 64, color: TYPE.gold, letterSpacing: 4 }}>
        一位老师
      </Line>
      <Line y={1080 + TY} a={aEn} dy={6} style={{ fontFamily: "IBM Plex Mono", fontSize: 22, color: TYPE.mute, letterSpacing: 5 }}>
        TEACHER
      </Line>
      <Line y={1200 + TY} a={aDate} dy={6} style={{ fontFamily: "Cormorant Lining", fontWeight: 600, fontSize: 46, color: TYPE.red, letterSpacing: 2 }}>
        1930.8.30 — 2026.12.1
      </Line>
    </AbsoluteFill>
  );
};

// 32.0–33.5 s 淡到纯黑，33.5–34 s（最后 15 帧）整帧 #000
export const FadeToBlackV7: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const a = smoother(T7.black[0], T7.black[1], t);
  if (a <= 0) return null;
  return <AbsoluteFill style={{ background: "#000", opacity: a >= 0.999 ? 1 : a }} />;
};
