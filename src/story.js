// From Home Assistant's activity rows to what happened: "Front door unlocked", "Alex left", "Robot finished cleaning". A
// row is a state that was written; an event is something a person would tell. So a state written again after a restart
// or a lost signal is nothing new, motion that comes and goes is one stretch of motion, lights that go on together are
// one event, and what only a device's own parts say (a dock emptying its dust) comes last, or not at all.
import { norm } from "./match.js";

const OPENS = { door: "door", garage_door: "garage", window: "window", opening: "door", garage: "garage", gate: "gate" };
const DANGER = { moisture: ["Water", "mdi:water-alert"], smoke: ["Smoke", "mdi:smoke-detector-variant-alert"], gas: ["Gas", "mdi:gas-cylinder"], carbon_monoxide: ["Carbon monoxide", "mdi:molecule-co"] };
const MOVES = ["motion", "occupancy", "presence", "moving"], REST = ["off", "locked", "closed", "docked", "idle", "standby", "paused"], AGAIN = 60 * 60, TOGETHER = 90, MAIN = ["media_player", "camera", "climate", "cover", "lock", "fan", "vacuum", "humidifier", "alarm_control_panel"];
const PLAIN = /^(door|doors|lock|gate|window|garage|side|front|back|rear|main|sensor|motion|lights?|lamp)$/i;

