// Deep neural network field: stacked horizontal layers of nodes, edges to the next layer,
// activation waves and signal particles — all evaluated on the GPU from a few uniforms.
import * as THREE from "three";
import { mulberry32 } from "../timeline";

export type NetLayer = { y: number; kind: "grid" | "cloud"; n: number; size: number; jitter?: number };

const NODE_VS = /* glsl */ `
attribute float aRnd;
attribute float aLayer;
uniform float uScale;
uniform float uWave;      // world y of the forward wave front (moves downward)
uniform float uWaveW;
uniform float uActAmt;
uniform float uBack;      // world y of the backward (error) wave front (moves upward)
uniform float uBackAmt;
uniform float uBase;
uniform float uTime;
uniform float uReveal;    // 0..1 layers appear from the top
uniform float uRevealY;
uniform vec3 uCold;
uniform vec3 uHot;
uniform vec3 uGold;
varying vec3 vCol;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = position.y - uWave;
  float act = exp(-d * d / (uWaveW * uWaveW)) * step(0.35, aRnd) * uActAmt;
  // afterglow behind the wave, decaying
  float trail = (d > 0.0 ? exp(-d / (uWaveW * 6.0)) : 0.0) * step(0.55, aRnd) * 0.55;
  float flick = 0.5 + 0.5 * sin(uTime * (3.0 + aRnd * 9.0) + aRnd * 60.0);
  float db = position.y - uBack;
  float back = exp(-db * db / (uWaveW * uWaveW)) * uBackAmt * step(0.25, aRnd);
  float vis = smoothstep(uRevealY - 0.5, uRevealY + 1.0, position.y) * uReveal;
  float a = (uBase * (0.35 + 0.65 * flick) * 0.9 + act * 1.9 + trail * 0.6);
  vCol = mix(uCold * a, uHot * (act * 1.9 + trail * 0.6), clamp(act + trail, 0.0, 1.0)) + uGold * back * 2.4;
  float dd = -mv.z; vCol *= 1.0 - smoothstep(22.0, 70.0, dd) * 0.7;
  vA = vis;
  float px = (0.05 + 0.05 * aRnd) * (1.0 + act * 1.4 + back) * uScale / max(0.001, -mv.z);
  gl_PointSize = clamp(px, 1.4, 64.0);
  vA *= clamp(px / 1.4, 0.2, 1.0);
}`;
const NODE_FS = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  if (r > 1.0) discard;
  float core = smoothstep(1.0, 0.45, r);
  float glow = exp(-r * r * 5.0);
  float a = (core * 0.7 + glow * 0.5) * vA;
  gl_FragColor = vec4(vCol * a, a);
}`;

const EDGE_VS = /* glsl */ `
attribute float aRnd;
attribute float aT;       // 0 at the upper end, 1 at the lower end of the edge
uniform float uWave;
uniform float uWaveW;
uniform float uActAmt;
uniform float uBack;
uniform float uBackAmt;
uniform float uBase;
uniform float uEdge;
uniform float uReveal;
uniform float uRevealY;
uniform vec3 uCold;
uniform vec3 uHot;
uniform vec3 uGold;
varying vec3 vCol;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = position.y - uWave;
  float act = exp(-d * d / (uWaveW * uWaveW * 0.6)) * step(0.5, aRnd) * uActAmt;
  float db = position.y - uBack;
  float back = exp(-db * db / (uWaveW * uWaveW * 0.6)) * uBackAmt * step(0.45, aRnd);
  float dist = -mv.z;
  float fade = smoothstep(0.4, 3.0, dist) /* v10: softer near-camera fade, no edge pop when falling through a layer */ * (1.0 - smoothstep(18.0, 60.0, dist) * 0.85);
  float vis = smoothstep(uRevealY - 0.5, uRevealY + 1.0, position.y) * uReveal;
  vCol = uCold * uBase * 0.16 * uEdge * (0.25 + 0.75 * aRnd * aRnd) + uHot * act * 0.75 * (0.4 + 0.6 * uEdge) + uGold * back * 0.9;
  vA = fade * vis;
}`;
const EDGE_FS = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main() { gl_FragColor = vec4(vCol * vA, vA); }`;

export type NetUniforms = {
  uScale: { value: number };
  uWave: { value: number };
  uWaveW: { value: number };
  uActAmt: { value: number };
  uBack: { value: number };
  uBackAmt: { value: number };
  uBase: { value: number };
  uEdge: { value: number };
  uTime: { value: number };
  uReveal: { value: number };
  uRevealY: { value: number };
  uCold: { value: THREE.Color };
  uHot: { value: THREE.Color };
  uGold: { value: THREE.Color };
};

