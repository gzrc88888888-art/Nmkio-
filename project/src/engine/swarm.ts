// GPU swarm: N particles rise from below the frame and converge onto a target shape.
// Positions are computed in the vertex shader from time only (no CPU work per frame).
import * as THREE from "three";
import { mulberry32 } from "../timeline";

const VS = /* glsl */ `
attribute vec3 aStart;
attribute vec4 aRnd;
uniform float uT;        // seconds since the swarm started
uniform float uDur;      // travel time
uniform float uSpread;   // start-delay spread
uniform float uScale;
uniform float uBreath;
uniform float uDissolve; // 0..1 blow apart outward
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uBright;
uniform float uFadeIn;
varying vec3 vCol;
varying float vA;
vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
void main() {
  float d0 = aRnd.x * uSpread;
  float k = clamp((uT - d0) / uDur, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - k, 3.0);
  // rising helix from the start towards the target
  vec3 tgt = position;
  vec3 p = mix(aStart, tgt, e);
  float sw = (1.0 - e) * (2.0 + aRnd.y * 3.0);
  p = rotY(p, sw * 0.6);
  p.y += sin(e * 3.14159) * (1.5 + aRnd.z * 2.0);
  // settled shimmer + slow rotation of the whole form
  p = rotY(p, uT * 0.05);
  p += normalize(tgt + 0.001) * sin(uT * 2.0 + aRnd.w * 30.0) * 0.02 * uBreath * e;
  p += normalize(tgt + vec3(0.001)) * uDissolve * (6.0 + aRnd.y * 14.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float px = (0.018 + 0.03 * aRnd.z) * uScale / max(0.001, -mv.z) * (1.0 + (1.0 - e) * 0.6);
  gl_PointSize = clamp(px, 1.2, 40.0);
  vCol = mix(uColA, uColB, aRnd.w) * uBright * (0.6 + 1.4 * (1.0 - e) + 0.6 * step(0.97, aRnd.y));
  vA = smoothstep(0.0, 0.05, k) * clamp(px / 1.2, 0.25, 1.0) * (1.0 - uDissolve * 0.8) * mix(1.0, smoothstep(0.35, 0.95, e), uFadeIn);
}`;
const FS = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  if (r > 1.0) discard;
  float a = (smoothstep(1.0, 0.3, r) * 0.7 + exp(-r * r * 5.0) * 0.4) * vA;
  gl_FragColor = vec4(vCol * a, a);
}`;

/** Points on a giant "intelligence structure": nested geodesic shells + a vertical core + rings. */
export function structurePoints(n: number, R: number, seed = 1) {
  const rnd = mulberry32(seed);
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = rnd();
    let x = 0, y = 0, z = 0;
    if (r < 0.55) {
      // shells: points concentrated on great-circle bands (looks like a lattice sphere)
      const shell = [1.0, 0.78, 0.55][Math.floor(rnd() * 3)] * R;
      const band = Math.floor(rnd() * 14);
      const a = rnd() * Math.PI * 2;
      const tilt = (band / 14) * Math.PI;
      const tw = (band * 0.618) % (Math.PI * 2);
      // circle in XY rotated by tilt around X, then twist around Y
      let px = Math.cos(a) * shell, py = Math.sin(a) * shell, pz = 0;
      const cy = Math.cos(tilt), sy = Math.sin(tilt);
      [py, pz] = [py * cy - pz * sy, py * sy + pz * cy];
      const ct = Math.cos(tw), st = Math.sin(tw);
      [px, pz] = [px * ct + pz * st, -px * st + pz * ct];
      x = px; y = py; z = pz;
      const j = 0.02 * R;
      x += (rnd() - 0.5) * j; y += (rnd() - 0.5) * j; z += (rnd() - 0.5) * j;
    } else if (r < 0.8) {
      // volumetric interior, denser toward the centre
      const u = rnd(), v = rnd();
      const th = u * Math.PI * 2, ph = Math.acos(2 * v - 1);
      const rr = Math.pow(rnd(), 2.2) * R * 0.5;
      x = rr * Math.sin(ph) * Math.cos(th); y = rr * Math.cos(ph); z = rr * Math.sin(ph) * Math.sin(th);
    } else if (r < 0.9) {
      // vertical spine running through the frame
      y = (rnd() - 0.5) * R * 3.2;
      const a = rnd() * Math.PI * 2, rr = 0.05 * R + rnd() * 0.04 * R;
      x = Math.cos(a) * rr; z = Math.sin(a) * rr;
    } else {
      // equatorial rings
      const ring = [1.25, 1.45, 1.7][Math.floor(rnd() * 3)] * R;
      const a = rnd() * Math.PI * 2;
      x = Math.cos(a) * ring; z = Math.sin(a) * ring; y = (rnd() - 0.5) * 0.02 * R;
    }
    out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
  }
  return out;
}

export function buildSwarm(target: Float32Array, opts: { seed?: number; startY?: number; startR?: number } = {}) {
  const n = target.length / 3;
  const rnd = mulberry32(opts.seed ?? 4);
  const start = new Float32Array(n * 3);
  const r4 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * (opts.startR ?? 14);
    start[i * 3] = Math.cos(a) * rr;
    start[i * 3 + 1] = (opts.startY ?? -30) - rnd() * 20;
    start[i * 3 + 2] = Math.sin(a) * rr;
    r4[i * 4] = rnd(); r4[i * 4 + 1] = rnd(); r4[i * 4 + 2] = rnd(); r4[i * 4 + 3] = rnd();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(target, 3));
  g.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
  g.setAttribute("aRnd", new THREE.BufferAttribute(r4, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const uniforms = {
    uT: { value: 0 },
    uDur: { value: 3.5 },
    uSpread: { value: 2.5 },
    uScale: { value: 900 },
    uBreath: { value: 1 },
    uDissolve: { value: 0 },
    uColA: { value: new THREE.Color("#8fb8ff") },
    uColB: { value: new THREE.Color("#c9a6ff") },
    uBright: { value: 1 },
    uFadeIn: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return { pts, uniforms, n };
}
