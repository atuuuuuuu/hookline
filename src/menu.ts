// Right-click menu for the progress bar. Uses Spotify's own context-menu classes so it looks
// native and every theme that styles Spotify's menus styles this one too.

export type MenuEntry = { label: string; run: () => void } | "divider";

let open: HTMLElement | null = null;
let cleanup: (() => void) | null = null;

export function closeMenu() {
  cleanup?.();
  cleanup = null;
  open?.remove();
  open = null;
}

export function openMenu(x: number, y: number, entries: MenuEntry[]) {
  closeMenu();
  const wrap = document.createElement("div");
  wrap.className = "hl-menu";
  const ul = document.createElement("ul");
  ul.className = "main-contextMenu-menu";
  ul.setAttribute("role", "menu");
  ul.tabIndex = -1;

  entries.forEach((entry, i) => {
    if (entry === "divider") {
      if (i === 0 || entries[i - 1] === "divider") return;
      const sep = document.createElement("li");
      sep.className = "hl-menu-divider";
      sep.setAttribute("role", "separator");
      ul.append(sep);
      return;
    }
    const li = document.createElement("li");
    li.className = "main-contextMenu-menuItem";
    li.setAttribute("role", "presentation");
    const btn = document.createElement("button");
    btn.className = "main-contextMenu-menuItemButton";
    btn.setAttribute("role", "menuitem");
    btn.tabIndex = -1;
    const label = document.createElement("span");
    label.className = "encore-text encore-text-body-small main-contextMenu-menuItemLabel";
    label.textContent = entry.label;
    btn.append(label);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeMenu();
      entry.run();
    });
    li.append(btn);
    ul.append(li);
  });
  wrap.append(ul);
  document.body.append(wrap);

  // open upward from the cursor (the bar is at the bottom of the window), kept inside the viewport
  const r = wrap.getBoundingClientRect();
  wrap.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
  wrap.style.top = `${Math.max(8, Math.min(y - r.height, innerHeight - r.height - 8))}px`;

  const buttons = [...ul.querySelectorAll<HTMLButtonElement>("button")];
  ul.focus(); // arrow keys move into the items; a mouse open shouldn't pre-highlight one
  const onKey = (e: KeyboardEvent) => {
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") closeMenu();
    else if (e.key === "ArrowDown") buttons[(i + 1) % buttons.length]?.focus();
    else if (e.key === "ArrowUp") buttons[(i < 0 ? buttons.length : i) - 1]?.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const onDown = (e: Event) => { if (!wrap.contains(e.target as Node)) closeMenu(); };
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onDown, true);
  window.addEventListener("blur", closeMenu);
  window.addEventListener("resize", closeMenu);
  cleanup = () => {
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onDown, true);
    window.removeEventListener("blur", closeMenu);
    window.removeEventListener("resize", closeMenu);
  };
  open = wrap;
}
