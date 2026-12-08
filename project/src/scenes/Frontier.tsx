// ACT 06 · THE NEXT FRONTIER (155.6 – 185)
// F01  an agent's path rises from the surface of the Earth: a goal, plan steps, tools
// F02  pull back: the path is one of countless lines of light over the night Earth
// F03  the Earth recedes to a single point of light — the same point that opened the film;
//      the opening question re-forms around it
// F04  the letters come apart and re-form as a new question: WHAT WILL WE BECOME?
// END  title card, the point remains
import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { continueRender, delayRender, staticFile } from "remotion";
import { LENS, PIC, useUpdater } from "../engine/updaters";
import { canvasTex } from "../engine/geo";
import { makePoints, pointsMaterial, sampleText } from "../engine/points";
import { ACTS, clamp, easeInOutCubic, easeOutCubic, lerp, mulberry32, pulse, range, smooth, track, vo, word } from "../timeline";

export const FR = () => {
  const a = ACTS.find((x) => x.id === "frontier")!;
  const f1 = vo("F01").t || 156.2, f2 = vo("F02").t || 163, f3 = vo("F03").t || 168.4, f4 = vo("F04").t || 174;
  const w1 = word("F01", "理") || f1 + 1.6, w2 = word("F01", "规") || f1 + 3.2, w3 = word("F01", "调") || f1 + 4.6;
  const become = word("F04", "成") || f4 + 5.2;
  return { t0: a.t0, t1: a.t1, f1, f2, f3, f4, w1, w2, w3, become, end: Math.max(181.3, (vo("F04").t || 174) + (vo("F04").d || 7.1) + 0.2) };
};

const R = 10; // Earth radius
const EC = new THREE.Vector3(0, -14, 0); // Earth centre: the surface top is at y = -4
const CITIES: [number, number][] = [
  [40.7, -74], [51.5, -0.1], [35.7, 139.7], [31.2, 121.5], [39.9, 116.4], [37.6, 127], [22.3, 114.2], [1.35, 103.8], [19.1, 72.9], [28.6, 77.2],
  [55.8, 37.6], [48.9, 2.35], [52.5, 13.4], [41.0, 29.0], [30.0, 31.2], [-1.3, 36.8], [6.5, 3.4], [-26.2, 28.0], [-33.9, 151.2], [-37.8, 145],
  [34.0, -118.2], [37.8, -122.4], [47.6, -122.3], [41.9, -87.6], [43.7, -79.4], [19.4, -99.1], [-23.5, -46.6], [-34.6, -58.4], [4.7, -74.1], [25.2, 55.3],
  [24.7, 46.7], [13.8, 100.5], [-6.2, 106.8], [14.6, 121.0], [59.3, 18.1], [45.5, -73.6], [29.8, -95.4], [33.7, -84.4], [60.2, 24.9], [50.1, 14.4],
];
// orient the globe so that East Asia faces up (towards the camera that looks down at the "top" of the Earth)
const ll2v = (lat: number, lon: number, r = R) => {
  const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
  return new THREE.Vector3(r * Math.cos(la) * Math.sin(lo), r * Math.sin(la), r * Math.cos(la) * Math.cos(lo));
};

const EARTH_VS = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const EARTH_FS = /* glsl */ `
uniform sampler2D uNight; uniform vec3 uCam; uniform float uLights; uniform float uAtmo;
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main() {
  vec3 V = normalize(uCam - vW);
  float fres = pow(1.0 - max(dot(normalize(vN), V), 0.0), 3.0);
  vec3 L = texture2D(uNight, vUv).rgb;
  L = pow(L, vec3(1.6)) * vec3(1.15, 0.95, 0.72) * 5.0 * uLights;
  vec3 ocean = vec3(0.004, 0.008, 0.018);
  vec3 col = ocean + L + vec3(0.2, 0.42, 1.0) * fres * 0.35 * uAtmo;
  gl_FragColor = vec4(col, 1.0);
}`;

