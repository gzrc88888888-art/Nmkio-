import * as THREE from "three";
import { useLayoutEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useCurrentFrame } from "remotion";
import { BlendFunction, BloomEffect, ChromaticAberrationEffect, Effect, EffectComposer, EffectPass, Pass } from "postprocessing";
import { LENS, PIC, resetPic, runUpdaters } from "./updaters";
import { FPS } from "../timeline";

// Fibonacci-spiral lens samples on the unit disc (deterministic, evenly spread)
function discSample(k: number, n: number): [number, number] {
  if (n <= 1) return [0, 0];
  const r = Math.sqrt((k + 0.5) / n);
  const a = k * 2.399963229728653;
  return [r * Math.cos(a), r * Math.sin(a)];
}

// Renders the scene N times across the shutter interval and the lens aperture, averaging the HDR
// results -> physically plausible motion blur + depth of field.
class AccumPass extends Pass {
  world: THREE.Scene;
  cam: THREE.PerspectiveCamera;
  tmp: THREE.WebGLRenderTarget;
  mat: THREE.ShaderMaterial;
  frame = 0;
  samplesOverride = 0;
  constructor(world: THREE.Scene, cam: THREE.PerspectiveCamera) {
    super("AccumPass");
    this.world = world;
    this.cam = cam;
    this.needsSwap = false;
    this.tmp = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uW: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uW; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv) * uW; }`,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      depthTest: false,
      depthWrite: false,
    });
    this.fullscreenMaterial = this.mat;
  }
  setSize(w: number, h: number) {
    this.tmp.setSize(w, h);
  }
  render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget) {
    // first evaluate at the frame centre to learn this frame's lens settings
    const t = this.frame / FPS;
    resetPic();
    runUpdaters(t);
    const n = Math.max(1, this.samplesOverride || LENS.samples);
    const open = LENS.shutter;
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(inputBuffer);
    renderer.clear();
    const cam = this.cam;
    const e = new THREE.Vector3(), ax = new THREE.Vector3(), ay = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      // stratified time offset; lens samples use a shuffled index so time and lens decorrelate
      const ft = this.frame + open * ((k + 0.5) / n - 0.5);
      resetPic();
      runUpdaters(ft / FPS);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      const ap = LENS.aperture, F = Math.max(0.01, LENS.focus);
      if (ap > 0 && n > 1) {
        const [dx, dy] = discSample((k * 7) % n, n);
        const ox = dx * ap, oy = dy * ap;
        ax.setFromMatrixColumn(cam.matrixWorld, 0);
        ay.setFromMatrixColumn(cam.matrixWorld, 1);
        e.copy(cam.position);
        cam.position.addScaledVector(ax, ox).addScaledVector(ay, oy);
        cam.updateMatrixWorld();
        const P = cam.projectionMatrix.elements;
        P[8] -= (P[0] * ox) / F;
        P[9] -= (P[5] * oy) / F;
        cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      }
      renderer.setRenderTarget(this.tmp);
      renderer.clear();
      renderer.render(this.world, cam);
      if (ap > 0 && n > 1) {
        cam.position.copy(e);
        cam.updateMatrixWorld();
        cam.updateProjectionMatrix();
      }
      this.mat.uniforms.tDiffuse.value = this.tmp.texture;
      this.mat.uniforms.uW.value = 1 / n;
      renderer.setRenderTarget(inputBuffer);
      const ac = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(this.scene, this.camera);
      renderer.autoClear = ac;
    }
    resetPic();
    runUpdaters(t);
  }
}

const GRADE_FS = /* glsl */ `
uniform float uExposure;
uniform vec3 uGain;
uniform vec3 uLift;
uniform float uSat;
uniform float uContrast;
uniform float uVignette;
uniform float uFlash;
uniform float uPop;
uniform vec3 uPopCol;
uniform float uFade;
uniform float uGrain;
uniform float uTime;
vec3 aces(vec3 x) {
  // Narkowicz ACES fit
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb * uExposure * uGain;
  c = aces(c);
  // contrast around mid grey (in display-ish space)
  c = pow(c, vec3(1.0 / 2.2));
  c = (c - 0.5) * uContrast + 0.5;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);
  c = c + uLift * (1.0 - c);
  // vignette, tuned for a tall frame
  vec2 q = (uv - 0.5) * vec2(1.0, 1.35);
  float v = smoothstep(0.95, 0.25, length(q));
  c *= mix(1.0 - uVignette, 1.0, v);
  // film grain (luma-weighted, more in mids)
  float g = h12(uv * vec2(1080.0, 1920.0) + fract(uTime * 13.37) * 400.0) - 0.5;
  c += g * uGrain * (0.35 + 0.65 * (1.0 - abs(l - 0.45) * 1.6));
  float hl = smoothstep(0.04, 0.6, dot(c, vec3(0.2126, 0.7152, 0.0722)));
  c = mix(c, uPopCol, clamp(uPop * hl, 0.0, 1.0));
  c = mix(c, vec3(1.0), uFlash);
  c *= 1.0 - uFade;
  c = clamp(c, 0.0, 1.0);
  outputColor = vec4(pow(c, vec3(2.2)), 1.0);
}`;

class GradeEffect extends Effect {
  constructor() {
    super("GradeEffect", GRADE_FS, {
      blendFunction: BlendFunction.SET,
      uniforms: new Map<string, THREE.Uniform>([
        ["uExposure", new THREE.Uniform(1)],
        ["uGain", new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
        ["uLift", new THREE.Uniform(new THREE.Vector3(0, 0, 0))],
        ["uSat", new THREE.Uniform(1)],
        ["uContrast", new THREE.Uniform(1)],
        ["uVignette", new THREE.Uniform(0.35)],
        ["uFlash", new THREE.Uniform(0)],
        ["uPop", new THREE.Uniform(0)],
        ["uPopCol", new THREE.Uniform(new THREE.Vector3(1, 1, 1))],
        ["uFade", new THREE.Uniform(0)],
        ["uGrain", new THREE.Uniform(0.05)],
        ["uTime", new THREE.Uniform(0)],
      ]),
    });
  }
}

export const Post = ({ samples = 0 }: { samples?: number }) => {
  const frame = useCurrentFrame();
  const gl = useThree((st) => st.gl);
  const scene = useThree((st) => st.scene);
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const size = useThree((st) => st.size);

  const fx = useMemo(() => {
    const composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    const accum = new AccumPass(scene, camera);
    composer.addPass(accum);
    const bloom = new BloomEffect({ mipmapBlur: true, intensity: 1.0, luminanceThreshold: 0.6, luminanceSmoothing: 0.3, radius: 0.78, levels: 9 });
    const grade = new GradeEffect();
    const ca = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0007, 0.0005), radialModulation: true, modulationOffset: 0.25 });
    composer.addPass(new EffectPass(camera, bloom));
    composer.addPass(new EffectPass(camera, grade));
    composer.addPass(new EffectPass(camera, ca));
    return { composer, accum, bloom, grade, ca };
  }, [gl, scene, camera]);

  useLayoutEffect(() => {
    fx.composer.setSize(size.width, size.height);
  }, [fx, size.width, size.height]);

  fx.accum.frame = frame;
  fx.accum.samplesOverride = samples;

  useFrame(() => {
    gl.toneMapping = THREE.NoToneMapping;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    // the accumulation pass leaves PIC at the frame-centre state; push it into the effects first
    resetPic();
    runUpdaters(frame / FPS);
    const u = fx.grade.uniforms;
    u.get("uExposure")!.value = PIC.exposure;
    (u.get("uGain")!.value as THREE.Vector3).set(...PIC.gain);
    (u.get("uLift")!.value as THREE.Vector3).set(...PIC.lift);
    u.get("uSat")!.value = PIC.sat;
    u.get("uContrast")!.value = PIC.contrast;
    u.get("uVignette")!.value = PIC.vignette;
    u.get("uFlash")!.value = PIC.flash;
    u.get("uPop")!.value = PIC.pop;
    (u.get("uPopCol")!.value as THREE.Vector3).set(PIC.popCol[0], PIC.popCol[1], PIC.popCol[2]);
    u.get("uFade")!.value = PIC.fade;
    u.get("uGrain")!.value = PIC.grain;
    u.get("uTime")!.value = frame / FPS;
    fx.bloom.intensity = PIC.bloom;
    fx.bloom.luminanceMaterial.threshold = PIC.threshold;
    fx.ca.offset.set(0.0007 * PIC.ca, 0.0005 * PIC.ca);
    fx.composer.render(1 / FPS);
  }, 1);
  return null;
};
