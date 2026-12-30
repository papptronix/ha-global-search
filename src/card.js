// Global Search: one search bar for a Home Assistant dashboard. MIT License.
import { current, GLASS_ICON, panel, PATH } from "./panel.js";
import { BAR } from "./styles.js";
import { KINDS, ONLY } from "./things.js";

const VERSION = typeof __VERSION__ === "string" ? __VERSION__ : "dev"; // (the build puts the number in)
const LISTS = ["exclude", "confirm", "only", "may_be_offline"];
const LABEL = { placeholder: "Text in the bar", float: "Raised, for a dashboard's footer", shift: "Move the bar up or down", ai_search: "Search camera pictures with AI", only: "Search only these (none picked: everything)", confirm: "Ask first before using these", exclude: "Leave these out of the search", may_be_offline: "Never list these as offline" };
const HELP = { ai_search: "Needs Best Nest Camera, with an AI chosen in its settings. Your AI provider may charge for it", shift: "A CSS length, such as -8px", confirm: "Entity ids. * stands for anything: script.party*", exclude: "Entity ids. * stands for anything: sensor.*_battery", may_be_offline: "Labels, or entity ids with *" };

/** Searches that find something in this home: a room's lights, what is on, and what a door did last night. */
export function examples(h) {
  const E = h.entities || {}, D = h.devices || {}, S = Object.values(h.states || {}).filter((s) => !E[s.entity_id]?.hidden && !E[s.entity_id]?.entity_category), of = (p) => S.filter((s) => s.entity_id.startsWith(p)), room = (s) => h.areas?.[E[s.entity_id]?.area_id || D[E[s.entity_id]?.device_id]?.area_id]?.name, name = (s) => s?.attributes?.friendly_name;
  const lit = of("light."), rooms = lit.map(room).filter(Boolean), at = rooms.find((r) => /kitchen|living/i.test(r)) || rooms[0], locks = of("lock."), door = [...locks, ...of("binary_sensor.").filter((s) => s.attributes.device_class === "door")].map(name).filter((n) => n && n.length < 20).sort((a, b) => /front/i.test(b) - /front/i.test(a))[0];
  return [at && at.length < 18 && `${at.toLowerCase()} lights`, S.length > 0 && "what is on", door && `${door.toLowerCase()} last night`].filter(Boolean);
}

