// What typed words can mean besides parts of a name: a kind of thing ("lights"), how things are right now ("on"), a
// room. A search made only of such words is answered with those things themselves, the ones that are on now first.
import { listed } from "./actions.js";
import { byName, norm, wordsOf } from "./match.js";

const TOGGLES = ["light", "switch", "input_boolean", "fan", "humidifier", "siren"], OPENINGS = ["door", "garage_door", "window", "opening"];
// A binary sensor that is on with one of these says something is open or going on.
const HAPPENS = [...OPENINGS, "lock", "motion", "occupancy", "presence", "moisture", "smoke", "gas", "carbon_monoxide", "safety", "tamper", "problem"];
const NOT_ON = ["off", "unavailable", "unknown"], OPEN = ["open", "opening", "closing"], UNLOCKED = ["unlocked", "open", "opening", "unlocking", "jammed"], PLAYS = ["on", "playing", "buffering"], TV_OFF = ["off", "standby", "unavailable", "unknown"], BUSY = ["cleaning", "returning", "mowing"];
export const domainOf = (t) => (t.entity ? t.entity.split(".")[0] : "");
const tv = (t) => ["tv", "receiver"].includes(t.cls) || /(^| )(tv|television)( |$)/.test(norm(t.title));
// A speaker that was left paused is not on; a TV on its home screen is.
const plays = (t, s) => (t.cls === "tv" ? !TV_OFF.includes(s) : PLAYS.includes(s));
const lock = (d, t) => d === "lock" || (d === "binary_sensor" && t.cls === "lock");
const opening = (d, t) => d === "cover" || (d === "binary_sensor" && OPENINGS.includes(t.cls));

// ---- kinds ----
// lead: the kind's own name, typed alone it means the kind. also: narrower words ("lamp"), which only say what is likelier.
// few: what the line calls them when none is so ("no heating or cooling on"); nil: the whole of it for "on" ("no motion").
const K = (id, name, lead, is, also = "", { few = "", nil = "" } = {}) => ({ id, name, is, lead: lead.split(" "), also: also ? also.split(" ") : [], few: few || name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()), nil });
export const KINDS = [
  K("light", "Lights", "light lights lite lites", (d) => d === "light", "lamp lamps bulb bulbs"),
  K("tv", "TVs", "tv tvs television televisions telly", (d, t) => d === "media_player" && tv(t)),
  K("speaker", "Speakers", "speaker speakers music", (d, t) => d === "media_player" && !tv(t)),
  K("lock", "Locks", "lock locks", lock),
  K("door", "Doors", "door doors", (d, t) => lock(d, t) || (d === "binary_sensor" && ["door", "garage_door", "opening"].includes(t.cls)) || (d === "cover" && ["door", "garage", "gate"].includes(t.cls))),
  K("window", "Windows", "window windows", (d, t) => ["binary_sensor", "cover"].includes(d) && t.cls === "window"),
  K("cover", "Blinds", "blind blinds shade shades curtain curtains shutter shutters", (d, t) => d === "cover" && !["door", "garage", "gate", "window"].includes(t.cls)),
  K("climate", "Climate", "thermostat thermostats heat heating heater climate ac aircon", (d) => d === "climate" || d === "water_heater", "", { few: "heating or cooling" }),
  K("camera", "Cameras", "camera cameras cam cams", (d) => d === "camera"),
  K("fan", "Fans", "fan fans", (d) => d === "fan"),
  K("vacuum", "Vacuums", "vacuum vacuums robot robots hoover", (d) => d === "vacuum"),
  K("switch", "Switches", "switch switches", (d) => d === "switch" || d === "input_boolean", "plug plugs outlet outlets socket sockets"), // a plug is found by its name: not every switch is one
  K("scene", "Scenes", "scene scenes", (d) => d === "scene"),
  K("script", "Scripts", "script scripts", (d) => d === "script"),
  K("automation", "Automations", "automation automations", (d) => d === "automation"),
  K("valve", "Sprinklers", "sprinkler sprinklers valve valves", (d) => d === "valve"),
  K("motion", "Motion", "motion", (d, t) => d === "binary_sensor" && ["motion", "occupancy", "presence"].includes(t.cls), "", { few: "motion sensors", nil: "no motion" }),
  K("leak", "Leak sensors", "leak leaks", (d, t) => d === "binary_sensor" && t.cls === "moisture", "", { few: "leak sensors", nil: "no leak" }),
];
const KIND_OF = new Map(KINDS.flatMap((k) => [...k.lead.map((w) => [w, { kind: k, lead: true }]), ...k.also.map((w) => [w, { kind: k, lead: false }])]));
// Among other words these make their kind likelier ("samsung tv"). Not every kind word does: "water heater" is no thermostat, a "door light" no door.
const LIKELIER = new Set("tv tvs television televisions telly speaker speakers music light lights lamp lamps lite lites lock locks camera cameras cam cams scene scenes script scripts automation automations vacuum vacuums robot robots fan fans thermostat thermostats heating sprinkler sprinklers blind blinds".split(" "));

