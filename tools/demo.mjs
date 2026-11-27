// Drives the README demo in the live client over one CDP session (closing a session drops hover state).
// Draws a cursor overlay because window captures do not include the real cursor.
// Usage: node tools/demo.mjs   (record frames in parallel with tools/record.sh)
const PORT = process.env.CDP_PORT || 9333;
const t = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page" && t.url.includes("xpui"));
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); pending.get(d.id)?.(d); pending.delete(d.id); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CURSOR = `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2l15 11-6.5 1.2L16.5 21l-3 1.4-3.6-6.8L4 20z" fill="#fff" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
await js(`(()=>{document.getElementById('hl-cursor')?.remove();const c=document.createElement('div');c.id='hl-cursor';c.innerHTML=${JSON.stringify(CURSOR)};c.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;left:0;top:0;transform:translate(-3px,-2px)';document.body.append(c);return 1})()`);

// dim the page above the player so the demo reads at GIF size; it lives inside Spotify's root at z 4,
// under Spotify's toasts (z 5) so they stay readable, and under Hookline's menu and tooltip
await js(`(()=>{document.getElementById('hl-dim')?.remove();const f=document.querySelector('[data-testid=now-playing-bar]')||document.querySelector('footer');const top=f?Math.round(f.getBoundingClientRect().top):innerHeight-90;const d=document.createElement('div');d.id='hl-dim';d.style.cssText='position:fixed;left:0;right:0;top:0;height:'+top+'px;z-index:4;pointer-events:none;background:rgba(var(--spice-rgb-main,18,18,18),.92)';let root=f;while(root&&root.parentElement!==document.body)root=root.parentElement;(root||document.body).append(d);return top})()`);

let pos = [900, 700];
async function moveTo(x, y, ms = 600) {
  const steps = Math.max(1, Math.round(ms / 25));
  const [x0, y0] = pos;
  for (let i = 1; i <= steps; i++) {
    const k = i / steps, e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; // ease in-out
    const cx = x0 + (x - x0) * e, cy = y0 + (y - y0) * e;
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: cx, y: cy, button: "none" });
    await js(`(()=>{const c=document.getElementById('hl-cursor');c.style.left='${cx}px';c.style.top='${cy}px';return 1})()`);
    await sleep(25);
  }
  pos = [x, y];
}
async function click(button = "left") {
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: pos[0], y: pos[1], button, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pos[0], y: pos[1], button, clickCount: 1 });
}
async function drag(x, y, ms = 900) {
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: pos[0], y: pos[1], button: "left", clickCount: 1 });
  const steps = Math.round(ms / 30), [x0, y0] = pos;
  for (let i = 1; i <= steps; i++) {
    const cx = x0 + ((x - x0) * i) / steps, cy = y0 + ((y - y0) * i) / steps;
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: cx, y: cy, button: "left", buttons: 1 });
    await js(`(()=>{const c=document.getElementById('hl-cursor');c.style.left='${cx}px';c.style.top='${cy}px';return 1})()`);
    await sleep(30);
  }
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  pos = [x, y];
}
const center = (sel, i = 0) => js(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})][${i}];if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]})()`);

// scene: a clean start just before the hook
await js(`(async()=>{Spicetify.Player.setVolume(0);if(!Spicetify.Player.isPlaying())Spicetify.Player.play();await new Promise(r=>setTimeout(r,800));if(document.querySelector('.hl-loop'))document.querySelector('.hl-playbar-btn').click();const d=await Spicetify.getAudioData();Spicetify.Player.seek(Math.round(d.sections[1].start*1000)+2000);return 1})()`);
await sleep(1200);

const segCount = await js(`document.querySelectorAll('.hl-sec').length`);
const hookIndex = await js(`[...document.querySelectorAll('.hl-sec')].findIndex(e=>e.classList.contains('is-hook'))`);

// 1. glide along the song map: tooltips name each part
for (let i = 0; i < segCount; i += Math.max(1, Math.floor(segCount / 5))) {
  const [x, y] = await center(".hl-sec", i);
  await moveTo(x, y, 450);
  await sleep(500);
}
// 2. click the hook to jump there
const [hx, hy] = await center(".hl-sec", hookIndex);
await moveTo(hx, hy, 500);
await sleep(700);
await click();
await sleep(900);
// 3. right-click the bar and loop the part
await moveTo(hx, hy + 8, 300);
await click("right");
await sleep(1300);
const [mx, my] = await center(".hl-menu button", 0);
await moveTo(mx, my, 500);
await sleep(400);
await click();
await sleep(1800);
// 4. drag the loop end to tighten it
const [ex, ey] = await center(".hl-handle", 1);
await moveTo(ex, ey, 500);
await sleep(500);
await drag(ex - 45, ey, 900);
await sleep(1600);
// 5. the playbar button turns the loop off
const [bx, by] = await center(".hl-playbar-btn");
await moveTo(bx, by, 700);
await sleep(700);
await click();
await sleep(1200);
await moveTo(bx - 120, by - 120, 500);
await sleep(600);
await js(`(()=>{document.getElementById('hl-cursor')?.remove();document.getElementById('hl-dim')?.remove();return 1})()`);
ws.close();
console.log("demo done");
