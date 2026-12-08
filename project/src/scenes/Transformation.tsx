// ACT 05 · THE TRANSFORMATION
// E01  2017: the title of the paper as five glass tokens in a vertical column; attention arcs link
//      every token to every other one (two heads, left/right).
// E02  scale: tens of thousands of particles rise from below and converge into a vast structure.
// E03  the camera dives into its surface — a chip — races through it and bursts out into a
//      digital universe of text, images, sound and video (THE AGE OF GENERATIVE AI).
// E04  every modality streams into one luminous sphere.
import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { LENS, PIC, useUpdater } from "../engine/updaters";
import { cardOn } from "./Archive";
import { studioEnv } from "../engine/env";
import { canvasTex } from "../engine/geo";
import { buildChip } from "../engine/chip";
import { buildSwarm, structurePoints } from "../engine/swarm";
import { ACTS, clamp, easeInCubic, easeInOutCubic, easeOutCubic, lerp, mulberry32, pulse, range, smooth, track, vo } from "../timeline";

export const TR = () => {
  const a = ACTS.find((x) => x.id === "transformation")!;
  const e1 = vo("E01").t || a.t0 + 0.8;
  const e2 = vo("E02").t || a.t0 + 8.2;
  const e3 = vo("E03").t || a.t0 + 14.6;
  const e4 = vo("E04").t || a.t0 + 24.4;
  return { t0: a.t0, t1: a.t1, e1, e2, e3, e4, dive: e3 - 0.6, chipEnd: e3 + 3.6, uni: e3 + 3.6 };
};

const CHIP_Y = -400;
const UNI = new THREE.Vector3(0, 0, -800);
const TOKENS = ["ATTENTION", "IS", "ALL", "YOU", "NEED"];
const SMALL = ["the", "model", "reads", "every", "word", "at", "once", "query", "key", "value", "token", "context", "语言", "注意力", "向量", "softmax", "layer", "head", "position", "sequence", "meaning", "next", "predict", "learn"];

function arcCurve(a: THREE.Vector3, b: THREE.Vector3, side: number, bulge: number) {
  const m = a.clone().lerp(b, 0.5);
  m.x += side * bulge;
  m.z += 0.3 * bulge;
  return new THREE.QuadraticBezierCurve3(a, m, b);
}

const ARC_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ARC_FS = /* glsl */ `
uniform vec3 uCol;
uniform float uW;
uniform float uTime;
uniform float uDraw;
varying vec2 vUv;
void main() {
  if (vUv.x > uDraw) discard;
  float flow = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(vUv.x * 40.0 - uTime * 6.0), 6.0);
  float a = uW * flow;
  gl_FragColor = vec4(uCol * a, a);
}`;

