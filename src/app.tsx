import "./style.css";
import { start } from "./hookline";

const ready = () =>
  typeof Spicetify?.Player?.addEventListener === "function" && Spicetify.Player.data !== undefined && !!Spicetify.LocalStorage && typeof Spicetify.showNotification === "function";

async function main() {
  // wait up to 30 s for the Spicetify APIs and the player to exist
  for (let i = 0; i < 300 && !ready(); i++) await new Promise((r) => setTimeout(r, 100));
  if (!ready()) {
    console.warn("[Hookline] Spicetify APIs did not load, so Hookline is turned off for this session.");
    return;
  }
  try {
    start();
  } catch (e) {
    console.warn("[Hookline] could not start and turned itself off:", e);
  }
}

export default main;
