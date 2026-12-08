// Micro-chip city: a die floorplan of instanced blocks over a procedural circuit substrate.
// Used for the 2012 GPU shot and the high-speed traverse that opens the generative age.
import * as THREE from "three";
import { mulberry32 } from "../timeline";

const SUB_VS = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SUB_FS = /* glsl */ `
uniform float uTime;
uniform float uGlow;
uniform float uFlow;
uniform vec3 uLine;
uniform vec3 uPulse;
uniform vec3 uCamPos;
uniform vec3 uHaze;
varying vec3 vW;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gridLine(vec2 p, float s, float w) {
  vec2 g = abs(fract(p / s - 0.5) - 0.5) * s;
  float d = min(g.x, g.y);
  float aa = fwidth(d);
  return 1.0 - smoothstep(w - aa, w + aa, d);
}
void main() {
  vec2 p = vW.xz;
  // three scales of traces; only some cells carry traces (cell hash)
  float c1 = step(0.45, h(floor(p / 2.0)));
  float c2 = step(0.6, h(floor(p / 0.5) + 3.1));
  float l = gridLine(p, 2.0, 0.006) * 0.18 + gridLine(p, 0.5, 0.004) * 0.22 * c1 + gridLine(p, 0.125, 0.002) * 0.16 * c2;
  // flowing pulses along x / z traces
  float lane = floor(p.y / 0.5);
  float fx = fract(p.x * 0.12 - uTime * uFlow * (0.6 + h(vec2(lane, 1.0))) + h(vec2(lane, 2.0)));
  float px = smoothstep(0.0, 0.02, fx) * (1.0 - smoothstep(0.02, 0.09, fx)) * step(0.55, h(vec2(lane, 5.0)));
  float laneZ = floor(p.x / 0.5);
  float fz = fract(p.y * 0.12 + uTime * uFlow * (0.6 + h(vec2(laneZ, 7.0))) + h(vec2(laneZ, 8.0)));
  float pz = smoothstep(0.0, 0.02, fz) * (1.0 - smoothstep(0.02, 0.09, fz)) * step(0.6, h(vec2(laneZ, 9.0)));
  float onX = 1.0 - smoothstep(0.0, 0.02, abs(fract(p.y / 0.5) - 0.5) * 0.5 - 0.0);
  float onZ = 1.0 - smoothstep(0.0, 0.02, abs(fract(p.x / 0.5) - 0.5) * 0.5 - 0.0);
  vec3 base = vec3(0.006, 0.007, 0.010);
  vec3 col = base + uLine * l * uGlow + uPulse * (px * onX + pz * onZ) * 1.2 * uGlow;
  float dist = length(vW - uCamPos);
  col = mix(col, uHaze, 1.0 - exp(-dist * 0.045));
  gl_FragColor = vec4(col, 1.0);
}`;

const BLK_VS = /* glsl */ `
attribute float aRnd;
varying vec3 vN;
varying vec3 vW;
varying vec3 vLocal;
varying float vRnd;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vLocal = position;
  vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vRnd = aRnd;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BLK_FS = /* glsl */ `
