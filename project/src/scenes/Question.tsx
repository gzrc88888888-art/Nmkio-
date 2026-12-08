// ACT 02 · THE FIRST QUESTION (25.2 – 55, plus the optimism beat C01 until ~63.4)
// Three historical spaces stacked vertically; the camera rises from one to the next:
//   y = 0   Turing's 1950 paper — a macro over paper fibres while the first sentence is typed (B01)
//   y = 20  the imitation game — a frosted glass wall, two indistinguishable witnesses (B02)
//   y = 40  Dartmouth — the 1955 proposal in chalk; its words lift off as gold particles and
//           assemble into ARTIFICIAL / INTELLIGENCE (B03, B04), which then rise in optimism (C01)
import * as THREE from "three";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { LENS, PIC, useUpdater } from "../engine/updaters";
import { studioEnv } from "../engine/env";
import { canvasTex } from "../engine/geo";
import { makePoints, pointsMaterial, sampleText } from "../engine/points";
import { clamp, easeInOutCubic, easeOutCubic, lerp, mulberry32, pulse, range, smooth, track, vo } from "../timeline";

export const QU = () => {
  const b1 = vo("B01").t || 26.4, b2 = vo("B02").t || 33, b3 = vo("B03").t || 41, b4 = vo("B04").t || 48.6;
  const name = b4 + (vo("B04").d || 1.44) - 0.12; // the golden hit
  const c1 = vo("C01").t || 55.6;
  return { t0: 25.2, t1: (vo("C02").t || 63.6) + 0.1, b1, b2, b3, b4, name, c1 };
};

const SENT = "I propose to consider the question, 'Can machines think?'";
const QA = [
  ["Q:", "Please write me a sonnet on the subject of the Forth Bridge."],
  ["A:", "Count me out on this one. I never could write poetry."],
  ["Q:", "Do you play chess?"],
  ["A:", "Yes."],
];

