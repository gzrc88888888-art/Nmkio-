// A neuron whose dendrites grow, carry pulses, and can morph into right-angled circuit traces.
import * as THREE from "three";
import { mulberry32 } from "../timeline";

const VS = /* glsl */ `
attribute vec3 aCirc;   // circuit-space position
attribute float aS;     // path length from the soma
attribute float aRnd;
uniform float uGrow;    // visible up to this path length
uniform float uMorph;   // 0 organic -> 1 circuit
uniform float uTime;
uniform float uFwd;     // forward pulse front (path length)
uniform float uBack;    // backward pulse front (path length)
uniform float uBackAmt;
uniform vec3 uCold;
uniform vec3 uHot;
uniform vec3 uGold;
uniform float uBase;
varying vec3 vCol;
varying float vA;
void main() {
  vec3 p = mix(position, aCirc, uMorph);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float grown = 1.0 - smoothstep(uGrow - 0.25, uGrow, aS);
  float f = aS - uFwd;
  float fwd = exp(-f * f * 6.0) * step(0.2, aRnd);
  float idle = 0.5 + 0.5 * sin(aS * 6.0 - uTime * 4.0 + aRnd * 20.0);
  float b = aS - uBack;
  float back = exp(-b * b * 6.0) * uBackAmt;
  vCol = uCold * uBase * (0.6 + 0.4 * idle) + uHot * fwd * 2.2 + uGold * back * 2.4;
  float tip = smoothstep(uGrow - 0.25, uGrow, aS) * (1.0 - step(uGrow, aS));
  vCol += uHot * tip * 2.0;
  vA = grown;
}`;
const FS = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main() { gl_FragColor = vec4(vCol * vA, vA); }`;

export function buildDendrite(opts: { seed?: number; primaries?: number; depth?: number; len?: number; plane?: number; grid?: number } = {}) {
  const rnd = mulberry32(opts.seed ?? 21);
  const P: number[] = [], C: number[] = [], S: number[] = [], R: number[] = [];
  const planeY = opts.plane ?? -4;
  const grid = opts.grid ?? 0.25;
  const snap = (v: number) => Math.round(v / grid) * grid;
  const circOf = (p: THREE.Vector3) => new THREE.Vector3(snap(p.x * 1.6), planeY, snap(p.z * 1.6 + p.y * 0.9));
  const seg = (a: THREE.Vector3, b: THREE.Vector3, sa: number, sb: number, r: number) => {
    // organic a->m->b, circuit a'->corner->b'
    const m = a.clone().lerp(b, 0.5);
    const ca = circOf(a), cb = circOf(b);
    const cc = new THREE.Vector3(cb.x, planeY, ca.z);
    const sm = (sa + sb) / 2;
    P.push(a.x, a.y, a.z, m.x, m.y, m.z, m.x, m.y, m.z, b.x, b.y, b.z);
    C.push(ca.x, ca.y, ca.z, cc.x, cc.y, cc.z, cc.x, cc.y, cc.z, cb.x, cb.y, cb.z);
    S.push(sa, sm, sm, sb);
    R.push(r, r, r, r);
  };
  const grow = (p: THREE.Vector3, dir: THREE.Vector3, s: number, depth: number, len: number) => {
    const r = rnd();
    let cur = p.clone();
    let d = dir.clone();
    const steps = 6 + Math.floor(rnd() * 4);
    for (let i = 0; i < steps; i++) {
      d.add(new THREE.Vector3((rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5)).normalize();
      const nx = cur.clone().addScaledVector(d, len / steps);
      seg(cur, nx, s, s + len / steps, r);
      s += len / steps;
      cur = nx;
      if (depth > 0 && i > 2 && rnd() < 0.28) {
        const nd = d.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.4)).normalize();
        grow(cur, nd, s, depth - 1, len * 0.62);
      }
    }
    if (depth > 0) {
      for (let k = 0; k < 2; k++) {
        const nd = d.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.2)).normalize();
        grow(cur, nd, s, depth - 1, len * 0.6);
      }
    }
  };
  const np = opts.primaries ?? 7;
  for (let i = 0; i < np; i++) {
    const a = (i / np) * Math.PI * 2 + rnd() * 0.5;
    const el = (rnd() - 0.5) * 1.6;
    const dir = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
    grow(dir.clone().multiplyScalar(0.12), dir, 0.12, opts.depth ?? 3, (opts.len ?? 2.2) * (0.7 + rnd() * 0.6));
  }
  // the axon: one long trunk going down
  grow(new THREE.Vector3(0, -0.12, 0), new THREE.Vector3(0.1, -1, 0.05).normalize(), 0.12, 1, 4.5);

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("aCirc", new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute("aS", new THREE.Float32BufferAttribute(S, 1));
  g.setAttribute("aRnd", new THREE.Float32BufferAttribute(R, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const uniforms = {
    uGrow: { value: 0 },
    uMorph: { value: 0 },
    uTime: { value: 0 },
    uFwd: { value: -10 },
    uBack: { value: -10 },
    uBackAmt: { value: 0 },
    uBase: { value: 0.5 },
    uCold: { value: new THREE.Color("#3b7bff") },
    uHot: { value: new THREE.Color("#d7efff") },
    uGold: { value: new THREE.Color("#ffbe5c") },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const lines = new THREE.LineSegments(g, mat);
  lines.frustumCulled = false;
  const maxS = Math.max(...S);
  return { lines, uniforms, maxS };
}
