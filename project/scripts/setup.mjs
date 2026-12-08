// One-shot setup: downloads the five OFL fonts into public/fonts and bakes neutral placeholder archive cards.
// usage: node scripts/setup.mjs        (needs network for the fonts; Python + Pillow for the cards)
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FONTS = join(ROOT, "public", "fonts");
mkdirSync(FONTS, { recursive: true });
const G = "https://github.com/google/fonts/raw/main/ofl";
const LIST = [
  ["Archivo-VF.ttf", `${G}/archivo/Archivo%5Bwdth%2Cwght%5D.ttf`],
  ["NotoSansSC-VF.ttf", `${G}/notosanssc/NotoSansSC%5Bwght%5D.ttf`],
  ["NotoSerifSC-VF.ttf", `${G}/notoserifsc/NotoSerifSC%5Bwght%5D.ttf`],
  ["JetBrainsMono.ttf", `${G}/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf`],
  ["CourierPrime-Regular.ttf", `${G}/courierprime/CourierPrime-Regular.ttf`],
];
for (const [name, url] of LIST) {
  const dest = join(FONTS, name);
  if (existsSync(dest)) { console.log("have", name); continue; }
  process.stdout.write(`fetch ${name} ... `);
  const r = await fetch(url);
  if (!r.ok) { console.log("FAILED", r.status); process.exitCode = 1; continue; }
  writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  console.log("ok");
}
const py = spawnSync(process.platform === "win32" ? "python" : "python3", [join(ROOT, "scripts", "make_placeholder_cards.py")], { stdio: "inherit" });
if (py.status !== 0) { console.log("placeholder cards failed (need Python + Pillow + numpy)"); process.exitCode = 1; }
console.log("setup done. next: npm run studio");