export const Question = () => {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const scene = useThree((s) => s.scene);

  const W = useMemo(() => {
    const root = new THREE.Group();
    const rnd = mulberry32(31);
    const env = studioEnv(gl, "warm");

    // ================= PAPER =================
    const PW = 6, PH = 8.4;
    const paperTex = canvasTex(1536, 2150, (c, w, h) => {
      c.fillStyle = "#cfc8b8";
      c.fillRect(0, 0, w, h);
      // fibres and mottling
      for (let i = 0; i < 26000; i++) {
        const v = 200 + Math.floor(rnd() * 40);
        c.fillStyle = `rgba(${v},${v - 6},${v - 18},${0.05 + rnd() * 0.08})`;
        c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1);
      }
      const g = c.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.9);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(90,70,40,0.18)");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#1d1b19";
      c.textAlign = "center";
      c.font = "400 34px 'Courier Prime'";
      c.fillText("VOL. LIX. NO. 236.]                    [October, 1950", w / 2, 150);
      c.font = "400 58px 'Courier Prime'";
      c.fillText("M I N D", w / 2, 250);
      c.font = "400 30px 'Courier Prime'";
      c.fillText("A QUARTERLY REVIEW", w / 2, 300);
      c.fillText("OF", w / 2, 340);
      c.fillText("PSYCHOLOGY AND PHILOSOPHY", w / 2, 380);
      c.fillRect(w * 0.2, 420, w * 0.6, 2);
      c.font = "400 44px 'Courier Prime'";
      c.fillText("I.—COMPUTING MACHINERY AND", w / 2, 530);
      c.fillText("INTELLIGENCE", w / 2, 585);
      c.font = "400 34px 'Courier Prime'";
      c.fillText("BY A. M. TURING", w / 2, 660);
      c.font = "400 36px 'Courier Prime'";
      c.fillText("1. The Imitation Game.", w / 2, 760);
      // faint body text lines below the typed sentence (unreadable at this scale on purpose)
      c.textAlign = "left";
      c.font = "400 26px 'Courier Prime'";
      c.fillStyle = "rgba(30,28,25,0.55)";
      const filler = "the meaning of the words machine and think are to be framed so as to reflect so far as possible the normal use of the words but this attitude is dangerous";
      for (let l = 0; l < 26; l++) {
        const off = (l * 37) % filler.length;
        c.fillText((filler + " " + filler).slice(off, off + 64), 150, 960 + l * 44);
      }
    }, { srgb: true });
    const paperBump = canvasTex(1024, 1024, (c, w, h) => {
      c.fillStyle = "#808080";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 40000; i++) {
        const v = Math.floor(100 + rnd() * 70);
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1);
      }
    }, { repeat: [3, 4] });
    const paperMat = new THREE.MeshStandardMaterial({ map: paperTex, bumpMap: paperBump, bumpScale: 0.6, roughness: 0.92, metalness: 0, envMap: env, envMapIntensity: 0.15 });
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH, 1, 1), paperMat);
    paper.rotation.x = -Math.PI / 2;
    paper.receiveShadow = true;
    root.add(paper);
    // typed letters: one decal per character
    const glyphCache = new Map<string, THREE.Texture>();
    const glyph = (ch: string) => {
      if (!glyphCache.has(ch))
        glyphCache.set(ch, canvasTex(96, 128, (c, w, h) => {
          c.clearRect(0, 0, w, h);
          c.fillStyle = "#fff";
          c.font = "400 104px 'Courier Prime'";
          c.textAlign = "center";
          c.textBaseline = "alphabetic";
          c.fillText(ch, w / 2, 96);
        }));
      return glyphCache.get(ch)!;
    };
    const lineY = -PH / 2 + (860 / 2150) * PH; // just below the section heading
    const cw = 0.092;
    const x0 = -PW / 2 + (150 / 1536) * PW;
    const letters = [...SENT].map((ch, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(cw * 1.05, cw * 1.4), new THREE.MeshBasicMaterial({ color: new THREE.Color("#141210"), alphaMap: glyph(ch), transparent: true, opacity: 0, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x0 + i * cw + cw / 2, 0.002, lineY);
      root.add(m);
      return m;
    });
    const qStart = SENT.indexOf("'Can");
    const underline = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.012), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffcf7a").multiplyScalar(4), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    underline.rotation.x = -Math.PI / 2;
    root.add(underline);
    const raking = new THREE.SpotLight(new THREE.Color("#ffe2c0"), 0, 30, 0.6, 0.8, 1.2);
    raking.position.set(-6, 1.4, 2);
    raking.target.position.set(1, 0, -1);
    raking.castShadow = true;
    root.add(raking, raking.target);
    const fill = new THREE.AmbientLight(new THREE.Color("#c7d4ff"), 0);
    root.add(fill);

    // ================= IMITATION GAME (y = 20) =================
    const G = new THREE.Group();
    G.position.y = 20;
    root.add(G);
    // frosted glass: a faint reflective pane with vertical frost streaks; the witnesses behind it are
    // pre-blurred silhouettes (identical on purpose: you cannot tell which one is the machine)
    const frost = canvasTex(512, 1024, (c, w, h) => {
      c.fillStyle = "#000";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2200; i++) {
        c.fillStyle = `rgba(255,255,255,${0.02 + rnd() * 0.05})`;
        c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 20 + rnd() * 120);
      }
    });
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 9.0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color("#cfd8e6").multiplyScalar(0.35), alphaMap: frost, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    G.add(glass);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 9.0), new THREE.MeshBasicMaterial({ color: new THREE.Color("#e8eefc").multiplyScalar(2.0) }));
    edge.position.set(-1.8, 0, 0.01);
    const edge2 = edge.clone();
    edge2.position.x = 1.8;
    G.add(edge, edge2);
    // soft silhouette built from radial gradients (no blur filters needed)
    // alphaMap reads the green channel: draw luminance on black, not alpha
    const silTex = canvasTex(256, 512, (c, w, h) => {
      c.fillStyle = "#000";
      c.fillRect(0, 0, w, h);
      const blob = (x: number, y: number, rx: number, ry: number, a: number) => {
        c.save();
        c.translate(x, y);
        c.scale(rx / ry, 1);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, ry);
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(0.55, `rgba(255,255,255,${a * 0.85})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, ry, 0, Math.PI * 2);
        c.fill();
        c.restore();
      };
      blob(128, 140, 62, 62, 1);
      blob(128, 400, 112, 175, 1);
      blob(128, 300, 80, 70, 0.6);
    });
    const orbMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color("#fff1de"), alphaMap: silTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const orbA = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.5), orbMat());
    const orbB = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.5), orbMat());
    orbA.position.set(-0.75, 0.75, -0.6);
    orbB.position.set(0.75, 0.75, -0.6);
    G.add(orbA, orbB);
    const labTex = (L: string) => canvasTex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = "#fff"; c.font = "500 72px 'JetBrains Mono'"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(L, w / 2, h / 2); });
    const labA = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color("#dfe6f5"), alphaMap: labTex("A"), transparent: true, depthWrite: false }));
    const labB = labA.clone();
    labB.material = new THREE.MeshBasicMaterial({ color: new THREE.Color("#dfe6f5"), alphaMap: labTex("B"), transparent: true, depthWrite: false });
    labA.position.set(-0.75, 1.06, 0.02); // v10: was 1.32, collided with the title's Chinese line
    labB.position.set(0.75, 1.06, 0.02);
    G.add(labA, labB);
    // the questioner: a cool point in front
    const qLight = new THREE.PointLight(new THREE.Color("#cfe0ff"), 0, 10, 2);
    qLight.position.set(0, -2.6, 2.5);
    G.add(qLight);
    const wrap = (s: string, n: number) => {
      const out: string[] = [];
      let cur = "";
      for (const w of s.split(" ")) {
        if ((cur + " " + w).trim().length > n) { out.push(cur.trim()); cur = w; } else cur += " " + w;
      }
      if (cur.trim()) out.push(cur.trim());
      return out;
    };
    const qaTex = QA.map(([who, line]) =>
      canvasTex(1400, 200, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.fillStyle = "#fff";
        c.font = "400 54px 'Courier Prime'";
        c.textBaseline = "middle";
        const L = wrap(line, 36);
        L.forEach((l, k) => c.fillText((k === 0 ? who + " " : "   ") + l, 20, 50 + k * 80));
      }),
    );
    const qaMeshes = qaTex.map((tex, i) => {
      const asp = 1400 / 200;
      const h = 0.27;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(h * asp, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? "#ffe0b0" : "#dfe9ff").multiplyScalar(1.3), alphaMap: tex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.position.set(0.05, 0, 0.07);
      G.add(m);
      return m;
    });
    // fine dust between the camera and the glass
    const gDust = makePoints(1200, pointsMaterial({ scale: 600, minPx: 1, hard: 0.3 }));
    const gSeed = Array.from({ length: 1200 }, () => [rnd() * 2 - 1, rnd() * 2 - 1, rnd()]);
    G.add(gDust.pts);

    // ================= DARTMOUTH (y = 40) =================
    const D = new THREE.Group();
    D.position.y = 40;
    root.add(D);
    const BW = 6.4, BH = 9.6;
    const board = canvasTex(1536, 2304, (c, w, h) => {
      // slate
      c.fillStyle = "#151b19";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        // old erasure smears
        c.fillStyle = `rgba(200,210,205,${0.012 + rnd() * 0.02})`;
        c.save();
        c.translate(rnd() * w, rnd() * h);
        c.rotate((rnd() - 0.5) * 0.4);
        c.fillRect(-200, -40, 400 + rnd() * 300, 60 + rnd() * 80);
        c.restore();
      }
      for (let i = 0; i < 30000; i++) {
        c.fillStyle = `rgba(255,255,255,${rnd() * 0.035})`;
        c.fillRect(rnd() * w, rnd() * h, 1, 1);
      }
    }, { srgb: true });
    // chalk text layer (white on transparent), revealed line by line in the shader
    const LINES: { s: string; font: string; y: number; x?: number }[] = [
      { s: "A PROPOSAL FOR THE", font: "400 58px 'Courier Prime'", y: 300 },
      { s: "DARTMOUTH SUMMER RESEARCH PROJECT", font: "400 58px 'Courier Prime'", y: 380 },
      { s: "ON ARTIFICIAL INTELLIGENCE", font: "400 72px 'Courier Prime'", y: 480 },
      { s: "“…every aspect of learning or any", font: "italic 400 62px 'Noto Serif SC'", y: 760 },
      { s: "other feature of intelligence can in", font: "italic 400 62px 'Noto Serif SC'", y: 850 },
      { s: "principle be so precisely described", font: "italic 400 62px 'Noto Serif SC'", y: 940 },
      { s: "that a machine can be made to", font: "italic 400 62px 'Noto Serif SC'", y: 1030 },
      { s: "simulate it.”", font: "italic 400 62px 'Noto Serif SC'", y: 1120 },
      { s: "J. McCarthy · M. L. Minsky", font: "400 46px 'Courier Prime'", y: 1400 },
      { s: "N. Rochester · C. E. Shannon", font: "400 46px 'Courier Prime'", y: 1470 },
      { s: "August 31, 1955", font: "400 46px 'Courier Prime'", y: 1580 },
    ];
    const chalk = canvasTex(1536, 2304, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      for (const L of LINES) {
        c.font = L.font;
        // chalk: several jittered low-alpha passes
        for (let k = 0; k < 7; k++) {
          c.fillStyle = `rgba(240,244,240,${0.2 + rnd() * 0.12})`;
          c.fillText(L.s, w / 2 + (rnd() - 0.5) * 2.4, L.y + (rnd() - 0.5) * 2.4);
        }
      }
      // grain: knock out speckles so strokes look dry
      const d = c.getImageData(0, 0, w, h);
      for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] > 0 && rnd() < 0.22) d.data[i + 3] *= 0.25;
      c.putImageData(d, 0, 0);
    });
    const lineRev = new Float32Array(16);
    const boardMat = new THREE.ShaderMaterial({
      uniforms: { uSlate: { value: board }, uChalk: { value: chalk }, uRev: { value: lineRev }, uLight: { value: 1 }, uLift: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform sampler2D uSlate; uniform sampler2D uChalk; uniform float uRev[16]; uniform float uLight; uniform float uLift;
        varying vec2 vUv;
        const float YS[11] = float[11](${LINES.map((L) => (L.y / 2304).toFixed(4)).join(",")});
        void main(){
          vec3 s = texture2D(uSlate, vUv).rgb;
          vec4 ch = texture2D(uChalk, vUv);
          float py = 1.0 - vUv.y;
          float rev = 0.0;
          for (int i = 0; i < 11; i++) {
            float top = YS[i] - 0.03, bot = YS[i] + 0.012;
            if (py > top && py < bot) rev = step(vUv.x, uRev[i] * 0.94 + 0.03);
          }
          // the words ARTIFICIAL INTELLIGENCE fade as their dust lifts away
          float liftZone = step(abs(py - 0.205), 0.03);
          float a = ch.a * rev * (1.0 - uLift * liftZone);
          vec3 col = s * uLight + vec3(0.93, 0.95, 0.93) * a * (0.9 * uLight + 0.1);
          // soft top light falloff
          col *= mix(0.55, 1.1, smoothstep(0.0, 1.0, vUv.y));
          col *= smoothstep(0.0, 0.08, uLight);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), boardMat);
    D.add(boardMesh);
    // wooden frame
    const frameMat = new THREE.MeshStandardMaterial({ color: "#3a2a1c", roughness: 0.6, envMap: env, envMapIntensity: 0.4 });
    [[0, BH / 2 + 0.08, BW + 0.32, 0.16], [0, -BH / 2 - 0.08, BW + 0.32, 0.16], [-BW / 2 - 0.08, 0, 0.16, BH], [BW / 2 + 0.08, 0, 0.16, BH]].forEach(([x, y, w, h]) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), frameMat);
      f.position.set(x, y, 0.02);
      D.add(f);
    });
    const boardKey = new THREE.SpotLight(new THREE.Color("#fff0dc"), 0, 30, 0.5, 0.9, 1.2);
    boardKey.position.set(2, 8, 6);
    boardKey.target.position.set(0, 0, 0);
    D.add(boardKey, boardKey.target);

    // gold particle words assembled from the chalk dust
    const w1 = sampleText("ARTIFICIAL", "800 230px 'Archivo'", { step: 3, letterSpacing: 10 });
    const w2 = sampleText("INTELLIGENCE", "800 230px 'Archivo'", { step: 3, letterSpacing: 10 });
    const sc = 3.05 / w2.width;
    const goldPts: { x: number; y: number; z: number; sx: number; sy: number; d: number }[] = [];
    const srcY = (2304 / 2 - 480) / 2304 * BH; // board line "ON ARTIFICIAL INTELLIGENCE"
    [w1, w2].forEach((w, li) => {
      for (const p of w.pts) {
        goldPts.push({ x: p.x * sc, y: p.y * sc + (li === 0 ? 0.42 : -0.42), z: 2.4 + (li === 0 ? 0.15 : -0.15), sx: (rnd() - 0.5) * 4.2, sy: srcY + (rnd() - 0.5) * 0.15, d: rnd() });
      }
    });
    const gold = makePoints(goldPts.length, pointsMaterial({ scale: 520, minPx: 1.3, hard: 0.65 }));
    D.add(gold.pts);

    // a column of rising light dust that links the three spaces (visible while the camera climbs)
    const TN = 2600;
    const transit = makePoints(TN, pointsMaterial({ scale: 700, minPx: 1.2, hard: 0.4 }));
    const trSeed = Array.from({ length: TN }, () => [rnd() * 2 - 1, rnd(), rnd() * 2 - 1, rnd()]);
    root.add(transit.pts);
    return { transit, trSeed, root, paper, paperMat, letters, qStart, underline, raking, fill, G, glass, orbA, orbB, labA, labB, qLight, qaMeshes, gDust, gSeed, D, boardMat, lineRev, LINES, boardKey, gold, goldPts, x0, cw, lineY };
  }, [gl]);

  useUpdater((t) => {
    const c = QU();
    const on = t >= c.t0 - 0.1 && t < c.t1 + 0.05; // v10: takes over at 25.10, inside the white
    W.root.visible = on;
    if (!on) return;
    scene.background = new THREE.Color(0x000000);

    // ---------------- typing ----------------
    const typeA = c.b1 + 0.2, typeB = c.b1 + 4.9;
    const n = W.letters.length;
    const typed = range(t, typeA, typeB) * n;
    W.letters.forEach((m, i) => {
      const k = clamp(typed - i);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = k > 0 ? 0.92 * smooth(k * 4) : 0;
      const s = 1 + 0.25 * (1 - smooth(k * 3));
      m.scale.set(s, s, s);
    });
    const ulK = smooth(range(t, typeB + 0.2, typeB + 0.9));
    const qx0 = W.x0 + W.qStart * W.cw, qx1 = W.x0 + n * W.cw;
    W.underline.scale.set((qx1 - qx0) * ulK + 0.0001, 1, 1);
    W.underline.position.set(qx0 + (qx1 - qx0) * ulK * 0.5, 0.003, W.lineY + 0.09);
    (W.underline.material as THREE.MeshBasicMaterial).opacity = ulK * (1 - smooth(range(t, c.b2 - 0.8, c.b2)));
    const paperOn = 1 - smooth(range(t, c.b2 - 1.2, c.b2 - 0.2));
    W.paper.visible = t < c.b2 + 0.5;
    W.letters.forEach((m) => (m.visible = t < c.b2 + 0.5));
    W.transit.pts.visible = t < c.b3 + 1.0;
    W.raking.intensity = 110 * smooth(range(t, c.t0, c.t0 + 0.6)) * paperOn;
    W.fill.intensity = 0.25 * paperOn;
    W.paperMat.envMapIntensity = 0.15 * paperOn;

    // ---------------- glass ----------------
    const gOn = smooth(range(t, c.b2 - 1.7, c.b2 - 0.2)) * (1 - smooth(range(t, c.b3 - 0.9, c.b3 + 0.1)));
    W.G.visible = gOn > 0.001;
    const ob = 0.45 * gOn;
    (W.orbA.material as THREE.MeshBasicMaterial).color.setRGB(1.0 * ob, 0.95 * ob, 0.88 * ob);
    (W.orbB.material as THREE.MeshBasicMaterial).color.setRGB(1.0 * ob, 0.95 * ob, 0.88 * ob);
    W.orbA.position.y = 0.55 + Math.sin(t * 0.9) * 0.04;
    W.orbB.position.y = 0.55 + Math.sin(t * 0.9 + 2.1) * 0.04;
    (W.glass.material as THREE.MeshBasicMaterial).opacity = gOn;
    (W.labA.material as THREE.MeshBasicMaterial).opacity = 0.8 * gOn;
    (W.labB.material as THREE.MeshBasicMaterial).opacity = 0.8 * gOn;
    W.qLight.intensity = 6 * gOn;
    // v10: each new line pushes the earlier ones up with an eased 0.45 s scroll (was a one-frame step), and a line
    // that scrolls up into the witnesses fades out instead of overlapping them
    const qaT0 = (j: number) => c.b2 + 0.3 + j * 1.35;
    W.qaMeshes.forEach((m, i) => {
      const t0 = qaT0(i);
      const k = smooth(range(t, t0, t0 + 0.5));
      let up = 0;
      for (let j = i + 1; j < QA.length; j++) up += smooth(range(t, qaT0(j) - 0.15, qaT0(j) + 0.3));
      const y = -0.95 + up * 0.3;
      m.position.y = y;
      const keep = 1 - smooth(range(y, -0.62, -0.4));
      (m.material as THREE.MeshBasicMaterial).opacity = k * gOn * keep;
    });
    {
      const { pos, size, col } = W.gDust;
      for (let i = 0; i < W.gDust.n; i++) {
        const s = W.gSeed[i];
        pos[i * 3] = s[0] * 3;
        pos[i * 3 + 1] = s[1] * 5 + ((t * 0.05 + s[2]) % 1) * 0.4;
        pos[i * 3 + 2] = 0.5 + s[2] * 3;
        size[i] = 0.01;
        const b = gOn * 0.25 * s[2];
        col[i * 4] = b; col[i * 4 + 1] = b; col[i * 4 + 2] = b * 1.1; col[i * 4 + 3] = 1;
      }
      W.gDust.commit();
    }

    // ---------------- Dartmouth board ----------------
    const dOn = smooth(range(t, c.b3 - 1.7, c.b3 - 0.6));
    W.D.visible = dOn > 0.001;
    const writeA = c.b3 + 0.2, writeB = c.b4 - 0.6;
    const per = (writeB - writeA) / W.LINES.length;
    for (let i = 0; i < W.LINES.length; i++) W.lineRev[i] = easeOutCubic(range(t, writeA + i * per * 0.9, writeA + i * per * 0.9 + per * 1.3));
    W.boardMat.uniforms.uLight.value = dOn * (1 - 0.82 * smooth(range(t, c.b4 - 0.3, c.name))) * (1 - smooth(range(t, c.c1 - 0.6, c.c1 + 1.6)));
    W.boardMat.uniforms.uLift.value = smooth(range(t, c.b4 - 0.2, c.b4 + 0.6));
    W.boardKey.intensity = 0;

    // gold particles: lift from the board line, assemble, lock on the hit, then rise (C01)
    {
      const { pos, size, col } = W.gold;
      const rise = smooth(range(t, c.c1 + 2.0, c.t1));
      for (let i = 0; i < W.goldPts.length; i++) {
        const p = W.goldPts[i];
        const a0 = c.b4 - 0.2 + p.d * 0.5;
        const k = easeInOutCubic(range(t, a0, c.name - 0.05));
        const sx = p.sx, sy = p.sy, sz = 0.05;
        // arc out of the board towards the camera
        const arc = Math.sin(k * Math.PI) * 0.9;
        let x = lerp(sx, p.x, k), y = lerp(sy, p.y, k) + arc * 0.4, z = lerp(sz, p.z, k) + arc * 1.2;
        // optimism: particles drift up and loosen
        y += rise * (1.5 + p.d * 6.0) + Math.max(0, t - c.c1) * 0.04 * p.d;
        x += rise * Math.sin(p.d * 40) * 0.6 + Math.sin(t * 0.8 + p.d * 30) * 0.04 * rise;
        pos[i * 3] = x;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = z;
        size[i] = 0.026 + rise * 0.03;
        const flash = pulse(t, c.name, 0.25);
        const b = smooth(range(t, a0 - 0.1, a0 + 0.3)) * (1.4 + 2.6 * flash) * Math.max((1 - smooth(rise * 2.2)) * (0.25 + 0.75 * (p.d > 0.85 ? 1 : 1 - smooth(rise * 3))), p.d > 0.97 ? 0.45 * rise : 0);
        col[i * 4] = 1.0 * b * 1.6;
        col[i * 4 + 1] = 0.82 * b * 1.6;
        col[i * 4 + 2] = 0.5 * b * 1.6;
        col[i * 4 + 3] = 1;
      }
      W.gold.commit();
      W.gold.pts.visible = t > c.b4 - 0.3;
    }

    // ---------------- transit dust: brightest while climbing between spaces ----------------
    {
      const climb = Math.max(pulse(t, c.b2 - 0.6, 0.9), pulse(t, c.b3 - 0.6, 0.8));
      const { pos, size, col } = W.transit;
      for (let i = 0; i < W.transit.n; i++) {
        const s = W.trSeed[i];
        const y = ((s[1] * 44 + t * (0.6 + s[3] * 1.4)) % 44) - 1;
        pos[i * 3] = s[0] * 3.2;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = s[2] * 3.2;
        size[i] = (0.02 + s[3] * 0.03) * (1 + 2.5 * climb);
        const b = (0.15 + 1.8 * climb) * (0.3 + 0.7 * s[3]) * (y > 40 ? 0.3 : 1);
        col[i * 4] = 1.0 * b; col[i * 4 + 1] = 0.9 * b; col[i * 4 + 2] = 0.72 * b; col[i * 4 + 3] = 1;
      }
      W.transit.commit();
    }

    // ---------------- camera: one continuous rise through three spaces ----------------
    // [t, px,py,pz, tx,ty,tz, fov, focus, aperture]
    const typeX = W.x0 + Math.min(n, typed) * W.cw;
    const keys: number[][] = [
      [c.t0, W.x0 - 0.2, 0.9, W.lineY + 1.5, W.x0 + 0.6, 0, W.lineY, 40, 1.75, 0.008],
      [c.b1 + 2.4, W.x0 + 2.0, 0.85, W.lineY + 1.45, W.x0 + 2.8, 0, W.lineY, 40, 1.7, 0.008],
      [typeB, qx1 - 0.9, 0.9, W.lineY + 1.5, qx1 - 0.2, 0, W.lineY, 40, 1.7, 0.008],
      [typeB + 1.4, 0.6, 5.2, W.lineY + 3.2, 0.3, 0, W.lineY - 0.4, 40, 6.0, 0.05],
      // rise to the glass
      [c.b2 - 0.2, 0.0, 15.5, 9.0, 0, 19.0, 0, 42, 9.0, 0.03],
      [c.b2 + 1.4, 0.1, 20.0, 7.6, 0, 20.1, 0, 40, 7.6, 0.03],
      [c.b3 - 2.0, -0.1, 20.2, 6.4, 0, 20.1, 0, 40, 6.4, 0.03],
      // rise to the board
      [c.b3 - 0.4, 0.3, 37.0, 17.5, 0, 40.4, 0, 40, 17.5, 0.04],
      [c.b3 + 3.0, -0.4, 41.4, 15.2, 0, 41.2, 0, 40, 15.2, 0.05],
      [c.b4 - 0.6, 0.4, 40.6, 14.2, 0, 40.4, 0, 40, 14.2, 0.05],
      [c.name, 0.0, 40.0, 10.8, 0, 40.0, 0, 40, 8.4, 0.06],
      [c.c1, 0.0, 40.4, 10.2, 0, 40.4, 0, 40, 7.8, 0.06],
      [c.t1, 0.0, 44.2, 9.6, 0, 45.4, 0, 42, 7.0, 0.05],
    ];
    const cam = track(keys)(t);
    // while typing, the macro camera follows the carriage
    // v10: the follow weight eases in and out (it used to drop from 0.6 to 0 in one frame at typeB -> 0:31.3 jump)
    const followW = 0.6 * smooth(range(t, c.b1, c.b1 + 0.5)) * (1 - smooth(range(t, typeB - 0.2, typeB + 0.8)));
    if (followW > 0) {
      const follow = clamp(typeX - 0.35);
      cam[0] = lerp(cam[0], follow - 0.8, followW);
      cam[3] = lerp(cam[3], follow + 0.2, followW);
    }
    camera.position.set(cam[0], cam[1], cam[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(cam[3], cam[4], cam[5]);
    camera.fov = cam[6];
    camera.near = 0.02;
    camera.far = 120;
    LENS.focus = cam[7];
    LENS.aperture = cam[8];
    LENS.shutter = 0.5;
    LENS.samples = 12;

    // ---------------- picture ----------------
    const inPaper = t < c.b2 - 0.6;
    PIC.exposure = (inPaper ? 0.78 : 1.0) + 1.6 * (1 - smooth(range(t, c.t0, c.t0 + 0.8)));
    PIC.gain = inPaper ? [1.04, 1.0, 0.94] : t < c.b3 - 0.6 ? [0.96, 1.0, 1.06] : [1.02, 1.0, 0.95];
    PIC.sat = 0.8;
    PIC.contrast = 1.08;
    PIC.bloom = 0.85 + 1.0 * pulse(t, c.name, 0.35);
    PIC.threshold = 0.6;
    PIC.vignette = 0.5;
    PIC.ca = 0.25;
    PIC.flash = 0.85 * (1 - smooth(range(t, c.t0 - 0.05, c.t0 + 0.3)));
    PIC.pop = 0.5 * pulse(t, c.name, 0.1);
    PIC.popCol = [1.0, 0.86, 0.6];
  }, 10);

  return <primitive object={W.root} />;
};

export const _q = [studioEnv];
