// 终章 v7 的巴菲特粒子人像（portrait.bin，487k 粒，4 层，单一暖金）。
// ① 满屏散落的光尘被吸向中心：结构线和轮廓光（眼镜、面部轮廓）先到，主体再把脸填满
// ② 定型后 0.2 Hz 呼吸；逸散层在边缘循环地飘出少量金尘；一道光从左到右扫过
// ③ 缓推 6%（整体缩放，绕眼睛）；景深从耳朵移到眼睛（按粒子的"深度"——从眼睛到耳朵——加大高斯半径，能量守恒）
// 之后整体上移缩小、继续呼吸；最后自下而上化成金尘向上飘散。
// 每粒是时间 uT 的纯函数；变换、亮度、景深由 JS 每个子帧算好写进 uniform，累积采样得到正确的运动模糊。
import * as THREE from "three";
import { useMemo } from "react";
import { useUpdater } from "../../engine/updaters";
import { FOV, H, lerp, smooth, smoother } from "../../params";
import { toWorld } from "../fparams";
import { LOOK7, SRC, T7 } from "./v7params";

const VS = /* glsl */ `
attribute vec3 aE;          // 线性 RGB 能量
attribute vec4 aA;          // z, sigma, layer, rnd
attribute vec4 aB;          // dx, dy, band(0 = 最上), s
uniform float uT;
uniform float uFocalPx;
uniform vec3  uXf;          // 画面位置 = 源位置 × K + O
uniform vec2  uFC;          // 源数据里的脸中心
uniform vec4  uTint;        // 暖金（按亮度归一）, 混合比例
uniform vec2  uP;           // gain, minSigma
uniform vec4  uGat;         // 结构线开始, 跨度, 主体开始, 跨度
uniform vec4  uGat2;        // 飞行时长, 光尘亮度, 光尘淡入开始, 结束
uniform vec4  uBreath;      // 幅度, 周期, 开始, -
uniform vec4  uEsc;         // 开始, 频率, 距离, 亮度
uniform vec4  uSweep;       // 光带 x（画面世界坐标）, 宽, 强度, -
uniform vec4  uDof;         // 眼睛 x, 耳朵 x（源）, 焦点（0 眼 … 1 耳）, 失焦半径 px
uniform vec4  uDis;         // 飘散开始, 跨度, 飞行, 上升距离
uniform vec4  uFade;        // 椭圆渐隐 lo, hi, x 系数, x 起点（相对脸中心，源单位）
varying vec3 vE;
varying float vSig;
varying float vPS;

float h(float x){ return fract(sin(x * 91.3458 + 17.17) * 47453.5453); }
float e3(float x){ x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }

void main(){
  vec2 H0 = position.xy;
  vec2 R = H0 - uFC;
  float rnd = aA.w, layer = aA.z, band = aB.z;
  float r2 = h(rnd * 173.0 + 2.0), r3 = h(rnd * 97.0 + 3.0), r4 = h(rnd * 59.0 + 4.0), r5 = h(rnd * 31.0 + 5.0), r6 = h(rnd * 13.0 + 6.0);
  float K = uXf.x;

  // ---- 家位置（含呼吸：绕脸中心整体缩放，不改脸形） ----
  vec2 fcS = uFC * K + uXf.yz;
  vec2 home = H0 * K + uXf.yz;
  float br = uBreath.x * sin(6.283 * (uT - uBreath.z) / uBreath.y) * smoothstep(uBreath.z, uBreath.z + 2.5, uT);
  home = fcS + (home - fcS) * (1.0 + br);

  // ---- ① 聚现 ----
  bool lines = layer > 0.5 && layer < 2.5;
  float ord = lines ? r2 : clamp(0.55 * r2 + 0.45 * clamp(length(R) / 4.5, 0.0, 1.0), 0.0, 1.0);   // 主体由里往外填
  float st = lines ? uGat.x + uGat.y * ord : uGat.z + uGat.w * ord;
  float u = clamp((uT - st) / (uGat2.x * (0.85 + 0.3 * r6)), 0.0, 1.0);
  float e = e3(u);
  vec2 S = vec2((r3 - 0.5) * 11.6, (r4 - 0.5) * 20.4);                     // 满屏散落的光尘
  S += 0.18 * vec2(sin(0.31 * uT + r5 * 6.283), cos(0.27 * uT + r2 * 6.283));
  vec2 d = home - S;
  vec2 perp = vec2(-d.y, d.x) / max(length(d), 1e-3);
  vec2 p = mix(S, home, e) + perp * sin(3.14159 * e) * 0.9 * (r5 - 0.5);  // 略带弧线地被吸过来
  float dust = (r5 > 0.97 ? 1.0 : 0.0) * uGat2.y * smoothstep(uGat2.z, uGat2.w, uT);
  float gain = mix(dust, 1.0, smoothstep(0.5, 1.0, u));
  // 逸散层平时就是脸外围的一圈薄雾：整体压暗，只留一部分
  if (layer > 2.5) gain *= r6 > 0.55 ? 0.35 : 0.0;

  // ---- ② 边缘逸散：逸散层（和少量轮廓光）循环地向外、向上飘出一小段再熄灭 ----
  if ((layer > 2.5 && r6 > 0.55) || (layer > 1.5 && layer < 2.5 && r4 > 0.93)) {
    float s = smoothstep(uEsc.x, uEsc.x + 1.5, uT);
    float ph = fract(uEsc.y * uT + r3);
    vec2 dir = normalize(aB.xy + vec2(0.0, 0.35) + vec2(1e-4));
    p += dir * uEsc.z * K * ph * (0.5 + r6) * s;
    gain *= mix(1.0, uEsc.w * sin(3.14159 * ph), s);
  }

  // ---- 扫光 ----
  float sd = (home.x - uSweep.x) + 0.35 * (home.y - fcS.y);
  gain *= 1.0 + uSweep.z * exp(-sd * sd / (uSweep.y * uSweep.y));

  // ---- 飘散：自下而上逐粒离开，一路向上飘 ----
  float dord = clamp(0.6 * (1.0 - band) + 0.4 * r2, 0.0, 1.0);
  float ud = clamp((uT - uDis.x - dord * uDis.y) / (uDis.z * (0.6 + 0.8 * r5)), 0.0, 1.0);
  if (ud > 0.0) {
    float arc = sin(3.14159 * ud);
    p.y += uDis.w * ud * (0.35 + 0.65 * ud) * (0.5 + r3) * K;
    p.x += 0.35 * sin(2.6 * ud + r2 * 6.283) * ud * K;
    float ang = 6.283 * r4;
    p += vec2(cos(ang), sin(ang)) * 1.3 * sqrt(r6) * arc * K;
    float g = pow(1.0 - ud, 1.5) * (1.0 + 0.5 * exp(-pow((ud - 0.08) / 0.08, 2.0)));
    g *= mix(1.0, r5 > 0.96 ? 5.0 : 0.02, smoothstep(0.03, 0.22, ud));   // 飞散开后：少数亮粒成为看得见的金尘，其余更淡
    if (lines) g *= mix(1.0, 0.3, smoothstep(0.0, 0.3, ud));   // 最亮最成形的两层一离开就淡，不在半空画出轮廓
    gain *= g;
  }

  // 胸口以下椭圆渐隐（两肩先淡，不留数据的裁切边）
  float v = R.y - uFade.z * pow(max(abs(R.x) - uFade.w, 0.0), 2.0);
  gain *= smoothstep(uFade.x, uFade.y, v);

  vec4 mv = modelViewMatrix * vec4(p, 0.0, 1.0);
  gl_Position = projectionMatrix * mv;
  float scale = uFocalPx / max(0.001, -mv.z) / 35.83;
  float base = max(aA.y * scale * K, uP.y);
  float depth = clamp((H0.x - uDof.x) / (uDof.y - uDof.x), -0.4, 1.4);
  float blur = uDof.w * abs(depth - uDof.z) * smoothstep(0.7, 1.0, u);
  float sig = sqrt(base * base + blur * blur);
  vec3 eT = mix(aE, dot(aE, vec3(0.2126, 0.7152, 0.0722)) * uTint.rgb, uTint.w);
  vE = eT * gain * uP.x;
  vSig = sig;
  vPS = ceil(sig * 6.0) + 1.0;
  gl_PointSize = vPS;
  if (gain * uP.x <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const FS = /* glsl */ `
