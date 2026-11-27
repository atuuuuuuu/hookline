import React from "react";
import { DEFAULTS, Settings, Snap, clearTrims, getSettings, onSettings, setSettings, trimCount } from "./settings";

export const MOD = /Mac/i.test(navigator.platform) ? "⌥" : "Alt+";

function Toggle({ id, checked, onChange }: { id: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="hl-toggle">
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="hl-toggle-track"><span className="hl-toggle-knob" /></span>
    </label>
  );
}

function Row({ id, title, hint, children }: { id: string; title: string; hint: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="hl-row">
      <div className="hl-row-text">
        <label htmlFor={id} className="encore-text encore-text-body-medium hl-row-title">{title}</label>
        <span className="encore-text encore-text-body-small hl-row-hint">{hint}</span>
      </div>
      <div className="hl-row-control">{children}</div>
    </div>
  );
}

function Panel() {
  const [s, setS] = React.useState<Settings>(getSettings());
  const [trims, setTrims] = React.useState(trimCount());
  React.useEffect(() => onSettings((next) => { setS(next); setTrims(trimCount()); }), []);
  const toggle = (key: keyof Settings, title: string, hint: React.ReactNode, disabled = false) => (
    <Row id={`hl-${key}`} title={title} hint={hint}>
      <Toggle id={`hl-${key}`} checked={!!s[key] && !disabled} onChange={(v) => setSettings({ [key]: v })} />
    </Row>
  );

  return (
    <div className="hl-settings">
      <p className="encore-text encore-text-body-small hl-intro">
        Right-click the progress bar for every Hookline action: loop a part, set a song's start and end, or jump to the hook.
      </p>

      <h2 className="encore-text encore-text-body-medium-bold hl-heading">Song map</h2>
      {toggle("showSections", "Show song parts", "Colored blocks above the progress bar. Parts that repeat, like a chorus, share a shade.")}
      {toggle("markHook", "Highlight the hook", "Colors the part that sounds like the chorus in your theme's accent color.")}
      {toggle("clickToJump", "Click a part to jump to it", "Turn off if you only want to look at the blocks.")}

      <h2 className="encore-text encore-text-body-medium-bold hl-heading">Loops</h2>
      <Row id="hl-snap" title="Snap loop edges to" hint="Keeps loops in time with the music, so they repeat without a stumble.">
        <select id="hl-snap" className="hl-select" value={s.snap} onChange={(e) => setSettings({ snap: e.target.value as Snap })}>
          <option value="beat">Beat</option>
          <option value="bar">Bar</option>
          <option value="off">Off (exact spot)</option>
        </select>
      </Row>

      <h2 className="encore-text encore-text-body-medium-bold hl-heading">Start and end points</h2>
      {toggle("useTrims", "Use start and end points", "Songs begin and stop where you set them, every time they play. Skips long intros and silent endings.")}
      <Row id="hl-clear" title="Saved songs" hint={trims === 1 ? "1 song has a start or end point." : `${trims} songs have start or end points.`}>
        <button id="hl-clear" className="hl-button" disabled={!trims} onClick={() => clearTrims()}>Clear all</button>
      </Row>

      <h2 className="encore-text encore-text-body-medium-bold hl-heading">Keyboard</h2>
      {toggle("shortcuts", "Shortcuts", <><kbd>{MOD}L</kbd> loop the part that's playing, <kbd>{MOD}H</kbd> jump to the hook.</>)}

      <div className="hl-footer">
        <button className="hl-button hl-button-quiet" onClick={() => setSettings(DEFAULTS)}>Reset to defaults</button>
      </div>
    </div>
  );
}

export function openSettings() {
  Spicetify.PopupModal.display({ title: "Hookline", content: <Panel />, isLarge: true });
}