class GlobalSearchCard extends HTMLElement {
  static get version() { return VERSION; }
  static getStubConfig() { return {}; }
  static getConfigForm() {
    const names = { text: { multiple: true } }, kinds = { select: { multiple: true, options: Object.keys(ONLY).map((value) => ({ value, label: KINDS[ONLY[value]] })) } };
    return { schema: [{ name: "placeholder", selector: { text: {} } }, { name: "float", selector: { boolean: {} } }, { name: "shift", selector: { text: {} } }, { name: "ai_search", selector: { boolean: {} } }, { name: "only", selector: kinds }, { name: "confirm", selector: names }, { name: "exclude", selector: names }, { name: "may_be_offline", selector: names }], computeLabel: (s) => LABEL[s.name], computeHelper: (s) => HELP[s.name] };
  }
  setConfig(config) {
    for (const k of LISTS) if (config[k] != null && ![].concat(config[k]).every((x) => typeof x === "string")) throw new Error(`${k} must be a list of names`);
    const not = [].concat(config.only || []).find((k) => !(k in ONLY)); if (not != null) throw new Error(`only: "${not}" is not one of ${Object.keys(ONLY).join(", ")}`);
    if (config.pages != null && (typeof config.pages !== "object" || Array.isArray(config.pages) || !Object.values(config.pages).every((x) => typeof x === "string" && PATH.test(x)))) throw new Error("pages must give the path of a page for each thing");
    this._config = config; const shown = current(); if (shown && shown._host === this) shown.options(config); // a search that is open goes by the new options at once: what asks first
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${BAR}</style><div class="w"><button class="bar" aria-haspopup="dialog"><i>${GLASS_ICON}</i><span></span></button></div>`;
      this.shadowRoot.querySelector(".bar").addEventListener("click", (e) => { if (!this._hass) return; const p = panel(); p._host = this; p.open(this._hass, this._config, e.currentTarget); });
    }
    this._text = config.placeholder || "Search your home"; this._line = this.shadowRoot.querySelector("span"); this._line.textContent = this._text; this._line.className = "";
    this.shadowRoot.querySelector(".bar").setAttribute("aria-label", this._text); // (what it is called stays the same while it shows examples)
    clearTimeout(this._turn); if (this.isConnected && this._hass) this._examples();
    this.shadowRoot.querySelector(".w").classList.toggle("float", !!config.float);
    this.style.transform = ""; if (config.shift && typeof config.shift === "string") this.style.transform = `translateY(${config.shift})`; // nudges the bar in a dashboard's footer (what is no length is left out)
  }
  // An open search belongs to the card it was opened from. When the dashboard builds that card again, the new one
  // carries the search on: the one with the same options, so a second search bar on the page cannot take it over
  // with other ones (what asks first). No card like it any more: the search closes (disconnectedCallback).
  set hass(h) { const first = !this._hass; this._hass = h; if (first && this.isConnected) this._examples(); const p = current(); if (p && this.isConnected && (p._host === this || (!p._host?.isConnected && JSON.stringify(p._config) === JSON.stringify(this._config)))) { p._host = this; p.hass = h; } }
  connectedCallback() {
    this.shadowRoot?.querySelector(".w").classList.toggle("rtl", getComputedStyle(this).direction === "rtl");
    this._place(); addEventListener("resize", this._placed ||= () => this._place());
    if (typeof ResizeObserver === "function") { this._ro = new ResizeObserver(this._placed); this._ro.observe(this); } // it unfolds, or the page learns of the strip a moment later
    if (this._hass) this._examples();
  }
  // A folded iPhone Duo has its clock at the side of the screen, and Home Assistant keeps the strip under it empty.
  // There the bar of a dashboard's footer is a round button in that strip, on the line it always stands on, and the page
  // gets the bar's place. A phone held sideways has such a margin on both sides, for its camera: there it stays a bar.
  _place() {
    const w = this.shadowRoot?.querySelector(".w"); if (!w || !this.isConnected) return;
    const css = getComputedStyle(document.documentElement), inset = (side) => parseFloat(css.getPropertyValue(`--safe-area-inset-${side}`)) || 0, strip = inset("right");
    let n = this; while (n && n.localName !== "hui-view-footer") n = n.parentNode || n.host;
    const aside = !!n && strip >= 56 && inset("left") < 1;
    if (aside) w.style.setProperty("--aside", `${Math.round(this.getBoundingClientRect().right - innerWidth + (strip - 48) * 2 / 3)}px`); // (under the middle of the clock)
    if (aside === !!this._aside) return;
    this._aside = aside; w.classList.toggle("aside", aside);
  }
  // What can be typed, shown once when the page opens: three searches that fit this home, then the bar's own words again
  // and rest. Not with words of your own in the bar, in another language than the search's, or when things should not move.
  _examples() {
    clearTimeout(this._turn); if (this._config?.placeholder || this._aside) return;
    const h = this._hass, lang = h.locale?.language || h.language || "en"; if (!/^en\b/i.test(lang) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const show = examples(h).map((x) => `Try “${x}”`).concat(this._text); let i = 0;
    const next = () => { if (document.hidden) { this._turn = setTimeout(next, 3000); return; } const l = this._line, t = show[i++]; l.className = "out"; this._turn = setTimeout(() => { l.textContent = t; l.className = "in"; void l.offsetWidth; l.className = ""; if (i < show.length) this._turn = setTimeout(next, 3400); }, 300); };
    if (show.length > 1) this._turn = setTimeout(next, 3000);
  }
  disconnectedCallback() { clearTimeout(this._turn); removeEventListener("resize", this._placed); this._ro?.disconnect(); this._ro = null; if (this._line) { this._line.textContent = this._text; this._line.className = ""; } setTimeout(() => { const p = current(); if (p && p._host === this && !this.isConnected) p.close(); }, 1500); }
  getCardSize() { return 1; }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 4 }; }
}
if (!customElements.get("global-search-card")) { customElements.define("global-search-card", GlobalSearchCard); console.info(`%c Global Search %c ${VERSION} `, "color:#fff;background:#0a84ff;border-radius:4px 0 0 4px", "color:#0a84ff;background:#0a84ff26;border-radius:0 4px 4px 0"); }
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "global-search-card")) window.customCards.push({ type: "global-search-card", name: "Global Search", description: "One search bar: find anything and use it right there.", preview: true, documentationURL: "https://github.com/papptronix/ha-global-search" });