export function buildNet(layers: NetLayer[], opts: { fan?: number; seed?: number; radius?: number } = {}) {
  const rnd = mulberry32(opts.seed ?? 7);
  const nodes: number[][] = []; // per layer: flat xyz list
  const pos: number[] = [];
  const rr: number[] = [];
  const ll: number[] = [];
  layers.forEach((L, li) => {
    const arr: number[] = [];
    if (L.kind === "grid") {
      const side = Math.round(Math.sqrt(L.n));
      for (let i = 0; i < side; i++)
        for (let j = 0; j < side; j++) {
          const x = (i / (side - 1) - 0.5) * L.size + (rnd() - 0.5) * (L.jitter ?? 0);
          const z = (j / (side - 1) - 0.5) * L.size + (rnd() - 0.5) * (L.jitter ?? 0);
          arr.push(x, L.y + (rnd() - 0.5) * 0.08, z);
        }
    } else {
      for (let i = 0; i < L.n; i++) {
        // flattened ellipsoid cloud
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * L.size * 0.5;
        arr.push(Math.cos(a) * r, L.y + (rnd() - 0.5) * (L.jitter ?? 0.6), Math.sin(a) * r);
      }
    }
    nodes.push(arr);
    for (let k = 0; k < arr.length; k += 3) {
      pos.push(arr[k], arr[k + 1], arr[k + 2]);
      rr.push(rnd());
      ll.push(li);
    }
  });
  const ng = new THREE.BufferGeometry();
  ng.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  ng.setAttribute("aRnd", new THREE.Float32BufferAttribute(rr, 1));
  ng.setAttribute("aLayer", new THREE.Float32BufferAttribute(ll, 1));
  ng.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);

  // edges: each node in layer k connects to `fan` nearby nodes in layer k+1 (local receptive field)
  const ep: number[] = [];
  const er: number[] = [];
  const et: number[] = [];
  const fan = opts.fan ?? 4;
  const R = opts.radius ?? 2.2;
  for (let li = 0; li < layers.length - 1; li++) {
    const A = nodes[li], B = nodes[li + 1];
    const nb = B.length / 3;
    for (let k = 0; k < A.length; k += 3) {
      for (let f = 0; f < fan; f++) {
        // pick a random candidate near (x,z), a few tries
        let best = -1, bd = 1e9;
        for (let tries = 0; tries < 6; tries++) {
          const j = Math.floor(rnd() * nb) * 3;
          const dx = B[j] - A[k], dz = B[j + 2] - A[k + 2];
          const dd = dx * dx + dz * dz;
          if (dd < bd) {
            bd = dd;
            best = j;
          }
          if (dd < R * R) break;
        }
        const rv = rnd();
        ep.push(A[k], A[k + 1], A[k + 2], B[best], B[best + 1], B[best + 2]);
        er.push(rv, rv);
        et.push(0, 1);
      }
    }
  }
  const eg = new THREE.BufferGeometry();
  eg.setAttribute("position", new THREE.Float32BufferAttribute(ep, 3));
  eg.setAttribute("aRnd", new THREE.Float32BufferAttribute(er, 1));
  eg.setAttribute("aT", new THREE.Float32BufferAttribute(et, 1));
  eg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);

  const uniforms: NetUniforms = {
    uScale: { value: 900 },
    uWave: { value: 100 },
    uWaveW: { value: 0.8 },
    uActAmt: { value: 1 },
    uBack: { value: -1000 },
    uBackAmt: { value: 0 },
    uBase: { value: 0.25 },
    uEdge: { value: 1 },
    uTime: { value: 0 },
    uReveal: { value: 1 },
    uRevealY: { value: -1e4 },
    uCold: { value: new THREE.Color("#2f6dff") },
    uHot: { value: new THREE.Color("#bfe6ff") },
    uGold: { value: new THREE.Color("#ffc46b") },
  };
  const add = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthWrite: false } as const;
  const nodeMat = new THREE.ShaderMaterial({ uniforms: uniforms as unknown as Record<string, THREE.IUniform>, vertexShader: NODE_VS, fragmentShader: NODE_FS, ...add });
  const edgeMat = new THREE.ShaderMaterial({ uniforms: uniforms as unknown as Record<string, THREE.IUniform>, vertexShader: EDGE_VS, fragmentShader: EDGE_FS, ...add });
  const points = new THREE.Points(ng, nodeMat);
  const lines = new THREE.LineSegments(eg, edgeMat);
  points.frustumCulled = false;
  lines.frustumCulled = false;
  // thin outlines that make each layer read as a plane (feature map)
  const fp: number[] = [];
  layers.forEach((L) => {
    const h = L.size / 2 + 0.25;
    if (L.kind === "grid") {
      const c = [[-h, -h], [h, -h], [h, h], [-h, h], [-h, -h]];
      for (let i = 0; i < 4; i++) fp.push(c[i][0], L.y, c[i][1], c[i + 1][0], L.y, c[i + 1][1]);
    } else {
      const M = 96;
      for (let i = 0; i < M; i++) {
        const a0 = (i / M) * Math.PI * 2, a1 = ((i + 1) / M) * Math.PI * 2;
        fp.push(Math.cos(a0) * h, L.y, Math.sin(a0) * h, Math.cos(a1) * h, L.y, Math.sin(a1) * h);
      }
    }
  });
  const fg = new THREE.BufferGeometry();
  fg.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3));
  const frameMat = new THREE.LineBasicMaterial({ color: new THREE.Color("#9fb8e8").multiplyScalar(0.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const frames = new THREE.LineSegments(fg, frameMat);
  frames.frustumCulled = false;
  const group = new THREE.Group();
  group.add(lines, points, frames);
  return { group, uniforms, nodes, frameMat, edgeCount: ep.length / 6 };
}
