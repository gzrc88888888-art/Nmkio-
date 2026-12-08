// usage: node scripts/stills.mjs "f1 f2 f3" [scale] [outPrefix]
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition, openBrowser } from "@remotion/renderer";
import path from "node:path";
const frames = (process.argv[2] || "0").split(/[ ,]+/).filter(Boolean).map(Number);
const scale = Number(process.argv[3] || 0.5);
const pre = process.argv[4] || "out/s";
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" } });
const composition = await selectComposition({ serveUrl, id: process.env.COMP || "Main", puppeteerInstance: browser });
for (const f of frames) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${pre}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 92, scale, puppeteerInstance: browser, chromiumOptions: { gl: "angle" } });
  console.log("frame", f, Date.now() - t0, "ms");
}
await browser.close({ silent: true });
