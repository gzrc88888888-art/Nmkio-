// ACT 01 · THE DREAM (0–25 s)
// A point of light in the dark is the core of a vast calculating machine. The camera dives into
// the mechanism (digit wheels, gears, engraved formula discs), cranes up and out to reveal the
// tower crowned by nested titanium rings (the film's AI symbol), then a question assembles from
// particles and the camera flies through it into the light.
import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { LENS, PIC, useUpdater } from "../engine/updaters";
import { studioEnv } from "../engine/env";
import { brushedRoughness, digitBand, engraveDisc, gearGeometry, ringGeometry } from "../engine/geo";
import { makePoints, pointsMaterial, sampleText } from "../engine/points";
import { clamp, easeInOutCubic, easeOutCubic, lerp, mulberry32, pulse, range, smooth, smoother, track } from "../timeline";

export const DREAM_T0 = 0;
export const DREAM_T1 = 25.2;

const lin = (hex: string) => new THREE.Color(hex);
const WARM = lin("#ffd39a");
const KEYC = lin("#e4ecff");
const HOT = lin("#fff3e0");
const COOL = lin("#a9c6ff");

// camera: [t, px, py, pz, tx, ty, tz, fov, focusDist, aperture]
// column 0 of the digit wheels sits at angle 0.5 rad, radius 2.75 -> (2.413, y, 1.318)
const CAM = track([
  [0.0, 0.0, 0.3, 30, 0, 0, 0, 24, 30, 0.0],
  [2.4, 0.3, 0.1, 9.5, 0, -0.2, 0, 30, 9.5, 0.02],
  [4.2, 2.4, -1.6, 5.4, 2.1, -3.2, 1.2, 38, 4.4, 0.03],
  [6.0, 3.85, -3.6, 2.75, 2.41, -4.4, 1.32, 36, 2.0, 0.04],
  [8.0, 4.1, -5.6, 2.05, 2.41, -5.9, 1.32, 36, 2.1, 0.04],
  [9.8, 6.5, -4.4, 11.0, 0.3, -2.6, 0, 36, 11.5, 0.06],
  [12.0, 3.2, -0.4, 23.5, 0, -0.4, 0, 36, 23.5, 0.09],
  [16.4, -2.6, -0.4, 15.0, 0, -0.2, 0, 34, 14.5, 0.08],
  [21.0, -0.3, 0.15, 10.8, 0, 0.1, 0, 32, 7.6, 0.05],
  [23.3, 0.0, 0.12, 9.4, 0, 0.1, 0, 32, 6.2, 0.04],
  [25.2, 0.0, 0.02, 0.5, 0, 0, -2, 40, 1.0, 0.0],
]);

// formula / logic glyphs that lift off the discs (A03: "符号学会了推理")
const GLYPHS = ["1 + 1 = 10", "x² = x", "p ∧ q", "¬p ∨ q", "∑", "Δ", "0 1 1 0", "∀x", "⊢", "→"];

