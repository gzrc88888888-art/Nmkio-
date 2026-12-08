// Global timing and shared math. Everything in the film is a pure function of time t (seconds).
import voData from "./vo.json";

export const FPS = 30;
export const W = 1080;
export const H = 1920;
export const TOTAL = 185;
export const DURATION = Math.round(TOTAL * FPS);

export type Act = { id: string; n: string; en: string; zh: string; t0: number; t1: number };
export const ACTS: Act[] = [
  { id: "dream", n: "01", en: "THE DREAM", zh: "梦想", t0: 0, t1: 25.2 },
  { id: "question", n: "02", en: "THE FIRST QUESTION", zh: "最初的问题", t0: 25.2, t1: 55.0 },
  { id: "winter", n: "03", en: "THE LONG WINTER", zh: "漫长寒冬", t0: 55.0, t1: 90.6 },
  { id: "awakening", n: "04", en: "THE AWAKENING", zh: "觉醒", t0: 90.6, t1: 124.4 },
  { id: "transformation", n: "05", en: "THE TRANSFORMATION", zh: "巨变", t0: 124.4, t1: 155.6 },
  { id: "frontier", n: "06", en: "THE NEXT FRONTIER", zh: "下一个疆域", t0: 155.6, t1: 185 },
];

// ---- narration (written by scripts/place_vo.py) ----
export type VoLine = { id: string; t: number; d: number; text: string; chars: { c: string; t0: number; t1: number }[] };
export const VO: VoLine[] = (voData as { lines: VoLine[] }).lines;
export const vo = (id: string) => VO.find((v) => v.id === id) ?? { id, t: 0, d: 0, text: "", chars: [] };
/** time (s) at which the n-th occurrence of `word` in line `id` starts being spoken */
export const wordAt = (id: string, word: string, which = 0) => {
  const L = vo(id);
  let from = 0;
  for (let k = 0; k <= which; k++) {
    const i = L.text.indexOf(word, from);
    if (i < 0) return L.t;
    if (k === which) {
      // map text index -> char timing index (chars excludes punctuation)
      const before = L.text.slice(0, i).replace(/[\s，。：；、？！——…·“”"'—]/g, "").length;
      return L.chars[before]?.t0 ?? L.t;
    }
    from = i + word.length;
  }
  return L.t;
};

/** time the k-th spoken unit starting with `ch` begins in line `id` (0 if not found) */
export const word = (id: string, ch: string, k = 0) => {
  let n = 0;
  for (const c of vo(id).chars) {
    if (c.c === ch || c.c.startsWith(ch)) {
      if (n === k) return c.t0;
      n++;
    }
  }
  return 0;
};

// ---- math ----
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const range = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
export const smoother = (x: number) => {
  const t = clamp(x);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
export const easeInCubic = (x: number) => Math.pow(clamp(x), 3);
export const easeOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(x)));
export const easeInOutCubic = (x: number) => {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const easeInOutSine = (x: number) => -(Math.cos(Math.PI * clamp(x)) - 1) / 2;
/** fade in over [a, a+fi], hold, fade out over [b-fo, b] */
export const win = (t: number, a: number, b: number, fi = 0.5, fo = 0.5) => smooth((t - a) / fi) * (1 - smooth((t - (b - fo)) / fo));
export const pulse = (t: number, at: number, w = 0.3) => Math.exp(-Math.pow((t - at) / w, 2));

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Monotone cubic Hermite path through keyed values (Fritsch–Carlson tangents: no overshoot,
 *  so a camera never swings past a key on a long move). keys: [t, ...values] */
export function track(keys: number[][]) {
  const n = keys.length;
  const dim = keys[0].length - 1;
  // per-dimension tangents (value per second)
  const M: number[][] = [];
  for (let d = 1; d <= dim; d++) {
    const m = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      const h0 = keys[i][0] - keys[i - 1][0], h1 = keys[i + 1][0] - keys[i][0];
      const d0 = (keys[i][d] - keys[i - 1][d]) / h0, d1 = (keys[i + 1][d] - keys[i][d]) / h1;
      if (d0 * d1 <= 0) m[i] = 0;
      else {
        const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
        m[i] = (w1 + w2) / (w1 / d0 + w2 / d1);
      }
    }
    M.push(m);
  }
  return (t: number): number[] => {
    if (t <= keys[0][0]) return keys[0].slice(1);
    if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
    let i = 0;
    while (i < n - 2 && t > keys[i + 1][0]) i++;
    const k1 = keys[i], k2 = keys[i + 1];
    const h = k2[0] - k1[0];
    const s = (t - k1[0]) / h;
    const s2 = s * s, s3 = s2 * s;
    const out: number[] = [];
    for (let d = 1; d <= dim; d++) {
      const m1 = M[d - 1][i] * h, m2 = M[d - 1][i + 1] * h;
      out.push((2 * s3 - 3 * s2 + 1) * k1[d] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * k2[d] + (s3 - s2) * m2);
    }
    return out;
  };
}

export const actAt = (t: number) => ACTS.find((a) => t >= a.t0 && t < a.t1) ?? ACTS[ACTS.length - 1];
