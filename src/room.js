// What a room is like right now, for its card: its light, a line that sums it up, and shortcuts.
import { dimOf } from "./actions.js";
import { byName, norm } from "./match.js";
import { tempWord } from "./things.js";

const domain = (id) => id.split(".")[0];
// A light that stands for several: a room's or a zone's.
export const isGroup = (hass, id) => { const a = id?.startsWith("light.") && hass.states[id]?.attributes; return !!a && (Array.isArray(a.entity_id) || !!a.is_hue_group); };
export function roomOf(hass, area, things, score) {
  const st = hass.states, E = hass.entities || {}, mine = things.filter((t) => t.area === area && t.entity && st[t.entity] && st[t.entity].state !== "unavailable"), of = (d) => mine.filter((t) => domain(t.entity) === d), name = norm(hass.areas?.[area]?.name);
  const lights = of("light").filter((t) => E[t.entity]?.entity_category == null), group = (t) => isGroup(hass, t.entity), single = lights.filter((t) => !group(t)), all = lights.filter(group); // (not a device's own setting light)
  // One light for the whole room if there is one, else all of them together. The row only says "Lights", so it must
  // be the room's: the group called after the room (a Hue room: what its owner made the room's lights, also beside a
  // lamp of another make), else a group that has every light of the room in it. Another group that reaches into
  // other rooms (a floor's, a zone's that was put in this area) is never it, and one that is only a part of the room
  // (the counter's) is switched together with the rest.
  const areaOf = (id) => E[id]?.area_id || hass.devices?.[E[id]?.device_id]?.area_id || null;
  const reach = (id, deep = 0) => { const m = st[id]?.attributes?.entity_id; return Array.isArray(m) && deep < 3 ? m.flatMap((e) => [e, ...reach(e, deep + 1)]) : []; }; // what a group switches, the groups in it too
  const has = new Map(all.map((t) => [t, new Set(reach(t.entity))])), size = (t) => has.get(t).size;
  const out = (t) => (size(t) ? [...has.get(t)].some((id) => { const at = areaOf(id); return !!at && at !== area; }) : st[t.entity].attributes.hue_type === "zone");
  const called = (t) => { const n = norm(t.title); return n === name || [`${name} light`, `${name} lights`, `${name} lamps`, `all ${name} lights`].includes(n) ? 2 : n.startsWith(`${name} `) ? 1 : 0; };
  const own = all.filter((t) => !out(t)), every = new Set([...single.map((t) => t.entity), ...own.flatMap((t) => [...has.get(t)])]); // every: each light of the room, and what its own groups switch
  const covers = (t) => !size(t) || [...every].every((id) => id === t.entity || has.get(t).has(id)); // (one that does not say what is in it is taken at its word)
  const fit = new Map(all.map((t) => [t, called(t) === 2 ? 3 : !covers(t) || out(t) ? 0 : 1 + called(t)])); // 3: called after the room; 2, 1: all of it, and inside it; 0: reaches further, or is a part
  const best = all.sort((a, b) => fit.get(b) - fit.get(a) || (fit.get(a) ? size(b) - size(a) : size(a) - size(b)))[0], whole = best && fit.get(best) ? best : null;
  // No one light for all of it: its own groups and the lights that are in none of them. (A group inside another is in already.)
  const kept = []; for (const t of [...own].sort((a, b) => size(b) - size(a) || byName(a.title, b.title))) if (!kept.some((k) => has.get(k).has(t.entity) || (size(t) && [...has.get(t)].every((id) => has.get(k).has(id))))) kept.push(t);
  const tops = [...kept, ...single.filter((l) => !kept.some((k) => has.get(k).has(l.entity)))];
  const light = whole ? { ...whole, id: whole.id, title: "Lights" } : tops.length === 1 ? tops[0] : tops.length ? { id: `lights:${area}`, kind: "control", lights: tops.map((t) => t.entity), title: "Lights", icon: "mdi:lightbulb-group", where: "" } : best || null;
  // What the line counts: each light of the room, and its groups for bulbs that are not among them (hidden, or put in no room: see roomSays).
  const each = new Set(single.map((t) => t.entity)), count = [...single, ...kept.filter((k) => size(k) || !single.length).map((k) => ({ ...k, holds: [...has.get(k)].filter((id) => each.has(id)) }))];
  const top = (l) => l.sort((a, b) => score(b) - score(a) || a.title.length - b.title.length), tv = top(of("media_player").filter((t) => st[t.entity].state !== "unknown"));
  const quick = [of("camera")[0], tv.find((t) => st[t.entity].state === "playing") || tv[0], of("climate")[0], of("cover")[0], of("lock")[0], ...top(of("scene")).slice(0, 3)].filter(Boolean).slice(0, 3);
  return { light, quick, count: count.length ? count : lights, motion: of("binary_sensor").filter((t) => ["motion", "occupancy", "presence"].includes(t.cls)).map((t) => t.entity), temp: tempWord(hass, area, mine), watch: [...new Set([...mine.map((t) => t.entity)])] };
}
export function roomSays(hass, room) {
  const st = hass.states, lit = (e) => st[e]?.state === "on", on = room.count.filter((t) => lit(t.entity) && !t.holds?.some(lit)).length, /* a group counts when it is on and none of its lights that are counted themselves is */ warm = room.temp && st[room.temp];
  return [warm && !isNaN(parseFloat(warm.state)) ? `${Math.round(parseFloat(warm.state))}°` : "", room.count.length ? (on ? `${on} light${on > 1 ? "s" : ""} on` : "Lights off") : "", room.motion.some((e) => st[e]?.state === "on") ? "Motion now" : ""].filter(Boolean).join(" · ") || "Room";
}
// A room's own group: everything of it but its lights, in the order it is wanted. First what the room has to use
// (0), then its switches (1: not one that is a setting of a device with a control of its own, like a fan's night
// mode), its scenes (2) and what it measures (3); then the rest (4: settings, diagnostics, automations, devices,
// whatever does not answer); in each part what is on now first, then by how well it fits.
// -> { list, wanted: how many of it are not the rest }
const MAIN = ["media_player", "camera", "climate", "cover", "lock", "fan", "vacuum", "humidifier", "valve", "alarm_control_panel", "siren"], READS = ["temperature", "humidity", "motion", "occupancy", "presence", "door", "garage_door", "window", "opening", "lock", "moisture", "smoke", "carbon_monoxide", "gas"];
export function roomGroup(hass, things, worth, on = () => false) {
  const dom = (t) => (t.entity ? domain(t.entity) : ""), led = new Set(things.filter((t) => t.device && (MAIN.includes(dom(t)) || dom(t) === "light")).map((t) => t.device));
  const placeOf = (t) => {
    const d = dom(t), st = hass.states[t.entity]?.state;
    if (!d || st == null || st === "unavailable" || hass.entities?.[t.entity]?.entity_category != null) return 4;
    if (["scene", "script"].includes(d)) return 2; // a scene that never ran says "unknown"
    if (st === "unknown") return 4;
    return MAIN.includes(d) ? 0 : ["switch", "input_boolean"].includes(d) ? (led.has(t.device) ? 4 : 1) : ["sensor", "binary_sensor"].includes(d) && READS.includes(t.cls) ? 3 : 4;
  };
  const place = new Map(things.filter((t) => t.kind !== "area" && dom(t) !== "light").map((t) => [t, placeOf(t)])), once = new Set();
  // one device under one name is one thing: a bed's thermostat, not its fan as well
  for (const t of [...place.keys()].filter((t) => !place.get(t) && t.device).sort((a, b) => MAIN.indexOf(dom(a)) - MAIN.indexOf(dom(b)) || worth(b) - worth(a))) { const k = `${t.device} ${t.title.toLowerCase()}`; if (once.has(k)) place.set(t, 4); once.add(k); }
  const now = new Map([...place.keys()].map((t) => [t, on(t) ? 1 : 0])); // what is on, open or playing now leads its part
  return { list: [...place.keys()].sort((a, b) => place.get(a) - place.get(b) || now.get(b) - now.get(a) || worth(b) - worth(a) || byName(a.title, b.title)), wanted: [...place.values()].filter((p) => p < 4).length };
}
// Several lights as one: on when any is, as bright as they are on average.
export const together = (hass, ids) => {
  const l = ids.map((e) => hass.states[e]).filter(Boolean), on = l.filter((s) => s.state === "on"), dim = on.map(dimOf).filter(Boolean);
  return { entity_id: "light.together", state: on.length ? "on" : "off", attributes: { supported_color_modes: [...new Set(l.flatMap((s) => s.attributes.supported_color_modes || []))].filter((m, _i, a) => m !== "onoff" || a.length === 1), ...(dim.length ? { brightness: Math.round((dim.reduce((a, b) => a + b, 0) / dim.length) * 2.55) } : {}) } };
};
