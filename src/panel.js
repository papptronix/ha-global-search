// The search panel: over the whole page on a phone, with the field just above the keyboard; in the middle on a big screen.
import { canDim, controlOf, dimOf, doorDevices, listed } from "./actions.js";
import { byName, dict, makeIndex, marked, norm, plural, wordsOf } from "./match.js";
import { active, domainOf, mayBeAway, meant, read, unfinished } from "./meant.js";
import { askPictures, hasRecordings, lookBack, notable, readWhen, tell, unrun, watchOf, zoneOf } from "./past.js";
import { isGroup, roomGroup, roomOf, roomSays, together } from "./room.js";
import { askServer, entityThings, KINDS, onlyOf, otherThings, WHAT, wordOf } from "./things.js";
import { scores, used } from "./usage.js";
import { PANEL } from "./styles.js";

const GLASS = "M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z";
const CROSS = "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z";
export const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const GLASS_ICON = icon(GLASS);
// Typed, these mean the reading itself is wanted.
const READING = dict({ temp: "temperature", temps: "temperature", temperature: "temperature", humidity: "humidity", humid: "humidity", battery: "battery", batteries: "battery", power: "power", watt: "power", watts: "power", energy: "energy", co2: "carbon_dioxide", pm25: "pm25", lux: "illuminance" });
// What is worth telling as the last thing that happened somewhere.
const NEWS = (hass, id) => ["lock", "cover", "person", "alarm_control_panel", "vacuum"].includes(id.split(".")[0]) || (id.startsWith("binary_sensor.") && ["door", "garage_door", "window", "opening", "lock", "motion", "occupancy", "presence", "moisture", "smoke"].includes(hass.states[id]?.attributes.device_class)), LIVES = ["light", "switch", "lock", "cover", "person", "vacuum", "media_player", "binary_sensor", "input_boolean", "fan", "valve", "alarm_control_panel"];
const WIDE = "(min-width: 700px) and (min-height: 500px)", KEPT = 48 * 6e4; // a signed picture address lives an hour
export const PATH = /^\/(?![\/\\])\S*$/; // a path of this Home Assistant, nowhere else (a tab or a line break inside one is dropped by the browser: "/\t/elsewhere")
const MUTE = "Not answering", OWN_PAGE = ["media_player", "vacuum"]; // what a page of its own does better than one button in a row
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
// Lights have a section of their own, right under the top hit: after the thing itself they are what is changed most.
const NAMES = { ...KINDS, light: "Lights" }, shelfOf = (t) => (t.kind === "control" && t.entity?.startsWith("light.") ? "light" : t.kind);

const COLOUR = dict({ light: "#ff9f0a", switch: "#30b0c7", input_boolean: "#30b0c7", fan: "#32ade6", cover: "#a2845e", lock: "#34c759", climate: "#ff6b35", media_player: "#ff2d55", vacuum: "#5856d6", humidifier: "#32ade6", valve: "#007aff", camera: "#48484a", scene: "#af52de", script: "#5e5ce6", automation: "#5e5ce6", button: "#8e8e93",
  person: "#34c759", weather: "#0a84ff", calendar: "#ff3b30", todo: "#ff9500", area: "#34c759", device: "#636366", integration: "#007aff", page: "#8e8e93", action: "#636366", run_: "#5e5ce6", event: "#48484a" });
const empty = (n, ...kids) => { n.textContent = ""; n.append(...kids); }; // (replaceChildren, for browsers that have none)
const english = (hass) => /^en\b/i.test(hass.locale?.language || hass.language || "en");
// The way the typed words run: Hebrew or Arabic from the right, other letters from the left, "" when nothing says.
const FROM_RIGHT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/, wayOf = (s) => { const m = /\p{L}/u.exec(s); return m ? (FROM_RIGHT.test(m[0]) ? "rtl" : "ltr") : ""; };
// Has it something to switch or run? Asked of every thing at every letter, so it is worked out once for a state.
const HANDY = new WeakMap(), handy = (st) => { if (!st) return false; let v = HANDY.get(st); if (v === undefined) HANDY.set(st, (v = !!controlOf(st))); return v; };