varying vec3 vE;
varying float vSig;
varying float vPS;
void main(){
  vec2 d = (gl_PointCoord - 0.5) * vPS;
  float r2 = dot(d, d);
  float w = exp(-r2 / (2.0 * vSig * vSig)) / (6.2831853 * vSig * vSig);  // 能量守恒的高斯
  gl_FragColor = vec4(vE * w, 1.0);
}`;

// 每个子帧的构图：高潮（含 6% 缓推，绕眼睛）→ 标题段（上移缩小）
const FCs = SRC.face;
const EYE_SRC: [number, number] = [SRC.eyeX, SRC.face[1]];
const affine = (k: number, faceScreen: [number, number]) => {
  const F = toWorld(faceScreen);
  return { K: k, O: [F[0] - FCs[0] * k, F[1] - FCs[1] * k] as [number, number] };
};
export const framing = (t: number) => {
  const a = affine(LOOK7.climax.k, LOOK7.climax.face);
  // 缓推：绕眼睛放大
  const z = lerp(1, LOOK7.pushZoom, smoother(T7.push[0], T7.push[1], t));
  const E = [EYE_SRC[0] * a.K + a.O[0], EYE_SRC[1] * a.K + a.O[1]];
  const K1 = a.K * z;
  const O1: [number, number] = [E[0] + (a.O[0] - E[0]) * z, E[1] + (a.O[1] - E[1]) * z];
  const b = affine(LOOK7.title.k, LOOK7.title.face);
  const m = smoother(T7.move[0], T7.move[1], t);
  return { K: lerp(K1, b.K, m), O: [lerp(O1[0], b.O[0], m), lerp(O1[1], b.O[1], m)] as [number, number], bright: lerp(1, LOOK7.title.bright, m) };
};

export const PortraitV7: React.FC<{ data: Float32Array }> = ({ data }) => {
  const { pts, mat } = useMemo(() => {
    const n = data.length / 12;
    const pos = new Float32Array(n * 3), E = new Float32Array(n * 3), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const o = i * 12;
      pos[i * 3] = data[o];
      pos[i * 3 + 1] = data[o + 1];
      A[i * 4] = data[o + 2];
      A[i * 4 + 1] = data[o + 3];
      E[i * 3] = data[o + 4];
      E[i * 3 + 1] = data[o + 5];
      E[i * 3 + 2] = data[o + 6];
      A[i * 4 + 2] = data[o + 7];
      A[i * 4 + 3] = (((i * 2654435761) >>> 0) % 100003) / 100003;
      B[i * 4] = data[o + 8];
      B[i * 4 + 1] = data[o + 9];
      B[i * 4 + 2] = data[o + 10];
      B[i * 4 + 3] = data[o + 11];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aE", new THREE.BufferAttribute(E, 3));
    g.setAttribute("aA", new THREE.BufferAttribute(A, 4));
    g.setAttribute("aB", new THREE.BufferAttribute(B, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const focal = H / 2 / Math.tan(((FOV / 2) * Math.PI) / 180);
    const tn = LOOK7.tint, lum = 0.2126 * tn[0] + 0.7152 * tn[1] + 0.0722 * tn[2];
    const mat = new THREE.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: FS,
      uniforms: {
        uT: { value: 0 },
        uFocalPx: { value: focal },
        uXf: { value: new THREE.Vector3(1, 0, 0) },
        uFC: { value: new THREE.Vector2(...FCs) },
        uTint: { value: new THREE.Vector4(tn[0] / lum, tn[1] / lum, tn[2] / lum, 1) },
        uP: { value: new THREE.Vector2(LOOK7.gain, LOOK7.minSigma) },
        uGat: { value: new THREE.Vector4(T7.lines[0], T7.lines[1], T7.body[0], T7.body[1]) },
        uGat2: { value: new THREE.Vector4(T7.gatherDur, LOOK7.dustGain, T7.dustIn[0], T7.dustIn[1]) },
        uBreath: { value: new THREE.Vector4(LOOK7.breathAmp, LOOK7.breathPeriod, T7.breathStart, 0) },
        uEsc: { value: new THREE.Vector4(T7.escape, LOOK7.escapeRate, LOOK7.escapeDist, LOOK7.escapeGain) },
        uSweep: { value: new THREE.Vector4(-20, LOOK7.sweepWidth, 0, 0) },
        uDof: { value: new THREE.Vector4(SRC.eyeX, SRC.earX, 1, 0) },
        uDis: { value: new THREE.Vector4(T7.dissolve[0], T7.dissolve[1], T7.dissolve[2], LOOK7.rise) },
        uFade: { value: new THREE.Vector4(...LOOK7.fade) },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    return { pts, mat };
  }, [data]);

  useUpdater((t) => {
    const U = mat.uniforms;
    U.uT.value = t;
    const f = framing(t);
    U.uXf.value.set(f.K, f.O[0], f.O[1]);
    // 屏幕上的面亮度不随缩放变：能量 × K²
    const k0 = 1; // portrait.bin 本身（v6 0.782 倍）对应 gain 1.66
    U.uP.value.x = LOOK7.gain * (f.K / k0) * (f.K / k0) * f.bright;
    // 扫光：光带中心从画面左外侧走到右外侧
    const sw = smoother(T7.sweep[0], T7.sweep[1], t);
    U.uSweep.value.x = lerp(-7.5, 7.5, sw);
    U.uSweep.value.z = LOOK7.sweepAmp * smooth(T7.sweep[0], T7.sweep[0] + 0.4, t) * (1 - smooth(T7.sweep[1] - 0.4, T7.sweep[1], t));
    // 景深：先虚眼睛（焦点在耳朵），再把焦点移到眼睛；标题段前收回
    const amt = smoother(T7.dofIn[0], T7.dofIn[1], t) * (1 - smoother(T7.dofOut[0], T7.dofOut[1], t));
    U.uDof.value.z = lerp(1, 0, smoother(T7.focus[0], T7.focus[1], t));
    U.uDof.value.w = LOOK7.dofPx * amt;
    pts.visible = t > T7.dustIn[0] - 0.05 && t < T7.dissolve[0] + T7.dissolve[1] + T7.dissolve[2] * 1.4 + 0.05;
  }, 0);
  return <primitive object={pts} />;
};
