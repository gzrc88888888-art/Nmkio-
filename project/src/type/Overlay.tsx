// Bilingual typography system (DOM layer above the 3D canvas).
// English = visual tension (titles, nodes, keywords). Chinese = narrative (captions, sub-titles).
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { FPS, VO, clamp, easeOutCubic, easeOutExpo, range, smooth } from "../timeline";
import { TITLES, Title } from "./titles";

export const SAFE = { x: 76, top: 220, captionY: 1318 };

export const EN = "'Archivo', 'Inter', sans-serif";
export const ZH = "'Noto Sans SC', sans-serif";
export const MONO = "'JetBrains Mono', monospace";

const hash = (n: number) => {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};
const SCR = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>#*+=";

/** Per-character reveal: each glyph decodes (scrambles) then settles, blur -> sharp. */
export const Decode: React.FC<{ text: string; t: number; t0: number; dur?: number; stagger?: number; scramble?: boolean; style?: React.CSSProperties; out?: number }> = ({ text, t, t0, dur = 0.7, stagger = 0.035, scramble = true, style, out }) => {
  const chars = [...text];
  return (
    <span style={{ whiteSpace: "pre", ...style }}>
      {chars.map((ch, i) => {
        const a = t0 + i * stagger;
        const k = range(t, a, a + dur);
        const ko = out !== undefined ? range(t, out + i * stagger * 0.5, out + i * stagger * 0.5 + 0.45) : 0;
        if (k <= 0 || ko >= 1) return <span key={i} style={{ opacity: 0 }}>{ch}</span>;
        const settled = k > 0.62 || ch === " ";
        const f = Math.floor(t * 24);
        const shown = settled || !scramble ? ch : SCR[Math.floor(hash(i * 977 + f) * SCR.length)];
        const e = easeOutCubic(k);
        const blur = (1 - e) * 10 + ko * 8;
        return (
          <span key={i} style={{ display: "inline-block", opacity: Math.min(1, e * 1.3) * (1 - ko), filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined, transform: `translateY(${((1 - e) * 0.18).toFixed(3)}em)` }}>
            {shown}
          </span>
        );
      })}
    </span>
  );
};

/** Chinese line: soft rise + unblur as a whole, optional per-char stagger. */
export const ZhLine: React.FC<{ text: string; t: number; t0: number; dur?: number; stagger?: number; style?: React.CSSProperties; out?: number }> = ({ text, t, t0, dur = 0.9, stagger = 0.05, style, out }) => (
  <span style={{ whiteSpace: "pre", ...style }}>
    {[...text].map((ch, i) => {
      const k = easeOutExpo(range(t, t0 + i * stagger, t0 + i * stagger + dur));
      const ko = out !== undefined ? smooth(range(t, out, out + 0.5)) : 0;
      return (
        <span key={i} style={{ display: "inline-block", opacity: k * (1 - ko), filter: k < 0.98 || ko > 0 ? `blur(${((1 - k) * 6 + ko * 6).toFixed(2)}px)` : undefined, transform: `translateY(${((1 - k) * 0.35).toFixed(3)}em)` }}>
          {ch}
        </span>
      );
    })}
  </span>
);

const Hair: React.FC<{ w: number; k: number; color?: string; style?: React.CSSProperties }> = ({ w, k, color = "rgba(230,232,240,0.55)", style }) => (
  <div style={{ width: w * easeOutCubic(k), height: 1, background: color, ...style }} />
);

