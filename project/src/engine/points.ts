// GPU point sprites with size attenuation and soft discs. HDR colour so bloom picks up the hot ones.
import * as THREE from "three";

export const POINT_VS = /* glsl */ `
attribute float aSize;
attribute vec4 aColor;
uniform float uScale;
uniform float uMinPx;
varying vec4 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float px = aSize * uScale / max(0.001, -mv.z);
  // keep tiny far points from vanishing: trade size for brightness
  float k = clamp(px / uMinPx, 0.0, 1.0);
  gl_PointSize = max(px, uMinPx);
  vColor = vec4(aColor.rgb, aColor.a * k * k);
}`;

export const POINT_FS = /* glsl */ `
uniform float uOpacity;
uniform float uHard;
varying vec4 vColor;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  if (r > 1.0) discard;
  float core = smoothstep(1.0, uHard, r);
  float glow = exp(-r * r * 4.0);
  float a = mix(glow, core, 0.6) * vColor.a * uOpacity;
  gl_FragColor = vec4(vColor.rgb * a, a);
}`;

export function pointsMaterial(opts: { scale?: number; minPx?: number; hard?: number; additive?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uScale: { value: opts.scale ?? 900 },
      uMinPx: { value: opts.minPx ?? 1.6 },
      uOpacity: { value: 1 },
      uHard: { value: opts.hard ?? 0.6 },
    },
    vertexShader: POINT_VS,
    fragmentShader: POINT_FS,
    transparent: true,
    depthWrite: false,
    blending: opts.additive === false ? THREE.NormalBlending : THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
}

/** Make a Points object with N particles; returns typed arrays to fill each frame. */
export function makePoints(n: number, mat: THREE.ShaderMaterial) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const col = new Float32Array(n * 4);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("aSize", new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("aColor", new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  const commit = () => {
    g.attributes.position.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    g.attributes.aColor.needsUpdate = true;
  };
  return { pts, pos, size, col, commit, n };
}

/** Sample the filled pixels of a text string into 2D points (centred, units = px / scale). */
export function sampleText(text: string, font: string, opts: { step?: number; letterSpacing?: number; maxW?: number } = {}) {
  const cv = document.createElement("canvas");
  const c = cv.getContext("2d")!;
  c.font = font;
  const ls = opts.letterSpacing ?? 0;
  const chars = [...text];
  const widths = chars.map((ch) => c.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + ls * (chars.length - 1);
  const m = c.measureText("H");
  const asc = m.actualBoundingBoxAscent || 100;
  const pad = 20;
  cv.width = Math.ceil(total + pad * 2);
  cv.height = Math.ceil(asc * 1.6 + pad * 2);
  c.font = font;
  c.fillStyle = "#fff";
  c.textBaseline = "alphabetic";
  let x = pad;
  const starts: number[] = [];
  chars.forEach((ch, i) => {
    starts.push(x);
    c.fillText(ch, x, pad + asc * 1.2);
    x += widths[i] + ls;
  });
  const d = c.getImageData(0, 0, cv.width, cv.height).data;
  const step = opts.step ?? 3;
  const out: { x: number; y: number; ci: number }[] = [];
  for (let y = 0; y < cv.height; y += step) {
    for (let xx = 0; xx < cv.width; xx += step) {
      const a = d[(y * cv.width + xx) * 4 + 3];
      if (a > 120) {
        let ci = 0;
        while (ci < starts.length - 1 && xx >= starts[ci + 1]) ci++;
        out.push({ x: xx - cv.width / 2, y: -(y - (pad + asc * 0.6)), ci });
      }
    }
  }
  return { pts: out, width: total, height: asc };
}
