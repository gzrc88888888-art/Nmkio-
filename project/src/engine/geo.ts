// Procedural geometry and canvas textures shared by scenes.
import * as THREE from "three";
import { mulberry32 } from "../timeline";

const geoCache = new Map<string, THREE.BufferGeometry>();
const memo = <T extends THREE.BufferGeometry>(key: string, make: () => T): T => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key) as T;
};

/** Spur gear (in XY plane, extruded along Z, centred). */
export function gearGeometry(teeth: number, r: number, depth: number, opts: { hole?: number; spokes?: number; toothH?: number; bevel?: number } = {}) {
  const key = `gear:${teeth}:${r}:${depth}:${JSON.stringify(opts)}`;
  return memo(key, () => {
    const th = opts.toothH ?? Math.min(0.12 * r, 0.18 + r * 0.04);
    const rOut = r, rRoot = r - th;
    const s = new THREE.Shape();
    const N = teeth;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2;
      const w = (Math.PI * 2) / N;
      const pts: [number, number][] = [
        [rRoot, a0],
        [rRoot, a0 + w * 0.18],
        [rOut, a0 + w * 0.3],
        [rOut, a0 + w * 0.58],
        [rRoot, a0 + w * 0.7],
      ];
      pts.forEach(([rr, a], j) => {
        const x = rr * Math.cos(a), y = rr * Math.sin(a);
        if (i === 0 && j === 0) s.moveTo(x, y);
        else s.lineTo(x, y);
      });
    }
    s.closePath();
    const hole = opts.hole ?? r * 0.16;
    const sp = opts.spokes ?? 0;
    if (sp > 0) {
      // lightening windows between spokes
      const rin = hole * 1.9, rout = rRoot * 0.78;
      for (let k = 0; k < sp; k++) {
        const a0 = (k / sp) * Math.PI * 2 + 0.16, a1 = ((k + 1) / sp) * Math.PI * 2 - 0.16;
        const p = new THREE.Path();
        const M = 14;
        for (let j = 0; j <= M; j++) {
          const a = a0 + ((a1 - a0) * j) / M;
          const x = rout * Math.cos(a), y = rout * Math.sin(a);
          if (j === 0) p.moveTo(x, y);
          else p.lineTo(x, y);
        }
        for (let j = M; j >= 0; j--) {
          const a = a0 + ((a1 - a0) * j) / M;
          p.lineTo(rin * Math.cos(a), rin * Math.sin(a));
        }
        p.closePath();
        s.holes.push(p);
      }
    }
    const hp = new THREE.Path();
    hp.absarc(0, 0, hole, 0, Math.PI * 2, true);
    s.holes.push(hp);
    const bev = opts.bevel ?? Math.min(0.03, depth * 0.2);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    g.computeVertexNormals();
    return g;
  });
}

/** Flat annulus ring (XY plane) with optional tick notches, extruded. */
export function ringGeometry(rIn: number, rOut: number, depth: number, seg = 160) {
  return memo(`ring:${rIn}:${rOut}:${depth}:${seg}`, () => {
    const s = new THREE.Shape();
    s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
    const h = new THREE.Path();
    h.absarc(0, 0, rIn, 0, Math.PI * 2, true);
    s.holes.push(h);
    const bev = Math.min(0.02, depth * 0.3);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: seg });
    g.translate(0, 0, -depth / 2);
    g.computeVertexNormals();
    return g;
  });
}

/** Canvas texture helper. */
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, opts: { srgb?: boolean; repeat?: [number, number]; aniso?: number } = {}) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d")!;
  draw(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  if (opts.srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...opts.repeat);
  }
  t.anisotropy = opts.aniso ?? 8;
  t.needsUpdate = true;
  return t;
}

/** Brushed-metal roughness map: fine concentric/linear streaks. */
export function brushedRoughness(seed = 1, base = 0.32, amp = 0.12, radial = true) {
  return canvasTex(1024, 1024, (c, w, h) => {
    const rnd = mulberry32(seed);
    c.fillStyle = `rgb(${base * 255},${base * 255},${base * 255})`;
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.08;
    for (let i = 0; i < 2600; i++) {
      const v = (base + (rnd() - 0.5) * 2 * amp) * 255;
      c.strokeStyle = `rgb(${v},${v},${v})`;
      c.lineWidth = 0.5 + rnd() * 1.6;
      c.beginPath();
      if (radial) {
        const r = rnd() * w * 0.72;
        const a = rnd() * Math.PI * 2;
        c.arc(w / 2, h / 2, r, a, a + 0.4 + rnd() * 2.4);
      } else {
        const y = rnd() * h;
        c.moveTo(0, y);
        c.lineTo(w, y + (rnd() - 0.5) * 4);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  });
}

/** Engraving texture for a disc face: a ring of glyphs (formulas / digits). Emissive mask (white on black). */
export function engraveDisc(items: string[], font: string, opts: { inner?: number; outer?: number; ticks?: number; seed?: number } = {}) {
  return canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    const R = (opts.outer ?? 0.86) * (w / 2), r0 = (opts.inner ?? 0.62) * (w / 2);
    c.strokeStyle = "#fff";
    c.fillStyle = "#fff";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, R + 18, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 1;
    c.beginPath();
    c.arc(0, 0, r0 - 14, 0, Math.PI * 2);
    c.stroke();
    const T = opts.ticks ?? 120;
    for (let i = 0; i < T; i++) {
      const a = (i / T) * Math.PI * 2;
      const L = i % 10 === 0 ? 22 : i % 5 === 0 ? 14 : 8;
      c.lineWidth = i % 10 === 0 ? 2 : 1;
      c.beginPath();
      c.moveTo(Math.cos(a) * (R + 18), Math.sin(a) * (R + 18));
      c.lineTo(Math.cos(a) * (R + 18 - L), Math.sin(a) * (R + 18 - L));
      c.stroke();
    }
    c.font = font;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const n = items.length;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      c.save();
      c.rotate(a);
      c.translate(0, -(R + r0) / 2);
      c.fillText(items[i], 0, 0);
      c.restore();
    }
  });
}

/** Digit-wheel band texture (0-9 around a cylinder, like Babbage's figure wheels). u wraps around. */
export function digitBand() {
  return canvasTex(2048, 256, (c, w, h) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff";
    c.font = "500 150px 'JetBrains Mono'";
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (let i = 0; i < 10; i++) {
      c.save();
      c.translate(((i + 0.5) / 10) * w, h / 2 + 6);
      c.scale(0.62, 1);
      c.fillText(String(i), 0, 0);
      c.restore();
    }
    c.fillRect(0, 6, w, 3);
    c.fillRect(0, h - 9, w, 3);
  });
}
