// Archival prints: real photographs / paper figures shown as physical cards floating in front of the lens
// for a few seconds at the narration beats they document. Each card sits on the active shot's focus plane
// (so the accumulation DOF keeps it sharp and the scene behind stays soft), enters from slightly deeper
// with a settling tilt, drifts, and fades. Cards are baked by scripts/make_archive_cards.py (sources and
// licences: docs/05 and docs/08).
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { continueRender, delayRender, staticFile } from "remotion";
import { LENS, useUpdater } from "../engine/updaters";
import { clamp, easeOutCubic, range, smooth } from "../timeline";

type Item = {
  id: string;
  kind: "photo" | "page"; // photo: dropped in like a print (with a turn); page: slides up like a sheet (no turn)
  aspect: number; // card width / height (printed by make_archive_cards.py)
  w: number; // on-screen card width in px of the 1080-wide frame (type in the card is sized for this)
  t0: number; // starts entering (fully in at t0 + 0.7)
  t1: number; // gone
  x: number; // card centre, fraction of frame width from the centre (+ right)
  y: number; // card centre, fraction of frame height from the centre (+ up)
  rz: number; // resting roll (radians)
  ry: number; // resting yaw (radians)
  gain: number; // brightness of the paper (scene exposures differ)
  tint: [number, number, number];
};

// v11 (from the v10 review): cards keep clear of the title band (y < 540 px: year, English and Chinese lines), the caption band (y > 1280 px)
// and the platform's right-hand button rail (x > 960 px); they sit on the side opposite the shot's subject;
// they enter on the spoken word; type is >= 30 px on screen. Times follow the v8 narration (src/vo.json).
export const ARCHIVE: Item[] = [
  // B01 图灵 at 28.0 — left, so the typed "Can machines think?" on the right stays readable
  { id: "turing", kind: "photo", aspect: 0.6918, w: 400, t0: 28.0, t1: 32.0, x: -0.226, y: 0.052, rz: 0.04, ry: 0.16, gain: 0.62, tint: [1.0, 0.97, 0.9] },
  // C04 专家系统 at 78.5 — upper left, out before the rule tower has grown up to it (placeholder image, to be replaced)
  { id: "vax", kind: "photo", aspect: 0.8956, w: 350, t0: 78.4, t1: 80.5, x: -0.245, y: 0.118, rz: 0.035, ry: 0.16, gain: 0.55, tint: [1.0, 0.93, 0.82] },
  // D01 仍有人坚持 at 92.5 — right of the lone lit neuron
  { id: "mark1", kind: "page", aspect: 0.7403, w: 400, t0: 92.4, t1: 96.6, x: 0.185, y: 0.052, rz: -0.03, ry: -0.16, gain: 0.55, tint: [0.92, 0.96, 1.0] },
  // D03 海量数据 at 107.4 … 图形处理器 at 109.1; gone before the dive
  { id: "alexnet", kind: "page", aspect: 1.7207, w: 820, t0: 107.3, t1: 110.0, x: 0.0, y: 0.042, rz: 0.012, ry: 0.06, gain: 0.6, tint: [0.95, 0.98, 1.0] },
  // E01 Transformer at 127.0 — centred; the glass tokens step back while it is up (Transformation.tsx) and
  // come forward again for 注意力 at 129.1
  { id: "transformer", kind: "page", aspect: 0.6392, w: 430, t0: 126.9, t1: 129.5, x: 0.0, y: 0.042, rz: -0.02, ry: -0.08, gain: 0.58, tint: [0.97, 0.95, 1.0] },
];

/** 0..1 presence of a card at time t (scenes use it to step back while a card is up). */
export function cardOn(id: string, t: number) {
  const it = ARCHIVE.find((a) => a.id === id);
  if (!it) return 0;
  return smooth(range(t, it.t0, it.t0 + 0.6)) * (1 - smooth(range(t, it.t1 - 0.7, it.t1)));
}

const vert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const frag = /* glsl */ `
uniform sampler2D map; uniform float uOpacity; uniform float uGain; uniform vec3 uTint;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(map, vUv);
  // a soft key light from the upper left across the card
  float light = 0.82 + 0.18 * (1.0 - clamp(length(vUv - vec2(0.3, 0.75)) * 0.9, 0.0, 1.0));
  vec3 col = c.rgb * uTint * uGain * light;
  gl_FragColor = vec4(col, c.a * uOpacity);
}`;

const Card: React.FC<{ item: Item }> = ({ item }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const advance = useThree((s) => s.advance);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { map: { value: null }, uOpacity: { value: 0 }, uGain: { value: item.gain }, uTint: { value: new THREE.Vector3(...item.tint) } },
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    [item],
  );
  const mesh = useMemo(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(item.aspect, 1), mat);
    m.renderOrder = 50;
    m.frustumCulled = false;
    m.visible = false;
    return m;
  }, [item, mat]);

  useEffect(() => {
    const handle = delayRender(`archive ${item.id}`);
    new THREE.TextureLoader().load(
      staticFile(`archive/card_${item.id}.png`),
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        mat.uniforms.map.value = tex;
        advance(performance.now());
        continueRender(handle);
      },
      undefined,
      () => continueRender(handle),
    );
  }, [item, mat, advance]);

  const fwd = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(), []);

  // order 20: after every scene's camera updater (order 10), before the lens offset of the accumulation pass
  useUpdater((t) => {
    const on = t > item.t0 - 0.05 && t < item.t1 + 0.05;
    mesh.visible = on;
    if (!on) return;
    const kin = easeOutCubic(clamp((t - item.t0) / 0.9, 0, 1));
    const fade = cardOn(item.id, t);
    const life = range(t, item.t0, item.t1);
    const photo = item.kind === "photo";
    const dist = Math.max(0.5, LENS.focus);
    // photo: drops in from above and deeper with a turn; page: slides up from below, nearly flat
    const d = dist * (1 + (photo ? 0.14 : 0.06) * (1 - kin) - 0.035 * life);
    const vh = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const vw = vh * camera.aspect;
    camera.getWorldDirection(fwd);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    mesh.position.copy(camera.position).addScaledVector(fwd, d)
      .addScaledVector(right, item.x * vw + 0.01 * vw * life * Math.sign(item.x || 1))
      .addScaledVector(up, item.y * vh + (1 - kin) * (photo ? 0.035 : -0.05) * vh);
    e.set((photo ? 0.05 : -0.08) * (1 - kin), item.ry * (0.6 + 0.4 * kin) + 0.04 * life, item.rz + (photo ? 0.1 : 0.0) * (1 - kin) - 0.012 * life);
    q.setFromEuler(e);
    mesh.quaternion.copy(camera.quaternion).multiply(q);
    const s = ((item.w / 1080) * vw) / item.aspect;
    mesh.scale.set(s, s, s);
    mat.uniforms.uOpacity.value = fade;
  }, 20);

  return <primitive object={mesh} />;
};

export const Archive: React.FC = () => (
  <>
    {ARCHIVE.map((it) => (
      <Card key={it.id} item={it} />
    ))}
  </>
);