export const Dream = () => {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const scene = useThree((s) => s.scene);

  const W = useMemo(() => {
    const root = new THREE.Group();
    const env = studioEnv(gl, "machine");
    const rough = brushedRoughness(3, 0.3, 0.14, true);
    const roughLin = brushedRoughness(5, 0.28, 0.12, false);
    const titanium = new THREE.MeshPhysicalMaterial({ color: "#9aa1a8", metalness: 1, roughness: 0.34, roughnessMap: rough, envMap: env, envMapIntensity: 0.9, anisotropy: 0.7 });
    const mirror = new THREE.MeshPhysicalMaterial({ color: "#0c0d10", metalness: 1, roughness: 0.17, envMap: env, envMapIntensity: 1.1, clearcoat: 1, clearcoatRoughness: 0.04 });
    const steel = new THREE.MeshPhysicalMaterial({ color: "#5d636b", metalness: 1, roughness: 0.42, roughnessMap: roughLin, envMap: env, envMapIntensity: 0.8 });
    const brass = new THREE.MeshPhysicalMaterial({ color: "#6f747b", metalness: 1, roughness: 0.28, roughnessMap: rough, envMap: env, envMapIntensity: 0.85 });
    const mats = [titanium, mirror, steel, brass];

    // ---------- core + rings (the symbol) ----------
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 16), new THREE.MeshBasicMaterial({ color: HOT.clone().multiplyScalar(40) }));
    root.add(core);
    const coreLight = new THREE.PointLight(WARM, 0, 0, 2);
    root.add(coreLight);
    const glowMat = pointsMaterial({ scale: 900, minPx: 1, hard: 0.0 });
    const glow = makePoints(1, glowMat);
    root.add(glow.pts);

    const ringSpecs = [
      { rin: 2.62, rout: 2.86, d: 0.14, mat: titanium },
      { rin: 2.02, rout: 2.2, d: 0.12, mat: mirror },
      { rin: 1.5, rout: 1.64, d: 0.1, mat: titanium },
      { rin: 1.02, rout: 1.12, d: 0.08, mat: mirror },
    ];
    const tickTex = engraveDisc(Array.from({ length: 24 }, (_, i) => String(i * 15).padStart(3, "0")), "500 30px 'JetBrains Mono'", { inner: 0.9, outer: 0.95, ticks: 180 });
    const rings = ringSpecs.map((s, i) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(ringGeometry(s.rin, s.rout, s.d), s.mat);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      if (i === 0 || i === 2) {
        // engraved scale on the face
        const face = new THREE.Mesh(
          new THREE.RingGeometry(s.rin + 0.01, s.rout - 0.01, 256, 1),
          new THREE.MeshBasicMaterial({ color: WARM.clone().multiplyScalar(0.0), transparent: true, opacity: 1, alphaMap: tickTex, blending: THREE.AdditiveBlending, depthWrite: false }),
        );
        // remap ring UVs to the polar texture: RingGeometry UVs are planar in [0,1] which matches engraveDisc's layout
        face.position.z = s.d / 2 + 0.022;
        g.add(face);
        (g.userData as { face?: THREE.Mesh }).face = face;
      }
      root.add(g);
      return g;
    });

    // ---------- the machine below ----------
    const machine = new THREE.Group();
    root.add(machine);
    const rnd = mulberry32(11);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 22, 48), mirror);
    shaft.position.y = -11;
    shaft.castShadow = shaft.receiveShadow = true;
    machine.add(shaft);
    type Spin = { obj: THREE.Object3D; axis: "y" | "z"; w: number; ph: number };
    const spins: Spin[] = [];
    const levels = [-2.6, -4.1, -5.6, -7.0, -8.5, -10.0, -11.6, -13.2, -14.8];
    levels.forEach((y, li) => {
      const r1 = 0.95 + rnd() * 0.75;
      const t1 = Math.round(r1 * 30);
      const g1 = new THREE.Mesh(gearGeometry(t1, r1, 0.12 + rnd() * 0.08, { spokes: 5 + (li % 3), hole: 0.14 }), li % 2 ? mirror : titanium);
      g1.rotation.x = -Math.PI / 2;
      const p1 = new THREE.Group();
      p1.position.y = y;
      p1.add(g1);
      g1.castShadow = g1.receiveShadow = true;
      machine.add(p1);
      const w1 = (li % 2 ? -1 : 1) * (0.22 + rnd() * 0.25);
      spins.push({ obj: g1, axis: "z", w: w1, ph: rnd() * 6 });
      // meshing satellite
      const r2 = 0.35 + rnd() * 0.45;
      const t2 = Math.max(10, Math.round((t1 * r2) / r1));
      const a = rnd() * Math.PI * 2;
      const dist = r1 + r2 - 0.1;
      const g2 = new THREE.Mesh(gearGeometry(t2, r2, 0.1, { hole: 0.06, spokes: r2 > 0.6 ? 4 : 0 }), li % 3 === 0 ? brass : steel);
      g2.rotation.x = -Math.PI / 2;
      const p2 = new THREE.Group();
      p2.position.set(Math.cos(a) * dist, y, Math.sin(a) * dist);
      p2.add(g2);
      g2.castShadow = g2.receiveShadow = true;
      machine.add(p2);
      const ax2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 16), steel);
      ax2.position.copy(p2.position);
      machine.add(ax2);
      spins.push({ obj: g2, axis: "z", w: (-w1 * t1) / t2, ph: Math.PI / t2 });
      // vertical gear (axis horizontal, radial) on some levels
      if (li % 2 === 0) {
        const r3 = 0.55 + rnd() * 0.4;
        const g3 = new THREE.Mesh(gearGeometry(Math.round(r3 * 30), r3, 0.09, { hole: 0.07, spokes: 4 }), titanium);
        const p3 = new THREE.Group();
        const a3 = a + Math.PI * (0.6 + rnd() * 0.5);
        p3.position.set(Math.cos(a3) * (r1 - 0.2), y + r3 + 0.08, Math.sin(a3) * (r1 - 0.2));
        p3.rotation.y = -a3;
        p3.add(g3);
        g3.castShadow = g3.receiveShadow = true;
        machine.add(p3);
        spins.push({ obj: g3, axis: "z", w: w1 * 1.6, ph: rnd() * 6 });
      }
    });

    // digit-wheel columns (difference-engine style)
    const band = digitBand();
    const wheelMat = new THREE.MeshPhysicalMaterial({ color: "#8d9299", metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 0.9, bumpMap: band, bumpScale: 3.0, emissive: KEYC, emissiveMap: band, emissiveIntensity: 0.0 });
    mats.push(wheelMat);
    const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 64, 1, false);
    const capMat = new THREE.MeshPhysicalMaterial({ color: "#2a2d32", metalness: 1, roughness: 0.22, roughnessMap: rough, envMap: env, envMapIntensity: 0.9 });
    mats.push(capMat);
    const wheels: { m: THREE.Mesh; col: number; row: number }[] = [];
    const cols = 3;
    for (let c = 0; c < cols; c++) {
      const a = (c / cols) * Math.PI * 2 + 0.5;
      const R = 2.75;
      const colG = new THREE.Group();
      colG.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
      machine.add(colG);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 15.5, 16), steel);
      post.position.y = -9.2;
      colG.add(post);
      for (let r = 0; r < 18; r++) {
        const m = new THREE.Mesh(wheelGeo, [wheelMat, capMat, capMat]);
        m.position.y = -2.2 - r * 0.72;
        m.castShadow = m.receiveShadow = true;
        colG.add(m);
        // thin separator collar
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 48), mirror);
        collar.position.y = m.position.y - 0.17;
        colG.add(collar);
        wheels.push({ m, col: c, row: r });
      }
    }

    // engraved formula discs
    const discs: THREE.Mesh[] = [];
    [-3.35, -8.0, -12.4].forEach((y, i) => {
      const items = i === 0 ? ["1 + 1 = 10", "x² = x", "p ∧ q", "¬p ∨ q"] : i === 1 ? ["Δ⁷y = 0", "∑ aₙ", "0 1 1 0", "∀x ∃y"] : ["if p then q", "x · (1 − x) = 0", "1 0 1 1", "⊢ p → p"];
      const tex = engraveDisc([...items, ...items], "500 44px 'JetBrains Mono'", { inner: 0.6, outer: 0.84, ticks: 240, seed: i });
      const mat = new THREE.MeshPhysicalMaterial({ color: "#0e0f12", metalness: 1, roughness: 0.26, roughnessMap: rough, envMap: env, envMapIntensity: 1.0, emissive: WARM, emissiveMap: tex, emissiveIntensity: 0.0, clearcoat: 0.4, clearcoatRoughness: 0.2 });
      mats.push(mat);
      const d = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.05, 128), mat);
      d.position.y = y;
      d.receiveShadow = true;
      d.castShadow = true;
      machine.add(d);
      discs.push(d);
    });

    // ---------- lights ----------
    const key = new THREE.SpotLight(KEYC, 0, 60, 0.42, 0.75, 1.4);
    key.position.set(-7, 15, 9);
    key.target.position.set(0, -4, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.camera.near = 4;
    key.shadow.camera.far = 50;
    root.add(key, key.target);
    const rim = new THREE.DirectionalLight(COOL, 0);
    rim.position.set(8, 3, -10);
    root.add(rim);
    const fill = new THREE.HemisphereLight(new THREE.Color("#30353d"), new THREE.Color("#050403"), 0);
    root.add(fill);

    // ---------- light shaft (fake volumetric) ----------
    const shaftMat = new THREE.ShaderMaterial({
      uniforms: { uI: { value: 0 }, uCol: { value: WARM.clone() } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uI; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 2.0); float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y); float a = edge * along * uI; gl_FragColor = vec4(uCol * a, a); }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 6.5, 26, 64, 1, true), shaftMat);
    cone.position.set(-3.5, 6.5, 4.5);
    cone.lookAt(0, -6, 0);
    cone.rotateX(Math.PI / 2);
    root.add(cone);

    // ---------- dust motes + data particles ----------
    const DUST = 2600;
    const dust = makePoints(DUST, pointsMaterial({ scale: 700, minPx: 1.2, hard: 0.35 }));
    const dustSeed = Array.from({ length: DUST }, () => [rnd() * 2 - 1, rnd(), rnd() * 2 - 1, rnd(), rnd()]);
    root.add(dust.pts);
    const DATA = 5000;
    const data = makePoints(DATA, pointsMaterial({ scale: 600, minPx: 1.1, hard: 0.5 }));
    const dataSeed = Array.from({ length: DATA }, () => [rnd(), rnd(), rnd(), rnd()]);
    root.add(data.pts);

    // ---------- floating logic glyphs (particles) ----------
    const glyphPts: { x: number; y: number; z: number; g: number }[] = [];
    GLYPHS.forEach((s, gi) => {
      const smp = sampleText(s, "500 64px 'JetBrains Mono'", { step: 3 });
      for (const p of smp.pts) glyphPts.push({ x: p.x / 260, y: p.y / 260, z: 0, g: gi });
    });
    const glyphP = makePoints(glyphPts.length, pointsMaterial({ scale: 380, minPx: 1.2, hard: 0.6 }));
    const glyphSeed = GLYPHS.map((_, i) => ({ a: (i / GLYPHS.length) * Math.PI * 2, r: 3.4 + (i % 3) * 0.7, y: -1.2 + (i % 4) * 0.8, tilt: (rnd() - 0.5) * 0.6 }));
    root.add(glyphP.pts);

    // ---------- the question, assembled from particles ----------
    const lines = ["CAN", "MACHINES", "THINK?"];
    const qPts: { x: number; y: number; line: number; ci: number }[] = [];
    const smps = lines.map((L) => sampleText(L, "800 230px 'Archivo'", { step: 3, letterSpacing: 14 }));
    const qs = 1.62 / smps[1].width; // MACHINES spans 2.05 world units
    const lh = smps[1].height * 1.32 * qs;
    smps.forEach((smp, li) => {
      for (const p of smp.pts) qPts.push({ x: p.x * qs, y: p.y * qs + (1 - li) * lh, line: li, ci: p.ci });
    });
    const QN = qPts.length;
    const qP = makePoints(QN, pointsMaterial({ scale: 520, minPx: 1.3, hard: 0.7 }));
    const qSeed = qPts.map(() => [rnd() * 2 - 1, rnd(), rnd() * 2 - 1, rnd()]);
    root.add(qP.pts);

    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).frustumCulled = true;
    });
    return { mats, root, core, coreLight, glow, rings, machine, spins, wheels, discs, key, rim, fill, shaftMat, dust, dustSeed, data, dataSeed, glyphP, glyphPts, glyphSeed, qP, qPts, qSeed, QN, wheelMat };
  }, [gl]);

  useUpdater((t) => {
    // v10: no overlap with Act 2 (its camera filmed these objects for 3 frames at 0:25.17)
    const on = t >= DREAM_T0 - 0.1 && t < DREAM_T1 - 0.1; // hand over inside the full white (motion-blur samples reach ±1/60 s)
    W.root.visible = on;
    if (!on) return;
    scene.background = new THREE.Color(0x000000);
    scene.fog = null;

    // ----- camera -----
    const c = CAM(t);
    camera.position.set(c[0], c[1], c[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(c[3], c[4], c[5]);
    camera.fov = c[6];
    camera.near = 0.05;
    camera.far = 120;
    LENS.focus = c[7];
    LENS.aperture = c[8];
    LENS.shutter = 0.5;
    LENS.samples = t > 22.8 ? 16 : 12;

    // ----- light build-up (the hook) -----
    const ign = smooth(range(t, 0.15, 1.1));
    const reveal = smoother(range(t, 1.2, 4.2));
    const coreI = 0.25 + ign * 1.0 + pulse(t, 1.05, 0.18) * 2.5 + reveal * 0.3;
    const early = smooth(range(t, 1.0, 2.4));
    (W.core.material as THREE.MeshBasicMaterial).color.copy(HOT).multiplyScalar(30 * coreI);
    W.coreLight.intensity = (1 + 5 * early) * (1 + coreI * 4) + smooth(range(t, 13, 16)) * 10;
    W.glow.pos.set([0, 0, 0]);
    W.glow.size[0] = 0.16 + 0.32 * coreI + 0.5 * smooth(range(t, 22.8, 24.6));
    const gc = HOT.clone().multiplyScalar(2.2 * coreI);
    W.glow.col.set([gc.r, gc.g, gc.b, 1]);
    W.glow.commit();
    W.key.intensity = 700 * reveal * (1 - 0.45 * smooth(range(t, 18, 22)));
    const envK = reveal * (1 - 0.4 * smooth(range(t, 18, 22)));
    for (const m of W.mats) m.envMapIntensity = 0.85 * envK;
    for (const d of W.discs) (d.material as THREE.MeshPhysicalMaterial).envMapIntensity = 0.32 * envK;
    W.rim.intensity = 2.2 * smooth(range(t, 2.0, 5.0));
    W.fill.intensity = 0.25 * reveal;
    W.shaftMat.uniforms.uI.value = 0.06 * reveal * (1 - 0.6 * smooth(range(t, 17, 21)));

    // ----- rings: gimbal spin, then lock into the symbol -----
    const lock = easeInOutCubic(range(t, 9.6, 12.2));
    const unlock = 0; // stays locked for the rest of the act
    W.rings.forEach((g, i) => {
      const w = [0.33, -0.27, 0.41, -0.5][i];
      const free = new THREE.Euler(Math.sin(t * w + i) * 1.2 + i * 0.6, t * w * 1.3 + i, Math.cos(t * w * 0.7) * 0.9);
      const qf = new THREE.Quaternion().setFromEuler(free);
      const ql = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, t * 0.08 * (i % 2 ? -1 : 1)));
      g.quaternion.copy(qf).slerp(ql, clamp(lock - unlock));
      const face = (g.userData as { face?: THREE.Mesh }).face;
      if (face) {
        const fm = face.material as THREE.MeshBasicMaterial;
        fm.color.copy(WARM).multiplyScalar(1.6 * smooth(range(t, 10.6, 12.6)));
      }
      // a slow breathing scale on lock so the symbol "settles"
      const s = 1 + 0.015 * Math.sin(t * 1.2 + i) * lock;
      g.scale.setScalar(s);
    });

    // ----- the machine: everything turns -----
    for (const s of W.spins) {
      const ang = s.ph + s.w * t * (1 + 0.6 * smooth(range(t, 4, 9)));
      s.obj.rotation.z = ang;
    }
    // digit wheels step like an odometer: column c, row r shows a counter that ticks at different rates
    for (const w of W.wheels) {
      const rate = 0.45 * Math.pow(0.55, w.row % 4) * (1 + w.col * 0.3);
      const v = t * rate * 3 + w.row * 1.7 + w.col * 3.1;
      const step = Math.floor(v) + smooth((v % 1 - 0.75) / 0.25);
      w.m.rotation.y = (step / 10) * Math.PI * 2;
    }
    W.wheelMat.emissiveIntensity = 0.5 * smooth(range(t, 4.8, 6.6)) * (1 - smooth(range(t, 10.5, 13)));
    W.discs.forEach((d, i) => {
      d.rotation.y = t * (0.07 + i * 0.03) * (i % 2 ? -1 : 1);
      (d.material as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.9 * smooth(range(t, 3.6 + i * 1.2, 5.5 + i * 1.2));
    });
    W.machine.visible = t < 20.5;

    // ----- dust in the key light -----
    {
      const { pos, size, col } = W.dust;
      const a = reveal * (1 - 0.7 * smooth(range(t, 17, 21)));
      for (let i = 0; i < W.dust.n; i++) {
        const s = W.dustSeed[i];
        const y = ((s[1] * 26 + t * (0.08 + s[3] * 0.1)) % 26) - 18;
        const x = s[0] * 6 + Math.sin(t * 0.3 + i) * 0.15;
        const z = s[2] * 6 + Math.cos(t * 0.27 + i * 1.3) * 0.15;
        pos[i * 3] = x;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = z;
        size[i] = 0.012 + s[4] * 0.02;
        const b = (0.3 + s[4] * 0.9) * a;
        col[i * 4] = KEYC.r * b * 0.7;
        col[i * 4 + 1] = KEYC.g * b * 0.7;
        col[i * 4 + 2] = KEYC.b * b * 0.7;
        col[i * 4 + 3] = 1;
      }
      W.dust.commit();
    }
    // ----- data particles: information climbing the shaft in helices, gathering into the core -----
    {
      const { pos, size, col } = W.data;
      const gather = smooth(range(t, 9.0, 12.2));
      const a = smooth(range(t, 3.0, 6.0)) * (1 - smooth(range(t, 19.5, 21)));
      for (let i = 0; i < W.data.n; i++) {
        const s = W.dataSeed[i];
        const speed = 0.9 + s[1] * 1.6;
        const life = (s[0] * 20 + t * speed) % 20; // 0..20 units of climb
        let y = -17 + life;
        const r0 = 0.55 + s[2] * 2.0;
        const ang = s[3] * 6.283 + life * (0.6 + s[2] * 0.4);
        let r = r0;
        // near the top they spiral into the core
        const k = smooth(range(y, -3.5, 0)) * (0.5 + 0.5 * gather);
        r = lerp(r0, 0.02, k);
        y = lerp(y, 0, k * 0.85);
        pos[i * 3] = Math.cos(ang) * r;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = Math.sin(ang) * r;
        size[i] = 0.01 + s[2] * 0.012;
        const fadeTop = 1 - smooth(range(life, 18.5, 20));
        const b = a * fadeTop * (0.35 + 0.9 * s[1]) * (y > -0.6 ? 0.4 : 1);
        col[i * 4] = 0.75 * b;
        col[i * 4 + 1] = 0.86 * b;
        col[i * 4 + 2] = 1.15 * b;
        col[i * 4 + 3] = 1;
      }
      W.data.commit();
    }
    // ----- logic glyphs orbit the symbol (A03) -----
    {
      const { pos, size, col } = W.glyphP;
      const ga = smooth(range(t, 10.4, 12.4)) * (1 - smooth(range(t, 20.2, 21.6)));
      const tmp = new THREE.Vector3();
      for (let i = 0; i < W.glyphPts.length; i++) {
        const p = W.glyphPts[i];
        const sd = W.glyphSeed[p.g];
        const a = sd.a + t * 0.11;
        const cx = Math.cos(a) * sd.r, cz = Math.sin(a) * sd.r;
        // billboard-ish: glyph faces roughly outward-to-camera
        tmp.set(p.x, p.y, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2 + sd.tilt);
        const rise = (1 - smooth(range(t, 10.4 + p.g * 0.12, 12.6 + p.g * 0.12))) * 3.0;
        pos[i * 3] = cx + tmp.x;
        pos[i * 3 + 1] = sd.y + tmp.y - rise;
        pos[i * 3 + 2] = cz + tmp.z;
        size[i] = 0.02;
        const b = ga * 1.6;
        col[i * 4] = WARM.r * b;
        col[i * 4 + 1] = WARM.g * b;
        col[i * 4 + 2] = WARM.b * b;
        col[i * 4 + 3] = 1;
      }
      W.glyphP.commit();
    }
    // ----- the question assembles, then the camera flies through it -----
    {
      const { pos, size, col } = W.qP;
      const zPlane = 3.2;
      for (let i = 0; i < W.QN; i++) {
        const p = W.qPts[i];
        const s = W.qSeed[i];
        const t0 = 18.4 + p.line * 0.55 + p.ci * 0.06 + s[3] * 0.5;
        const k = easeOutCubic(range(t, t0, t0 + 1.6));
        const sx = s[0] * 6, sy = -9 - s[1] * 6, sz = s[2] * 4 + zPlane;
        const shimmer = 0.012 * Math.sin(t * 3 + i);
        pos[i * 3] = lerp(sx, p.x, k) + shimmer;
        pos[i * 3 + 1] = lerp(sy, p.y, k);
        pos[i * 3 + 2] = lerp(sz, zPlane + (p.line - 1) * -0.45, k);
        size[i] = 0.019;
        const b = smooth(range(t, t0 - 0.2, t0 + 0.3)) * (1.0 + 1.5 * (1 - k)) * 1.6;
        const hot = p.line === 2 ? 1 : 0.85;
        col[i * 4] = 1.0 * b * hot;
        col[i * 4 + 1] = 0.95 * b * hot;
        col[i * 4 + 2] = 0.88 * b;
        col[i * 4 + 3] = 1;
      }
      W.qP.commit();
      W.qP.pts.visible = t > 18;
    }

    // ----- picture -----
    PIC.exposure = (0.95 + 0.9 * smooth(range(t, 23.6, 25.0))) * (1 - 0.3 * (smooth(range(t, 9.6, 10.2)) * (1 - smooth(range(t, 11.0, 11.6)))));
    PIC.gain = [0.99, 1.0, 1.03];
    PIC.sat = 0.8;
    PIC.contrast = 1.08;
    // the rings sweep through the key highlight on the reveal: hold the glint down so it never flashes the frame
    const glint = smooth(range(t, 9.6, 10.2)) * (1 - smooth(range(t, 11.0, 11.6)));
    PIC.bloom = (0.9 + 0.6 * pulse(t, 1.05, 0.25)) * (1 - 0.45 * glint);
    PIC.threshold = 0.55;
    PIC.vignette = 0.42;
    PIC.ca = 0.45;
    PIC.flash = 0.85 * smooth(range(t, 24.4, 25.1));
    PIC.fade = 0;
  }, 10);

  return <primitive object={W.root} />;
};