function TitleView({ T, t }: { T: Title; t: number }) {
  const out = T.t1 - 0.6;
  const alpha = 1 - smooth(range(t, T.t1 - 0.5, T.t1));
  const base: React.CSSProperties = { position: "absolute", left: T.x ?? SAFE.x, top: T.y, width: 1080 - 2 * (T.x ?? SAFE.x), opacity: alpha, textAlign: T.align ?? "left" };
  if (T.kind === "chapter") {
    return (
      <div style={base}>
        <div style={{ font: `500 22px ${MONO}`, letterSpacing: "0.32em", color: "rgba(225,229,238,0.78)" }}>
          <Decode text={`${T.n} — ${T.en}`} t={t} t0={T.t0} stagger={0.03} />
        </div>
        <Hair w={120} k={range(t, T.t0 + 0.2, T.t0 + 1.0)} style={{ margin: T.align === "center" ? "16px auto 14px" : "16px 0 14px" }} />
        <div style={{ font: `300 26px ${ZH}`, letterSpacing: "0.5em", color: "rgba(225,229,238,0.72)" }}>
          <ZhLine text={T.zh} t={t} t0={T.t0 + 0.45} />
        </div>
      </div>
    );
  }
  if (T.kind === "epic") {
    // expanded, thin, wide-tracked English; Chinese offset and delayed
    const wdth = T.wdth ?? 125;
    return (
      <div style={base}>
        {T.kicker ? (
          <div style={{ font: `500 22px ${MONO}`, letterSpacing: "0.3em", color: T.accent ?? "rgba(232,200,140,0.9)", marginBottom: 22 }}>
            <Decode text={T.kicker} t={t} t0={T.t0 - 0.2} stagger={0.025} />
          </div>
        ) : null}
        {T.en.split("\n").map((L, li) => (
          <div key={li} style={{ font: `${T.weight ?? 260} ${T.size ?? 62}px ${EN}`, fontVariationSettings: `'wdth' ${wdth}`, letterSpacing: `${T.track ?? 0.16}em`, lineHeight: 1.12, color: T.color ?? "#f2f0ea", textShadow: "0 0 30px rgba(0,0,0,0.55)" }}>
            <Decode text={L} t={t} t0={T.t0 + li * 0.25} stagger={T.stagger ?? 0.04} out={out} />
          </div>
        ))}
        <div style={{ marginTop: T.zhGap ?? 26, paddingLeft: T.zhIndent ?? 0, font: `${T.zhWeight ?? 400} ${T.zhSize ?? 38}px ${ZH}`, letterSpacing: `${T.zhTrack ?? 0.36}em`, color: "rgba(236,236,240,0.9)", textShadow: "0 0 24px rgba(0,0,0,0.6)" }}>
          <ZhLine text={T.zh} t={t} t0={T.t0 + (T.zhDelay ?? 0.8)} out={out} />
        </div>
      </div>
    );
  }
  if (T.kind === "node") {
    // milestone: big mono year, bold English, Chinese sub
    const yr = T.year ?? "";
    return (
      <div style={base}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 22, justifyContent: T.align === "center" ? "center" : "flex-start" }}>
          <span style={{ font: `300 ${T.yearSize ?? 96}px ${MONO}`, letterSpacing: "-0.02em", color: T.accent ?? "#e9c27a" }}>
            <Decode text={yr} t={t} t0={T.t0} stagger={0.07} dur={0.9} out={out} />
          </span>
          {T.place ? (
            <span style={{ font: `500 20px ${MONO}`, letterSpacing: "0.22em", color: "rgba(230,230,235,0.7)" }}>
              <Decode text={T.place} t={t} t0={T.t0 + 0.4} stagger={0.02} out={out} />
            </span>
          ) : null}
        </div>
        <Hair w={T.hair ?? 360} k={range(t, T.t0 + 0.3, T.t0 + 1.3)} color={T.accent ?? "rgba(233,194,122,0.8)"} style={{ margin: T.align === "center" ? "18px auto 20px" : "18px 0 20px" }} />
        {T.en.split("\n").map((L, li) => (
          <div key={li} style={{ font: `${T.weight ?? 760} ${T.size ?? 50}px ${EN}`, fontVariationSettings: `'wdth' ${T.wdth ?? 100}`, letterSpacing: `${T.track ?? 0.02}em`, lineHeight: 1.08, color: T.color ?? "#f4f2ec", textShadow: "0 0 26px rgba(0,0,0,0.6)" }}>
            <Decode text={L} t={t} t0={T.t0 + 0.5 + li * 0.2} stagger={T.stagger ?? 0.028} out={out} />
          </div>
        ))}
        <div style={{ marginTop: T.zhGap ?? 20, paddingLeft: T.zhIndent ?? 0, font: `${T.zhWeight ?? 400} ${T.zhSize ?? 36}px ${ZH}`, letterSpacing: `${T.zhTrack ?? 0.18}em`, color: "rgba(236,236,240,0.88)", textShadow: "0 0 24px rgba(0,0,0,0.7)" }}>
          <ZhLine text={T.zh} t={t} t0={T.t0 + (T.zhDelay ?? 1.1)} out={out} />
        </div>
      </div>
    );
  }
  if (T.kind === "stat") {
    return (
      <div style={base}>
        <div style={{ font: `500 22px ${MONO}`, letterSpacing: "0.24em", color: "rgba(214,226,246,0.85)" }}>
          <Decode text={T.en} t={t} t0={T.t0} stagger={0.02} out={out} />
        </div>
        <div style={{ marginTop: 8, font: `300 24px ${ZH}`, letterSpacing: "0.2em", color: "rgba(214,226,246,0.7)" }}>
          <ZhLine text={T.zh} t={t} t0={T.t0 + 0.3} out={out} />
        </div>
        <Hair w={520} k={range(t, T.t0 + 0.2, T.t0 + 1.2)} style={{ margin: "20px 0 18px" }} />
        {(T.rows ?? []).map((r, i) => {
          const t0 = T.t0 + 0.7 + i * ((T.rows ?? []).length > 2 ? 1.25 : 1.6);
          // count-up for the numeric value
          const num = parseFloat(r.v);
          const k = easeOutCubic(range(t, t0, t0 + 1.2));
          const pct = r.v.endsWith("%");
          const shown = range(t, t0 - 0.05, t0) > 0 ? (pct ? (num * k).toFixed(1) + "%" : r.v) : "";
          const sym = r.v === "✓" || r.v === "✗";
          return (
            <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 26, marginTop: i ? 6 : 0, opacity: smooth(range(t, t0 - 0.1, t0 + 0.3)) * (1 - smooth(range(t, out, out + 0.5))) }}>
              <span style={{ font: `${r.hot ? 300 : 200} ${sym ? 88 : r.hot ? 120 : 84}px ${MONO}`, letterSpacing: "-0.03em", color: sym ? (r.v === "✓" ? "#9fe3b0" : "#ff6a55") : r.hot ? "#f0c674" : "rgba(205,214,230,0.75)", width: sym ? 120 : 430, textShadow: r.hot ? "0 0 40px rgba(240,190,100,0.35)" : undefined }}>{shown}</span>
              <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ font: `700 26px ${EN}`, letterSpacing: "0.12em", color: r.hot ? "#f6f1e6" : "rgba(220,226,238,0.75)" }}>{r.en}</span>
                <span style={{ font: `400 24px ${ZH}`, letterSpacing: "0.2em", color: "rgba(220,226,238,0.72)" }}>{r.zh}</span>
              </span>
            </div>
          );
        })}
      </div>
    );
  }
  // label: small mono tag + Chinese, used for sources, names, data readouts
  return (
    <div style={base}>
      <div style={{ font: `500 ${T.size ?? 22}px ${MONO}`, letterSpacing: `${T.track ?? 0.2}em`, color: T.color ?? "rgba(228,231,238,0.8)", lineHeight: 1.5 }}>
        {T.en.split("\n").map((L, li) => (
          <div key={li}>
            <Decode text={L} t={t} t0={T.t0 + li * 0.15} stagger={0.018} out={out} />
          </div>
        ))}
      </div>
      {T.zh ? (
        <div style={{ marginTop: 10, font: `${T.zhWeight ?? 300} ${T.zhSize ?? 26}px ${ZH}`, letterSpacing: `${T.zhTrack ?? 0.14}em`, color: "rgba(228,231,238,0.75)" }}>
          <ZhLine text={T.zh} t={t} t0={T.t0 + (T.zhDelay ?? 0.4)} out={out} />
        </div>
      ) : null}
    </div>
  );
}