class GlobalSearchPanel extends HTMLElement {
  constructor() {
    super();
    const r = this.attachShadow({ mode: "open" });
    r.innerHTML = `<style>${PANEL}</style><dialog aria-label="Search"><div class="glass"></div><div class="sheet"><div class="list"><div class="rows"></div></div><div class="say" role="status"></div><div class="in"><div class="box"><span class="lens">${icon(GLASS)}<i></i></span><button class="room" hidden><span class="rn"></span><span class="rx" aria-hidden="true">✕</span></button><span class="f"><span class="ghost" aria-hidden="true"><i></i><span></span></span><input type="text" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Search"></span><button class="x" aria-label="Clear" hidden>${icon(CROSS)}</button></div><button class="close" aria-label="Close">${icon(CROSS)}</button></div></div></dialog>`;
    const $ = (q) => r.querySelector(q);
    this._d = $("dialog"); this._list = $(".list"); this._rows = $(".rows"); this._box = $(".box"); this._in = $("input"); this._x = $(".x"); this._sheet = $(".sheet"); this._glass = $(".glass"); this._ghost = $(".ghost"); this._roomB = $(".room"); this._roomN = $(".rn"); this._say = $(".say"); this._shown = []; this._signed = new Map(); this._turn = 0;
    this._in.addEventListener("input", () => { this._sel = 0; this._kind = null; this._find(); this._list.scrollTop = 0; this._settle(150); });
    this._in.addEventListener("keydown", (e) => this._key(e));
    this._in.addEventListener("keyup", (e) => { if (e.key === "Backspace") this._bsDown = false; }); this._in.addEventListener("blur", () => { this._bsDown = false; });
    this._x.addEventListener("click", () => { this._settle(); this._in.value = ""; this._in.focus(); this._find(); });
    this._roomB.addEventListener("click", () => { this._settle(); this._room = null; this._in.focus(); this._find(); });
    $(".close").addEventListener("click", () => this.close());
    this._d.addEventListener("close", () => this._closed());
    // Nothing acts right after the screen has changed: the second half of a double tap would hit what just came under the
    // finger. And a key held down counts once.
    this._sheet.addEventListener("click", (e) => { if (performance.now() < this._ready && !e.target.closest?.(".in")) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    this._rows.addEventListener("keydown", (e) => { if (e.repeat && ["Enter", " "].includes(e.key)) e.preventDefault(); });
    const away = (e) => [this._d, this._glass, this._list, this._rows].includes(e.target);
    this._d.addEventListener("pointerdown", (e) => { this._onAway = away(e); });
    this._d.addEventListener("click", (e) => { if (away(e) && this._onAway && performance.now() >= this._ready) this.close(); });
    this._leave = () => this._d.open && this.close();
    this._list.addEventListener("touchmove", () => { if (this._in === r.activeElement && this._list.scrollHeight > this._list.clientHeight + 4) this._in.blur(); }, { passive: true }); // scrolling the results puts the keyboard away
    this._fitted = () => this._fit();
    // A browser without <dialog> (Safari before 15.4): the same sheet, opened and closed by hand, and told to be a
    // dialog. Nothing holds the page behind it still there, so Tab is kept inside by hand too; and when the focus has
    // fallen out of the sheet (the row that had it is gone), Tab brings it back to the field and Escape still closes.
    if (!this._d.showModal) {
      const d = this._d, stray = (e) => { if (!d.open || e.defaultPrevented || e.composedPath().includes(d)) return; if (e.key === "Tab") { e.preventDefault(); this._in.focus(); } else if (e.key === "Escape") d.close(); };
      Object.defineProperty(d, "open", { get: () => d.hasAttribute("open") }); d.showModal = () => { d.setAttribute("open", ""); document.addEventListener("keydown", stray, true); }; d.close = () => { if (d.open) { d.removeAttribute("open"); document.removeEventListener("keydown", stray, true); d.dispatchEvent(new Event("close")); } }; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
      d.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !e.defaultPrevented) d.close();
        else if (e.key === "Tab" && !e.defaultPrevented) { const stops = [...d.querySelectorAll("button, input")].filter((x) => !x.disabled && x.getClientRects().length), at = stops.indexOf(r.activeElement), to = e.shiftKey ? at <= 0 && stops[stops.length - 1] : at === stops.length - 1 && stops[0]; if (to) { e.preventDefault(); to.focus(); } }
      });
    }
    // Home Assistant's icons can come after the first rows: until then a row shows a letter.
    for (const tag of ["ha-icon", "ha-state-icon"]) if (!customElements.get(tag)) customElements.whenDefined(tag).then(() => this._icons());
  }
  _icons() { for (const r of this._shown) if (r.icon?.tagName === "SPAN" && r.n.isConnected && !r.ic.querySelector("img")) { r.icon.remove(); r.icon = null; this._paint(r); } }

  _settle(ms = 380) { this._ready = performance.now() + ms; }

  // Called inside the tap, or an iPhone won't bring up its keyboard.
  open(hass, config, from) {
    this._hass = hass; this._config = config; this._from = this._bar = from; this._settle();
    const names = Object.values(hass.states).map((x) => x.attributes.friendly_name).join("|"); if (names !== this._names) { this._names = names; this._entOf = null; } // something was renamed
    if (this._conn !== hass.connection) { this._conn = hass.connection; hass.connection?.addEventListener?.("ready", () => this._signed.clear()); } // after a restart old picture addresses are refused
    window.addEventListener("popstate", this._leave); window.addEventListener("location-changed", this._leave);
    this._in.value = ""; this._in.placeholder = config.placeholder || "Search your home"; this._room = null; this._kind = null; this._sel = 0; this._said = null; this._past = null;
    if (!this._d.open) this._d.showModal();
    this._d.classList.toggle("rtl", getComputedStyle(this).direction === "rtl"); // Hebrew, Arabic: the same sheet, mirrored
    from?.classList.add("away");
    this._in.focus();
    for (const t of [window.visualViewport, window]) t?.addEventListener("resize", this._fitted); window.visualViewport?.addEventListener("scroll", this._fitted);
    this._fit(); this._find();
    // (results already there wait for the next letter: rows never change under a finger)
    // (the names of labels are asked for only when the card's options use any; when they come to use some, at the next opening)
    const labels = [].concat(config.may_be_offline || []).length > 0;
    if (!this._asked || Date.now() - this._asked > 6e5 || (labels && !this._labelled)) { this._asked = Date.now(); this._labelled = labels; this._asking = !this._more; this._busy(); askServer(hass, { labels }).then((m) => { this._asking = false; if (labels && !m.labels) this._labelled = false; this._told(m); if (this._d.open && !this._shown.length && !this._waiting && this._in.value) this._show(); this._busy(); }, () => { this._asking = false; this._busy(); }); }
  }
  // What the server said: integrations, pages, the names of labels. The index is made again only when it is not what
  // it said the last time. Rows already there stay where they are; one that now has a page of its own says "Open".
  _told(m) {
    if (!m.entries || !m.views) this._asked = 0;
    const more = { entries: m.entries || this._more?.entries, views: m.views || this._more?.views, labels: m.labels || this._more?.labels }, key = JSON.stringify(more);
    if (key === this._moreKey) return;
    this._more = more; this._moreKey = key; this._othersOf = null;
    if (this._d.open && this._in.value && !this._shown.length) { this._said = null; this._find(); } else if (this._d.open) { this._index(); for (const r of this._shown) if (r.it.entity && !r.it.past && !r.busy) this._paint(r); }
  }
  // The card's options changed under an open search: it goes by the new ones at once (what asks first, what is left
  // out). The same options given again change nothing: no row moves.
  options(config) { const same = JSON.stringify(config) === JSON.stringify(this._config); this._config = config; if (this._d.open && !same) { this._said = null; this._find(); } }
  close() { this._d.close(); }
  _closed() { clearTimeout(this._later); this._turn++; this._waiting = false; this._late = this._looking = this._bone = null; this._busy(); this._said = null; this._say.textContent = ""; window.removeEventListener("popstate", this._leave); window.removeEventListener("location-changed", this._leave); for (const t of [window.visualViewport, window]) t?.removeEventListener("resize", this._fitted); window.visualViewport?.removeEventListener("scroll", this._fitted); empty(this._rows); this._shown = []; this._bar?.classList.remove("away"); this._from?.focus?.({ preventScroll: true }); }
  _fit() { // the part of the screen the keyboard leaves
    const v = window.visualViewport; if (!v || matchMedia(WIDE).matches) { this._sheet.style.height = this._sheet.style.top = ""; return; }
    const keys = innerHeight - v.height > 120 || v.offsetTop > 60;
    this._sheet.style.height = `${v.height}px`; this._sheet.style.top = `${v.offsetTop}px`; this._d.style.setProperty("--gs-low", keys ? "0px" : "var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))");
  }

  set hass(h) {
    const old = this._hass; this._hass = h;
    if (!this._d.open || !old) return;
    for (const r of this._shown) if ((r.it.entity && h.states[r.it.entity] !== old.states[r.it.entity]) || (r.it.lights || r.watch)?.some((e) => h.states[e] !== old.states[e])) this._paint(r);
    if (this._note?.isConnected && this._lead && this._moved(h.states, old.states)) this._fresh();
  }
  // Did anything change that a line like "Nothing is open." can be about? Not a reading (a power meter ticks all
  // day): only what a thing is, or that it went away or came back.
  _moved(a, b) {
    if (a === b) return false;
    for (const id in a) { const x = a[id], y = b[id]; if (x !== y && (!y || (x.state !== y.state && (!id.startsWith("sensor.") || x.state === "unavailable" || y.state === "unavailable")))) return true; }
    for (const id in b) if (!(id in a)) return true;
    return false;
  }
  // The line ("Nothing is unlocked.") stays true while the search is open: when a door unlocks under it, its words
  // change, and the heading over the rows with them. No row moves.
  _fresh() {
    const was = this._lead, g = this._group(was.q), line = !g ? "" : g.line || (!g.say ? "" : g.count === 1 ? `${g.first.title} is ${g.say} now.` : g.count ? `${g.count} are ${g.say} now.` : ""); // (no state left to tell of: no claim)
    const same = (g?.mute ?? "") === was.mute; // the same things answer as when it was shown: else a heading says no more than what they are ("Locks")
    if (this._restH) this._restH.textContent = g?.none && same ? was.rest : was.what || was.rest; if (this._muteH) this._muteH.textContent = same ? MUTE : was.what || MUTE;
    if (line === this._line) return;
    this._line = line; this._note.textContent = line; this._tell();
  }

  // The names seldom change; states do all the time. So the index is made again only when something is new.
  _index() {
    const h = this._hass, n = Object.keys(h.states).length, c = JSON.stringify([this._config.exclude, this._config.only, this._config.pages, h.language, location.pathname.split("/")[1]]);
    if (this._entOf !== h.entities || this._devOf !== h.devices || this._areaOf !== h.areas || this._floorOf !== h.floors || this._panelOf !== h.panels || this._locOf !== h.localize || this._n !== n || this._c !== c) { this._entOf = h.entities; this._devOf = h.devices; this._areaOf = h.areas; this._floorOf = h.floors; this._panelOf = h.panels; this._locOf = h.localize; this._n = n; this._c = c; this._ents = entityThings(h, this._config); this._doors = doorDevices(h); this._othersOf = null; }
    if (this._othersOf !== h.services) { this._othersOf = h.services; const only = onlyOf(this._config), all = this._paged([...this._ents, ...otherThings(h, this._more)], only); this._every = all; this._all = only.length ? all.filter((t) => only.includes(t.kind)) : all; this._search = makeIndex(this._all); this._byId = new Map(this._all.map((t) => [t.id, t])); this._rooms = new Map(all.filter((t) => t.kind === "area").map((t) => [t.id, t])); this._wide = {}; }
  }
  // With `only`, two things still go by everything there is: what happened is asked of whatever the words find, shown
  // or not ("front door" under only: activity), and a room that was gone into is shown whole, like its card (it was
  // asked for, and it is what is in it). Each of these searches is made when it is first needed.
  _wideOf(k) { return this._wide[k] || (this._wide[k] = makeIndex(k === "things" ? this._ents : this._every)); }

  // A thing with a page of its own opens that page: a dashboard page without a tab that is called what the thing is
  // called (a TV's remote), or what the card's `pages` says. Such a page is not listed a second time.
  // Not a page called like a room: that is the room's page, not its speaker's. With `only`, the page stays in the
  // list unless the thing that opens it is shown too.
  _paged(all, only = []) {
    const said = this._config.pages && typeof this._config.pages === "object" ? this._config.pages : {}, here = location.pathname.split("/")[1], own = new Map(), mine = new Set(), rooms = new Set(all.filter((t) => t.kind === "area").map((t) => norm(t.title)));
    for (const t of all) if (t.kind === "page" && t.own) { const k = norm(t.title), had = own.get(k); if (!had || (t.path.split("/")[1] === here && had.path.split("/")[1] !== here)) own.set(k, t); }
    for (const t of all) if (t.entity) { const told = typeof said[t.entity] === "string" && PATH.test(said[t.entity]) ? said[t.entity] : null, n = norm(t.title), p = told || rooms.has(n) ? null : own.get(n); t.page = told || p?.path || null; t.told = !!told; if (p && (!only.length || only.includes(t.kind))) mine.add(p); }
    return mine.size ? all.filter((t) => !mine.has(t)) : all;
  }

  _find() {
    this._index();
    const typed = this._in.value.trim(), when = readWhen(typed, Date.now(), zoneOf(this._hass), hasRecordings(this._hass)), text = when.said ? when.rest : typed, was = scores(), reading = norm(typed).split(" ").map((w) => READING[w]).filter(Boolean), words = { english: english(this._hass) }, q = read(text, this._hass.areas, words), said = q.kinds, room = this._room;
    // What makes a thing likelier than its name alone: used often here, something to switch, of the kind that was named, the reading that was named. And less likely: not answering.
    // On right now (`now`): earlier among what fits about alike, so first in its section. It is no part of how well a thing fits: the top hit is picked by the name.
    const now = (t) => (active(this._hass, t) ? 0.12 : 0);
    const seen = (t) => Math.min(0.3, 0.09 * Math.log2(1 + (was[t.id] || 0))) - (t.entity && this._hass.states[t.entity]?.state === "unavailable" ? 0.35 : 0) + (t.entity && t.kind !== "sensor" && !t.entity.startsWith("automation.") && handy(this._hass.states[t.entity]) ? 0.12 : 0) + (t.entity && said.some((k) => k.is(domainOf(t), t)) ? 0.22 : 0) + (reading.length && t.cls && reading.includes(t.cls) ? 0.4 : 0);
    this._marks = new Map(); this._seen = seen; this._now = now; this._kinds = said.map((k) => k.id); this._q = q;
    const way = wayOf(this._in.value); if (this._in.dir !== way) this._in.dir = this._ghost.dir = way; // English typed in a Hebrew home, or the other way round: the field runs as its words do, and the grey rest of a name follows them
    this._x.hidden = !this._in.value; this._roomB.hidden = !room; if (room) { this._roomN.textContent = room.title; this._roomB.setAttribute("aria-label", `Leave ${room.title}`); }
    const inRoom = (t) => !room || (t.area === room.area && t.kind !== "area"), only = onlyOf(this._config).length > 0, whole = only && !!room, pool = whole ? this._every : this._all, search = whole ? this._wideOf("all") : this._search;
    let hits = [], idle = false;
    const look = (t) => search(t, { bonus: seen, order: now, only: room ? inRoom : null, limit: 200, marks: this._marks });
    if (when.said) hits = [...new Set([...look(typed), ...(text ? look(text) : [])])]; // "history" is also a page
    else if (text) hits = look(text);
    else if (room) { // its lights first: the room's own light, then the ones that are on, then by name. Everything else by what it is worth (each worked out once: on now counts), then the name.
      const mine = pool.filter(inRoom), worth = new Map(mine.map((t) => [t, t.weight + seen(t) + now(t)])), own = roomOf(this._hass, room.area, this._ents, seen).light?.entity, light = (t) => (t.entity?.startsWith("light.") ? 1 : 0), lit = new Map(mine.filter(light).map((t) => [t, active(this._hass, t) ? 1 : 0]));
      hits = mine.sort((a, b) => light(b) - light(a) || (light(a) ? (b.entity === own) - (a.entity === own) || lit.get(b) - lit.get(a) : worth.get(b) - worth.get(a)) || byName(a.title, b.title));
    }
    else if (!typed) { idle = true; hits = Object.entries(was).filter(([, n]) => n > 0.2).sort((a, b) => b[1] - a[1]).map(([id]) => this._byId.get(id)).filter((t) => t && (!t.entity || this._hass.states[t.entity])).slice(0, 8); }
    this._lead = !when.said && !room && q.lead ? this._group(q) : null;
    if (!this._lead && !q.lead && !when.said && !room && text && !hits.length) { const held = unfinished(text, this._hass.areas, words); if (held) this._lead = this._group(held); } // "what is on in the k": still what is on, while nothing else fits
    const asked = JSON.stringify([typed, room?.id]);
    if (asked !== this._said) { this._said = asked; this._past = null; this._failed = false; this._ask(when, text, hits, only && text && !room ? this._wideOf("things")(text, { bonus: seen, limit: 60 }) : hits); }
    this._hits = hits; this._text = text; this._when = when; this._idle = idle; this._show();
  }

  // The past is asked for once the typing stops; it comes in under what is already there. about: the things the words
  // found, whose past it is (with `only`, also the ones that are not shown).
  _ask(when, text, hits, about = hits) {
    clearTimeout(this._later); this._waiting = false; this._late = null; const turn = ++this._turn; this._busy();
    if (!(when.said || (text.length > 1) || this._room)) return;
    this._waiting = true; this._busy();
    this._later = setTimeout(async () => {
      const E = this._hass.entities || {}, top = about.filter((t) => t.entity && !this._hass.states[t.entity]?.attributes.unit_of_measurement && (E[t.entity]?.entity_category == null || ["lock", "binary_sensor"].includes(t.entity.split(".")[0]) && !/battery/.test(t.entity)) && (!this._lead || (this._named(t) && !this._lead.away(t)))).slice(0, 30).map((t) => t.entity), lead = text && !when.said && this._likeliest(hits), here = this._room || (lead?.kind === "area" && lead), near = here ? this._ents.filter((t) => t.area === here.area && NEWS(this._hass, t.entity)).map((t) => t.entity).slice(0, 30) : [], ids = text || this._room ? [...new Set([...(this._lead?.ids || []), ...near, ...top])] : when.from != null || when.first === "activity" ? notable(this._hass) : [];
      const only = onlyOf(this._config), E2 = this._hass.entities || {}, may = (id) => !listed(this._config.exclude, id) && !E2[id]?.hidden, watch = hasRecordings(this._hass) ? watchOf(this._hass) : null; // (the package sensor has its own rows)
      const got = await lookBack(this._hass, { ...when, rest: [this._room?.title, text].filter(Boolean).join(" "), ids: ids.filter((id) => may(id) && id !== watch), may, kinds: only.length ? only : null });
      if (turn !== this._turn || !this._d.open) return;
      const late = Object.entries(got.late || {}); this._past = got; if (got.failed) this._failed = true; this._waiting = false; this._late = late.length ? new Set(late.map(([k]) => k)) : null; this._show(true); this._busy();
      // What was slow comes in under the rest when it is there: nothing above it moves. Past half a minute it is given up, and that is said.
      const over = new Promise((ok) => { setTimeout(ok, 27000, null); });
      for (const [k, p] of late) Promise.race([p, over]).then((r) => {
        if (turn !== this._turn || !this._d.open) return;
        this._late.delete(k); if (!r) this._failed = true;
        const past = { ...this._past }; if (r) { past[k] = r.list; if (r.told.length) past.told = new Set(r.told); } past.activity = unrun(past.activity, past.run_); this._past = past;
        this._show([k]); this._busy();
      });
    }, when.said ? 120 : 260);
  }

  // ---- what is still on its way ----
  // The magnifier in the field turns into a small wheel while anything is still being asked for (it waits a moment
  // first, so a quick answer shows none). Screen readers are told through aria-busy.
  _busy() {
    const on = !!(this._waiting || this._late?.size || this._looking || (this._asking && this._in.value && !this._shown.length)) && this._d.open;
    this._box.classList.toggle("busy", on); this._rows.setAttribute("aria-busy", String(on));
  }
  // Rows that are not there yet, as grey shapes with a light passing over them. big: the first as large as a top hit;
  // pic: with the shape of a recording's picture; late: under other results, where they show only if it takes a while; still: they were there already, and stay.
  _bones(n, { big = false, pic = false, late = false, still = false } = {}) {
    const b = el("div", `bones${late ? " late" : ""}${still ? " still" : ""}`), plate = (m, cls) => { const h = el("div", "hb"), g = el("div", "g"); h.append(el("i", "bh")); for (let i = 0; i < m; i++) { const r = el("div", `bone${cls}`), t = el("span", "tx"), a = el("i", "b1"), c = el("i", "b2"); a.style.width = `${[62, 44, 54, 38][i % 4]}%`; c.style.width = `${[36, 52, 30, 46][i % 4]}%`; t.append(a, c); r.append(el("i", "bi"), t); g.append(r); } b.append(h, g); };
    b.setAttribute("aria-hidden", "true"); b.style.setProperty("--at", `${-(performance.now() % 1500)}ms`); // (the light goes on where it was when the rows are made anew at each letter)
    if (big) plate(1, " big"); plate(big ? n - 1 : n, pic ? " pic" : "");
    return b;
  }
  _unbone() { this._bone?.remove(); this._bone = null; }

  _show(more = false) {
    const { _hits: hits, _text: text, _when: when, _idle: idle, _kind: kind } = this, groups = new Map(), put = (k, t) => { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); };
    for (const t of hits) put(shelfOf(t), t);
    const fit = new Map([...groups].map(([k, l]) => [k, Math.max(...l.map((t) => this._marks.get(t)?.s ?? -9))])); // a section stands where its best fit puts it; what is on now leads inside it
    const now = [...groups.keys()].sort((a, b) => fit.get(b) - fit.get(a)), lead = when.first === "run" ? "run_" : when.first, typed = wordsOf(text);
    // Under a kind or a state, recordings and runs too need the words in their own name ("offline" is no "Office").
    const strict = (x) => { const n = ` ${norm([x.title, ...(x.words || []).map((w) => w[0])].join(" "))} `; return typed.every((w) => n.includes(` ${w}`) || (w.length > 2 && w.endsWith("s") && n.includes(` ${w.slice(0, -1)}`)) || (!!plural(w) && n.includes(` ${plural(w)}`))); };
    const pastOf = (k) => { const l = this._past?.[k] || []; return this._lead && k !== "activity" ? l.filter(strict) : l; }, past = ["event", "activity", "run_"].filter((k) => pastOf(k).length).sort((a, b) => (b === lead) - (a === lead));
    for (const k of past) groups.set(k, pastOf(k));
    if (more) this._unbone();
    const add = (name, list, { all = null, back = false, top = false, most = 99 } = {}) => {
      const h = el("div", "h"), g = el("div", "g" + (top ? " top" : "")); h.append(el("h3", "", name)); g.setAttribute("role", "list");
      if (back) { const b = el("button", "back", "All Results"); b.addEventListener("click", () => { this._settle(); this._kind = null; this._sel = 0; this._list.scrollTop = 0; this._show(); }); h.append(b); }
      const rows = (from, to) => list.slice(from, to).map((it, i) => { const r = this._row(it, text, top && !(from + i), top); this._shown.push(r); g.append(r.n); return r; });
      rows(0, back ? 80 : most); this._rows.append(h, g);
      if (!back && !(all && list.length > most)) return;
      // More of it opens right here, and closes again: everything else stays where it is.
      const b = back ? null : el("button", "", "Show More"), next = el("button", "g next"); let n = back ? 80 : most;
      const label = () => { if (b) { b.textContent = n > most ? "Show Less" : "Show More"; b.classList.toggle("less", n > most); b.setAttribute("aria-label", n > most ? `Show less: ${name}` : `Show all ${list.length}: ${name}`); b.setAttribute("aria-expanded", String(n > most)); } next.textContent = n < list.length ? `Show ${Math.min(80, list.length - n)} more` : "Show Less"; next.hidden = b ? n <= most || (n >= list.length && n < 9) : n >= list.length; };
      const less = () => { const gone = new Set([...g.children].slice(most)); gone.forEach((x) => x.remove()); n = most; label(); this._order(); if (h.getBoundingClientRect().top < this._list.getBoundingClientRect().top) h.scrollIntoView({ block: "start" }); };
      const more = () => { const to = n > most || back ? n + 80 : 80; rows(n, to); n = Math.min(to, list.length); label(); this._order(); };
      b?.addEventListener("click", () => { this._settle(); if (n > most) less(); else more(); });
      next.addEventListener("click", () => { this._settle(); const had = this.shadowRoot.activeElement === next, from = g.children.length; if (n < list.length) more(); else less(); if (had && next.hidden) (g.children[from]?.querySelector("button") || b || h.querySelector("button"))?.focus({ preventScroll: true }); }); // (a button that hides itself hands the focus on)
      if (b) h.append(b); g.after(next); label();
    };
    let inIt = null; const led = new Map(); // a room typed by name: { name, first }, for its own group; and the names of the groups a kind or a state leads with
    const some = (keys, lit = 3) => { for (const k of keys) { const list = groups.get(k); if (list?.length) add(k === "room" ? inIt.name : led.get(k) || NAMES[k], list, { all: k, most: led.has(k) ? (list.length > 6 ? 4 : 6) : k === "light" ? lit : k === "room" ? inIt.first : k === "control" ? 4 : k === "activity" && when.said ? 6 : 3 }); } }; // a short group that leads is shown whole
    const say = (t) => { const n = el("div", "none", t); this._rows.append(n); this._none = n; }, aiRow = () => { if (!this._ai?.isConnected && !idle && !this._room && text.length > 2 && !this._waiting && this._canLook() && (kind === "event" || (!kind && (lead === "event" || !hits.length || past.includes("event"))))) this._rows.append((this._ai = this._pictures(text))); this._seek(); };
    const soon = () => { if (!kind && (this._waiting || this._late?.size)) this._rows.append((this._bone = this._bones(2, { late: true, still: !this._waiting, pic: !!this._late?.has("event") && this._late.size === 1 }))); };
    const missed = () => { if (this._failed && !this._late?.size && !this._waiting && !this._missN?.isConnected) this._rows.append((this._missN = el("div", "note", "Some of what happened could not be loaded."))); };
    if (more && (!when.said || Array.isArray(more)) && !kind && this._rows.childElementCount) { // the past, under what is already there: nothing moves
      this._last?.(); some(Array.isArray(more) ? past.filter((k) => more.includes(k)) : past); aiRow();
      if (this._shown.length || this._line) { this._none?.remove(); this._none = null; soon(); } else if (this._late?.size || this._asking) this._rows.append((this._bone = this._bones(3, { still: true }))); else if (this._none) this._none.textContent = this._nothing(); else say(this._nothing());
      missed(); this._tell(); return;
    }
    empty(this._rows); this._shown = []; this._none = this._bone = this._ai = this._missN = null; this._line = ""; this._note = this._restH = this._muteH = null; this._last = null; this._complete(null);
    if (idle) { if (hits.length) this._tiles(hits); else say("Lights, scenes, rooms, settings.\nOr what happened: “front door last night”."); return; }
    if (when.said && this._waiting) { this._rows.append((this._bone = this._bones(4, { big: true }))); this._say.textContent = "Looking back…"; return; } // what happened comes first: wait for it, a moment
    if (kind && groups.get(kind)?.length) {
      add(NAMES[kind], groups.get(kind), { back: true });
    } else {
      const newest = when.said && past.length ? groups.get(past[0])[0] : null, guess = (text && this._likeliest(hits)) || null, called = !!guess && !!this._marks.get(guess)?.exact;
      // Only a kind or a state was typed: those things lead, unless something is called exactly that. A room called so keeps its card.
      // Nothing is in that state: the line says so, and nothing is put forward as the hit (but something called exactly that).
      const lead = this._lead && !(called && guess.kind === "area") ? this._lead : null, first = newest || (lead?.none || lead?.blind ? (called ? guess : null) : (lead && !called && lead.first) || guess || lead?.first || null), also = first && !lead ? this._alsoLikely(hits, first, !!newest) : []; if (!when.said) this._complete(first);
      // Under a kind or a state, what else shows has those words in its own name, and every word as a word: no speaker for "tv", nothing that only looks like the word.
      for (const [k, l] of groups) groups.set(k, l.filter((t) => t.id !== first?.id && !also.includes(t) && !lead?.all.has(t.id) && (!lead || (this._named(t) && !lead.away(t)))));
      if (lead?.line) { this._line = lead.line; this._note = el("div", "note", lead.line); this._rows.append(this._note); }
      const own = first ? this._top(first, also) : null, lit = lead ? { list: groups.get("light") || [], first: 0 } : this._lights((groups.get("light") || []).filter((t) => t.entity !== own), first?.kind === "area"); // a room's card has its own light already
      groups.set("light", lit.list);
      if (first?.kind === "area" && !when.said) inIt = this._inRoom(first, groups, now); // never after a time phrase: then what happened is what was asked
      (lead?.parts || []).forEach(([name, list], i) => { const rest = list.filter((t) => t.id !== first?.id); if (name === NAMES.light) { rest.push(...groups.get("light")); groups.set("light", []); } groups.set(`lead${i}`, rest); led.set(`lead${i}`, name); }); // one section called Lights, not two
      const here = [...led.keys(), ...(lit.first ? ["light"] : []), ...(inIt ? ["room"] : []), ...(lit.first ? now.filter((k) => k !== "light") : now)];
      some(when.said ? [...past, ...here] : [...here, ...past], lit.first ? Math.min(4, lit.first) : 3);
      if (this._note) { const hs = [...this._rows.querySelectorAll(".h h3")]; this._restH = (lead.rest && hs.find((x) => x.textContent === lead.rest)) || null; this._muteH = hs.find((x) => x.textContent === MUTE) || null; }
    }
    if (!this._shown.length && !this._line) { if (this._waiting || this._late?.size || this._asking) this._rows.append((this._bone = this._bones(3))); else say(this._nothing()); } else soon();
    missed(); aiRow(); this._select(this._sel || 0, false); if (!this._waiting) this._tell();
  }
  // What else shows under a kind or a state has those words in its own name, and every word as a word.
  _named(t) { const x = this._marks.get(t), q = this._q; return !x || ((x.firm & q.all) === q.all && (x.own & q.named) === q.named); }
  // The rows in the order they stand on the screen (more of a section opens in its place), and what was picked still picked.
  _order() {
    this._shown = this._shown.filter((r) => r.n.isConnected).sort((a, b) => (a.n === b.n ? 0 : a.n.compareDocumentPosition(b.n) & 4 ? -1 : 1));
    const i = this._shown.findIndex((r) => r.n.classList.contains("sel")); this._sel = Math.max(0, i); if (i < 0) this._select(0, false);
  }
  _tell() { this._say.textContent = [this._line, this._shown.length ? `${this._shown.length} results` : this._line ? "" : this._nothing()].filter(Boolean).join(" "); }
  // The lights that were meant come first, and their section comes right under the top hit: found by a whole word or
  // the start of one (not "lock" in "Clock light"), working, and not a device's own little setting light. Not when
  // another kind of thing was asked for by name ("tv"): then they stay where their score puts them.
  // Under a room typed by name they are all its lights alike, so the ones that are on come first.
  // -> { list: those first, first: how many of them (0: the section is not moved) }
  _lights(list, onFirst = false) {
    const h = this._hass, asked = !this._kinds?.length || this._kinds.includes("light");
    const wanted = (t) => h.states[t.entity]?.state !== "unavailable" && h.entities?.[t.entity]?.entity_category == null && (this._marks.get(t)?.sure ?? true);
    const yes = asked ? list.filter(wanted) : [], is = new Set(yes);
    if (onFirst) { const on = new Map(yes.map((t) => [t, active(h, t) ? 1 : 0])); yes.sort((a, b) => on.get(b) - on.get(a)); } // (a sort keeps the order of what is alike)
    return { list: yes.length ? [...yes, ...list.filter((t) => !is.has(t))] : list, first: yes.length };
  }
  // Only a kind and/or a state was typed ("lights", "on", "doors open", "kitchen lights"): the things themselves, the
  // ones on now first (meant.js). The first is the top hit. A state alone: its lights first, then the rest in the order
  // of a room's group. Nothing in that state: a line says so, and what could be is shown under what it is instead
  // ("Locked"). "kitchen lights": the room's lights as a whole on top.
  // -> { first, parts: [[name, list]], line, ids: whose past is asked for, all: ids of every thing in it } or null
  _group(q) {
    const h = this._hass, { kind, rooms } = q, worth = (t) => t.weight + this._seen(t), where = rooms.map((r) => h.areas?.[r]?.name).filter(Boolean).join(", "), only = onlyOf(this._config), labels = this._more?.labels;
    const { list: found, none, state, silent, blind } = meant(h, only.length ? this._ents.filter((t) => only.includes(t.kind)) : this._ents, q, { worth, whole: (t) => !!t.area && isGroup(h, t.entity), quiet: this._config.may_be_offline, labels });
    // Two things with one page of their own are one thing here (a TV and the box that plays on it): the one the page is called after.
    const whose = new Set(found.filter((t) => t.page && !t.told).map((t) => t.page)), twice = found.filter((t) => t.told && whose.has(t.page)), list = twice.length ? found.filter((t) => !twice.includes(t)) : found;
    const may = mayBeAway(h, this._config.may_be_offline, labels), away = (t) => !!t.entity && h.states[t.entity]?.state === "unavailable" && may(t); // left out on purpose: not shown further down either
    // "Kitchen: no lights on." What does not answer is said, not taken for closed or locked: "Nothing is unlocked. 1 does not answer."
    const mute = silent.length ? `${silent.length === 1 ? "1 does not answer" : `${silent.length} do not answer`}.` : "", no = blind ? "cannot tell" : none ? (kind ? (state.id === "on" && kind.nil) || `no ${kind.few} ${state.say}` : `nothing is ${state.say}`) : "";
    const line = no ? `${where ? `${where}: ${no}` : no.replace(/^./, (c) => c.toUpperCase())}${blind ? ": " : mute ? ". " : "."}${mute}` : "", more = { q, say: state?.say || "", what: state?.what || "", rest: !kind && (none || blind) ? state.rest : "", blind, mute: silent.map((t) => t.id).join() };
    if (!list.length && !silent.length) return line ? { first: null, none, parts: [], line, ids: [], all: new Set(), away, count: 0, ...more } : null; // a kind this home has none of: an ordinary search
    let first = list[0] || null, parts;
    if (kind) parts = [[state && !none && !blind ? `${kind.name} ${state.say}` : kind.name, list]];
    else if (none || blind) parts = [[state.rest, list]];
    else if (state.id === "offline") parts = [[state.name, list]];
    else { const lights = list.filter((t) => domainOf(t) === "light"), rest = roomGroup(h, list.filter((t) => domainOf(t) !== "light"), worth).list; parts = [[`Lights ${state.say}`, lights], [state.name, rest]].filter((p) => p[1].length); first = parts[0][1][0]; }
    if (kind?.id === "light" && rooms.length === 1 && !none) { // a room's lights: as a whole first
      const whole = roomOf(h, rooms[0], this._ents, this._seen).light, real = whole?.entity && list.find((t) => t.entity === whole.entity);
      if (real) { first = real; parts[0][1] = [real, ...list.filter((t) => t !== real)]; } else if (whole?.lights && !state) first = { ...whole, title: `${where} lights` };
    }
    if (silent.length && !(kind && (none || blind))) parts.push([MUTE, silent]); // (with its kind named they are in its list, last)
    parts = parts.filter((p) => p[1].length);
    return { first: none || blind ? null : first, none, parts, line, ids: [first, ...list].filter(Boolean).map((t) => t.entity).filter(Boolean).slice(0, 12), all: new Set([...list, ...silent, ...twice].map((t) => t.id)), away, count: none || blind ? 0 : list.length, ...more };
  }
  // A room typed by name: everything else of it is gathered under its name, right after its lights: what is in the
  // room, and what is in no room but called after it ("Office TV"). Up to five of what it has to use, its switches,
  // scenes and readings show (room.js roomGroup); the rest, down to its devices and diagnostics, is behind Show More.
  // All of it, also what the search's own limit left out. The sections of each kind below keep what is elsewhere.
  // -> { name, first: how many show at first } or null; groups gets "room"
  _inRoom(room, groups, kinds) {
    const m = this._marks, name = ` ${norm(room.title)} `, of = (t) => t.area === room.area || (!t.area && (t.entity || t.kind === "device") && m.has(t) && ` ${norm(t.title)} `.includes(name));
    const { list, wanted } = roomGroup(this._hass, this._all.filter(of), (t) => m.get(t)?.s ?? -1, (t) => active(this._hass, t)), mine = new Set(list);
    if (!list.length) return null;
    for (const k of kinds) if (k !== "light") groups.set(k, groups.get(k).filter((t) => !mine.has(t)));
    groups.set("room", list);
    return { name: room.title, first: wanted ? Math.min(5, wanted) : 3 };
  }
  // Nothing typed yet: what is used most, as a grid. A tap does it (or opens it, when that would need a question).
  _tiles(list) {
    const h = el("div", "h"), g = el("div", "g grid"); h.append(el("h3", "", "Suggestions"));
    for (const it of list) g.append(this._tile(it));
    this._rows.append(h, g);
  }
  // The rest of the top hit's name, in grey after what is typed.
  _complete(first) {
    const v = this._in.value, t = first?.title || "", on = v && !this._room && t.toLowerCase().startsWith(v.toLowerCase()) && t.length > v.length && !(FROM_RIGHT.test(t) && /\p{Script=Latin}/u.test(t)); this._rest = on ? t.slice(v.length) : "";
    this._ghost.firstChild.textContent = on ? v : ""; this._ghost.lastChild.textContent = this._rest;
  }
  // ---- the top hit ----
  // What was most likely meant: a room called exactly that; else what scored best, but not something technical while
  // there is something for people.
  _likeliest(hits) {
    const m = this._marks, typed = norm(this._text), dull = ["device", "action", "integration"], room = hits.find((t) => t.kind === "area" && (m.get(t)?.exact || (typed.length > 2 && norm(t.title).startsWith(`${typed} `))));
    const best = hits.find((t) => m.get(t)?.first) || hits[0], top = (best && !this._now(best) && hits.find((t) => this._now(t) && t.kind === best.kind && domainOf(t) === domainOf(best) && m.get(t).s > m.get(best).s - 0.01)) || best; // what fits best; of two of a kind that fit alike, the one that is on now
    const called = hits.find((t) => m.get(t)?.exact && !dull.includes(t.kind)); // called exactly that
    if (room && (m.get(room).exact || !called)) return room;
    if (called && m.get(called).s > m.get(top).s - 0.3) return called;
    if (!top || !dull.includes(top.kind)) return top;
    return hits.find((t) => !dull.includes(t.kind) && m.get(t).named === 1 && m.get(t).s > m.get(top).s - (t.kind === "page" ? 0.6 : 0.2)) || top;
  }
  // Up to three others: called by every word typed, nearly as good, and not the same thing again.
  _alsoLikely(hits, first, looking) {
    if (first.kind === "area") return []; // its card has it all
    const m = this._marks, best = Math.max(...hits.slice(0, 5).map((t) => m.get(t)?.s || 0)), names = new Set([norm(first.title)]), devices = new Set([first.device]), out = [], kinds = new Set([first.kind]), inIt = first.kind === "area" ? first.area : null;
    const rank = (t) => m.get(t).s + { control: 0.06, run: 0.04, area: 0.1, page: 0.05, integration: 0, device: -0.15, action: -0.25, sensor: -0.1 }[t.kind] + (m.get(t).exact ? 0.15 : 0);
    for (const t of [...hits].sort((a, b) => rank(b) - rank(a))) {
      const x = m.get(t), n = norm(t.title); if (t === first || !x || x.named < 1 || x.s < best - (looking ? 0.15 : 0.26) || names.has(n) || (t.device && devices.has(t.device))) continue;
      if (/^(button|input_button|automation)\./.test(t.entity || "") && !x.exact) continue; // nobody looks for these by half a name
      if (kinds.has(t.kind) || (inIt && t.area === inIt) || (["device", "action"].includes(t.kind) && out.length) || (t.kind === "sensor" && first.kind !== "sensor" && !x.exact)) continue; // one of a kind; a room's own things are in its card
      out.push(t); names.add(n); devices.add(t.device); kinds.add(t.kind); if (out.length === 3) break;
    }
    return out;
  }
  _top(first, also) {
    const h = el("div", "h"), g = el("div", "g top"); h.append(el("h3", "", "Top Hit")); this._last = null;
    const text = this._text, put = (it, big, named) => { const r = this._row(it, text, big, named); this._shown.push(r); g.append(r.n); return r; };
    let about = first.entity && !first.past && LIVES.includes(first.entity.split(".")[0]) && (!first.entity.startsWith("binary_sensor.") || NEWS(this._hass, first.entity)) ? [first.entity] : null, or = [], own = null; // own: the light a room's card has
    if (first.kind === "area") {
      const room = roomOf(this._hass, first.area, this._ents, this._seen), r = put({ ...first, room }, true, true); r.watch = room.watch; this._paint(r); about = room.watch.filter((id) => NEWS(this._hass, id)); or = room.watch;
      if (room.light) { const l = this._row(room.light, "", false, false, true); this._shown.push(l); g.append(l.n); own = room.light.entity || null; }
      if (room.quick.length) { const q = el("div", "quick"); for (const it of room.quick) q.append(this._tile(it, first.title)); q.append(this._tile({ ...first, title: "Everything", icon: "mdi:dots-grid" }, "")); g.append(q); }
    } else if (first.kind === "event" && (first.still || first.pic)) {
      const r = this._row({ ...first, pic: null }, "", true, true), s = el("button", "shot"); s.setAttribute("aria-label", `Watch: ${first.title}`); s.append(el("span", "ic"), el("span", "play")); s.style.height = `${Math.round(Math.max(130, Math.min(230, this._list.clientHeight * 0.46)))}px`; s.addEventListener("click", () => this._open(r)); r.n.classList.add("under"); r.ic.remove(); this._shown.push(r); g.append(s, r.n); this._picture({ it: { ...first, pic: first.still || first.pic }, ic: s.firstChild, whole: true });
    } else put(first, true, true);
    if (about) { // what happened to it last: one line, its place kept from the start
      const n = el("button", "lately"), say = (t) => { n.textContent = t; }; n.disabled = true; say(" "); g.append(n); if (this._waiting || this._late?.has("activity")) { n.classList.add("wait"); n.style.setProperty("--at", `${-(performance.now() % 1500)}ms`); }
      const cam = first.kind === "area" ? norm(first.title) : null;
      this._last = () => {
        n.classList.toggle("wait", !!this._late?.has("activity"));
        const p = this._past || {}, real = (p.activity || []).filter((x) => !/^(automation|script|scene)\./.test(x.entity)), a = real.find((x) => (x.all || [x.entity]).some((id) => about.includes(id))), e = cam && (p.event || []).find((x) => norm(x.words?.[0]?.[0]).startsWith(cam)), x = [a, e].filter(Boolean).sort((q, w) => w.t - q.t)[0] || real.find((x) => (x.all || [x.entity]).some((id) => or.includes(id))); // no door or motion: whatever else changed there
        const asked = about.length ? about : or; // said only of what was asked, and answered in full, for the whole week
        if (!x) return say(asked.length && asked.every((id) => p.told?.has(id)) ? "Nothing new in the last 7 days" : " ");
        say((x.all || [x.entity]).includes(first.entity) ? `Last: ${[x.sub.startsWith(x.did) ? "" : x.did, x.sub].filter(Boolean).join(" · ")}` : `Last: ${x.title} · ${x.sub}`); n.disabled = false; n.onclick = () => this._open({ it: x });
      };
      if (this._past || !this._waiting) this._last();
    }
    this._rows.append(h, g);
    if (also.length) { const o = el("div", "g also"); o.setAttribute("role", "list"); for (const it of also) { const r = this._row(it, text, false, true); this._shown.push(r); o.append(r.n); } this._rows.append(o); }
    return own;
  }
  // A square to tap: does it, or opens it when that would need a question.
  _tile(it, less = "") {
    const n = el("button", "tile"), ic = el("span", "ic"), name = less && norm(it.title).startsWith(norm(less)) && it.title.length > less.length + 1 ? it.title.slice(less.length).replace(/^[\s:·-]+/, "") : it.title === less ? wordOf(it.entity.split(".")[0]) : it.title, r = { it, n, ic, s: el("span"), tile: true };
    n.append(ic, el("span", "n", name.replace(/^./, (c) => c.toUpperCase()))); this._paint(r); this._shown.push(r);
    n.addEventListener("click", async () => {
      const c = it.entity && this._control(r); if (r.running) return; if (!c || c.ask || c.off || ["media_player", "vacuum"].includes(it.entity.split(".")[0])) return this._open(r);
      r.running = true; used(it.id); const ok = await this._call(c.call, r); setTimeout(() => { r.running = false; }, 700); if (c.type === "button") { n.lastChild.textContent = ok ? "Done" : "Failed"; setTimeout(() => { n.lastChild.textContent = name; }, 1400); }
    });
    return n;
  }
  _nothing() { const typed = this._in.value.trim(), room = this._room?.title; return typed ? `Nothing found for “${typed}”${room ? ` in ${room}` : ""}` : room ? `Nothing in ${room} yet` : "Nothing found"; }

  // The AI can look at the pictures: only where that is turned on (`ai_search`), and recordings are searched at all.
  _canLook() { const only = onlyOf(this._config); return this._config?.ai_search === true && hasRecordings(this._hass) && (!only.length || only.includes("event")); }
  // The keyboard's Search: when nothing else was found, the AI looks at the pictures at once. Pressed while answers are still
  // on their way, it waits for them. Never by typing alone.
  _enter() { if (this._idle || !this._in.value.trim()) return; this._go = this._said; this._seek(); }
  _seek() {
    if (!this._go || this._go !== this._said || this._waiting || this._late?.size || this._asking) return;
    this._go = null; if (!this._shown.length && !this._line && this._ai?.isConnected) this._ai.querySelector("button").click(); // (one that is looking, or has looked, is disabled)
  }
  // The last row: have the AI look at the pictures. It takes a few seconds and may cost something, so only when asked.
  _pictures(text) {
    const g = el("div", "g"), n = el("div", "row"), b = el("button", "open"), ic = el("span", "ic"), tx = el("span", "tx"), s = el("span", "s", "Your AI looks at the recordings"), said = this._said; g.style.marginTop = "14px";
    if (customElements.get("ha-icon")) { const i = document.createElement("ha-icon"); i.icon = "mdi:image-search"; ic.append(i); } else ic.textContent = "?";
    tx.append(el("span", "t whole", `Find “${text}” in camera pictures`), s); b.append(ic, tx); n.append(b); g.append(n);
    b.addEventListener("click", async () => {
      b.disabled = true; s.textContent = "Looking at the pictures…"; this._looking = said; this._busy(); const wait = this._bones(3, { pic: true }); g.after(wait); ic.classList.add("wait"); wait.scrollIntoView?.({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      try { const w = this._when, found = (await askPictures(this._hass, text)).filter((e) => (w.from == null || e.t >= w.from) && (w.to == null || e.t <= w.to)); if (w.newest) found.sort((a, b) => b.t - a.t); if (said !== this._said) return; if (!found.length) { s.textContent = "Nothing like that in the pictures"; return; } this._past = { ...this._past, event: found }; this._settle(); this._kind = "event"; this._show(); this._list.scrollTop = 0; } catch (e) { s.textContent = e?.message || "It didn't work"; s.classList.add("bad"); b.disabled = false; } finally { wait.remove(); ic.classList.remove("wait"); if (this._looking === said) this._looking = null; this._busy(); }
    });
    return g;
  }

  // named: says what kind of thing it is, and what a tap does.
  _row(it, text, big = false, named = false, slider = big) {
    const n = el("div", "row"), open = el("button", "open"), ic = el("span", "ic"), tx = el("span", "tx"), t = el("span", "t" + (text && !it.past ? "" : " whole")), s = el("span", "s"), r = { it, n, ic, s, side: null, big, named, slider }; if (big) n.classList.add("big");
    n.setAttribute("role", "listitem");
    for (const [part, bold] of marked(it.title, text)) t.append(bold ? el("b", "", part) : part);
    tx.append(t, s); open.append(ic, tx); n.append(open); open.addEventListener("click", () => this._open(r)); r.open = open;
    if (it.pic) { n.classList.add("pic"); this._picture(r); }
    this._paint(r);
    return r;
  }

  // A recording's picture: behind Home Assistant's login, so its address is signed first.
  async _picture(r) {
    const key = r.it.dir + r.it.pic, had = this._signed.get(key), done = () => r.ic.classList.remove("wait"); r.ic.classList.add("wait"); r.ic.style.setProperty("--at", `${-(performance.now() % 1500)}ms`);
    if (!had || Date.now() - had.at > KEPT) this._signed.set(key, { at: Date.now(), url: this._hass.callWS({ type: "auth/sign_path", path: key, expires: 3600 }).then((x) => x.path).catch(() => { this._signed.delete(key); return null; }) });
    const url = await this._signed.get(key)?.url; if (!url) return done();
    // A tall doorbell picture is shown whole, on a soft copy of itself.
    const i = el("img"); i.alt = ""; i.loading = "lazy"; i.decoding = "async"; i.addEventListener("error", done, { once: true }); i.addEventListener("load", () => { done(); const tall = r.whole && i.naturalHeight > i.naturalWidth; if (tall) { const b = i.cloneNode(); b.className = "soft"; empty(r.ic, b, i); i.className = "tall"; } else empty(r.ic, i); }, { once: true });
    i.src = this._hass.hassUrl ? this._hass.hassUrl(url) : url; if (i.loading === "lazy") i.loading = "eager";
  }

  _state(it) { return it.lights ? together(this._hass, it.lights) : it.entity && this._hass.states[it.entity]; }
  // (a TV or a robot with a page of its own: the page is its control, so the row says "Open", not "Pause")
  _control(r, st = this._state(r.it)) {
    const confirm = this._config.confirm, c = controlOf(st, { confirm, hass: this._hass, doors: this._doors });
    if (c && r.it.lights) { c.call = [c.call[0], c.call[1], { entity_id: r.it.lights }]; if (!c.ask && r.it.lights.some((e) => listed(confirm, e) || controlOf(this._hass.states[e], { confirm, hass: this._hass, doors: this._doors })?.ask)) c.ask = `${c.label}?`; } // several lights as one: asks when any of them would, also for a light inside a group
    return c && r.it.page && !r.it.past && OWN_PAGE.includes(st.entity_id.split(".")[0]) ? null : c;
  }

  // A row's icon, second line and control, from the state as it is now.
  _paint(r) {
    const { it } = r, st = this._state(it);
    if (it.entity && !st && !it.past) { r.n.remove(); return; }
    if (!r.icon) {
      const real = st && !it.icon ? "ha-state-icon" : "ha-icon";
      if (customElements.get(real)) { r.icon = document.createElement(real); if (!st || it.icon) r.icon.icon = it.icon; r.ic.append(r.icon); } else r.icon = r.ic.appendChild(el("span", "", it.title.slice(0, 1).toUpperCase()));
    }
    if (st && "ICON" !== r.icon.tagName) { r.icon.hass = this._hass; r.icon.stateObj = st; }
    const want = r.want && st && r.want.until > Date.now() && (st.state === "on") !== r.want.on ? r.want : (r.want = null); // told, but the device has not answered yet
    const c = st && !it.past ? this._control(r, want ? { ...st, state: want.on ? "on" : "off" } : st) : null, dim = it.past ? null : dimOf(st);
    if (r.asked && JSON.stringify(c?.call) !== r.asked) this._unask(r); // it changed meanwhile: what was asked is no longer the question
    const domain = it.lights ? "light" : it.entity?.split(".")[0], off = !it.past && ["light", "switch", "fan", "input_boolean", "humidifier"].includes(domain) && st?.state !== "on";
    r.ic.style.setProperty("--c", COLOUR[domain] || COLOUR[it.kind] || "#8e8e93"); r.ic.classList.toggle("off", off);
    if (r.tile) { r.n.setAttribute("aria-label", c && !c.ask ? `${it.title}: ${c.label}` : it.title); return; }
    const say = it.lights ? (st.state === "on" ? `On${dim ? ` · ${dim}%` : ""}` : "Off") : st && !["scene", "button", "input_button", "script", "automation"].includes(domain) ? (this._hass.formatEntityState ? this._hass.formatEntityState(st) : st.state) + (dim ? ` · ${dim}%` : "") : "";
    const ran = st && domain === "automation" && st.attributes.last_triggered ? `${st.state === "off" ? "Off" : "Last ran"} ${tell(Date.parse(st.attributes.last_triggered), this._hass)}` : "";
    const big = r.big && r.named && it.kind === "sensor" && say && say.length < 14, what = r.named ? it.entity && !it.past ? (domain === "media_player" && (it.cls === "tv" || /(^| )(tv|television)( |$)/.test(norm(it.title))) ? "TV" : wordOf(domain)) : WHAT[it.kind] : "", sub = it.room ? roomSays(this._hass, it.room) : it.past || !(it.entity || it.lights) ? it.sub : [it.where, (big ? "" : say) || ran || (what ? "" : it.word)].filter(Boolean).join(" · ");
    if (!r.busy) r.s.textContent = what && !norm(sub).startsWith(norm(what)) ? [what, sub].filter(Boolean).join(" · ") : sub; r.s.classList.toggle("bad", !!it.bad || (!it.past && st?.state === "unavailable"));
    const goes = c || big ? "" : it.kind === "area" ? "Show All" : it.kind === "event" ? "Watch" : it.kind === "activity" || it.entity && !it.path && !it.page ? "Details" : "Open", key = c ? c.type + c.label + !!c.off : `>${goes}`; if (big) { if (!r.value) { r.side?.remove(); r.value = r.side = el("span", "value"); r.open.after(r.value); } r.value.textContent = say; return; } // a reading: the number is the answer
    if (r.busy) return; // it is saying "Done", or asking
    if (key !== r.key) {
      r.key = key; const old = r.side, cls = c ? (c.type === "toggle" ? "tg" : "go") : r.named ? "go" : "more"; // the same button as before where it can be: the finger and the keyboard stay on it
      const b = old?.className === cls ? old : el(cls === "more" ? "span" : "button", cls); r.side = b;
      if (cls === "more") b.setAttribute("aria-hidden", "true"); else { b.onclick = c ? () => this._do(r) : () => this._open(r); b.disabled = !!c?.off; b.setAttribute("aria-label", `${c ? c.label : goes}: ${it.title}`); if (cls === "go") b.textContent = c ? c.label : goes; }
      if (c?.type === "toggle") { b.setAttribute("role", "switch"); b.setAttribute("aria-label", it.title); b.setAttribute("aria-checked", String(c.on)); }
      if (old !== r.side) { old?.remove(); if (r.side) r.open.after(r.side); }
    }
    if (r.slider && !it.past && canDim(st) && !c?.ask) { // brightness: on the top hit, where there is room; also while it is off, so nothing moves when it goes on. Not for a light that asks first: a slider cannot ask
      if (!r.dim) {
        r.dim = el("div", "dim"); const i = (r.range = el("input")); i.type = "range"; i.min = 1; i.max = 100; i.setAttribute("aria-label", `Brightness: ${it.title}`); r.dim.append(i); r.n.append(r.dim);
        const show = (v) => i.style.setProperty("--v", `${v}%`), back = () => { i.value = r.level || 1; show(r.level || 0); }; let from = null;
        i.addEventListener("input", () => show(i.value));
        i.addEventListener("pointerdown", (e) => { r.held = true; from = [e.clientX, e.clientY]; }); i.addEventListener("pointermove", (e) => { if (from) { const x = Math.abs(e.clientX - from[0]), y = Math.abs(e.clientY - from[1]); if (y > 10 && y > x) { from = "scroll"; } } });
        i.addEventListener("pointercancel", () => { from = "scroll"; back(); });
        i.addEventListener("change", async () => { if (from === "scroll") { from = null; return back(); } from = null; used(it.id); if (!(await this._call(["light", "turn_on", { entity_id: it.lights || it.entity, brightness_pct: +i.value }], r))) back(); });
        for (const t of ["pointerup", "pointercancel", "change"]) i.addEventListener(t, () => setTimeout(() => { r.held = false; }, 600));
      }
      r.level = dim || 0; r.dim.classList.toggle("dark", !dim); if (!r.held) { r.range.value = dim || 1; r.range.style.setProperty("--v", `${dim || 0}%`); }
    } else if (r.dim && c?.ask) { r.dim.remove(); r.dim = r.range = null; } // it has come to ask first (the card's options changed): no slider beside a question
  }

  async _call([d, s, data], r) {
    this.dispatchEvent(new CustomEvent("haptic", { bubbles: true, composed: true, detail: "light" }));
    try { await this._hass.callService(d, s, data); return true; } catch (e) { r.s.textContent = e?.message || "It didn't work"; r.s.classList.add("bad"); return false; }
  }

  // Asks when it must; the answer counts only for exactly what was asked, and not within half a second (a double tap is one tap).
  async _do(r) {
    const st = this._state(r.it), shown = r.want && r.want.until > Date.now() ? { ...st, state: r.want.on ? "on" : "off" } : st, c = st && this._control(r, shown), b = r.side;
    if (!c || c.off || r.running || r.done) return;
    const what = JSON.stringify(c.call);
    if (c.ask) {
      if (r.asked !== what) {
        this._unask(r); r.asked = what; r.at = performance.now(); r.busy = true; b.classList.add("ask"); b.setAttribute("aria-label", `${c.ask} ${r.it.title}. Press again to confirm.`); this._say.textContent = `${c.ask} ${r.it.title}. Press again to confirm.`;
        if (c.type === "button") b.textContent = c.ask; else r.s.textContent = `${c.ask} Tap again.`;
        r.timer = setTimeout(() => { this._unask(r); this._paint(r); }, 4000);
        return;
      }
      if (performance.now() - r.at < 550) return;
    }
    this._unask(r); used(r.it.id); r.running = true;
    if (c.type === "toggle") {
      r.want = { on: !c.on, until: Date.now() + 8000 }; r.key = null; this._paint(r); b.setAttribute("aria-checked", String(!c.on));
      const ok = await this._call(c.call, r); r.running = false; if (!ok) { r.want = null; b.setAttribute("aria-checked", String(c.on)); }
      r.key = null; if (ok) { this._paint(r); setTimeout(() => { if (r.n.isConnected && this._d.open) { r.key = null; this._paint(r); } }, 8100); }
      return;
    }
    r.busy = r.done = true; b.textContent = "…";
    const ok = await this._call(c.call, r); r.running = false; b.textContent = ok ? "Done" : "Failed"; b.classList.add(ok ? "done" : "bad"); this._say.textContent = `${r.it.title}: ${b.textContent}`;
    setTimeout(() => { r.busy = r.done = false; b.className = "go"; r.key = null; if (r.n.isConnected) this._paint(r); }, 1600);
  }
  _unask(r) { if (!r.asked) return; clearTimeout(r.timer); r.asked = null; r.busy = false; r.side?.classList.remove("ask"); r.key = null; }

  // The row itself: a room shows what is in it, a page opens, a thing with a page of its own opens that, anything else shows its details.
  // (the room as Home Assistant has it, also when what was tapped is its lights, a tile of its card, or `only` left rooms out)
  _open(r) {
    let { it } = r; if (it.lights) it = this._rooms.get(it.id.replace("lights:", "area:")) || it;
    if (it.kind === "area") { this._settle(); used(it.id); this._room = this._rooms.get(it.id) || it; this._in.value = ""; this._kind = null; this._sel = 0; this._find(); this._list.scrollTop = 0; if (matchMedia("(hover: hover)").matches) this._in.focus({ preventScroll: true }); return; } // (on a computer the next thing is typing; on a phone the keyboard stays away)
    const to = it.page || it.path;
    if (!it.entity && !to) return; // nothing of its own to open
    if (!it.past) used(it.id);
    this._from = null; this.close();
    if (it.entity && !it.page) ((this._host?.isConnected && this._host) || document.querySelector("home-assistant") || document.body).dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: it.entity } }));
    else { history.pushState(null, "", to); window.dispatchEvent(new CustomEvent("location-changed", { bubbles: true, composed: true, detail: { replace: false } })); }
  }

  _select(i, scroll = true) {
    this._shown.forEach((r) => r.n.classList.remove("sel"));
    if (!this._shown.length || !(this._in.value || this._room) || this._idle || !matchMedia("(hover: hover)").matches) return;
    this._sel = (i + this._shown.length) % this._shown.length; const n = this._shown[this._sel].n; n.classList.add("sel"); if (scroll) { n.scrollIntoView({ block: "nearest" }); const x = this._shown[this._sel]; this._say.textContent = `${x.it.title}, ${x.s.textContent}`; }
  }
  _key(e) {
    if (e.isComposing || e.keyCode === 229 || (e.key === "Enter" && e.repeat)) return; // (229: the Enter that ends a word of Japanese or Chinese in Safari)
    if ((e.key === "Tab" || e.key === (getComputedStyle(this._in).direction === "rtl" ? "ArrowLeft" : "ArrowRight")) && this._rest && !e.shiftKey && this._in.selectionStart === this._in.value.length) { e.preventDefault(); this._in.value += this._rest; this._find(); } // (the arrow that goes on in the words: to the left in Hebrew)
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); this._select((this._sel || 0) + (e.key === "ArrowDown" ? 1 : -1)); }
    else if (e.key === "Enter") { e.preventDefault(); const hover = matchMedia("(hover: hover)").matches; if (hover && !this._idle && this._shown[this._sel || 0]) this._open(this._shown[this._sel || 0]); else { this._in.blur(); this._enter(); } } // on a phone: puts the keyboard away, to tap
    else if (e.key === "Backspace") { // leaves the room, but not as the key held down to clear the words: that stops at the room (held: it says so, was not let go, or came again at once)
      const held = e.repeat || this._bsDown || e.timeStamp - this._bsAt < 150; this._bsDown = !e.metaKey; this._bsAt = e.timeStamp; // (a Mac never says that a key was let go while ⌘ is down)
      if (!held && !this._in.value && this._room) { this._room = null; this._find(); }
    }
    else if (e.key === "Escape" && this._in.value) { e.preventDefault(); e.stopPropagation(); this._in.value = ""; this._find(); }
  }
}
if (!customElements.get("global-search-panel")) customElements.define("global-search-panel", GlobalSearchPanel);

let one = null;
export const current = () => one;
export function panel() {
  if (!one?.isConnected) { if (!one) one = document.createElement("global-search-panel"); (document.querySelector("home-assistant")?.shadowRoot || document.body).append(one); } // inside Home Assistant, where its icons find their data
  return one;
}
