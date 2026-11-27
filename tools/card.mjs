// Render an HTML string (JSON-encoded in a file) inside the live client and screenshot it. Used for docs/preview.png.
// Usage: node tools/card.mjs card.json out.png 1280 640
import { readFileSync, writeFileSync } from "node:fs";
const [file, out, w, h] = process.argv.slice(2);
const html = readFileSync(file, "utf8");
const t = (await (await fetch("http://127.0.0.1:9333/json")).json()).find((t) => t.type === "page" && t.url.includes("xpui"));
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const p = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); p.get(d.id)?.(d); };
const s = (method, params = {}) => new Promise((r) => { const i = ++id; p.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await s("Runtime.evaluate", { expression: `(()=>{document.getElementById("hl-card")?.remove();const d=document.createElement("div");d.id="hl-card";d.style.cssText="position:fixed;left:0;top:0;z-index:2147483647";d.innerHTML=${html};document.body.append(d);return 1})()` });
await new Promise((r) => setTimeout(r, 800));
const shot = await s("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: +w, height: +h, scale: 1 } });
writeFileSync(out, Buffer.from(shot.result.data, "base64"));
await s("Runtime.evaluate", { expression: `document.getElementById("hl-card")?.remove()` });
ws.close();
console.log("saved", out);
