// ACT 03 · THE LONG WINTER (C02 – C05, ~63.4 – 90.6)
// C02  a 24×24 photocell retina tries to see a cat and fails (red), while logic was easy
// C03  frost creeps over the machine, snow falls, the funding bars shrink: the first winter
// C04  expert systems: a tower of IF…THEN rule slabs rises in amber light (a brief thaw)
// C05  the rules never end — the tower freezes, cracks and falls: the second winter; one spark remains
import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { LENS, PIC, useUpdater } from "../engine/updaters";
import { studioEnv } from "../engine/env";
import { canvasTex } from "../engine/geo";
import { makePoints, pointsMaterial } from "../engine/points";
import { clamp, easeInCubic, easeOutCubic, lerp, mulberry32, pulse, range, smooth, track, vo, word } from "../timeline";

export const WI = () => {
  const c2 = vo("C02").t || 63.6, c3 = vo("C03").t || 68.8, c4 = vo("C04").t || 77.6, c5 = vo("C05").t || 85.2;
  return { t0: c2 - 0.7, t1: 90.65, c2, c3, c4, c5, winter1: word("C03", "寒") || c3 + 6, winter2: word("C05", "寒") || c5 + 2.2 };
};

const G = 24;
const RULES = [
  "IF fever AND rash THEN measles (0.7)",
  "IF cpu = VAX-11/780 THEN add cabinet",
  "IF pressure > 120 THEN alarm",
  "IF stain = gram-negative THEN rod (0.6)",
  "IF order > 1000 THEN discount 5%",
  "IF fuel = 0 AND engine stalls THEN refuel",
  "IF symptom = cough THEN check lungs",
  "IF temperature < 0 THEN ice",
  "IF word = 'bank' THEN … river? money?",
  "IF exception THEN add another rule",
  "IF rule conflicts THEN ask an expert",
  "IF … THEN …",
];

