// Take one picture of every slide for the PDF copy of the talk.   node export_pdf.mjs <folder> [4.2 4.3 ...]
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";
import { STORY } from "./src/story.js";

const folder = process.argv[2], PORT = 5323, WAIT = 8000, WINDOWS = 3;
const all = STORY.flatMap(({ steps }, part) => steps.map((_, step) => `${part + 1}.${step + 1}`));
const slides = process.argv.length > 3 ? process.argv.slice(3) : all;
const pause = (time) => new Promise((done) => setTimeout(done, time));
const server = await createServer({ logLevel: "error", server: { port: PORT, strictPort: true, hmr: false } });
await server.listen();

async function work(number) {
  const debug = 9340 + number;
  const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--no-first-run", "--window-size=1920,1080",
    `--remote-debugging-port=${debug}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "slides-"))}`, "about:blank"]);
  let page;
  while (!page) { await pause(300); page = await fetch(`http://127.0.0.1:${debug}/json`).then((r) => r.json()).then((all) => all.find((item) => item.type === "page")).catch(() => null); }
  const socket = new WebSocket(page.webSocketDebuggerUrl), answers = new Map();
  await new Promise((done) => (socket.onopen = done));
  socket.onmessage = ({ data }) => { const { id, result } = JSON.parse(data); answers.get(id)?.(result); };
  let id = 0;
  const send = (method, params = {}) => new Promise((done) => { answers.set(++id, done); socket.send(JSON.stringify({ id, method, params })); });
  await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  for (let i = number; i < slides.length; i += WINDOWS) {
    await send("Page.navigate", { url: `http://localhost:${PORT}/?slide=${i}#${slides[i]}` });
    // Wait for the slide itself, then for its movement.
    let ready = false;
    while (!ready) {
      await pause(200);
      ready = (await send("Runtime.evaluate", { expression: `location.search === "?slide=${i}" && !!document.querySelector("#copy")?.children.length` }))?.result?.value;
    }
    await pause(WAIT);
    const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 92 });
    writeFileSync(join(folder, `${String(all.indexOf(slides[i]) + 1).padStart(2, "0")}.jpg`), Buffer.from(data, "base64"));
  }
  chrome.kill();
}
await Promise.all(Array.from({ length: WINDOWS }, (_, i) => work(i)));
await server.close();
process.exit(0);