// ---- how things are right now ----
// is: it is so now. among: what can be so at all (shown under `rest` when nothing is, so the answer can be seen).
// more: what can be so besides, when its kind was named ("cameras on", "sprinklers open"); alone the state does not
// list those. tell: a thing that does not answer is said, not counted as closed or locked. what: those things' name.
const S = (id, name, words, is, among, { rest = "", more = null, tell = false, what = "" } = {}) => ({ id, name, say: words.split(" ")[0], words: words.split(" "), is, among, rest, more, tell, what });
export const STATES = [
  S("on", "On now", "on", (d, t, s) => (TOGGLES.includes(d) ? s === "on" : d === "media_player" ? plays(t, s) : d === "climate" || d === "water_heater" ? !NOT_ON.includes(s) : d === "valve" ? OPEN.includes(s) : (d === "vacuum" || d === "lawn_mower") && BUSY.includes(s)), // sprinklers that run are on
    (d) => [...TOGGLES, "media_player", "climate", "water_heater", "valve", "vacuum", "lawn_mower"].includes(d),
    { more: { is: (d, t, s) => (d === "camera" ? ["streaming", "recording"].includes(s) : s === "on"), among: (d, t) => ["automation", "script", "camera"].includes(d) || (d === "binary_sensor" && HAPPENS.includes(t.cls)) } }),
  S("open", "Open now", "open", (d, t, s) => (d === "binary_sensor" ? s === "on" && OPENINGS.includes(t.cls) : d === "cover" && OPEN.includes(s)), opening, { rest: "Closed", tell: true, what: "Doors & windows", more: { is: (d, t, s) => OPEN.includes(s), among: (d) => d === "valve" } }),
  S("unlocked", "Unlocked now", "unlocked", (d, t, s) => (d === "lock" ? UNLOCKED.includes(s) : d === "binary_sensor" && t.cls === "lock" && s === "on"), lock, { rest: "Locked", tell: true, what: "Locks" }),
  S("playing", "Playing now", "playing", (d, t, s) => d === "media_player" && s === "playing", (d) => d === "media_player", { rest: "Speakers & TVs" }),
  S("offline", "Offline", "offline unavailable", (d, t, s) => s === "unavailable", () => true),
];
const STATE_OF = new Map(STATES.flatMap((s) => s.words.map((w) => [w, s])));
// Words of a question about now ("what is on", "anything open"): they count only beside a state word. And of a place
// ("lights in the kitchen"): beside a state word or a room.
const ASK = new Set("what whats is are which any anything everything all that left still now right currently there".split(" ")), PLACE = new Set("in at the of my".split(" "));

// On, open, playing, unlocked, detecting: what comes before what is idle. A device's own settings never count.
export function active(hass, t) {
  const st = t.entity && hass.states[t.entity], d = domainOf(t);
  if (!st || (hass.entities?.[t.entity]?.entity_category != null && d !== "lock")) return false;
  const s = st.state;
  if (TOGGLES.includes(d) || d === "script") return s === "on";
  if (d === "media_player") return plays(t, s);
  if (d === "climate" || d === "water_heater") return !NOT_ON.includes(s);
  if (d === "cover" || d === "valve") return OPEN.includes(s);
  if (d === "lock") return UNLOCKED.includes(s);
  if (d === "vacuum" || d === "lawn_mower") return BUSY.includes(s);
  if (d === "timer") return s === "active";
  return d === "binary_sensor" && s === "on" && HAPPENS.includes(t.cls);
}

/**
 * What the words are. -> { kinds: the kinds that are likelier for a word of theirs, kind, state, rooms: [area ids],
 * lead: the search is only a kind and/or a state, with rooms and the words of a question or a place,
 * all, named: bits, a word each: every word, and the kind and state words (what else is shown has those in its name) }.
 */