const RET_VS = /* glsl */ `
attribute float aLit;
attribute vec2 aCell;
varying vec3 vN; varying vec3 vW; varying float vLit; varying vec2 vCell; varying vec3 vLocal;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vLit = aLit; vCell = aCell; vLocal = position;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const RET_FS = /* glsl */ `
uniform vec3 uCam; uniform float uScan; uniform float uLitAmt; uniform float uFrost; uniform float uRed; uniform float uTime; uniform float uFade;
varying vec3 vN; varying vec3 vW; varying float vLit; varying vec2 vCell; varying vec3 vLocal;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main() {
  vec3 N = normalize(vN), V = normalize(uCam - vW), L = normalize(vec3(-0.5, 0.7, 0.6));
  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 50.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 col = vec3(0.012, 0.013, 0.016) + vec3(0.7, 0.75, 0.85) * (diff * 0.04 + spec * 0.18 + fres * 0.05);
  // the photocell face (front) glows where the image is bright
  float face = step(0.5, N.z);
  float scan = exp(-pow((vCell.y - uScan) * 0.6, 2.0));
  vec3 lit = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.25, 0.18), uRed);
  col += face * lit * vLit * uLitAmt * (0.55 + 0.7 * scan);
  col += face * vec3(0.5, 0.7, 1.0) * scan * 0.25 * uLitAmt;
  // frost: crystalline noise that grows from the edges of the grid inward
  float edgeD = max(abs(vCell.x - 11.5), abs(vCell.y - 11.5)) / 11.5;
  float grow = smoothstep(1.0 - uFrost * 1.25, 1.05 - uFrost * 1.25, edgeD + h(vCell) * 0.25);
  grow *= smoothstep(0.0, 0.15, uFrost);
  float n = h(floor(vLocal.xy * 18.0 + vCell * 7.0));
  float crystals = smoothstep(0.55, 1.0, n) * 0.8 + 0.2;
  col = mix(col, vec3(0.2, 0.25, 0.32) * (0.3 + 0.7 * crystals) * (0.4 + 0.7 * fres + 0.3 * diff), grow * 0.85);
  gl_FragColor = vec4(col * uFade, 1.0);
}`;

export const Winter = () => {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const scene = useThree((s) => s.scene);

  const W = useMemo(() => {
    const root = new THREE.Group();
    const rnd = mulberry32(41);
    const env = studioEnv(gl, "cold");

    // ---------------- retina ----------------
    const cat = document.createElement("canvas");
    cat.width = G;
    cat.height = G;
    {
      const c = cat.getContext("2d")!;
      c.fillStyle = "#000";
      c.fillRect(0, 0, G, G);
      c.fillStyle = "#fff";
      // sitting cat silhouette: body, head, two ears, tail
      c.beginPath();
      c.ellipse(12, 16.5, 5.6, 5.5, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(12, 8.2, 3.8, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(8.6, 7.2); c.lineTo(9.2, 2.2); c.lineTo(11.4, 5.4); c.fill();
      c.beginPath();
      c.moveTo(15.4, 7.2); c.lineTo(14.8, 2.2); c.lineTo(12.6, 5.4); c.fill();
      c.fillRect(17, 19, 5, 2);
      c.fillRect(20, 14, 2, 6);
    }
    const px = cat.getContext("2d")!.getImageData(0, 0, G, G).data;
    const box = new THREE.BoxGeometry(0.17, 0.17, 0.12);
    const lit = new Float32Array(G * G), cell = new Float32Array(G * G * 2);
    const retina = new THREE.InstancedMesh(box, new THREE.ShaderMaterial({
      uniforms: { uCam: { value: new THREE.Vector3() }, uScan: { value: -10 }, uLitAmt: { value: 0 }, uFrost: { value: 0 }, uRed: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 } },
      vertexShader: RET_VS,
      fragmentShader: RET_FS,
    }), G * G);
    const m = new THREE.Matrix4();
    for (let j = 0; j < G; j++)
      for (let i = 0; i < G; i++) {
        const k = j * G + i;
        m.makeTranslation((i - (G - 1) / 2) * 0.2, ((G - 1) / 2 - j) * 0.2, 0);
        retina.setMatrixAt(k, m);
        lit[k] = px[(j * G + i) * 4] > 100 ? 1 : 0.04 * rnd();
        cell[k * 2] = i;
        cell[k * 2 + 1] = j;
      }
    box.setAttribute("aLit", new THREE.InstancedBufferAttribute(lit, 1));
    box.setAttribute("aCell", new THREE.InstancedBufferAttribute(cell, 2));
    retina.frustumCulled = false;
    root.add(retina);
    // backing plate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(5.3, 5.3, 0.08), new THREE.MeshPhysicalMaterial({ color: "#14171c", metalness: 1, roughness: 0.35, envMap: env, envMapIntensity: 0.6 }));
    plate.position.z = -0.12;
    root.add(plate);

    // ---------------- funding bars (behind) ----------------
    const bars: THREE.Mesh[] = [];
    for (let i = 0; i < 9; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1, 0.42), new THREE.MeshPhysicalMaterial({ color: "#2a2f36", metalness: 0.8, roughness: 0.3, envMap: env, envMapIntensity: 0.8, emissive: new THREE.Color("#ff3b2a"), emissiveIntensity: 0 }));
      b.position.set((i - 4) * 0.75, -6, -4.5);
      root.add(b);
      bars.push(b);
    }

    // ---------------- rule tower ----------------
    const tower = new THREE.Group();
    tower.position.set(0, 1.0, -1.0);
    root.add(tower);
    const slabs = RULES.map((r, i) => {
      const tex = canvasTex(1024, 120, (c, w, h) => {
        c.fillStyle = "#000";
        c.fillRect(0, 0, w, h);
        c.fillStyle = "#fff";
        c.font = "500 40px 'JetBrains Mono'";
        c.textBaseline = "middle";
        c.fillText(r, 36, h / 2 + 2);
      });
      const mat = new THREE.MeshPhysicalMaterial({ color: "#0b0b0d", metalness: 0.1, roughness: 0.1, envMap: env, envMapIntensity: 1.0, clearcoat: 1, emissive: new THREE.Color("#ffb45c"), emissiveMap: tex, emissiveIntensity: 0, transparent: true, opacity: 0 });
      const s = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.42, 0.1), [mat, mat, mat, mat, mat, mat]);
      tower.add(s);
      return { s, mat, r: [rnd(), rnd(), rnd(), rnd()] };
    });
    const amber = new THREE.PointLight(new THREE.Color("#ffb45c"), 0, 18, 2);
    amber.position.set(0, 2, 3);
    root.add(amber);

    // ---------------- snow ----------------
    const SN = 3500;
    const snow = makePoints(SN, pointsMaterial({ scale: 700, minPx: 1.2, hard: 0.5 }));
    const snowSeed = Array.from({ length: SN }, () => [rnd() * 2 - 1, rnd(), rnd() * 2 - 1, rnd()]);
    root.add(snow.pts);
    const key = new THREE.DirectionalLight(new THREE.Color("#dfe8ff"), 0);
    key.position.set(-3, 6, 6);
    root.add(key);
    const spark = makePoints(1, pointsMaterial({ scale: 900, minPx: 1, hard: 0.2 }));
    root.add(spark.pts);
    return { root, retina, plate, bars, tower, slabs, amber, snow, snowSeed, key, spark };
  }, [gl]);

  useUpdater((t) => {
    const c = WI();
    const on = t >= c.t0 - 0.05 && t < c.t1 + 0.05;
    W.root.visible = on;
    if (!on) return;
    scene.background = new THREE.Color(0x000000);

    // ---------------- retina / cat ----------------
    const U = (W.retina.material as THREE.ShaderMaterial).uniforms;
    // v10: the retina hands over later and the tower/amber earlier, so 1:17.8–1:18.4 is no longer an empty stage
    const retOn = smooth(range(t, c.t0, c.t0 + 0.4)) * (1 - smooth(range(t, c.c4 + 0.4, c.c4 + 1.8)));
    W.retina.visible = retOn > 0.001;
    W.plate.visible = retOn > 0.001;
    U.uScan.value = lerp(-4, 28, range(t, c.c2 + 1.0, c.c2 + 3.2));
    U.uLitAmt.value = retOn * smooth(range(t, c.c2 + 0.6, c.c2 + 1.6)) * (1 - 0.7 * smooth(range(t, c.c3 + 1, c.winter1)));
    const catWord = word("C02", "猫") || c.c2 + 3.2;
    U.uRed.value = smooth(range(t, catWord - 0.1, catWord + 0.3)) * (1 - smooth(range(t, c.c3 + 0.5, c.c3 + 2.5)));
    U.uFrost.value = smooth(range(t, c.c3 + 0.5, c.winter1 + 1.5));
    U.uTime.value = t;
    U.uFade.value = retOn;
    (W.plate.material as THREE.MeshPhysicalMaterial).envMapIntensity = 0.6 * retOn;
    (W.plate.material as THREE.MeshPhysicalMaterial).color.setScalar(0.08 * retOn);

    // ---------------- funding bars shrink, flushing red ----------------
    W.bars.forEach((b, i) => {
      const grow = smooth(range(t, c.c3 - 0.5 + i * 0.05, c.c3 + 0.8));
      const cut = easeInCubic(range(t, c.c3 + 1.5 + i * 0.25, c.winter1 + 0.4 + i * 0.1));
      const hgt = Math.max(0.02, (1.6 + Math.sin(i * 1.7) * 0.6 + i * 0.12) * grow * (1 - 0.88 * cut));
      b.scale.y = hgt;
      b.position.y = -3.4 + hgt / 2;
      (b.material as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.9 * cut * (1 - smooth(range(t, c.c4 - 1, c.c4)));
      b.visible = t < c.c4 + 0.5;
    });

    // ---------------- rule tower: rises (C04), freezes and falls (C05) ----------------
    const fall0 = c.c5 + 0.4;
    W.slabs.forEach((S, i) => {
      const a0 = c.c4 + 0.0 + i * 0.42;
      const k = easeOutCubic(range(t, a0, a0 + 0.9));
      const baseY = -3.4 + i * 0.42;
      const f = range(t, fall0 + (W.slabs.length - i) * 0.07, fall0 + 2.6 + (W.slabs.length - i) * 0.07);
      const fe = f * f;
      S.s.position.set(Math.sin(i * 2.3) * 0.12 + (S.r[0] - 0.5) * fe * 3, baseY - (1 - k) * 2.0 - fe * (6 + S.r[1] * 4), (S.r[2] - 0.5) * fe * 3);
      S.s.rotation.set(fe * (S.r[3] - 0.5) * 3, Math.sin(i) * 0.08 + fe * (S.r[0] - 0.5) * 2, fe * (S.r[1] - 0.5) * 2.5);
      const freeze = smooth(range(t, c.c5 - 0.3, fall0 + 0.2));
      S.mat.opacity = k * (1 - smooth(range(f, 0.6, 1)));
      S.mat.emissiveIntensity = k * 1.3 * (1 - 0.8 * freeze);
      S.mat.emissive.setRGB(lerp(1.0, 0.6, freeze), lerp(0.7, 0.75, freeze), lerp(0.36, 0.95, freeze));
    });
    W.tower.visible = t > c.c4 - 0.4;
    W.amber.intensity = 30 * smooth(range(t, c.c4 + 0.1, c.c4 + 2.0)) * (1 - smooth(range(t, c.c5 - 0.6, c.c5 + 0.6)));

    // ---------------- snow ----------------
    {
      const { pos, size, col } = W.snow;
      const sA = smooth(range(t, c.c3, c.winter1)) * (1 - 0.6 * smooth(range(t, c.c4 + 0.5, c.c4 + 2))) + smooth(range(t, c.c5, c.winter2)) * 0.8;
      const fade = 1 - smooth(range(t, c.t1 - 1.6, c.t1 - 0.4));
      for (let i = 0; i < W.snow.n; i++) {
        const s = W.snowSeed[i];
        const sp = 0.35 + s[3] * 0.5;
        const y = 8 - ((s[1] * 16 + t * sp) % 16);
        pos[i * 3] = s[0] * 6 + Math.sin(t * 0.7 + i) * 0.2;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = s[2] * 5 + 1.0;
        size[i] = 0.012 + s[3] * 0.02;
        const b = Math.min(1, sA) * fade * (0.25 + 0.6 * s[3]);
        col[i * 4] = 0.8 * b; col[i * 4 + 1] = 0.88 * b; col[i * 4 + 2] = 1.0 * b; col[i * 4 + 3] = 1;
      }
      W.snow.commit();
    }
    W.key.intensity = 1.6 * smooth(range(t, c.t0, c.t0 + 1)) * (1 - smooth(range(t, c.t1 - 2.4, c.t1 - 1)));
    // the one spark that survives the winter (hands over to Act 4)
    {
      const k = smooth(range(t, c.t1 - 1.4, c.t1 - 0.2));
      W.spark.pos.set([0, 0.3, 2.0]);
      W.spark.size[0] = 0.1;
      W.spark.col.set([0.7 * k * 1.6, 0.9 * k * 1.6, 1.25 * k * 1.6, 1]);
      W.spark.commit();
    }

    // ---------------- camera ----------------
    const cam = track([
      [c.t0, 1.2, 0.5, 15.5, 0, 0.6, 0, 36, 15.5, 0.06],
      [c.c3, -0.6, 0.6, 13.2, 0, 0.5, 0, 36, 13.2, 0.06],
      [c.winter1, 1.0, -1.6, 13.8, 0, -1.2, 0, 38, 13.8, 0.07],
      [c.c4 + 0.2, 0.3, -0.9, 15.0, 0, -0.9, -1, 38, 15.0, 0.06],
      [c.c5 - 0.4, -0.6, -0.5, 14.6, 0, -0.5, -1, 38, 14.6, 0.06],
      [c.c5 + 2.6, 0.3, -0.6, 12.0, 0, -1.0, -1, 38, 12.0, 0.06],
      [c.t1, 0.0, 0.3, 4.0, 0, 0.3, 0, 40, 2.0, 0.02],
    ])(t);
    camera.position.set(cam[0], cam[1], cam[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(cam[3], cam[4], cam[5]);
    camera.fov = cam[6];
    camera.near = 0.05;
    camera.far = 100;
    // v10: read the camera only after this scene has placed it (it used to read Act 2's camera while Act 2 was
    // still running, so the retina's highlights jumped when Act 2 ended at 1:03.47)
    U.uCam.value.copy(camera.position);
    LENS.focus = cam[7];
    LENS.aperture = cam[8];
    LENS.shutter = 0.5;
    LENS.samples = 10;

    // ---------------- picture: the colour drains away ----------------
    const cold = smooth(range(t, c.c3, c.winter1 + 1));
    const thaw = smooth(range(t, c.c4 + 0.5, c.c4 + 2.5)) * (1 - smooth(range(t, c.c5 - 0.5, c.c5 + 0.8)));
    PIC.exposure = 1.0;
    PIC.gain = [lerp(1.0, 0.9, cold) + 0.1 * thaw, 1.0, lerp(1.0, 1.1, cold) - 0.08 * thaw];
    PIC.sat = lerp(0.85, 0.45, cold) + 0.35 * thaw;
    PIC.contrast = 1.08;
    PIC.bloom = 0.8;
    PIC.threshold = 0.6;
    PIC.vignette = 0.55;
    PIC.ca = 0.4;
    PIC.flash = 0;
    PIC.fade = 0;
  }, 10);

  return <primitive object={W.root} />;
};

export const _w = [clamp, pulse];