const ARC_FS = /* glsl */ `
uniform vec3 uCol; uniform float uW; uniform float uTime; uniform float uDraw; uniform float uSeed;
varying vec2 vUv;
void main() {
  if (vUv.x > uDraw) discard;
  float head = smoothstep(uDraw - 0.15, uDraw, vUv.x) * step(uDraw, 0.999);
  float flow = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(vUv.x * 30.0 - uTime * 4.0 + uSeed * 10.0), 8.0);
  float a = uW * (flow + head * 2.0);
  gl_FragColor = vec4(uCol * a, a);
}`;
const ARC_VS = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

function arcMesh(curve: THREE.Curve<THREE.Vector3>, col: string, radius: number, seed: number) {
  const mat = new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color(col) }, uW: { value: 0 }, uTime: { value: 0 }, uDraw: { value: 0 }, uSeed: { value: seed } }, vertexShader: ARC_VS, fragmentShader: ARC_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, radius, 6, false), mat);
  return { m, mat };
}

export const Frontier = () => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const scene = useThree((s) => s.scene);
  const advance = useThree((s) => s.advance);

  const W = useMemo(() => {
    const root = new THREE.Group();
    const rnd = mulberry32(61);
    // ---------------- Earth ----------------
    const handle = delayRender("earth texture");
    const tex = new THREE.TextureLoader().load(staticFile("tex/earth_night_4k.jpg"), () => {
      // the canvas only re-renders on frame changes while rendering: redraw now so this frame has the texture
      advance(performance.now());
      continueRender(handle);
    }, undefined, () => continueRender(handle));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const earthMat = new THREE.ShaderMaterial({ uniforms: { uNight: { value: tex }, uCam: { value: new THREE.Vector3() }, uLights: { value: 0 }, uAtmo: { value: 0 } }, vertexShader: EARTH_VS, fragmentShader: EARTH_FS });
    const earth = new THREE.Group();
    earth.position.copy(EC);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 120), earthMat);
    earth.add(globe);
    // rotate so that (lat 30, lon 115) points to +Y (towards the agent path)
    const up = ll2v(30, 115).normalize();
    earth.quaternion.setFromUnitVectors(up, new THREE.Vector3(0, 1, 0));
    root.add(earth);
    // halo
    const halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 96, 64), new THREE.ShaderMaterial({
      uniforms: { uCam: { value: new THREE.Vector3() }, uA: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform vec3 uCam; uniform float uA; varying vec3 vN; varying vec3 vW; void main(){ vec3 V = normalize(uCam - vW); float f = pow(1.0 - abs(dot(normalize(vN), V)), 6.0); vec3 c = vec3(0.3,0.55,1.0) * f * 0.8 * uA; gl_FragColor = vec4(c, f * uA); }`,
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    }));
    earth.add(halo);
    // city arcs (great-circle-ish, lifted)
    const arcs: { m: THREE.Mesh; mat: THREE.ShaderMaterial; d: number }[] = [];
    for (let i = 0; i < 70; i++) {
      const a = CITIES[Math.floor(rnd() * CITIES.length)], b = CITIES[Math.floor(rnd() * CITIES.length)];
      if (a === b) continue;
      const va = ll2v(a[0], a[1], R * 1.002), vb = ll2v(b[0], b[1], R * 1.002);
      const mid = va.clone().add(vb).normalize().multiplyScalar(R * (1.05 + va.distanceTo(vb) / R * 0.18));
      const curve = new THREE.QuadraticBezierCurve3(va, mid, vb);
      const A = arcMesh(curve, rnd() < 0.2 ? "#ffd08a" : "#9cc6ff", 0.012, rnd());
      earth.add(A.m);
      arcs.push({ m: A.m, mat: A.mat, d: rnd() });
    }

    // ---------------- the agent path, rising from the surface ----------------
    const steps = [
      new THREE.Vector3(0, -3.95, 0),
      new THREE.Vector3(0.5, -2.75, 0.2),
      new THREE.Vector3(-0.45, -1.55, -0.1),
      new THREE.Vector3(0.4, -0.35, 0.15),
      new THREE.Vector3(-0.2, 0.8, 0),
      new THREE.Vector3(0, 1.85, 0),
    ];
    const pathCurve = new THREE.CatmullRomCurve3(steps, false, "catmullrom", 0.4);
    const path = arcMesh(pathCurve, "#ffcf7a", 0.018, 0.3);
    root.add(path.m);
    // goal ring
    const goal = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.012, 12, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd99a").multiplyScalar(3), transparent: true, opacity: 0 }));
    goal.position.copy(steps[5]);
    root.add(goal);
    const goal2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.006, 12, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd99a").multiplyScalar(2), transparent: true, opacity: 0 }));
    goal2.position.copy(steps[5]);
    root.add(goal2);
    // step nodes
    const nodes = makePoints(6, pointsMaterial({ scale: 900, minPx: 1, hard: 0.5 }));
    root.add(nodes.pts);
    // tool icons orbiting the middle steps (line art)
    const icon = (kind: number) =>
      canvasTex(256, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.strokeStyle = "#fff";
        c.fillStyle = "#fff";
        c.lineWidth = 9;
        c.lineCap = "round";
        if (kind === 0) {
          c.beginPath(); c.arc(110, 110, 56, 0, Math.PI * 2); c.stroke();
          c.beginPath(); c.moveTo(152, 152); c.lineTo(206, 206); c.stroke();
        } else if (kind === 1) {
          c.font = "700 150px 'JetBrains Mono'"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("{}", w / 2, h / 2 + 8);
        } else if (kind === 2) {
          c.strokeRect(30, 50, 196, 156); c.beginPath(); c.moveTo(30, 90); c.lineTo(226, 90); c.stroke();
          for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(54 + k * 24, 70, 6, 0, Math.PI * 2); c.fill(); }
        } else {
          c.font = "700 120px 'JetBrains Mono'"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(">_", w / 2, h / 2 + 6);
        }
      });
    const tools = [0, 1, 2, 3].map((k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ color: new THREE.Color("#cfe0ff").multiplyScalar(1.6), alphaMap: icon(k), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      root.add(m);
      return m;
    });
    // many other agent paths (the web), rising from the globe in the pull-back
    const others: { m: THREE.Mesh; mat: THREE.ShaderMaterial; d: number }[] = [];
    for (let i = 0; i < 46; i++) {
      const c0 = CITIES[i % CITIES.length];
      const base = ll2v(c0[0] + (rnd() - 0.5) * 4, c0[1] + (rnd() - 0.5) * 4, R);
      const n = base.clone().normalize();
      const side = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize();
      const pts = [0, 1, 2, 3].map((k) => base.clone().addScaledVector(n, 0.3 + k * (0.9 + rnd() * 0.6)).addScaledVector(side, (k % 2 ? 1 : -1) * 0.25 * rnd()));
      const A = arcMesh(new THREE.CatmullRomCurve3(pts), "#ffd08a", 0.01, rnd());
      earth.add(A.m);
      others.push({ m: A.m, mat: A.mat, d: rnd() });
    }

    // ---------------- final question (particles), far out in space ----------------
    const QZ = 2600; // the camera ends near z = QZ + 12 looking back at the Earth
    const lineSet = (lines: string[], font: string, width: number) => {
      const smps = lines.map((L) => sampleText(L, font, { step: 3, letterSpacing: 12 }));
      const wMax = Math.max(...smps.map((s) => s.width));
      const sc = width / wMax;
      const lh = smps[0].height * 1.4 * sc;
      const out: { x: number; y: number }[] = [];
      smps.forEach((s, li) => s.pts.forEach((p) => out.push({ x: p.x * sc, y: p.y * sc + ((lines.length - 1) / 2 - li) * lh })));
      return out;
    };
    const A = lineSet(["CAN", "MACHINES", "THINK?"], "800 230px 'Archivo'", 2.6);
    const B = lineSet(["WHAT WILL", "WE", "BECOME?"], "800 230px 'Archivo'", 2.6);
    const N = Math.max(A.length, B.length);
    const qa: number[] = [], qb: number[] = [], qr: number[] = [];
    for (let i = 0; i < N; i++) {
      const a = A[i % A.length], b = B[Math.floor(rnd() * B.length)];
      qa.push(a.x, a.y);
      qb.push(b.x, b.y);
      qr.push(rnd(), rnd(), rnd());
    }
    const qP = makePoints(N, pointsMaterial({ scale: 520, minPx: 1.3, hard: 0.7 }));
    root.add(qP.pts);
    const point = makePoints(1, pointsMaterial({ scale: 900, minPx: 1, hard: 0.0 }));
    root.add(point.pts);
    // a faint deep starfield (parallax during the retreat), far beyond everything
    const SN = 6000;
    const stars = makePoints(SN, pointsMaterial({ scale: 900, minPx: 1.0, hard: 0.6 }));
    for (let i = 0; i < SN; i++) {
      const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, rr = 300 + rnd() * 2600;
      const s = Math.sqrt(1 - u * u);
      stars.pos.set([EC.x + rr * s * Math.cos(th), EC.y + rr * u, EC.z + rr * s * Math.sin(th) + rnd() * 2600], i * 3);
      stars.size[i] = 0.8 + rnd() * 2.2;
      const b = 0.08 + Math.pow(rnd(), 4) * 0.9;
      stars.col.set([b * 0.9, b * 0.95, b, 1], i * 4);
    }
    stars.commit();
    root.add(stars.pts);

    return { root, earth, earthMat, halo, arcs, path, goal, goal2, nodes, steps, pathCurve, tools, others, qP, qa, qb, qr, N, QZ, point, stars };
  }, []);

  useUpdater((t) => {
    const c = FR();
    const on = t >= c.t0 - 0.05 && t < c.t1 + 0.05;
    W.root.visible = on;
    if (!on) return;
    scene.background = new THREE.Color(0x000000);

    // ---------------- agent path ----------------
    const agentOn = smooth(range(t, c.t0, c.t0 + 1)) * (1 - smooth(range(t, c.f3 - 0.5, c.f3 + 1.5)));
    const draw = easeInOutCubic(range(t, c.w1 - 0.6, c.w3 + 1.6));
    W.path.mat.uniforms.uDraw.value = draw;
    W.path.mat.uniforms.uW.value = 1.6 * agentOn;
    W.path.mat.uniforms.uTime.value = t;
    const gk = smooth(range(t, c.w1 - 0.3, c.w1 + 0.6)) * agentOn;
    (W.goal.material as THREE.MeshBasicMaterial).opacity = gk;
    (W.goal2.material as THREE.MeshBasicMaterial).opacity = gk * (0.5 + 0.5 * Math.sin(t * 2));
    W.goal.rotation.set(Math.PI / 2 + Math.sin(t * 0.5) * 0.3, t * 0.4, 0);
    W.goal2.rotation.set(Math.PI / 2 - 0.3, -t * 0.3, 0.2);
    W.goal2.scale.setScalar(1 + 0.15 * Math.sin(t * 1.5));
    {
      const { pos, size, col } = W.nodes;
      W.steps.forEach((p, i) => {
        const u = i / (W.steps.length - 1);
        const k = smooth(range(draw, u - 0.04, u + 0.02)) * agentOn;
        pos.set([p.x, p.y, p.z], i * 3);
        size[i] = 0.12 + 0.1 * pulse(draw, u, 0.03);
        col.set([1.6 * k, 1.3 * k, 0.8 * k, 1], i * 4);
      });
      W.nodes.commit();
    }
    W.tools.forEach((m, k) => {
      const center = W.steps[2 + (k % 2)];
      const a = t * 0.8 + k * Math.PI * 0.5;
      m.position.set(center.x + Math.cos(a) * 0.95, center.y + Math.sin(a * 0.7) * 0.25, center.z + Math.sin(a) * 0.95);
      m.lookAt(camera.position);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * smooth(range(t, c.w3 - 0.2, c.w3 + 0.6)) * agentOn;
    });

    // ---------------- Earth ----------------
    const eOn = smooth(range(t, c.t0 - 0.1, c.t0 + 0.5));
    W.earthMat.uniforms.uLights.value = eOn;
    W.earthMat.uniforms.uAtmo.value = eOn;
    W.earthMat.uniforms.uCam.value.copy(camera.position);
    (W.halo.material as THREE.ShaderMaterial).uniforms.uCam.value.copy(camera.position);
    (W.halo.material as THREE.ShaderMaterial).uniforms.uA.value = eOn;
    W.earth.rotation.y = 0; // orientation fixed by the quaternion; slow spin below
    W.earth.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), 0);
    const web = smooth(range(t, c.f2 - 0.6, c.f2 + 2.5));
    W.arcs.forEach((A, i) => {
      A.mat.uniforms.uDraw.value = easeOutCubic(range(t, c.f2 - 0.8 + A.d * 2.5, c.f2 + 0.8 + A.d * 2.5));
      A.mat.uniforms.uW.value = 0.9 * web;
      A.mat.uniforms.uTime.value = t;
    });
    W.others.forEach((A) => {
      A.mat.uniforms.uDraw.value = easeOutCubic(range(t, c.f2 - 0.4 + A.d * 2.0, c.f2 + 1.2 + A.d * 2.0));
      A.mat.uniforms.uW.value = 1.1 * web;
      A.mat.uniforms.uTime.value = t;
    });
    W.earth.visible = t < c.f4;

    // ---------------- camera ----------------
    // agent close-up -> orbit pull-back -> exponential retreat to a point -> the final question
    const far = range(t, c.f3 - 1.2, c.f3 + 1.6);
    let cp: THREE.Vector3, ct: THREE.Vector3, fov = 40, focus = 8, ap = 0.04;
    if (t < c.f2 - 0.8) {
      const k = track([
        [c.t0, 0.2, -4.4, 6.6, 0, -2.6, 0],
        [c.w2, -0.6, -1.6, 7.6, 0, -1.0, 0],
        [c.f2 - 0.8, 0.4, 0.0, 9.2, 0, 0.1, 0],
      ])(t);
      cp = new THREE.Vector3(k[0], k[1], k[2]);
      ct = new THREE.Vector3(k[3], k[4], k[5]);
      focus = cp.distanceTo(ct);
      ap = 0.05;
    } else if (far <= 0) {
      // v10: starts exactly where the close-up track ends (it started 0.4 lower / 0.4 closer, target 0.5 lower
      // -> one-frame jump at 2:42.2)
      const k = easeInOutCubic(range(t, c.f2 - 0.8, c.f3 - 1.2));
      cp = new THREE.Vector3(lerp(0.4, 6, k), lerp(0.0, 14, k), lerp(9.2, 34, k));
      ct = new THREE.Vector3(0, lerp(0.1, -12, k), 0);
      focus = cp.distanceTo(ct);
      ap = 0.08;
    } else {
      // retreat: distance grows exponentially, the Earth shrinks to a point; the camera turns to face it on the z axis
      // v10: continuous with the pull-back. The old retreat started from EC + 34·dir (≈15 units below where the
      // pull-back ended) and looked at the Earth centre instead of (0,-12,0) -> the 2:46.6 double-Earth jump.
      const k = easeInOutCubic(far);
      const v0 = new THREE.Vector3(6, 14, 34).sub(EC);
      const L0 = v0.length();
      const d = L0 * Math.pow(W.QZ / L0, k);
      const dir = v0.normalize().lerp(new THREE.Vector3(0, 0, 1), k).normalize();
      cp = EC.clone().addScaledVector(dir, d);
      ct = new THREE.Vector3(0, -12, 0).lerp(EC, smooth(range(far, 0, 0.35)));
      focus = cp.distanceTo(ct);
      ap = 0.0;
      fov = 40;
    }
    // final question stage: camera sits at EC + (0,0,QZ+12), the question floats 12 units in front
    camera.position.copy(cp);
    camera.up.set(0, 1, 0);
    camera.lookAt(ct);
    camera.fov = fov;
    camera.near = 0.05;
    camera.far = 6000;
    // v10: camera-dependent uniforms and the billboards are set after the camera moves (they used to read the
    // previous sample's camera)
    W.earthMat.uniforms.uCam.value.copy(camera.position);
    (W.halo.material as THREE.ShaderMaterial).uniforms.uCam.value.copy(camera.position);
    W.tools.forEach((m) => m.lookAt(camera.position));
    LENS.focus = focus;
    LENS.aperture = ap;
    LENS.shutter = 0.5;
    LENS.samples = 10;

    // ---------------- the point and the question ----------------
    const stage = EC.clone().add(new THREE.Vector3(0, 0, W.QZ - 8));
    {
      const pk = smooth(range(t, c.f3 + 1.0, c.f3 + 3.0));
      const p = W.point;
      p.pos.set([EC.x, EC.y, EC.z]);
      p.size[0] = 3.0 + 6 * pulse(t, c.end + 1.2, 0.6);
      const b = pk * (1.6 + 1.2 * pulse(t, c.f3 + 3.0, 0.5));
      p.col.set([1.0 * b, 0.96 * b, 0.88 * b, 1]);
      p.commit();
    }
    {
      const { pos, size, col } = W.qP;
      const form = c.f3 + 1.9; // "机器，能思考吗？"
      const morph = easeInOutCubic(range(t, c.become - 2.4, c.become - 0.2));
      const outK = smooth(range(t, c.end + 0.2, c.end + 1.0));
      for (let i = 0; i < W.N; i++) {
        const r = W.qr.slice(i * 3, i * 3 + 3);
        const k = easeOutCubic(range(t, form + r[0] * 1.2, form + 1.4 + r[0] * 1.2));
        const ax = W.qa[i * 2], ay = W.qa[i * 2 + 1], bx = W.qb[i * 2], by = W.qb[i * 2 + 1];
        // deconstruct: scatter outward mid-morph, then gather into the new words
        const sc = Math.sin(morph * Math.PI);
        let x = lerp(ax, bx, morph) + (r[1] - 0.5) * 0.7 * sc;
        let y = lerp(ay, by, morph) + (r[2] - 0.5) * 0.7 * sc;
        let z = (r[0] - 0.5) * 2.4 * sc;
        // arrive from the depth (from the point)
        x = lerp(0, x, k);
        y = lerp(-0.2, y, k);
        z = lerp(-60, z, k);
        // v10: the held question keeps living (breathing + slow push toward the lens) instead of freezing for ~1 s
        const hold = Math.max(0, t - (c.become - 0.2));
        x += Math.sin(t * 0.7 + r[1] * 23) * 0.006;
        y += Math.cos(t * 0.6 + r[2] * 19) * 0.006;
        z += hold * 0.16;
        // v10: leave as a directional drift outward and upward (was a uniform random scatter that read as noise)
        const o = Math.pow(outK, 1.4);
        const rad = Math.hypot(x, y) + 1e-3;
        x += (x / rad) * (1.2 + 2.2 * r[1]) * o + (r[1] - 0.5) * 0.8 * o;
        y += (y / rad) * (1.2 + 2.2 * r[2]) * o + 1.6 * o;
        pos[i * 3] = stage.x + x;
        pos[i * 3 + 1] = stage.y + y;
        pos[i * 3 + 2] = stage.z + z;
        size[i] = 0.02;
        const b = smooth(range(t, form - 0.1, form + 0.6)) * (1.5 + 0.4 * sc) * Math.pow(1 - outK, 1.6);
        const gold = morph;
        col[i * 4] = lerp(0.95, 1.0, gold) * b * 1.6;
        col[i * 4 + 1] = lerp(0.97, 0.82, gold) * b * 1.6;
        col[i * 4 + 2] = lerp(1.05, 0.52, gold) * b * 1.6;
        col[i * 4 + 3] = 1;
      }
      W.qP.commit();
      W.qP.pts.visible = t > form - 0.2;
    }

    // ---------------- picture ----------------
    PIC.exposure = 1.0;
    PIC.gain = [1.02, 1.0, 0.97];
    PIC.sat = 0.9;
    PIC.contrast = 1.06;
    PIC.bloom = 1.0;
    PIC.threshold = 0.58;
    PIC.vignette = 0.5;
    PIC.ca = 0.35 * (1 - 0.8 * smooth(range(t, c.end - 0.5, c.end + 0.5)));
    PIC.flash = 0;
    PIC.fade = smooth(range(t, c.t1 - 1.2, c.t1 - 0.1)) * 0.92;
    (W.stars.pts.material as THREE.ShaderMaterial).uniforms.uOpacity.value = smooth(range(t, c.f2, c.f3)) * (1 - smooth(range(t, c.end + 0.4, c.t1)));
  }, 10);

  return <primitive object={W.root} />;
};

export const _f = [clamp, track];
