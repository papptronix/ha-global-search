// Global Search: one search bar for a Home Assistant dashboard. MIT License.
import { current, GLASS_ICON, panel, PATH } from "./panel.js";
import { BAR } from "./styles.js";
import { KINDS, ONLY } from "./things.js";

const VERSION = typeof __VERSION__ === "string" ? __VERSION__ : "dev"; // (the build puts the number in)
const LISTS = ["exclude", "confirm", "only", "may_be_offline"];
const LABEL = { placeholder: "Text in the bar", float: "Raised, for a dashboard's footer", shift: "Move the bar up or down", only: "Search only these (none picked: everything)", confirm: "Ask first before using these", exclude: "Leave these out of the search", may_be_offline: "Never list these as offline" };
const HELP = { shift: "A CSS length, such as -8px", confirm: "Entity ids. * stands for anything: script.party*", exclude: "Entity ids. * stands for anything: sensor.*_battery", may_be_offline: "Labels, or entity ids with *" };

class GlobalSearchCard extends HTMLElement {
  static get version() { return VERSION; }
  static getStubConfig() { return {}; }
  static getConfigForm() {
    const names = { text: { multiple: true } }, kinds = { select: { multiple: true, options: Object.keys(ONLY).map((value) => ({ value, label: KINDS[ONLY[value]] })) } };
    return { schema: [{ name: "placeholder", selector: { text: {} } }, { name: "float", selector: { boolean: {} } }, { name: "shift", selector: { text: {} } }, { name: "only", selector: kinds }, { name: "confirm", selector: names }, { name: "exclude", selector: names }, { name: "may_be_offline", selector: names }], computeLabel: (s) => LABEL[s.name], computeHelper: (s) => HELP[s.name] };
  }
  setConfig(config) {
    for (const k of LISTS) if (config[k] != null && ![].concat(config[k]).every((x) => typeof x === "string")) throw new Error(`${k} must be a list of names`);
    const not = [].concat(config.only || []).find((k) => !(k in ONLY)); if (not != null) throw new Error(`only: "${not}" is not one of ${Object.keys(ONLY).join(", ")}`);
    if (config.pages != null && (typeof config.pages !== "object" || Array.isArray(config.pages) || !Object.values(config.pages).every((x) => typeof x === "string" && PATH.test(x)))) throw new Error("pages must give the path of a page for each thing");
    this._config = config; const shown = current(); if (shown && shown._host === this) shown.options(config); // a search that is open goes by the new options at once: what asks first
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${BAR}</style><div class="w"><button class="bar" aria-haspopup="dialog">${GLASS_ICON}<span></span></button></div>`;
      this.shadowRoot.querySelector(".bar").addEventListener("click", (e) => { if (!this._hass) return; const p = panel(); p._host = this; p.open(this._hass, this._config, e.currentTarget); });
    }
    this.shadowRoot.querySelector("span").textContent = config.placeholder || "Search your home";
    this.shadowRoot.querySelector(".w").classList.toggle("float", !!config.float);
    this.style.transform = ""; if (config.shift && typeof config.shift === "string") this.style.transform = `translateY(${config.shift})`; // nudges the bar in a dashboard's footer (what is no length is left out)
  }
  // An open search belongs to the card it was opened from. When the dashboard builds that card again, the new one
  // carries the search on: the one with the same options, so a second search bar on the page cannot take it over
  // with other ones (what asks first). No card like it any more: the search closes (disconnectedCallback).
  set hass(h) { this._hass = h; const p = current(); if (p && this.isConnected && (p._host === this || (!p._host?.isConnected && JSON.stringify(p._config) === JSON.stringify(this._config)))) { p._host = this; p.hass = h; } }
  disconnectedCallback() { setTimeout(() => { const p = current(); if (p && p._host === this && !this.isConnected) p.close(); }, 1500); }
  getCardSize() { return 1; }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 4 }; }
}
if (!customElements.get("global-search-card")) { customElements.define("global-search-card", GlobalSearchCard); console.info(`%c Global Search %c ${VERSION} `, "color:#fff;background:#0a84ff;border-radius:4px 0 0 4px", "color:#0a84ff;background:#0a84ff26;border-radius:0 4px 4px 0"); }
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "global-search-card")) window.customCards.push({ type: "global-search-card", name: "Global Search", description: "One search bar: find anything and use it right there.", preview: true, documentationURL: "https://github.com/papptronix/ha-global-search" });