uniform float uTime;
uniform float uGlow;
uniform vec3 uCamPos;
uniform vec3 uKey;
uniform vec3 uTop;
uniform vec3 uHotC;
uniform vec3 uHaze;
varying vec3 vN;
varying vec3 vW;
varying vec3 vLocal;
varying float vRnd;
float gl2(vec2 p, float s, float w) { vec2 g = abs(fract(p / s - 0.5) - 0.5) * s; float d = min(g.x, g.y); float aa = fwidth(d); return 1.0 - smoothstep(w - aa, w + aa, d); }
void main() {
  vec3 V = normalize(uCamPos - vW);
  vec3 N = normalize(vN);
  vec3 L = normalize(vec3(-0.4, 0.8, 0.35));
  float diff = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 60.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 col = vec3(0.010, 0.011, 0.014) + uKey * (diff * 0.03 + spec * 0.25) + uKey * fres * 0.05;
  if (N.y > 0.5) {
    // top face: micro-grid of cells, a few lit
    float g = gl2(vW.xz, 0.08, 0.003) * 0.4 + gl2(vW.xz, 0.32, 0.005);
    float on = step(0.75, fract(vRnd * 13.7 + floor(uTime * (0.5 + vRnd * 2.0)) * 0.618));
    col += uTop * g * uGlow * (0.15 + 0.5 * on);
  } else {
    // side faces: rows of tiny lit cells, like windows of a micro city
    vec2 q = vec2(vW.x + vW.z, vW.y);
    vec2 cell = floor(q * vec2(14.0, 22.0));
    vec2 f = fract(q * vec2(14.0, 22.0));
    float hsh = fract(sin(dot(cell + vRnd * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
    float win = step(0.82, hsh) * step(0.2, f.x) * step(f.x, 0.8) * step(0.3, f.y) * step(f.y, 0.7);
    float blink = 0.6 + 0.4 * sin(uTime * (1.0 + hsh * 3.0) + hsh * 40.0);
    col += mix(uTop * 1.6, uHotC, step(0.97, hsh)) * win * blink * uGlow;
    float seam = 1.0 - smoothstep(0.0, 0.003, abs(fract(vW.y * 4.0) - 0.5) * 0.25);
    col += uKey * seam * 0.04 * uGlow;
  }
  float dist = length(vW - uCamPos);
  col = mix(col, uHaze, 1.0 - exp(-dist * 0.045));
  gl_FragColor = vec4(col, 1.0);
}`;

export function buildChip(opts: { size?: number; seed?: number; blocks?: number } = {}) {
  const S = opts.size ?? 60;
  const rnd = mulberry32(opts.seed ?? 3);
  const uniforms = {
    uTime: { value: 0 },
    uGlow: { value: 1 },
    uFlow: { value: 1 },
    uLine: { value: new THREE.Color("#2a6cff").multiplyScalar(0.55) },
    uPulse: { value: new THREE.Color("#9fdcff") },
    uCamPos: { value: new THREE.Vector3() },
    uKey: { value: new THREE.Color("#cfe0ff") },
    uTop: { value: new THREE.Color("#3f7dff").multiplyScalar(0.5) },
    uHotC: { value: new THREE.Color("#ffd28a") },
    uHaze: { value: new THREE.Color("#05060c") },
  };
  const sub = new THREE.Mesh(
    new THREE.PlaneGeometry(S, S, 1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ uniforms, vertexShader: SUB_VS, fragmentShader: SUB_FS, extensions: { derivatives: true } as never }),
  );
  // floorplan: macro blocks subdivided into cells (like cores / cache arrays)
  const mats: THREE.Matrix4[] = [];
  const rr: number[] = [];
  const m = new THREE.Matrix4();
  const macro = 4.0;
  for (let gx = -S / 2; gx < S / 2; gx += macro) {
    for (let gz = -S / 2; gz < S / 2; gz += macro) {
      if (Math.abs(gx + macro / 2) < 1.2) continue; // a central avenue for the camera
      const kind = rnd();
      const pad = 0.25;
      if (kind < 0.45) {
        // array of identical cores
        const n = 2 + Math.floor(rnd() * 3);
        const cw = (macro - pad * 2) / n;
        const hgt = 0.08 + rnd() * 0.35;
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            m.compose(new THREE.Vector3(gx + pad + cw * (i + 0.5), hgt / 2, gz + pad + cw * (j + 0.5)), new THREE.Quaternion(), new THREE.Vector3(cw * 0.86, hgt, cw * 0.86));
            mats.push(m.clone());
            rr.push(rnd());
          }
      } else if (kind < 0.75 || Math.abs(gx) < 14) {
        // one tall block (e.g. cache tower); taller close to the avenue -> a canyon
        const hgt = Math.abs(gx) < 14 ? 1.2 + rnd() * 3.8 : 0.4 + rnd() * 1.6;
        const w = macro - pad * 2 - rnd() * 1.2;
        const d = macro - pad * 2 - rnd() * 1.2;
        m.compose(new THREE.Vector3(gx + macro / 2, hgt / 2, gz + macro / 2), new THREE.Quaternion(), new THREE.Vector3(w, hgt, d));
        mats.push(m.clone());
        rr.push(rnd());
      } else {
        // strips
        const n = 3 + Math.floor(rnd() * 4);
        for (let i = 0; i < n; i++) {
          const hgt = 0.05 + rnd() * 0.25;
          const w = (macro - pad * 2) / n;
          m.compose(new THREE.Vector3(gx + pad + w * (i + 0.5), hgt / 2, gz + macro / 2), new THREE.Quaternion(), new THREE.Vector3(w * 0.7, hgt, macro - pad * 2));
          mats.push(m.clone());
          rr.push(rnd());
        }
      }
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  box.setAttribute("aRnd", new THREE.InstancedBufferAttribute(new Float32Array(rr), 1));
  const blkMat = new THREE.ShaderMaterial({ uniforms, vertexShader: BLK_VS, fragmentShader: BLK_FS, extensions: { derivatives: true } as never });
  const inst = new THREE.InstancedMesh(box, blkMat, mats.length);
  mats.forEach((mm, i) => inst.setMatrixAt(i, mm));
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  const group = new THREE.Group();
  group.add(sub, inst);
  return { group, uniforms, count: mats.length };
}
