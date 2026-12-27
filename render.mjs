// Renders the glyph grid and a prose sample in a real Chromium over CDP. No dependencies (Node 22+).
// node render.mjs <browser> <outdir> [--scales 1,2] [--themes a,b] [--port N]
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const [browser, out, ...rest] = process.argv.slice(2);
const opt = (k, d) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : d);
const spec = JSON.parse(readFileSync(join(root, opt("--spec", "spec.json")), "utf8"));
if (opt("--fonts")) spec.fonts = opt("--fonts").split(",");
if (opt("--weights")) spec.weights = opt("--weights").split(",").map(Number);
const fontPath = (f) => join(root, spec.extra?.includes(f) ? "extra" : "fonts", f + ".ttf");
const scales = opt("--scales", "1,2").split(",").map(Number);
spec.sweep ??= {};
const all = { ...spec.themes, ...spec.sweep };
const themes = opt("--themes", Object.keys(spec.themes).join(",")).split(",");
const port = Number(opt("--port", "9333"));
mkdirSync(out, { recursive: true });

const esc = (c) => ({ "&": "&amp;", "<": "&lt;" })[c] ?? c;
const faces = spec.fonts.map((f) => `@font-face{font-family:"T-${f}";font-weight:100 900;src:url("${pathToFileURL(fontPath(f))}")}`).join("\n");
const rows = spec.fonts.flatMap((f) => spec.weights.flatMap((w) => spec.sizes.map((s) => ({ f, w, s }))));
const W = [...spec.glyphs].length * spec.cell, H = rows.length * spec.cell;
const css = (fg, bg, sm) => `${faces} html,body{margin:0;background:${bg};color:${fg};-webkit-font-smoothing:${sm};font-optical-sizing:none;font-synthesis:none;font-kerning:none;font-feature-settings:"liga" 0,"calt" 0}`;

function grid(fg, bg, sm) {
  let b = "";
  rows.forEach(({ f, w, s }, r) => {
    b += `<div style="font:${w} ${s}px/${spec.cell}px 'T-${f}'">`;
    [...spec.glyphs].forEach((g, c) => { b += `<i style="left:${c * spec.cell + spec.originX}px;top:${r * spec.cell}px">${esc(g)}</i>`; });
    b += "</div>";
  });
  return `<!doctype html><meta charset=utf8><style>${css(fg, bg, sm)} i{position:absolute;font-style:normal;white-space:pre}</style>${b}`;
}
const PROSE = "The quick brown fox jumps over the lazy dog, while 1,234 wizards quietly mix 56 (or 78) vials of glowing ink.";
function prose(fg, bg, sm) {
  let b = "";
  for (const f of ["Geist", "GeistMono", "Inter"]) for (const s of [12, 13, 14, 16]) for (const w of spec.weights)
    b += `<p style="font:${w} ${s}px/24px 'T-${f}'">${PROSE}</p>`;
  return `<!doctype html><meta charset=utf8><style>${css(fg, bg, sm)} p{margin:0 0 0 12px;white-space:nowrap}</style>${b}`;
}

// One row of text per colour (spec-colors.json), on white and on black.
function colors(fg, bg, sm) {
  const s = JSON.parse(readFileSync(join(root, "spec-colors.json"), "utf8"));
  let b = "";
  s.colors.forEach((k, r) => [...s.glyphs].forEach((g, c) => { b += `<i style="color:${k};left:${c * s.cell + s.originX}px;top:${r * s.cell}px">${esc(g)}</i>`; }));
  return `<!doctype html><meta charset=utf8><style>${css(fg, bg, sm)} i{position:absolute;font:400 ${s.size}px/${s.cell}px 'T-${s.font}';white-space:pre}</style>${b}`;
}

const tmp = mkdtempSync(join(tmpdir(), "fr-"));
const proc = spawn(browser, ["--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-extensions",
  "--hide-scrollbars", "--force-color-profile=srgb", "--allow-file-access-from-files", `--user-data-dir=${join(tmp, "p")}`,
  `--remote-debugging-port=${port}`, "about:blank"], { detached: true, stdio: ["ignore", "ignore", process.env.FONTLAB_SHIM_DEBUG ? "inherit" : "ignore"] });
try {
  let list;
  for (let i = 0; i < 150 && !list?.length; i++) {
    await new Promise((r) => setTimeout(r, 200));
    list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json()).then((l) => l.filter((t) => t.type === "page")).catch(() => null);
  }
  const ws = new WebSocket(list[0].webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const wait = new Map(); let loaded = () => {};
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const [ok, no] = wait.get(d.id); wait.delete(d.id); d.error ? no(new Error(JSON.stringify(d.error))) : ok(d.result); }
    else if (d.method === "Page.loadEventFired") loaded();
  };
  const send = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
  await send("Page.enable");
  const { product } = await send("Browser.getVersion");
  writeFileSync(join(out, "browser.txt"), product + "\n");
  for (const t of themes) for (const sm of ["auto", "antialiased"]) for (const kind of opt("--kinds", "grid,prose").split(",")) {
    const [fg, bg] = all[t];
    const file = join(tmp, "page.html");
    writeFileSync(file, ({ grid, prose, colors })[kind](fg, bg, sm));
    for (const scale of scales) {
      const [w, h] = kind === "grid" ? [W, H] : kind === "colors" ? [384, 2400] : [900, 24 * 24];
      await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: scale, mobile: false });
      const p = new Promise((r) => (loaded = r));
      await send("Page.navigate", { url: pathToFileURL(resolve(file)).href });
      await p;
      const { result } = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression:
        "document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r([...document.fonts].map(f=>f.family+':'+f.status).join())))))" });
      if (/error/.test(result.value)) throw new Error("font failed: " + result.value);
      const shot = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(out, `${kind}_${t}_${sm}_${scale}x.png`), Buffer.from(shot.data, "base64"));
    }
  }
} finally {
  try { process.kill(-proc.pid, "SIGTERM"); } catch {}
  await new Promise((r) => setTimeout(r, 1000));
  try { process.kill(-proc.pid, "SIGKILL"); } catch {}
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
}
process.exit(0);
