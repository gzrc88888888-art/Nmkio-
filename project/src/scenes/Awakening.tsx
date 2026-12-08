// ACT 04 · THE AWAKENING
// One neuron sparks in the dark and grows dendrites (D01). It multiplies into a small network:
// signals run forward, the error runs back (D02, 1986 backpropagation). The branches flatten into
// right-angled circuit traces on a GPU die while images stream in (D03, 2012). The camera drops
// through the die into a deep network and falls with the activation wave (D04), then pulls out to
// reveal the whole structure (D05, THE AGE OF DEEP LEARNING).
import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { LENS, PIC, useUpdater } from "../engine/updaters";
import { buildDendrite } from "../engine/dendrite";
import { buildNet } from "../engine/neural";
import { buildChip } from "../engine/chip";
import { canvasTex } from "../engine/geo";
import { makePoints, pointsMaterial } from "../engine/points";
import { ACTS, clamp, easeInOutCubic, easeInCubic, easeOutCubic, lerp, mulberry32, pulse, range, smooth, smoother, track, vo } from "../timeline";

const A = () => ACTS.find((a) => a.id === "awakening")!;
// cue times (absolute seconds), derived from the narration
export const AW = () => {
  const a = A();
  const d1 = vo("D01").t || a.t0 + 1.2;
  const d2 = vo("D02").t || a.t0 + 7.5;
  const d3 = vo("D03").t || a.t0 + 15;
  const d4 = vo("D04").t || a.t0 + 20;
  const d5 = vo("D05").t || a.t0 + 29;
  return { t0: a.t0, t1: a.t1, d1, d2, d3, d4, d5 };
};

const TILE_LABELS = ["MITE", "CONTAINER SHIP", "MOTOR SCOOTER", "LEOPARD", "MUSHROOM", "CHERRY", "GRILLE", "MADAGASCAR CAT"];

