// Procedural studio environments for PBR reflections (no HDRI files needed).
import * as THREE from "three";

type Panel = { pos: [number, number, number]; size: [number, number]; color: string; intensity: number; look?: [number, number, number] };

function buildEnvScene(panels: Panel[], ambient: string) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(ambient);
  const box = new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: ambient, side: THREE.BackSide }));
  s.add(box);
  for (const p of panels) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(p.size[0], p.size[1]),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).multiplyScalar(p.intensity), side: THREE.DoubleSide }),
    );
    m.position.set(...p.pos);
    m.lookAt(...(p.look ?? [0, 0, 0]));
    s.add(m);
  }
  return s;
}

const cache = new Map<string, THREE.Texture>();

export function studioEnv(gl: THREE.WebGLRenderer, kind: "machine" | "cold" | "neutral" | "warm"): THREE.Texture {
  const key = kind;
  if (cache.has(key)) return cache.get(key)!;
  let panels: Panel[] = [];
  let amb = "#000000";
  if (kind === "machine") {
    // dark studio: one big warm top softbox, two thin cool strips, a faint floor bounce
    amb = "#020203";
    panels = [
      { pos: [2, 14, 3], size: [10, 6], color: "#ffe2b8", intensity: 1.8 },
      { pos: [-14, 2, 2], size: [1.2, 22], color: "#cfe1ff", intensity: 1.4 },
      { pos: [14, -1, -4], size: [0.8, 18], color: "#aac8ff", intensity: 1.0 },
      { pos: [0, -14, 0], size: [20, 20], color: "#1a1410", intensity: 0.6 },
      { pos: [0, 4, -15], size: [6, 1.2], color: "#ffffff", intensity: 2.0 },
    ];
  } else if (kind === "cold") {
    amb = "#04060a";
    panels = [
      { pos: [0, 14, 0], size: [16, 8], color: "#dfe9ff", intensity: 2.4 },
      { pos: [-14, 0, 4], size: [1.5, 20], color: "#9fc3ff", intensity: 1.8 },
      { pos: [14, 2, -2], size: [1.0, 20], color: "#cfe0ff", intensity: 1.2 },
    ];
  } else if (kind === "warm") {
    amb = "#050302";
    panels = [
      { pos: [0, 14, 4], size: [12, 8], color: "#ffd59a", intensity: 4 },
      { pos: [-14, 0, 0], size: [1.2, 18], color: "#ffe9cc", intensity: 2 },
      { pos: [14, 0, -2], size: [1.2, 18], color: "#9ab8ff", intensity: 1.2 },
    ];
  } else {
    amb = "#030304";
    panels = [
      { pos: [0, 14, 0], size: [14, 8], color: "#ffffff", intensity: 3 },
      { pos: [-14, 0, 2], size: [1.2, 20], color: "#ffffff", intensity: 2 },
      { pos: [14, 0, -2], size: [1.2, 20], color: "#d8e4ff", intensity: 1.6 },
    ];
  }
  const pm = new THREE.PMREMGenerator(gl);
  const rt = pm.fromScene(buildEnvScene(panels, amb), 0.02);
  pm.dispose();
  cache.set(key, rt.texture);
  return rt.texture;
}