export function read(text, areas = {}, { english = true } = {}) {
  const words = wordsOf(text), names = [], kinds = [], leads = new Set(), states = new Set(), rooms = [];
  for (const a of Object.values(areas)) for (const n of [a.name, ...(a.aliases || [])]) { const w = wordsOf(n); if (w.length) names.push([w, a.area_id]); }
  names.sort((a, b) => b[0].length - a[0].length); // "living room" before "living"
  // The kind and state words are English. In a home that speaks another language, one such word that a room's name
  // begins with is the room's own word ("camera" of "Camera da letto"): then it is a name like any other.
  if (!english && words.length === 1 && names.some(([w]) => w.length > 1 && w[0] === words[0])) return { kinds: [], kind: null, state: null, rooms: [], lead: false, all: 1, named: 0 };
  let other = 0, ask = 0, place = 0, named = 0;
  for (let i = 0; i < words.length;) {
    const room = names.find(([w]) => w.every((x, k) => words[i + k] === x));
    if (room) { if (!rooms.includes(room[1])) rooms.push(room[1]); i += room[0].length; continue; }
    const at = i, w = words[i++], k = KIND_OF.get(w);
    if (k && LIKELIER.has(w) && !kinds.includes(k.kind)) kinds.push(k.kind);
    if (k?.lead || STATE_OF.has(w)) { if (at < 31) named |= 1 << at; if (k?.lead) leads.add(k.kind); else states.add(STATE_OF.get(w)); } else if (ASK.has(w)) ask++; else if (PLACE.has(w)) place++; else other++;
  }
  const kind = leads.size === 1 ? [...leads][0] : null, state = states.size === 1 ? [...states][0] : null;
  const lead = !other && leads.size < 2 && states.size < 2 && !!(kind || state) && (!ask || !!state) && (!place || !!state || rooms.length > 0) && !PLACE.has(words[words.length - 1]); // "on the" is on its way to something
  return { kinds, kind: lead ? kind : null, state: lead ? state : null, rooms: lead ? rooms : [], lead, all: words.length > 30 ? 0x7fffffff : 2 ** words.length - 1, named };
}

// While a question is being typed its answer stays: "what is on in the k" is still "what is on" until the room is
  // there. -> what the words before the unfinished end read as, if that is a kind/state search. The end: the longest
// run of last words that is the start of a room's name ("living r" of "Living room"), else a last word that can still
// become a kind, state, question or place word. A word that is only part of a room's name ("bedroom") is no room: null.
export function unfinished(text, areas = {}, how = {}) {
  const words = wordsOf(text), names = Object.values(areas).flatMap((a) => [a.name, ...(a.aliases || [])].map(wordsOf)).filter((w) => w.length);
  if (words.length < 2) return null;
  let cut = 0;
  for (let n = Math.min(words.length - 1, 6); n > 0 && !cut; n--) { const end = words.slice(-n); if (names.some((w) => w.length >= n && end.every((x, i) => (i < n - 1 ? w[i] === x : w[i].startsWith(x))))) cut = n; }
  if (!cut) { const last = words[words.length - 1]; if (![...KIND_OF.keys(), ...STATE_OF.keys(), ...ASK, ...PLACE].some((w) => w.startsWith(last))) return null; cut = 1; }
  const rest = words.slice(0, -cut);
  while (rest.length && PLACE.has(rest[rest.length - 1])) rest.pop();
  const q = rest.length ? read(rest.join(" "), areas, how) : null;
  return q?.lead ? q : null;
}

// In one of these rooms: in its area, or in no area but called after it ("Office TV").
const inRooms = (hass, rooms) => {
  if (!rooms.length) return () => true;
  const names = rooms.map((r) => ` ${norm(hass.areas?.[r]?.name)} `);
  return (t) => rooms.includes(t.area) || (!t.area && names.some((n) => ` ${norm(t.title)} `.includes(n)));
};
const plain = (hass, t) => hass.entities?.[t.entity]?.entity_category == null || domainOf(t) === "lock";