export const Awakening = () => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const scene = useThree((s) => s.scene);

  const W = useMemo(() => {
    const root = new THREE.Group();
    // ---- neuron cluster: the first neuron + four more for the network shot ----
    const neurons = [0, 1, 2, 3, 4].map((i) => {
      const d = buildDendrite({ seed: 21 + i * 7, primaries: i === 0 ? 8 : 6, depth: 3, len: i === 0 ? 2.4 : 1.9, plane: -4, grid: 0.25 });
      root.add(d.lines);
      return d;
    });
    const offs = [
      [0, 0, 0],
      [-3.4, -2.2, -1.5],
      [3.1, -2.6, -1.0],
      [-1.6, -5.2, 0.8],
      [2.0, -5.6, 1.2],
    ];
    neurons.forEach((d, i) => d.lines.position.set(offs[i][0], offs[i][1], offs[i][2]));
    // soma glows
    const somaP = makePoints(5, pointsMaterial({ scale: 900, minPx: 1, hard: 0.2 }));
    root.add(somaP.pts);

    // ---- chip ----
    const chip = buildChip({ size: 80, seed: 5 });
    chip.group.position.y = -4.0;
    root.add(chip.group);

    // ---- image tiles streaming into the die ----
    const rnd = mulberry32(4);
    const tileTex = TILE_LABELS.map((lab, i) =>
      canvasTex(256, 320, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, w, h);
        const hue = (i * 47) % 360;
        g.addColorStop(0, `hsl(${hue},35%,${22 + (i % 3) * 6}%)`);
        g.addColorStop(1, `hsl(${(hue + 40) % 360},30%,${10 + (i % 2) * 5}%)`);
        c.fillStyle = g;
        c.fillRect(0, 0, w, h - 64);
        // soft "subject" blobs
        for (let k = 0; k < 5; k++) {
          const rg = c.createRadialGradient(40 + rnd() * 170, 40 + rnd() * 170, 2, 128, 128, 60 + rnd() * 60);
          rg.addColorStop(0, `hsla(${(hue + 180 + k * 20) % 360},40%,${50 + rnd() * 25}%,0.55)`);
          rg.addColorStop(1, "rgba(0,0,0,0)");
          c.fillStyle = rg;
          c.fillRect(0, 0, w, h - 64);
        }
        c.fillStyle = "#05070b";
        c.fillRect(0, h - 64, w, 64);
        c.fillStyle = "#cfe0ff";
        c.font = "500 22px 'JetBrains Mono'";
        c.fillText(lab, 14, h - 26);
        c.strokeStyle = "rgba(200,220,255,0.6)";
        c.lineWidth = 2;
        c.strokeRect(1, 1, w - 2, h - 2);
      }, { srgb: true }),
    );
    const tiles: { m: THREE.Mesh; seed: number[] }[] = [];
    for (let i = 0; i < 90; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: tileTex[i % tileTex.length], transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.525), mat);
      root.add(m);
      tiles.push({ m, seed: [rnd(), rnd(), rnd(), rnd()] });
    }

    // ---- deep network below the die (AlexNet-like: 5 conv grids + 3 dense clouds) ----
    const net = buildNet(
      [
        { y: -8, kind: "grid", n: 56 * 56, size: 15, jitter: 0.04 },
        { y: -12, kind: "grid", n: 44 * 44, size: 13 },
        { y: -16, kind: "grid", n: 34 * 34, size: 11 },
        { y: -20, kind: "grid", n: 28 * 28, size: 9.5 },
        { y: -24, kind: "grid", n: 22 * 22, size: 8 },
        { y: -28.5, kind: "cloud", n: 1600, size: 7.5, jitter: 0.8 },
        { y: -33, kind: "cloud", n: 1200, size: 6, jitter: 0.8 },
        { y: -37, kind: "cloud", n: 260, size: 3.2, jitter: 0.4 },
      ],
      { fan: 2, seed: 9, radius: 1.4 },
    );
    root.add(net.group);

    // signal particles travelling down along the wave
    const SIG = 6000;
    const sig = makePoints(SIG, pointsMaterial({ scale: 600, minPx: 1.2, hard: 0.5 }));
    const sigSeed = Array.from({ length: SIG }, () => [rnd(), rnd(), rnd(), rnd()]);
    root.add(sig.pts);

    return { root, neurons, offs, somaP, chip, tiles, net, sig, sigSeed };
  }, []);

  useUpdater((t) => {
    const c = AW();
    // v10: hand over to Act 5 without overlap (a layer frame of this net showed in Act 5's first frames)
    const on = t >= c.t0 - 0.05 && t < c.t1 - 0.05;
    W.root.visible = on;
    if (!on) return;
    scene.background = new THREE.Color(0x000000);
    scene.fog = null;
    const u = t - c.t0;

    // ---------------- camera ----------------
    // [t, px,py,pz, tx,ty,tz, fov, focus, aperture]
    const k = c;
    const cam = track([
      [k.t0, 0.4, 0.3, 4.2, 0, 0, 0, 40, 4.2, 0.06],
      [k.d1 + 3.0, -1.6, 0.6, 3.4, 0, -0.2, 0, 42, 3.4, 0.07],
      [k.d2 + 0.5, -0.8, -1.2, 9.5, 0, -2.6, 0, 42, 9.6, 0.08],
      [k.d2 + 5.5, 1.8, -0.6, 10.5, 0, -3.0, 0, 40, 10.5, 0.08],
      [k.d3 + 0.2, 2.4, 2.4, 9.0, 0, -3.6, -0.5, 42, 9.5, 0.06],
      [k.d3 + 3.2, 0.6, -1.2, 4.2, 0, -4.0, -4.0, 50, 4.0, 0.03],
      [k.d4 - 0.6, 0.0, -3.6, 0.6, 0, -5.4, -0.8, 64, 2.0, 0.02],
      // the fall: looking down, the wave falls with us
      [k.d4 + 1.0, 0.05, -9.6, -1.6, 0.0, -16, 2.6, 66, 4.0, 0.03],
      [k.d4 + 4.5, 0.1, -18.0, -1.2, 0.1, -25, 3.0, 68, 4.0, 0.03],
      [k.d4 + 7.4, 0.2, -28.0, -0.8, 0.2, -35, 3.2, 68, 4.5, 0.03],
      // pull out to reveal the whole structure
      [k.d5 - 0.2, 9.5, -14.0, 15.5, 0, -24, 0, 46, 19, 0.12],
      [k.t1, 13.0, -6.5, 24.0, 0, -23.5, 0, 42, 30, 0.15],
    ])(t);
    camera.position.set(cam[0], cam[1], cam[2]);
    // during the vertical fall, keep a stable "up" that rotates slowly (corkscrew)
    const fall = range(t, k.d4 - 0.4, k.d5 - 0.3);
    const spin = (t - k.d4) * 0.25;
    if (fall > 0 && fall < 1) camera.up.set(Math.sin(spin), 0, -Math.cos(spin)).normalize();
    else camera.up.set(0, 1, 0);
    camera.lookAt(cam[3], cam[4], cam[5]);
    camera.fov = cam[6];
    camera.near = 0.02;
    camera.far = 200;
    LENS.focus = cam[7];
    LENS.aperture = cam[8];
    LENS.shutter = fall > 0 && fall < 1 ? 0.65 : 0.5;
    LENS.samples = fall > 0 && fall < 1 ? 14 : 12;

    // ---------------- neurons ----------------
    const morph = easeInOutCubic(range(t, k.d3 - 0.2, k.d3 + 2.6));
    W.neurons.forEach((d, i) => {
      const U = d.uniforms;
      const born = i === 0 ? k.t0 + 0.5 : k.d2 + 0.2 + i * 0.35;
      U.uGrow.value = i === 0 ? lerp(0, d.maxS + 0.3, easeOutCubic(range(t, born, k.d1 + 4.5))) : lerp(0, d.maxS + 0.3, easeOutCubic(range(t, born, born + 3.0)));
      U.uTime.value = t;
      U.uMorph.value = morph;
      // forward pulses (blue-white) then error flowing back (gold)
      const fp = range(t, k.d2 + 1.2, k.d2 + 3.2);
      const bp = range(t, k.d2 + 3.6, k.d2 + 5.8);
      U.uFwd.value = fp > 0 && fp < 1 ? lerp(0, d.maxS, fp) : -10;
      U.uBack.value = bp > 0 && bp < 1 ? lerp(d.maxS, 0, bp) : -10;
      U.uBackAmt.value = bp > 0 && bp < 1 ? 1 : 0;
      U.uBase.value = (0.45 + 0.35 * smooth(range(t, k.d2, k.d2 + 2))) * (1 - 0.4 * morph) * (1 - smooth(range(t, k.d4 + 0.5, k.d4 + 1.5)));
      d.lines.visible = t < k.d4 + 1.6;
    });
    {
      const { pos, size, col } = W.somaP;
      for (let i = 0; i < 5; i++) {
        const o = W.offs[i];
        const vis = i === 0 ? 1 : smooth(range(t, k.d2 + 0.2 + i * 0.35, k.d2 + 0.8 + i * 0.35));
        pos[i * 3] = o[0];
        pos[i * 3 + 1] = lerp(o[1], -4, morph);
        pos[i * 3 + 2] = o[2];
        size[i] = 0.16 * (1 + pulse(t, k.t0 + 0.5, 0.25) * 2) * (1 - morph * 0.6);
        const b = vis * (1.4 + pulse(t, k.t0 + 0.5, 0.3) * 4) * (1 - smooth(range(t, k.d4, k.d4 + 1)));
        col[i * 4] = 0.75 * b;
        col[i * 4 + 1] = 0.9 * b;
        col[i * 4 + 2] = 1.2 * b;
        col[i * 4 + 3] = 1;
      }
      W.somaP.commit();
    }

    // ---------------- chip ----------------
    const chipOn = smooth(range(t, k.d3 + 0.4, k.d3 + 2.4)) * (1 - smooth(range(t, k.d4 + 0.6, k.d4 + 1.8)));
    W.chip.group.visible = chipOn > 0.001;
    W.chip.uniforms.uGlow.value = chipOn;
    W.chip.uniforms.uTime.value = t;
    W.chip.uniforms.uFlow.value = 1.4;
    W.chip.uniforms.uCamPos.value.copy(camera.position);

    // tiles: stream along the avenue toward the die centre and sink in
    W.tiles.forEach((T, i) => {
      const s = T.seed;
      const t0 = k.d3 + 0.6 + s[0] * 3.0;
      const p = range(t, t0, t0 + 2.4);
      const m = T.m.material as THREE.MeshBasicMaterial;
      if (p <= 0 || p >= 1) {
        T.m.visible = false;
        return;
      }
      T.m.visible = true;
      const lane = (s[1] - 0.5) * 2.2;
      T.m.position.set(lane + Math.sin(p * 3 + i) * 0.1, lerp(-2.0 + s[2] * 2.5, -3.95, easeInCubic(p)), lerp(-10 - s[3] * 6, -1.0, p));
      T.m.rotation.set(-Math.PI / 2 * easeInCubic(p) - 0.3, 0, (s[3] - 0.5) * 0.4);
      m.opacity = 0.75 * smooth(range(p, 0, 0.15)) * (1 - smooth(range(p, 0.8, 1)));
    });

    // ---------------- deep network ----------------
    const N = W.net.uniforms;
    const netOn = smooth(range(t, k.d4 - 1.0, k.d4 + 0.2));
    W.net.group.visible = netOn > 0.001;
    N.uReveal.value = netOn;
    N.uRevealY.value = lerp(-6, -45, easeOutCubic(range(t, k.d4 - 0.6, k.d4 + 3.5)));
    N.uTime.value = t;
    N.uBase.value = 0.36 + 0.12 * smooth(range(t, k.d5 - 0.5, k.d5 + 2.0));
    // the forward wave leads the camera slightly during the fall, then sweeps repeatedly in the reveal
    const waveFall = lerp(-6, -40, easeInOutCubic(range(t, k.d4 + 0.2, k.d4 + 7.8)));
    // v10: two sweeps only; the third used to restart at the top 0.8 s before the cut and peak on the last frame
    const since = t - (k.d5 - 0.4);
    const rep = since < 4.4 ? (since % 2.2) / 2.2 : 1;
    N.uWave.value = t < k.d5 - 0.4 ? waveFall : lerp(-6, -40, rep);
    N.uWaveW.value = t < k.d5 - 0.4 ? 1.4 : 1.8;
    N.uActAmt.value = t < k.d5 - 0.4 ? 1.0 : 0.3;
    N.uScale.value = 1100;
    const rev = smooth(range(t, k.d5 - 1.2, k.d5 + 0.6));
    N.uEdge.value = lerp(1, 0.3, rev);
    W.net.frameMat.opacity = 0.9 * rev;
    // signal particles riding edges between the wave layers
    {
      const { pos, size, col } = W.sig;
      const a = netOn;
      const wy = N.uWave.value;
      for (let i = 0; i < W.sig.n; i++) {
        const s = W.sigSeed[i];
        const r = Math.sqrt(s[0]) * 7.2 * (1 - 0.5 * s[3]);
        const ang = s[1] * 6.283 + t * 0.05;
        const y = wy + (s[2] - 0.5) * 3.2;
        pos[i * 3] = Math.cos(ang) * r;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = Math.sin(ang) * r;
        size[i] = 0.015 + s[3] * 0.02;
        const near = Math.exp(-Math.pow((y - wy) / 1.2, 2));
        const b = a * near * (0.6 + 1.8 * s[3]);
        col[i * 4] = 0.7 * b;
        col[i * 4 + 1] = 0.88 * b;
        col[i * 4 + 2] = 1.25 * b;
        col[i * 4 + 3] = 1;
      }
      W.sig.commit();
    }

    // ---------------- picture ----------------
    PIC.exposure = 1.0;
    PIC.gain = [0.92, 1.0, 1.1];
    PIC.sat = 0.95;
    PIC.contrast = 1.06;
    PIC.bloom = 0.9 + 0.4 * pulse(t, k.t0 + 0.5, 0.3);
    PIC.threshold = 0.62;
    PIC.vignette = 0.45;
    PIC.ca = 0.6;
    // v10: the net dims to black over the last 0.7 s, Act 5 then rises out of the dark
    PIC.fade = 0.9 * smooth(range(t, k.t1 - 0.75, k.t1 - 0.05)); // dims to 10%, no full-black gap
    PIC.flash = 0;
  }, 10);

  return <primitive object={W.root} />;
};

export const _keep = [clamp, smoother];