/** A name as it stands in a sentence: "Garage Side Door Door" -> "Garage side door"; cut: words at its end that the event says already. */
export function called(name, cut = null) {
  let w = String(name || "").trim().split(/\s+/).filter((x, i, l) => !i || x.toLowerCase() !== l[i - 1].toLowerCase());
  if (cut) while (w.length > 1 && cut.test(w[w.length - 1])) w.pop();
  return w.map((x, i) => (i && PLAIN.test(x) ? x.toLowerCase() : x)).join(" ");
}
const mins = (s) => { const m = Math.round(s / 60); return m < 1 ? "" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`; };

/**
 * rows: logbook rows, oldest first (they may begin before `from`, so what something was before is known).
 * -> [{ entity, all, t (ms), title, did, icon, more: [words for the line under it], by: the row's own, dull }] newest first
 * all: every entity it is about (a room's lights). did: the same without its name ("Unlocked"), for where the name stands already. dull: a device's own technical part.
 */
export function story(hass, rows, from = 0) {
  const S = hass.states || {}, E = hass.entities || {}, D = hass.devices || {}, out = [], was = new Map(), since = new Map(), open = new Map(), busy = new Map();
  const areaOf = (e) => hass.areas?.[E[e]?.area_id || D[E[e]?.device_id]?.area_id]?.name || "", nameOf = (e, r) => S[e]?.attributes?.friendly_name || r.name || e;
  const list = (rows || []).filter((r) => r && r.entity_id && Number.isFinite(r.when)).sort((a, b) => a.when - b.when);
  const run = new Set(Object.values(E).filter((x) => x.device_id && MAIN.includes(String(x.entity_id).split(".")[0])).map((x) => x.device_id)); // devices with a control of their own: their switches are settings
  const ended = (x, first, did, title) => { out.splice(out.indexOf(first), 1); for (const e of first.all) x.all.add(e); x.title = title; x.did = did.replace(/^./, (c) => c.toUpperCase()); x.more = []; return x; }; // a beginning and its end are one event, told when it ended
  const latest = (f) => { for (let i = out.length - 1; i >= 0; i--) if (f(out[i])) return out[i]; return null; };
  const mains = Object.keys(S).filter((e) => MAIN.includes(e.split(".")[0])).map((e) => norm(nameOf(e, {}))).filter((n) => n.length > 3), part = (name) => { const n = norm(name); return mains.some((m) => n !== m && n.startsWith(`${m} `)); }; // "Robo dock dust emptying" is a part of Robo
  // One door that two integrations know is told once: the same is said when its last event already ended so. What came
  // after that (unlocked again, locked again) is always told, however quickly: the last word must be how the door is.
  const twin = (base, did, e) => { const x = latest((y) => y.base === base); if (x?.end !== did) return false; x.all.add(e); return true; };
  const tvs = [...new Set(list.map((r) => r.entity_id))].filter((e) => e.startsWith("media_player.")).map((e) => [e, norm(nameOf(e, {}))]);
  for (const r of list) {
    const e = r.entity_id, d = e.split(".")[0], cls = S[e]?.attributes?.device_class, s = r.state, name = nameOf(e, r), moment = ["scene", "button", "input_button", "event", "script", "automation"].includes(d);
    if (["opening", "closing", "locking", "unlocking"].includes(s)) continue; // on its way: what it comes to is told
    if (cls === "timestamp" || (!moment && (s == null || s === "unknown" || s === "unavailable"))) continue;
    // On in the sense a person means: a TV that shows its home screen is on, a speaker that waits is not.
    const now = d === "media_player" ? (cls === "tv" || cls === "receiver" ? (["off", "standby"].includes(s) ? "off" : "on") : s === "playing" ? "on" : "off") : s, before = was.get(e);
    if (!moment) { if (before === now) continue; was.set(e, now); if (before === undefined && REST.includes(now)) { since.set(e, r.when); continue; } } // the same again; or the first word of a thing at rest: when it came to rest is not known
    // A button, a scene and an event keep the moment of their last use as their state, and it is written again after a restart.
    if (["scene", "button", "input_button", "event"].includes(d)) { const t = Date.parse(s) / 1e3; if (s && (before === s || (Number.isFinite(t) && Math.abs(r.when - t) > 60))) continue; was.set(e, s); }
    const lasted = since.has(e) ? r.when - since.get(e) : 0; since.set(e, r.when);
    const add = (title, did, icon, more = {}) => { const x = { entity: e, t: r.when * 1e3, title, did: did.replace(/^./, (c) => c.toUpperCase()), icon, more: [], row: r, dull: false, all: new Set([e]), ...more }; out.push(x); return x; };
    const technical = E[e]?.entity_category != null && !["lock", "cover", "person"].includes(d) && !(d === "binary_sensor" && (cls === "lock" || cls in OPENS || cls in DANGER));

    if (d === "lock" || (d === "binary_sensor" && cls === "lock")) {
      const free = d === "lock" ? s === "unlocked" || s === "open" : s === "on"; if (d === "lock" && !["locked", "unlocked", "open", "jammed"].includes(s)) continue;
      const did = s === "jammed" ? "jammed" : free ? "unlocked" : "locked", n = called(String(name).replace(/ (?:lock|deadbolt) (?:door|sensor)$/i, ""), /^(lock|sensor|deadbolt)$/i), base = `lock|${norm(n)}`; if (twin(base, did, e)) continue;
      const first = did === "locked" && lasted && lasted < 300 && latest((x) => x.base === base && x.end === "unlocked"), x = add(`${n} ${did}`, did, s === "jammed" ? "mdi:lock-alert" : free ? "mdi:lock-open-variant" : "mdi:lock", { base, end: did });
      if (first) { x.icon = first.icon; if (!x.row.context_user_id) x.row = { ...x.row, context_user_id: first.row.context_user_id }; ended(x, first, "unlocked, then locked", `${n} unlocked, then locked`); }
    } else if (d === "cover" || (d === "binary_sensor" && cls in OPENS)) {
      const free = s === "on" || s === "open", kind = OPENS[cls] || "", did = free ? "opened" : "closed", icon = { garage: ["mdi:garage-open", "mdi:garage"], window: ["mdi:window-open", "mdi:window-closed"], gate: ["mdi:gate-open", "mdi:gate"], door: ["mdi:door-open", "mdi:door-closed"] }[kind] || ["mdi:blinds-open", "mdi:blinds"];
      const n = called(name, /^(sensor|contact|opening)$/i), base = `open|${norm(n)}`; if (twin(base, did, e)) continue;
      const first = !free && lasted && latest((x) => x.base === base && x.end === "opened"), x = add(`${n} ${did}`, did, free ? icon[0] : icon[1], { base, end: did });
      if (first) { if (lasted < 120) { x.icon = first.icon; ended(x, first, "opened, then closed", `${n} opened, then closed`); } else ended(x, first, `was open for ${mins(lasted)}`, `${n} was open for ${mins(lasted)}`); }
    } else if (d === "person" || d === "device_tracker") {
      const who = called(name); add(s === "home" ? `${who} came home` : s === "not_home" ? `${who} left` : `${who} arrived at ${s}`, s === "home" ? "came home" : s === "not_home" ? "left" : `arrived at ${s}`, s === "home" ? "mdi:home-import-outline" : s === "not_home" ? "mdi:home-export-outline" : "mdi:map-marker");
    } else if (d === "binary_sensor" && cls in DANGER) {
      const [what, icon] = DANGER[cls], where = called(name, /^(water|leak|smoke|gas|co|moisture|alarm|detector|sensor|\d+)$/i); add(s === "on" ? `${what} at ${where}` : `${where}: ${what.toLowerCase()} cleared`, s === "on" ? `${what} detected` : "cleared", icon);
    } else if (d === "binary_sensor" && MOVES.includes(cls)) {
      if (s !== "on") continue; // "motion stopped" is no news
      const area = areaOf(e), key = area || e, last = open.get(key), where = area || called(name, /^(motion|occupancy|presence|sensor)$/i);
      if (last && r.when - last.end < AGAIN) { last.end = r.when; last.n++; last.x.more = [`${last.n} times`]; last.x.began = last.from; last.x.t = r.when * 1e3; last.x.entity = e; last.x.all.add(e); continue; }
      open.set(key, { end: r.when, n: 1, from: r.when, x: add(`Motion in ${where}`, "motion", "mdi:motion-sensor", { motion: key }) });
    } else if (d === "vacuum") {
      const n = called(name);
      if (s === "cleaning") { if (!busy.has(e)) { busy.set(e, r.when); add(`${n} started cleaning`, "started cleaning", "mdi:robot-vacuum"); } } else if (s === "error") add(`${n} needs help`, "needs help", "mdi:robot-vacuum-alert");
      else if (s === "docked" && busy.has(e)) { const m = mins(r.when - busy.get(e)); busy.delete(e); const first = latest((x) => x.entity === e && x.did === "Started cleaning"), x = add(`${n} finished cleaning`, "finished cleaning", "mdi:robot-vacuum"); if (first && m) ended(x, first, `cleaned for ${m}`, `${n} cleaned for ${m}`); }
    } else if (d === "media_player") {
      const tv = cls === "tv" || cls === "receiver", n = called(name), on = now === "on";
      if (!on && lasted && lasted < 30) { let i = out.length - 1; while (i >= 0 && out[i].entity !== e) i--; if (i >= 0) out.splice(i, 1); continue; } // on for a few seconds only: a box that looked for its screen
      const first = !on && lasted >= 60 && latest((x) => x.entity === e && x.begun), x = add(tv ? `${n} turned ${on ? "on" : "off"}` : on ? `Music on ${n}` : `Music stopped on ${n}`, tv ? `turned ${on ? "on" : "off"}` : on ? "started playing" : "stopped playing", tv ? (on ? "mdi:television" : "mdi:television-off") : on ? "mdi:music" : "mdi:music-off", { begun: on });
      if (first) ended(x, first, tv ? `was on for ${mins(lasted)}` : `played for ${mins(lasted)}`, tv ? `${n} was on for ${mins(lasted)}` : `Music on ${n} for ${mins(lasted)}`);
    } else if (d === "light") {
      const area = areaOf(e), on = s === "on", own = norm(name) === norm(area), n = own ? `${called(name)} lights` : called(name), did = `turned ${on ? "on" : "off"}`;
      const near = area && [...out].reverse().find((x) => x.light === `${area}|${s}` && r.when - x.t / 1e3 < TOGETHER && !(x.by || "") && x.row.context_user_id === r.context_user_id);
      if (near) { near.of.add(e); near.all.add(e); near.many = true; near.title = `${called(area)} lights ${did}`; near.t = r.when * 1e3; if (own) near.entity = e; continue; } // several of a room within a minute and a half: the room's lights
      const words = norm(name).split(" ").sort().join(" "); const same = latest((x) => x.light && x.words === words && x.light.endsWith(`|${s}`) && r.when - x.t / 1e3 < 5); if (same) { same.all.add(e); continue; } // one lamp that two integrations know
      add(`${n} ${did}`, did, on ? "mdi:lightbulb-on" : "mdi:lightbulb-outline", { light: `${area}|${s}`, of: new Set([e]), words, from: r.when, many: own || /lights$/i.test(n), dull: technical || S[e]?.attributes?.hue_type === "zone" });
    } else if (["switch", "input_boolean", "fan", "humidifier", "siren", "valve"].includes(d)) {
      const on = s === "on" || s === "open", did = `turned ${on ? "on" : "off"}`; add(`${called(name)} ${did}`, did, "", { dull: technical || (d === "switch" && (run.has(E[e]?.device_id) || part(name))) });
    } else if (d === "alarm_control_panel") add(`Alarm ${s.replace(/_/g, " ")}`, s.replace(/_/g, " "), s === "disarmed" ? "mdi:shield-off-outline" : s === "triggered" ? "mdi:bell-ring" : "mdi:shield-lock");
    else if (d === "scene") add(`${called(name)} activated`, "activated", "");
    else if (d === "script" || d === "automation") add(`${called(name)} ran`, "ran", "", { runs: name, dull: d === "automation" }); // (automations have a section of their own)
    else if (d === "event") { const ring = cls === "doorbell"; add(ring ? `${called(name)} rang` : called(name), ring ? "rang" : cls === "motion" ? "motion" : "happened", ring ? "mdi:doorbell" : "", { dull: !ring }); }
    else if (moment) add(`${called(name)} pressed`, "pressed", "");
    else if (d === "climate") add(`${called(name)} set to ${s.replace(/_/g, " ")}`, `set to ${s.replace(/_/g, " ")}`, "", { dull: technical });
    else { // everything else in Home Assistant's own words, after what people would tell
      if (d === "camera" || (d === "binary_sensor" && ["power", "plug", "running", "connectivity"].includes(cls) && tvs.some(([, n]) => norm(name).startsWith(n)))) continue; // (a TV's own power sensor says what the TV said)
      const said = r.message || (S[e] && hass.formatEntityState ? hass.formatEntityState({ ...S[e], state: s }) : s); add(`${called(name)}: ${said}`, String(said), "", { dull: true });
    }
  }
  // Lights that went on and off again: how long they were on.
  const lit = new Map();
  for (const x of out.filter((y) => y.light)) {
    if (x.light.endsWith("|on")) { for (const e of x.of) lit.set(e, x); continue; }
    const first = lit.get([...x.of][0]), s = first && x.t / 1e3 - first.from; for (const e of x.of) lit.delete(e);
    if (first && s >= 60 && out.includes(first) && [...first.of].every((e) => x.of.has(e))) { const n = x.title.replace(/ turned off$/, ""), was = x.many ? "were" : "was"; ended(x, first, `${was} on for ${mins(s)}`, `${n} ${was} on for ${mins(s)}`); }
  }
  return out.filter((x) => x.t >= from).sort((a, b) => b.t - a.t);
}

/** What people would tell; the rest only when there is nothing else. */
export const worth = (list) => { const good = list.filter((x) => !x.dull); return good.length ? good : list; };