export const Transformation = () => {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const scene = useThree((s) => s.scene);

  const W = useMemo(() => {
    const root = new THREE.Group();
    const rnd = mulberry32(17);
    const env = studioEnv(gl, "neutral");

    // ---------------- tokens ----------------
    const tokG = new THREE.Group();
    root.add(tokG);
    const glass = (tex: THREE.Texture) =>
      new THREE.MeshPhysicalMaterial({ color: "#07080c", metalness: 0.2, roughness: 0.06, envMap: env, envMapIntensity: 1.2, clearcoat: 1, clearcoatRoughness: 0.03, emissive: new THREE.Color("#eef3ff"), emissiveMap: tex, emissiveIntensity: 0, transparent: true, opacity: 1 });
    const blank = canvasTex(4, 4, (c) => {
      c.fillStyle = "#000";
      c.fillRect(0, 0, 4, 4);
    });
    const tokens = TOKENS.map((w, i) => {
      const tex = canvasTex(1024, 256, (c, cw, ch) => {
        c.fillStyle = "#000";
        c.fillRect(0, 0, cw, ch);
        c.fillStyle = "#fff";
        c.font = "800 150px 'Archivo'";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(w, cw / 2, ch / 2 + 6);
        c.strokeStyle = "rgba(255,255,255,0.35)";
        c.lineWidth = 3;
        c.strokeRect(6, 6, cw - 12, ch - 12);
      });
      const len = Math.max(1.5, w.length * 0.28 + 0.5);
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, len / 4, 0.06), [glass(blank), glass(blank), glass(blank), glass(blank), glass(tex), glass(blank)]);
      // fit width of the word texture to the face (texture is 4:1)
      m.scale.set(1, 1, 1);
      const y = 1.7 - i * 1.08;
      m.position.set((i % 2 ? 0.45 : -0.45), y, (i % 2 ? -0.4 : 0.3));
      tokG.add(m);
      return { m, len, y };
    });
    // attention arcs: two heads
    const arcs: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; i: number; j: number; w: number; side: number }[] = [];
    for (let h = 0; h < 2; h++) {
      const side = h === 0 ? 1 : -1;
      for (let i = 0; i < TOKENS.length; i++)
        for (let j = 0; j < TOKENS.length; j++) {
          if (i === j) continue;
          if (h === 1 && j < i) continue;
          if (h === 0 && j > i) continue;
          const A = tokens[i], B = tokens[j];
          const a = new THREE.Vector3(A.m.position.x + side * A.len * 0.5, A.y, A.m.position.z);
          const b = new THREE.Vector3(B.m.position.x + side * B.len * 0.5, B.y, B.m.position.z);
          const curve = arcCurve(a, b, side, 0.5 + Math.abs(i - j) * 0.55);
          const mat = new THREE.ShaderMaterial({
            uniforms: { uCol: { value: new THREE.Color(h === 0 ? "#7fc4ff" : "#b28cff") }, uW: { value: 0 }, uTime: { value: 0 }, uDraw: { value: 0 } },
            vertexShader: ARC_VS,
            fragmentShader: ARC_FS,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.012, 6, false), mat);
          tokG.add(mesh);
          arcs.push({ mesh, mat, i, j, w: 0.3 + rnd() * 0.7, side });
        }
    }
    // a cloud of small context tokens around
    const smallTex = SMALL.map((w) =>
      canvasTex(512, 128, (c, cw, ch) => {
        c.fillStyle = "#000";
        c.fillRect(0, 0, cw, ch);
        c.fillStyle = "#fff";
        c.font = /[一-鿿]/.test(w) ? "400 70px 'Noto Sans SC'" : "500 70px 'JetBrains Mono'";
        c.textBaseline = "middle";
        c.fillText(w, 20, ch / 2 + 4);
      }),
    );
    const small: { m: THREE.Mesh; base: THREE.Vector3; ph: number }[] = [];
    for (let i = 0; i < 140; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#9db6e6"), alphaMap: smallTex[i % smallTex.length], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.25), mat);
      const a = rnd() * Math.PI * 2, r = 3.5 + rnd() * 7;
      const base = new THREE.Vector3(Math.cos(a) * r, (rnd() - 0.5) * 16, Math.sin(a) * r - 3);
      m.position.copy(base);
      m.scale.setScalar(0.5 + rnd() * 0.6);
      tokG.add(m);
      small.push({ m, base, ph: rnd() * 6.28 });
    }

    // ---------------- the rising swarm -> structure ----------------
    const N = 160000;
    const swarm = buildSwarm(structurePoints(N, 5.0, 3), { seed: 6, startY: -26, startR: 16 });
    swarm.pts.rotation.set(0.38, 0, 0.12);
    root.add(swarm.pts);

    // ---------------- chip (far below) ----------------
    const chip = buildChip({ size: 140, seed: 12 });
    chip.group.position.y = CHIP_Y;
    chip.uniforms.uLine.value = new THREE.Color("#6b4dff").multiplyScalar(0.45);
    chip.uniforms.uTop.value = new THREE.Color("#8d7dff").multiplyScalar(0.8);
    chip.uniforms.uPulse.value = new THREE.Color("#e3d4ff");
    chip.uniforms.uHaze.value = new THREE.Color("#0a0816");
    root.add(chip.group);

    // ---------------- digital universe ----------------
    const uni = new THREE.Group();
    uni.position.copy(UNI);
    root.add(uni);
    const textLines = ["Hello, world.", "你好，世界。", "softmax(QKᵀ/√d)·V", "def attention(q, k, v):", "Once upon a time…", "Translate: 机器学习 → machine learning", "175,000,000,000", "next token →", "Bonjour", "こんにちは", "<image>", "<audio>", "<video>", "write a poem about the sea", "画一只在月光下的猫", "Summarize this paper.", "∑ wᵢxᵢ + b", "The answer is 42?"];
    const mkText = (s: string) =>
      canvasTex(1024, 192, (c, cw, ch) => {
        c.fillStyle = "#000";
        c.fillRect(0, 0, cw, ch);
        c.fillStyle = "#fff";
        c.font = /[一-鿿぀-ヿ]/.test(s) ? "400 78px 'Noto Sans SC'" : "500 70px 'JetBrains Mono'";
        c.textBaseline = "middle";
        c.fillText(s, 28, ch / 2 + 4);
        c.fillRect(0, ch - 3, 120, 3);
      });
    const mkImage = (i: number) =>
      canvasTex(384, 256, (c, cw, ch) => {
        const hue = (i * 61 + 200) % 360;
        const g = c.createLinearGradient(0, 0, 0, ch);
        g.addColorStop(0, `hsl(${hue},8%,${42 + (i % 3) * 10}%)`);
        g.addColorStop(0.6, `hsl(${hue},6%,${22 + (i % 2) * 8}%)`);
        g.addColorStop(1, `hsl(${hue},4%,8%)`);
        c.fillStyle = g;
        c.fillRect(0, 0, cw, ch);
        // horizon / shapes
        c.fillStyle = `hsla(${hue},10%,85%,0.6)`;
        c.beginPath();
        c.arc(cw * (0.3 + (i % 4) * 0.15), ch * 0.35, 26 + (i % 3) * 10, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "rgba(0,0,0,0.55)";
        c.beginPath();
        c.moveTo(0, ch);
        for (let x = 0; x <= cw; x += 16) c.lineTo(x, ch * 0.65 + Math.sin(x * 0.03 + i) * 18 + Math.sin(x * 0.011 + i * 2) * 24);
        c.lineTo(cw, ch);
        c.fill();
        c.strokeStyle = "rgba(255,255,255,0.5)";
        c.lineWidth = 2;
        c.strokeRect(1, 1, cw - 2, ch - 2);
      }, { srgb: true });
    const mkWave = (i: number) =>
      canvasTex(1024, 192, (c, cw, ch) => {
        c.fillStyle = "#000";
        c.fillRect(0, 0, cw, ch);
        c.strokeStyle = "#fff";
        c.lineWidth = 3;
        c.beginPath();
        for (let x = 0; x < cw; x += 3) {
          const env = Math.sin((x / cw) * Math.PI) * (0.4 + 0.6 * Math.abs(Math.sin(x * 0.013 + i)));
          const y = ch / 2 + Math.sin(x * (0.18 + i * 0.01)) * env * ch * 0.38 * (0.5 + 0.5 * Math.sin(x * 0.05));
          if (x === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
      });
    const mkFilm = (i: number) =>
      canvasTex(1024, 256, (c, cw, ch) => {
        c.fillStyle = "#000";
        c.fillRect(0, 0, cw, ch);
        c.fillStyle = "#fff";
        for (let x = 10; x < cw; x += 40) {
          c.fillRect(x, 10, 18, 14);
          c.fillRect(x, ch - 24, 18, 14);
        }
        for (let f = 0; f < 4; f++) {
          const g = c.createLinearGradient(0, 40, 0, ch - 40);
          g.addColorStop(0, `hsl(${(i * 40 + f * 12) % 360},6%,${48 - f * 5}%)`);
          g.addColorStop(1, `hsl(${(i * 40 + 200) % 360},6%,12%)`);
          c.fillStyle = g;
          c.fillRect(12 + f * 252, 38, 236, ch - 76);
        }
      }, { srgb: true });
    type Panel = { m: THREE.Mesh; base: THREE.Vector3; kind: number; ph: number };
    const panels: Panel[] = [];
    const txtTex = textLines.map(mkText), imgTex = Array.from({ length: 12 }, (_, i) => mkImage(i)), waveTex = Array.from({ length: 6 }, (_, i) => mkWave(i)), filmTex = Array.from({ length: 6 }, (_, i) => mkFilm(i));
    for (let i = 0; i < 420; i++) {
      const kind = i % 4; // 0 text, 1 image, 2 wave, 3 film
      let geo: THREE.PlaneGeometry, mat: THREE.MeshBasicMaterial;
      if (kind === 0) {
        geo = new THREE.PlaneGeometry(2.6, 0.49);
        mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 8 === 0 ? "#ffd49a" : "#dfe6ff"), alphaMap: txtTex[i % txtTex.length], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      } else if (kind === 1) {
        geo = new THREE.PlaneGeometry(1.5, 1.0);
        mat = new THREE.MeshBasicMaterial({ map: imgTex[i % imgTex.length], color: new THREE.Color(i % 9 === 0 ? "#ffd9a8" : "#cdbfff"), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      } else if (kind === 2) {
        geo = new THREE.PlaneGeometry(2.4, 0.45);
        mat = new THREE.MeshBasicMaterial({ color: new THREE.Color("#b9a0ff"), alphaMap: waveTex[i % waveTex.length], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      } else {
        geo = new THREE.PlaneGeometry(2.4, 0.6);
        mat = new THREE.MeshBasicMaterial({ map: filmTex[i % filmTex.length], color: new THREE.Color("#d8d2ff"), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      }
      const m = new THREE.Mesh(geo, mat);
      // a long tunnel of floating fragments around the flight path (camera flies along -z)
      const zz = 30 - rnd() * 110;
      const a = rnd() * Math.PI * 2 + zz * 0.06, r = 2.0 + Math.pow(rnd(), 0.8) * 9;
      const base = new THREE.Vector3(Math.cos(a) * r * 0.8, Math.sin(a) * r * 1.35, zz);
      m.position.copy(base);
      m.rotation.set((rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.2);
      m.scale.setScalar(0.55 + rnd() * 0.5);
      m.userData.s = m.scale.x;
      uni.add(m);
      panels.push({ m, base, kind, ph: rnd() * 6.28 });
    }
    // fine data dust in the universe
    const dust = buildSwarm(
      (() => {
        const n = 9000, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const th = rnd() * Math.PI * 2, r = 1 + Math.pow(rnd(), 0.5) * 30;
          a[i * 3] = Math.cos(th) * r;
          a[i * 3 + 1] = Math.sin(th) * r * 1.4;
          a[i * 3 + 2] = 40 - rnd() * 120;
        }
        return a;
      })(),
      { seed: 8, startY: 0, startR: 0.1 },
    );
    dust.uniforms.uDur.value = 0.0001;
    dust.uniforms.uSpread.value = 0;
    dust.uniforms.uColA.value = new THREE.Color("#8fb0ff");
    dust.uniforms.uColB.value = new THREE.Color("#ffd7a0");
    dust.uniforms.uScale.value = 500;
    uni.add(dust.pts);
    // the multimodal core sphere
    const coreSw = buildSwarm(structurePoints(60000, 2.2, 9), { seed: 10, startY: 0, startR: 12 });
    coreSw.uniforms.uColA.value = new THREE.Color("#b7a4ff");
    coreSw.uniforms.uColB.value = new THREE.Color("#ffd9a0");
    coreSw.uniforms.uFadeIn.value = 1;
    const core = new THREE.Group();
    coreSw.pts.rotation.set(0.42, 0.3, 0.1);
    core.add(coreSw.pts);
    const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffffff") }));
    core.add(coreGlow);
    uni.add(core);

    return { root, tokG, tokens, arcs, small, swarm, chip, uni, panels, dust, core, coreSw, coreGlow };
  }, [gl]);

  useUpdater((t) => {
    const c = TR();
    // v10: no overlap with Act 6; this act now ends on black (core collapses to a point, then fades)
    const on = t >= c.t0 - 0.05 && t < c.t1 - 0.05;
    W.root.visible = on;
    if (!on) return;
    scene.background = new THREE.Color(0x000000);
    scene.fog = null;

    const inChip = t >= c.dive + 0.6 && t < c.chipEnd;
    const inUni = t >= c.uni;

    // ---------------- camera ----------------
    let cam: number[];
    if (!inChip && !inUni) {
      cam = track([
        [c.t0, 3.4, 2.6, 15.5, 0, -0.1, 0, 36, 15.5, 0.06],
        [c.e1 + 3.0, -2.8, 0.6, 14.0, 0, -0.2, 0, 36, 14.0, 0.07],
        [c.e2 - 0.4, 0.8, -0.8, 14.5, 0, -0.2, 0, 36, 14.5, 0.07],
        // crane up from below as the particles rise
        [c.e2 + 1.2, 0.5, -9.0, 20.0, 0, -2.0, 0, 44, 20, 0.12],
        [c.e3 - 2.6, 3.5, -1.0, 18.0, 0, 0.0, 0, 42, 18, 0.12],
        [c.dive, 0.8, 0.4, 7.5, 0, 0.2, 0, 46, 7.0, 0.05],
        [c.dive + 0.6, 0.2, 0.25, 5.15, 0, 0.2, 0, 52, 5.0, 0.0],
      ])(t);
    } else if (inChip) {
      // low altitude, high speed down the central avenue of the die
      const p = range(t, c.dive + 0.6, c.chipEnd);
      const z = lerp(40, -45, easeInOutCubic(p * 0.9 + 0.05));
      const y = CHIP_Y + lerp(0.45, 1.3, p) + Math.sin(p * 6) * 0.05;
      cam = [Math.sin(p * 4) * 0.15 - 0.2, y, z, 0.3, y - 0.25, z - 6, 70, 3.0, 0.02];
    } else {
      const u = t - c.uni;
      const z = UNI.z + 34 - 70 * (1 - Math.exp(-u * 0.55)) - u * 1.2;
      const p = range(t, c.e4, c.t1);
      cam = [Math.sin(u * 0.3) * 0.6, Math.cos(u * 0.25) * 0.4, z, Math.sin(u * 0.3) * 0.2, 0, z - 10, lerp(60, 48, smooth(range(u, 0, 2.5))) + p * 0, 9.0, 0.04];
    }
    camera.position.set(cam[0], cam[1], cam[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(cam[3], cam[4], cam[5]);
    camera.fov = cam[6];
    camera.near = 0.02;
    camera.far = 400;
    LENS.focus = cam[7];
    LENS.aperture = cam[8];
    LENS.shutter = inChip ? 0.75 : 0.5;
    LENS.samples = inChip ? 16 : 12;

    // ---------------- tokens & attention ----------------
    const tokOn = smooth(range(t, c.t0 - 0.05, c.t0 + 0.3)) * (1 - smooth(range(t, c.e2 - 0.4, c.e2 + 1.4)));
    const yieldK = 1 - 0.62 * cardOn("transformer", t); // the paper's own figure is up: the tokens step back
    W.tokG.visible = tokOn > 0.001 && !inChip && !inUni;
    W.tokens.forEach((T, i) => {
      const mats = T.m.material as THREE.MeshPhysicalMaterial[];
      const ap = (i === 0 ? 1 : smooth(range(t, c.t0 + i * 0.22, c.t0 + 0.6 + i * 0.22))) * tokOn * yieldK;
      mats.forEach((m) => {
        m.opacity = ap;
        m.envMapIntensity = 1.2 * ap;
      });
      mats[4].emissiveIntensity = 1.1 * ap * (1 + 0.6 * pulse(t, c.e1 + 4.0, 0.4));
      T.m.position.y = T.y + Math.sin(t * 0.6 + i) * 0.04;
    });
    const attn = vo("E01").t ? c.e1 + 3.7 : c.e1 + 3.7; // around "注意力"
    W.arcs.forEach((A, k) => {
      const t0 = c.e1 + 0.6 + (k % 10) * 0.12;
      A.mat.uniforms.uDraw.value = easeOutCubic(range(t, t0, t0 + 1.4));
      A.mat.uniforms.uTime.value = t;
      A.mat.uniforms.uW.value = tokOn * yieldK * A.w * (0.35 + 1.6 * pulse(t, attn, 0.7) + 0.3 * Math.sin(t * 1.3 + k));
    });
    W.small.forEach((S, i) => {
      const m = S.m.material as THREE.MeshBasicMaterial;
      m.opacity = tokOn * yieldK * 0.35 * smooth(range(t, c.t0 + 1 + (i % 20) * 0.1, c.t0 + 2.5 + (i % 20) * 0.1));
      S.m.position.set(S.base.x, S.base.y + Math.sin(t * 0.3 + S.ph) * 0.2, S.base.z);
      S.m.lookAt(camera.position);
    });

    // ---------------- swarm ----------------
    const sw = W.swarm.uniforms;
    const swOn = t > c.e2 - 0.8 && !inChip && !inUni;
    W.swarm.pts.visible = swOn;
    sw.uT.value = Math.max(0, t - (c.e2 - 0.6));
    sw.uDur.value = 3.6;
    sw.uSpread.value = 2.4;
    sw.uScale.value = 950;
    sw.uBright.value = 0.55 * (1 + 0.8 * pulse(t, c.e3 - 1.6, 0.5));
    sw.uDissolve.value = 0;

    // ---------------- chip ----------------
    W.chip.group.visible = inChip;
    W.chip.uniforms.uTime.value = t;
    W.chip.uniforms.uGlow.value = 1;
    W.chip.uniforms.uFlow.value = 2.4;
    W.chip.uniforms.uCamPos.value.copy(camera.position);

    // ---------------- universe ----------------
    W.uni.visible = inUni;
    if (inUni) {
      const u = t - c.uni;
      // v10: ease in AND out, so the panels settle into the core instead of vanishing at full speed at 2:35.0
      const merge = easeInOutCubic(range(t, c.e4 + 0.4, c.t1 - 0.8));
      // v10: then the core itself collapses to a point and goes out (it used to sit still for 0.55 s before a hard cut)
      const collapse = easeInCubic(range(t, c.t1 - 0.8, c.t1 - 0.25));
      const coreP = new THREE.Vector3(0, 0, camera.position.z - UNI.z - 16);
      W.panels.forEach((P, i) => {
        const m = P.m.material as THREE.MeshBasicMaterial;
        const local = P.base.clone();
        local.y += Math.sin(u * 0.4 + P.ph) * 0.15;
        // stream into the core during E04
        const kk = clamp(merge * (1.2 - (i % 7) * 0.05));
        const pos = local.lerp(coreP, kk);
        P.m.position.copy(pos);
        P.m.scale.setScalar((P.m.userData.s as number) * (1 - 0.85 * kk));
        const dz = Math.abs(P.m.position.z + UNI.z - camera.position.z);
        // keep the band behind the title calm while it is on screen
        const titleK = smooth(range(t, c.uni + 0.9, c.uni + 1.6)) * (1 - smooth(range(t, c.uni + 5.4, c.uni + 6.2)));
        const sy = P.m.position.y - (camera.position.y);
        const calm = 1 - 0.75 * titleK * Math.exp(-Math.pow(sy / 3.0, 2));
        m.opacity = (1 - smooth(range(kk, 0.75, 1.0))) * smooth(range(u, -0.3 + (i % 9) * 0.04, 0.25 + (i % 9) * 0.04)) * (P.kind === 1 || P.kind === 3 ? 0.5 : 0.75) * smooth(range(dz, 0.5, 4)) * calm;
      });
      const dd = W.dust.uniforms;
      dd.uT.value = 10;
      dd.uBright.value = 0.12 * (1 - merge * 0.6);
      dd.uDissolve.value = 0;
      W.core.position.copy(coreP);
      W.core.visible = t > c.e4 - 0.2;
      const cs = W.coreSw.uniforms;
      cs.uT.value = Math.max(0, t - c.e4);
      cs.uDur.value = 3.2;
      cs.uSpread.value = 2.0;
      cs.uScale.value = 800;
      cs.uBright.value = (0.6 + 0.6 * merge) * (1 - 0.7 * collapse);
      W.core.scale.setScalar(Math.max(0.02, 1 - 0.98 * collapse));
      (W.coreGlow.material as THREE.MeshBasicMaterial).color.setScalar((3 + 14 * merge) * (1 + 1.5 * pulse(t, c.t1 - 0.3, 0.12)));
      W.coreGlow.scale.setScalar((0.4 + 1.6 * merge) * (1 - 0.85 * collapse));
    }

    // ---------------- picture ----------------
    PIC.gain = [0.98, 0.97, 1.08];
    PIC.sat = 0.95;
    PIC.contrast = 1.06;
    PIC.bloom = 1.0 + (inChip ? 0.3 : 0);
    PIC.threshold = 0.6;
    PIC.vignette = 0.45;
    PIC.ca = inChip ? 1.4 : 0.6;
    // flashes on the two portal cuts
    // v10: portal cuts are an exposure push + highlight pop that keep the blacks (the old white mix read as a grey wash)
    PIC.flash = 0;
    PIC.pop = 0.6 * pulse(t, c.dive + 0.6, 0.1) + 0.55 * pulse(t, c.uni, 0.12);
    PIC.popCol = [0.92, 0.94, 1.0];
    PIC.exposure = 1.0 + 1.2 * pulse(t, c.dive + 0.6, 0.16) + 1.0 * pulse(t, c.uni, 0.18);
    PIC.fade = smooth(range(t, c.t1 - 0.32, c.t1 - 0.06));
  }, 10);

  return <primitive object={W.root} />;
};
