// Dev helper: run JS / screenshot / read console in the live Spotify client over CDP.
// Usage: node tools/cdp.mjs eval "<js>" | shot <out.png> [x,y,w,h] | console <seconds>
import { writeFileSync } from "node:fs";
const PORT = process.env.CDP_PORT || 9333;
const [cmd, arg] = process.argv.slice(2);
const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const page = targets.find((t) => t.type === "page" && t.url.includes("xpui")) || targets.find((t) => t.type === "page");
if (!page) throw new Error("no Spotify page target");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map(); const events = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } else events.push(d); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
if (cmd === "eval") {
  const res = await send("Runtime.evaluate", { expression: arg, awaitPromise: true, returnByValue: true });
  const r = res.result;
  console.log(r?.exceptionDetails ? "EXCEPTION: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) : JSON.stringify(r?.result?.value ?? r?.result?.description, null, 1));
} else if (cmd === "click" || cmd === "rclick" || cmd === "move" || cmd === "drag") {
  // click x,y | rclick x,y | move x,y | drag x1,y1,x2,y2  (CSS pixels, real input events)
  const n = arg.split(",").map(Number);
  const button = cmd === "rclick" ? "right" : "left";
  const ev = (type, x, y, extra = {}) => send("Input.dispatchMouseEvent", { type, x, y, button, clickCount: 1, ...extra });
  await ev("mouseMoved", n[0] - 30, n[1] - 30, { button: "none" }); // come from elsewhere so enter/hover fire
  await ev("mouseMoved", n[0], n[1], { button: "none" });
  if (cmd !== "move") {
    await ev("mousePressed", n[0], n[1]);
    if (cmd === "drag") for (let i = 1; i <= 10; i++) await ev("mouseMoved", n[0] + ((n[2] - n[0]) * i) / 10, n[1] + ((n[3] - n[1]) * i) / 10);
    await ev("mouseReleased", cmd === "drag" ? n[2] : n[0], cmd === "drag" ? n[3] : n[1]);
  }
  if (cmd === "move" && process.argv[4]) {
    // move x,y out.png x,y,w,h : hover and screenshot in the same session (closing a session drops hover)
    await new Promise((r) => setTimeout(r, 400));
    const [cx, cy, cw, ch] = process.argv[5].split(",").map(Number);
    const res = await send("Page.captureScreenshot", { format: "png", clip: { x: cx, y: cy, width: cw, height: ch, scale: 2 } });
    writeFileSync(process.argv[4], Buffer.from(res.result.data, "base64"));
  }
  console.log("ok");
} else if (cmd === "key") {
  // key "Alt+KeyL"  (real key events; modifiers Alt=1 Ctrl=2 Meta=4 Shift=8)
  const parts = arg.split("+"); const code = parts.pop();
  const mods = parts.reduce((m, p) => m | ({ Alt: 1, Ctrl: 2, Meta: 4, Shift: 8 })[p], 0);
  const key = code.startsWith("Key") ? code.slice(3).toLowerCase() : code;
  const keyCode = code.startsWith("Key") ? key.toUpperCase().charCodeAt(0) : ({ Escape: 27 })[code] || 0;
  await send("Input.dispatchKeyEvent", { type: "rawKeyDown", code, key, modifiers: mods, windowsVirtualKeyCode: keyCode });
  await send("Input.dispatchKeyEvent", { type: "keyUp", code, key, modifiers: mods, windowsVirtualKeyCode: keyCode });
  console.log("ok");
} else if (cmd === "shot") {
  const clip = process.argv[4] ? (([x, y, width, height]) => ({ x, y, width, height, scale: 2 }))(process.argv[4].split(",").map(Number)) : undefined;
  const res = await send("Page.captureScreenshot", { format: "png", ...(clip && { clip }) });
  writeFileSync(arg, Buffer.from(res.result.data, "base64")); console.log("saved", arg);
} else if (cmd === "console") {
  await send("Runtime.enable"); await send("Log.enable");
  if (process.argv[4] === "reload") await send("Page.reload", { ignoreCache: true });
  await new Promise((r) => setTimeout(r, (Number(arg) || 5) * 1000));
  for (const e of events) {
    if (e.method === "Runtime.consoleAPICalled") console.log(`[${e.params.type}]`, e.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300), "@", e.params.stackTrace?.callFrames?.[0]?.url || "?");
    if (e.method === "Runtime.exceptionThrown") { const x = e.params.exceptionDetails; console.log("[exception]", (x.exception?.description || x.text).slice(0, 300), "@", x.url || x.stackTrace?.callFrames?.[0]?.url || "?"); }
    if (e.method === "Log.entryAdded") console.log(`[log:${e.params.entry.level}]`, e.params.entry.text.slice(0, 200), "@", (e.params.entry.url || "").slice(0, 120));
  }
}
ws.close();