// Things that do not answer, one row for each device: its main thing, under the device's name. Not what is
// allowed to be away (`quiet`: labels of the device or the entity, by id or by the name they show under (`labels`:
// [{ id, name }], from the server), or patterns of entity ids).
const MAIN = ["light", "media_player", "climate", "cover", "lock", "fan", "vacuum", "humidifier", "valve", "camera", "switch"];
export const mayBeAway = (hass, quiet, labels) => {
  const said = [].concat(quiet || []).filter((q) => typeof q === "string"), named = new Map((labels || []).map((l) => [norm(l.name), l.id])), ids = new Set(said.flatMap((q) => [q.trim(), named.get(norm(q))]).filter(Boolean));
  return (t) => [...(hass.entities?.[t.entity]?.labels || []), ...(hass.devices?.[t.device]?.labels || [])].some((l) => ids.has(l)) || listed(said, t.entity);
};
export function offline(hass, things, quiet = [], labels = null) {
  const E = hass.entities || {}, D = hass.devices || {}, st = hass.states, by = new Map(), out = [], may = mayBeAway(hass, quiet, labels);
  const rank = (t) => { const i = MAIN.indexOf(domainOf(t)); return i < 0 ? MAIN.length : i; };
  for (const t of things) {
    if (!t.entity || !st[t.entity] || E[t.entity]?.entity_category != null) continue;
    if (!t.device) { if (st[t.entity].state === "unavailable" && MAIN.includes(domainOf(t)) && !may(t)) out.push(t); continue; } // a helper's reading that is missing is no device that is away
    if (!by.has(t.device)) by.set(t.device, []); by.get(t.device).push(t);
  }
  for (const [id, l] of by) {
    if (!l.every((t) => st[t.entity].state === "unavailable") || l.some(may)) continue;
    const main = [...l].sort((a, b) => rank(a) - rank(b) || b.weight - a.weight || a.title.length - b.title.length)[0];
    out.push({ ...main, title: D[id]?.name_by_user || D[id]?.name || main.title });
  }
  const once = new Set(); // two devices under one name are one thing to a person
  return out.sort((a, b) => rank(a) - rank(b) || byName(a.title, b.title)).filter((t) => { const n = norm(t.title); return !once.has(n) && !!once.add(n); });
}

/**
 * The things a search of only a kind and/or a state is about, in order: working before not answering, a thing itself
 * before a device's settings, on now before idle, a TV before the box that plays on it, worth more before less, a room's lights as a whole before single
 * lights, then by name. -> { list, none: nothing is in the state (then `list` is what could be, or empty),
 * state: the state as it was answered (null: it cannot be told of this kind, so the kind alone was), silent: what
 * could be in the state but does not answer (told for doors and locks), blind: none of what could be answers }
 */
export function meant(hass, things, q, { worth = () => 0, whole = () => false, quiet = [], labels = null } = {}) {
  const st = hass.states, here = inRooms(hass, q.rooms), { kind, state } = q;
  const may = mayBeAway(hass, quiet, labels), mine = things.filter((t) => t.entity && st[t.entity] && here(t) && !(st[t.entity].state === "unavailable" && may(t))), of = (t) => !kind || kind.is(domainOf(t), t); // what may be away is not shown while it is
  const tier = (t) => { const s = st[t.entity].state, d = domainOf(t); return s === "unavailable" ? 3 : hass.entities?.[t.entity]?.entity_category != null && d !== "lock" ? 2 : s === "unknown" && !["scene", "script", "button", "input_button", "event"].includes(d) ? 1 : 0; };
  const order = (l) => { const key = new Map(l.map((t) => [t, [tier(t), active(hass, t) ? 0 : 1, kind?.id === "tv" && t.cls !== "tv" ? 1 : 0, -worth(t), whole(t) ? 0 : 1]])); return l.sort((a, b) => { const x = key.get(a), y = key.get(b); for (let i = 0; i < 5; i++) if (x[i] !== y[i]) return x[i] - y[i]; return byName(a.title, b.title); }); };
  const alone = () => ({ list: order(mine.filter(of)), none: false, state: null, silent: [], blind: false });
  if (!state) return alone();
  if (state.id === "offline" && kind && !mine.some(of)) return alone(); // none of that kind here ("windows offline"): an ordinary search
  if (state.id === "offline") { const l = kind ? order(mine.filter((t) => of(t) && st[t.entity].state === "unavailable")) : offline(hass, things.filter((t) => here(t)), quiet, labels); return { list: l, none: !l.length, state, silent: [], blind: false }; }
  // What can be so: by the state's own list, and with a kind named also by `more` ("cameras on").
  const own = (t) => state.among(domainOf(t), t), can = mine.filter((t) => of(t) && plain(hass, t) && (own(t) || (!!kind && !!state.more?.among(domainOf(t), t))));
  if (!can.length) return kind ? alone() : { list: [], none: false, state: null, silent: [], blind: false }; // it cannot be told of this kind ("scenes on"), or of anything here: the kind alone, or an ordinary search
  const now = (t) => (own(t) ? state.is : state.more.is)(domainOf(t), t, st[t.entity].state), mute = (t) => state.tell && ["unavailable", "unknown"].includes(st[t.entity].state);
  const silent = order(can.filter(mute)), ok = can.filter((t) => !mute(t)), is = ok.filter(now);
  if (is.length) return { list: order(is), none: false, state, silent, blind: false };
  return { list: kind ? order(mine.filter(of)) : state.rest ? order(ok.filter((t) => st[t.entity].state !== "unavailable")) : [], none: ok.length > 0 || !silent.length, state, silent, blind: !ok.length && silent.length > 0 };
}