// ---------- narration captions ----------
// one caption = one chunk of a VO line, split at punctuation so a chunk is at most ~16 characters
type Chunk = { text: string; t0: number; t1: number };
const PUNCT = /[，。：；？！——、]/;
function chunks(): Chunk[] {
  const out: Chunk[] = [];
  for (const L of VO) {
    if (!L.chars.length) continue;
    const parts: { s: string; n: number }[] = [];
    let cur = "", n = 0;
    const flush = () => {
      const s = cur.replace(/^[，。：；、\s]+/, "").replace(/[，。；：、]+$/, "");
      if (s.trim()) parts.push({ s, n });
      cur = "";
      n = 0;
    };
    for (const ch of L.text) {
      cur += ch;
      if (!PUNCT.test(ch) && ch !== " ") n++;
      if (PUNCT.test(ch) && cur.replace(/[，。：；？！——、\s]/g, "").length >= 6) flush();
    }
    flush();
    // merge very short parts, split very long ones are left as is (lines are written short)
    let ci = 0;
    parts.forEach((p) => {
      const a = L.chars[ci]?.t0 ?? L.t;
      const b = L.chars[Math.min(L.chars.length - 1, ci + p.n - 1)]?.t1 ?? L.t + L.d;
      out.push({ text: p.s, t0: a, t1: b });
      ci += p.n;
    });
  }
  // hold each chunk until the next one starts (max 0.7 s extra)
  for (let i = 0; i < out.length; i++) {
    const nx = out[i + 1]?.t0 ?? Infinity;
    out[i].t1 = Math.min(nx - 0.04, out[i].t1 + 0.7);
  }
  return out;
}
let CH: Chunk[] | null = null;
export const captionChunks = () => (CH ??= chunks());

const Captions: React.FC<{ t: number }> = ({ t }) => {
  const c = captionChunks().find((k) => t >= k.t0 - 0.12 && t < k.t1 + 0.15);
  if (!c) return null;
  const a = smooth(range(t, c.t0 - 0.12, c.t0 + 0.08)) * (1 - smooth(range(t, c.t1, c.t1 + 0.15)));
  return (
    <div style={{ position: "absolute", left: SAFE.x, right: SAFE.x, top: SAFE.captionY, textAlign: "center", opacity: a }}>
      <div style={{ position: "absolute", left: -120, right: -120, top: -70, height: 200, background: "radial-gradient(ellipse at center, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.2) 40%, rgba(0,0,0,0) 70%)" }} />
      <span style={{ position: "relative" }}>
      <span style={{ font: `400 40px ${ZH}`, letterSpacing: "0.08em", color: "rgba(244,244,246,0.96)", textShadow: "0 0 2px rgba(0,0,0,0.9), 0 2px 14px rgba(0,0,0,0.85), 0 0 40px rgba(0,0,0,0.6)" }}>{c.text}</span>
      </span>
    </div>
  );
};

export const Overlay: React.FC<{ captions?: boolean }> = ({ captions = true }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const active = TITLES.filter((T) => t >= T.t0 - 0.6 && t < T.t1 + 0.05);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {active.map((T, i) => (
        <TitleView key={i} T={T} t={t} />
      ))}
      {captions ? <Captions t={t} /> : null}
    </AbsoluteFill>
  );
};

export const _unused = clamp;
