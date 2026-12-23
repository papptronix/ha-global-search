import test from "node:test";
import assert from "node:assert/strict";
import { fit, makeIndex, marked, slips } from "../src/match.js";
import { controlOf, dimOf, listed } from "../src/actions.js";
import { entityThings, otherThings } from "../src/things.js";
import { roomGroup } from "../src/room.js";

const st = (id, state = "off", attributes = {}) => ({ entity_id: id, state, attributes });
const hass = {
  states: Object.fromEntries([st("light.kitchen_ceiling", "on", { friendly_name: "Kitchen Ceiling", brightness: 128, supported_color_modes: ["brightness"] }), st("light.kitchen_counter", "off", { friendly_name: "Counter" }), st("switch.coffee", "off", { friendly_name: "Coffee machine" }), st("scene.movie_night", "scening", { friendly_name: "Movie night" }),
    st("lock.front", "locked", { friendly_name: "Front door" }), st("sensor.kitchen_temp", "21", { friendly_name: "Kitchen Temperature", device_class: "temperature" }), st("sensor.kitchen_ceiling_firmware", "1.2", { friendly_name: "Kitchen Ceiling Firmware" }), st("media_player.living", "playing", { friendly_name: "Living Room TV" }), st("light.secret", "on", { friendly_name: "Kitchen Secret" }), st("vacuum.robbie", "docked", { friendly_name: "Robbie" })].map((s) => [s.entity_id, s])),
  entities: { "light.kitchen_ceiling": { area_id: "kitchen" }, "light.kitchen_counter": { area_id: "kitchen" }, "light.secret": { hidden: true }, "sensor.kitchen_ceiling_firmware": { entity_category: "diagnostic", area_id: "kitchen" } },
  areas: { kitchen: { area_id: "kitchen", name: "Kitchen", aliases: ["Cook room"] } }, devices: { d1: { id: "d1", name: "Robbie", manufacturer: "Roborock", model: "S8", area_id: "kitchen" } }, floors: {}, user: { is_admin: true },
  services: { light: { turn_on: { name: "Turn on" } } }, panels: { home: { url_path: "home", component_name: "lovelace", title: "Home" } }, localize: (k) => (k === "component.roborock.title" ? "Roborock" : ""),
};
const all = (h = hass) => [...entityThings(h), ...otherThings(h, { entries: [{ domain: "roborock", title: "me@example.com", state: "loaded" }, { domain: "hue", title: "Bridge", state: "setup_retry" }], views: [] })];
const find = (q, h) => makeIndex(all(h))(q).map((t) => t.id);

test("slips: letters changed, added, dropped and swapped", () => {
  assert.equal(slips("light", "ligth", 2), 1); assert.equal(slips("kitchen", "kichen", 2), 1); assert.equal(slips("abc", "xyz", 1), 2);
  assert.ok(fit("kitch", "kitchen") > fit("kithcen", "kitchen") && fit("kithcen", "kitchen") > 0); assert.equal(fit("tv", "ty"), 0);
});

test("what people type finds what they mean", () => {
  for (const [q, id] of [["kitch lite", "light.kitchen_ceiling"], ["kitchen lights", "light.kitchen_ceiling"], ["ceiling kitchen", "light.kitchen_ceiling"], ["counter", "light.kitchen_counter"], ["cofee", "switch.coffee"], ["movie", "scene.movie_night"], ["moive nigth", "scene.movie_night"],
    ["front", "lock.front"], ["telly", "media_player.living"], ["kitchen temp", "sensor.kitchen_temp"], ["roborock", "integration:roborock"], ["integration hue", "integration:hue"], ["backup", "page:/config/backup"], ["light.turn_on", "action:light.turn_on"], ["kitchen", "area:kitchen"], ["robot", "vacuum.robbie"]])
    assert.equal(find(q)[0], id, `${q} -> ${find(q).slice(0, 3)}`);
  assert.deepEqual(find("zzzz"), []); assert.deepEqual(find("   "), []);
});

test("hidden things stay hidden, diagnostics come last, and only administrators see the system", () => {
  assert.ok(!find("secret").includes("light.secret"));
  const k = find("kitchen ceiling"); assert.ok(k.indexOf("light.kitchen_ceiling") < k.indexOf("sensor.kitchen_ceiling_firmware"));
  const guest = { ...hass, user: { is_admin: false } }; assert.ok(all(guest).every((t) => !["integration", "device", "action"].includes(t.kind) && !String(t.path || "").startsWith("/config")));
});

test("what opens the house or can't be undone asks first; closing up doesn't", () => {
  const ask = (s, c) => !!controlOf(s, c)?.ask;
  assert.equal(controlOf(st("lock.a", "locked")).label, "Unlock"); assert.ok(ask(st("lock.a", "locked"))); assert.ok(!ask(st("lock.a", "unlocked")));
  for (const c of ["garage", "gate", "door"]) assert.ok(ask(st("cover.g", "closed", { device_class: c })) && ask(st("cover.g", "open", { device_class: c })));
  assert.ok(!ask(st("cover.b", "closed", { device_class: "blind" }))); assert.ok(ask(st("valve.w", "closed"))); assert.ok(ask(st("automation.a", "on"))); assert.ok(ask(st("vacuum.v", "docked")));
  assert.ok(ask(st("button.router_restart", "unknown"))); assert.ok(ask(st("button.x", "unknown", { device_class: "restart" }))); assert.ok(!ask(st("button.identify", "unknown")));
  for (const x of [st("cover.garage_door", "closed"), st("button.front_door_open_door", "unknown"), st("button.gate_unlatch", "unknown"), st("switch.garage_door_opener", "off"), st("script.open_garage", "off")]) assert.ok(ask(x), x.entity_id);
  assert.ok(!ask(st("script.good_night", "off")) && !ask(st("switch.coffee", "off")));
  assert.ok(!ask(st("scene.x", "unknown"))); assert.ok(ask(st("script.party", "off"), { confirm: ["script.par*"] })); assert.ok(ask(st("switch.pump", "off"), { confirm: "switch.pump" }));
  assert.equal(controlOf(st("alarm_control_panel.a", "armed_away")), null); assert.equal(controlOf(st("sensor.a", "1")), null); assert.equal(controlOf(undefined), null);
});

test("something unavailable can't be pressed", () => { for (const id of ["light.a", "scene.a", "lock.a", "cover.a"]) { const c = controlOf(st(id, "unavailable")); assert.ok(!c || c.off, id); } });

test("dimming only where there is something to dim", () => {
  assert.equal(dimOf(hass.states["light.kitchen_ceiling"]), 50); assert.equal(dimOf(st("light.a", "on", { supported_color_modes: ["onoff"] })), null); assert.equal(dimOf(st("light.a", "off", { supported_color_modes: ["brightness"] })), null); assert.equal(dimOf(st("switch.a", "on")), null);
});

test("patterns and bold parts", () => {
  assert.ok(listed(["sensor.*_battery"], "sensor.x_battery") && !listed(["sensor.*"], "light.sensor.x")); assert.ok(!listed("a.b", "aXb"));
  assert.deepEqual(marked("Kitchen Ceiling", "kit"), [["Kit", true], ["chen", false], [" ", false], ["Ceiling", false]]);
  assert.equal(marked("<b>Café</b>", "caf").map((p) => p[0]).join(""), "<b>Café</b>");
});

test("a word is surely meant when it is there whole or from its start; inside another word or by a slip only when nothing fits better", () => {
  const f = makeIndex([{ id: "lock", title: "Front door lock" }, { id: "clock", title: "Clock light" }, { id: "dock", title: "Dock light" }, { id: "far", title: "Ceiling", fields: [["Kitchen", 0.45]] }, { id: "near", title: "Kitchen lamp" }]);
  const sure = (q) => { const m = new Map(); return Object.fromEntries(f(q, { marks: m }).map((t) => [t.id, m.get(t).sure])); };
  assert.deepEqual(sure("lock"), { lock: true, clock: false }, "the word is there as it was typed: what has it only by a slip (Dock) was not meant");
  assert.deepEqual(sure("lpck"), { lock: true }, "mistyped: the slip is forgiven");
  assert.deepEqual(sure("loc"), { lock: true, clock: false });
  assert.deepEqual(sure("kitchen"), { near: true, far: true }, "a field that counts for little still holds the word itself");
  assert.deepEqual(sure("kichen"), { near: true, far: true }, "mistyped: it fits these as well as it fits anything");
  assert.deepEqual(sure("kitchen lam"), { near: true }); assert.deepEqual(sure("kitchen loc"), {});
});

test("a slip counts only while nothing is called by every word as it was typed", () => {
  const f = makeIndex([{ id: "light", title: "Kitchen light" }, { id: "lamp", title: "Desk lamp", fields: [["Light", 0.88]] }, { id: "night", title: "Good night" }, { id: "movie", title: "Movie night" }]), ids = (q) => f(q).map((t) => t.id).sort();
  assert.deepEqual(ids("night"), ["movie", "night"], "not every light, for one letter's difference");
  assert.deepEqual(ids("nigh"), ["movie", "night"]); assert.deepEqual(ids("good night"), ["night"]);
  assert.deepEqual(ids("kitchen night"), ["light"], "nothing is called so: then it was a slip");
  assert.deepEqual(ids("nihgt"), ["movie", "night"]); assert.deepEqual(ids("lihgt"), ["lamp", "light"]);
  assert.deepEqual(f("light").map((t) => t.id), ["light", "lamp"]);
  // a word that is only behind a name (the integration a thing comes from) does not say how names are spelled
  const things = [{ id: "stick", title: "Z-Wave stick" }, { id: "plug", title: "Kitchen plug", fields: [["zwave_js", 0.5]] }, { id: "wave", title: "Wave" }], z = makeIndex(things);
  assert.deepEqual(z("zwave").map((t) => t.id).sort(), ["plug", "stick", "wave"]);
  assert.deepEqual(makeIndex([...things, { id: "hub", title: "Zwave hub" }])("zwave").map((t) => t.id).sort(), ["hub", "plug", "stick"], "once something is called so, a wave is a slip; the same word written apart is not");
});

test("fast enough with a very big home", () => {
  const big = Array.from({ length: 12000 }, (_, i) => ({ id: `x${i}`, title: `Room ${i % 90} thing ${i.toString(36)}`, fields: [["sensor", 0.7], [`area ${i % 50}`, 0.8]], weight: 1 })), t0 = performance.now(), f = makeIndex(big), t1 = performance.now();
  for (const q of ["r", "ro", "roo", "room", "room 12", "room 12 thin", "romo 12 thing"]) f(q, { marks: new Map() }); // with the marks, as the panel asks
  assert.ok(t1 - t0 < 1500 && (performance.now() - t1) / 7 < 120, `${t1 - t0} ${(performance.now() - t1) / 7}`);
});

import { dayOf, lookBack, moment, readWhen, tell } from "../src/past.js";
const TZ = "America/Los_Angeles", NOW = Date.parse("2026-12-22T17:30:00Z"); // Tuesday 9:30 in the morning there
const said = (q) => { const w = readWhen(q, NOW, TZ), f = (t) => t && new Date(t).toLocaleString("en-GB", { timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit" }).replace(",", ""); return [w.rest, f(w.from), f(w.to), w.first]; };
test("time in plain words", () => {
  assert.deepEqual(said("front door last night"), ["front door", "Mon 18:00", "Tue 07:00", null]);
  assert.deepEqual(said("garage yesterday"), ["garage", "Mon 00:00", "Tue 00:00", null]);
  assert.deepEqual(said("who was at the front door this morning"), ["front door", "Tue 05:00", "Tue 09:30", null]);
  assert.deepEqual(said("camera events on sunday"), ["camera", "Sun 00:00", "Mon 00:00", "event"]);
  assert.deepEqual(said("person 2 hours ago"), ["person", "Tue 07:00", "Tue 08:00", "event"]);
  assert.deepEqual(said("garage an hour ago"), ["garage", "Tue 08:00", "Tue 09:00", null]); assert.deepEqual(said("5 minutes ago"), ["", "Tue 09:22", "Tue 09:28", null]); assert.deepEqual(said("dog friday night"), ["dog", "Fri 18:00", "Sat 07:00", null]);
  assert.deepEqual(said("last 3 hours"), ["", "Tue 06:30", "Tue 09:30", null]);
  assert.deepEqual(said("history kitchen"), ["kitchen", null, null, "activity"]);
  assert.deepEqual(said("the lamp"), ["the lamp", null, null, null]); assert.deepEqual(said("today show"), ["show", "Tue 00:00", "Tue 09:30", null]);
  assert.deepEqual(said("someone at the front yard"), ["person front yard", null, null, "event"]);
  assert.equal(readWhen("kitchen lights", NOW, TZ).said, false);
});
test("clock times across the change to summer time", () => { for (const d of ["2026-03-08", "2026-11-01", "2026-07-04"]) for (const h of [0, 5, 12, 23]) { const t = moment(d, h, 15, 0, TZ); assert.equal(dayOf(t, TZ), d); assert.equal(new Date(t).toLocaleString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }), `${String(h).padStart(2, "0")}:15`); } });
test("looking back: recordings, activity and runs, only what fits and in time", async () => {
  const h = { ...hass, config: { components: ["best_nest"], time_zone: TZ }, locale: { language: "en", time_zone: "server", time_format: "12" }, formatEntityState: (s) => s.state.replace(/^./, (c) => c.toUpperCase()), user: { is_admin: true, id: "u1" },
    states: { ...hass.states, "automation.a": st("automation.a", "on", { id: "auto1", friendly_name: "Kitchen motion" }), "sensor.bestnest_timeline": st("sensor.bestnest_timeline", "1", { entries: [{ t: moment("2026-12-21", 21, 5, 10, TZ) / 1e3, s: "front_yard", c: "A courier with a box" }] }) },
    callWS: async (m) => m.type === "trace/list" ? (m.domain === "automation" ? [{ run_id: "r1", item_id: "auto1", domain: "automation", trigger: "state of motion", state: "stopped", script_execution: "finished", timestamp: { start: "2026-12-22T05:00:00Z" } }, { run_id: "r2", item_id: "auto1", domain: "automation", script_execution: "error", timestamp: { start: "2026-12-10T05:00:00Z" } }] : [])
      : m.type === "logbook/get_events" ? [{ entity_id: "lock.front", state: "unavailable", when: NOW / 1e3 - 90 }, { entity_id: "lock.front", state: "unlocked", when: moment("2026-12-21", 21, 0, 0, TZ) / 1e3, context_user_id: "u1" }]
      : m.media_content_id.endsWith("bestnest") ? { children: [{ title: "2026-12-20" }, { title: "2026-12-21" }, { title: "notes" }] } : { children: m.media_content_id.endsWith("2026-12-21") ? ["210510.front_yard.person.Sidewalk-Street.6.18.m1.jpg", "210510.front_yard.person.Sidewalk-Street.6.18.m1.webp", "090000.garage.person.Garage-Inside.6.18.m1.jpg"].map((title) => ({ title })) : [] } };
  const got = await lookBack(h, { ...readWhen("front last night", NOW, TZ), ids: ["lock.front"] }, NOW);
  assert.deepEqual(got.event.map((e) => [e.title, e.pic]), [["A courier with a box", "210510.front_yard.person.Sidewalk-Street.6.18.m1.webp"]]); assert.match(got.event[0].sub, /^Front yard · .*9:05/); assert.match(got.event[0].path, /camera=front_yard&day=2026-12-21&event=210510/);
  assert.deepEqual(got.activity.map((a) => a.title), ["Front door"]); assert.match(got.activity[0].sub, /^Unlocked · .*by you$/); assert.deepEqual(got.run_, []);
  const k = await lookBack(h, { ...readWhen("kitchen motion", NOW, TZ), ids: [] }, NOW); assert.deepEqual(k.run_.map((x) => x.path), ["/config/automation/trace/auto1?run_id=r1"]);
  const caps = { ...h, callWS: async (m) => (m.type === "best_nest/captions" ? { captions: { "2026-12-21/090000.garage.person.Garage-Inside.6.18.m1": "Courier puts a parcel by the freezer" } } : h.callWS(m)) };
  for (const q of ["package", "delivery yesterday", "parcels", "courier"]) { const e = (await lookBack(caps, { ...readWhen(q, NOW, TZ), ids: [] }, NOW)).event; assert.ok(e.some((x) => /parcel by the freezer/.test(x.title)), q); }
  assert.deepEqual((await lookBack(caps, { ...readWhen("dog", NOW, TZ), ids: [] }, NOW)).event, []);
  assert.deepEqual((await lookBack({ ...h, callWS: async () => { throw new Error("no"); } }, { ...readWhen("yesterday zz", NOW, TZ), ids: ["lock.front"] }, NOW)).activity, []);
  assert.match(tell(moment("2026-12-21", 21, 5, 0, TZ), h, NOW), /^Yesterday 9:05/);
});

test("what the package watch saw belongs to the doorbell's recording of just before", async () => {
  const at = (d, h, m, s = 0) => moment(d, h, m, s, TZ), iso = (t) => new Date(t).toISOString(), W = "binary_sensor.bestnest_package_at_the_door";
  const h = { ...hass, config: { components: ["best_nest"], time_zone: TZ }, locale: { language: "en", time_zone: "server" }, states: { ...hass.states, [W]: st(W, "off", { seen_at: null }) },
    callWS: async (m) => { if (m.type === "history/history_during_period") return { [W]: [{ s: "on", lu: 1, a: { what: "a small cardboard box", seen_at: iso(at("2026-12-18", 18, 48)) } }, { s: "unavailable", a: {} }, { s: "on", a: { what: "a small cardboard box", seen_at: iso(at("2026-12-18", 18, 48)) } }, { s: "on", a: { what: "two paper bags", seen_at: iso(at("2026-12-17", 12, 0)) } }] };
      if (m.type !== "media_source/browse_media") return []; const n = m.media_content_id.split("/").pop(); return { children: (n === "bestnest" ? ["2026-12-17", "2026-12-18"] : n === "2026-12-18" ? ["184652.doorbell.person.Door.2.18.m1.jpg", "184730.doorbell.unlock.D-Front-door.2.18.m1.jpg", "120000.doorbell.person.Door.2.18.m1.jpg"] : []).map((title) => ({ title })) }; } };
  const e = (await lookBack(h, readWhen("packages", NOW, TZ), NOW)).event;
  assert.deepEqual(e.map((x) => x.title), ["Package: a small cardboard box", "Package: two paper bags"]); assert.match(e[0].path, /event=184652/); assert.equal(e[1].entity, W);
});

test("a room's own group: what it has to use, its switches, its scenes, what it measures, then the rest", () => {
  const worth = {}, states = {}, entities = {}, things = [];
  const add = (id, title, score, state = "off", more = {}, reg = {}) => { const t = { id, kind: "control", entity: id, title, ...more }; worth[id] = score; states[id] = st(id, state); entities[id] = reg; things.push(t); return t; };
  add("light.den", "Den Lamp", 2, "on"); // lights have their own section
  add("sensor.den_power", "Den Power", 1.9, "3", { cls: "power" });
  add("automation.den", "Den motion lights", 1.8, "on");
  add("sensor.den_link", "Den Link", 1.7, "21", { cls: "temperature" }, { entity_category: "diagnostic" });
  add("media_player.den_old", "Den Radio", 1.6, "unavailable");
  add("media_player.den_cast", "Den Cast", 1.5, "unknown");
  add("switch.purifier_night", "Purifier Night mode", 1.4, "off", { device: "d2" }); // a setting of a device that has its own control
  add("fan.bed", "Bed", 1.3, "off", { device: "d1" }); // the same bed again
  add("binary_sensor.den_motion", "Den Motion", 0.9, "off", { cls: "motion" });
  add("sensor.den_temp", "Den Temperature", 0.8, "21", { cls: "temperature" });
  add("script.den_show", "Den show", 0.75);
  add("scene.den_read", "Den Read", 0.7, "unknown"); // a scene that never ran
  add("input_boolean.guests", "Guests", 0.6);
  add("switch.heater", "Heater plug", 0.5, "off", { device: "d3" }); // the plug is all its device is
  add("fan.purifier", "Purifier", 0.4, "on", { device: "d2" });
  add("climate.bed", "Bed", 0.3, "off", { device: "d1" });
  add("media_player.den_tv", "Den TV", 0.2, "playing");
  things.push({ id: "device:d3", kind: "device", device: "d3", title: "Heater plug" }, { id: "area:den", kind: "area", title: "Den" }); worth["device:d3"] = 3;
  const got = roomGroup({ states, entities }, things, (t) => worth[t.id]);
  assert.deepEqual(got.list.map((t) => t.id), ["fan.purifier", "climate.bed", "media_player.den_tv", "input_boolean.guests", "switch.heater", "script.den_show", "scene.den_read", "binary_sensor.den_motion", "sensor.den_temp",
    "device:d3", "sensor.den_power", "automation.den", "sensor.den_link", "media_player.den_old", "media_player.den_cast", "switch.purifier_night", "fan.bed"]);
  assert.equal(got.wanted, 9);
  assert.deepEqual(roomGroup({ states, entities }, things.filter((t) => t.id === "light.den" || t.kind === "area"), () => 0), { list: [], wanted: 0 });
});

import { active, meant, offline, read, unfinished } from "../src/meant.js";

test("a kind, a state and a room lead only when nothing else was typed", () => {
  const areas = { kitchen: { area_id: "kitchen", name: "Kitchen", aliases: ["Cook room"] }, living: { area_id: "living", name: "Living room" } };
  const r = (q) => { const x = read(q, areas); return x.lead ? `${x.kind?.id || ""}${x.state ? `+${x.state.id}` : ""}${x.rooms.length ? `@${x.rooms}` : ""}` : null; };
  for (const [q, want] of [["lights", "light"], ["Light", "light"], ["tvs", "tv"], ["music", "speaker"], ["doors", "door"], ["heat", "climate"], ["lights on", "light+on"], ["on", "+on"], ["what is on", "+on"], ["what's playing in the living room", "+playing@living"],
    ["kitchen on", "+on@kitchen"], ["kitchen lights", "light@kitchen"], ["lights in the kitchen", "light@kitchen"], ["cook room tv", "tv@kitchen"], ["anything open", "+open"], ["offline", "+offline"], ["unavailable", "+offline"], ["all lights on", "light+on"], ["is the kitchen door open", "door+open@kitchen"]])
    assert.equal(r(q), want, q);
  for (const q of ["on the way", "all lights", "the lights", "turn on", "lamp", "tv power", "light switch", "kitchen", "lights off", "front door", "tv lights", "on open", "", "kitchen living room", "what is"]) assert.equal(r(q), null, q);
  const likelier = (q) => read(q, areas).kinds.map((k) => k.id); // among other words only some kind words make their kind likelier
  assert.deepEqual(likelier("samsung tv"), ["tv"]); assert.deepEqual(likelier("floor lamp"), ["light"]); assert.deepEqual(likelier("water heater"), []); assert.deepEqual(likelier("front door"), []);
  const x = read("what is on in the kitchen", areas); assert.equal(x.named, 0b100); assert.equal(x.all, 0b111111); // the state word: what else shows has it in its name
});

test("what is on, open, playing or unlocked right now", () => {
  const h = { states: {}, entities: { "switch.eco": { entity_category: "config" }, "lock.diag": { entity_category: "diagnostic" } } }, on = (id, state, cls) => { h.states[id] = st(id, state); return active(h, { entity: id, cls }); };
  for (const [id, state, cls] of [["light.a", "on"], ["switch.a", "on"], ["fan.a", "on"], ["media_player.a", "playing"], ["media_player.a", "idle", "tv"], ["media_player.a", "paused", "tv"], ["climate.a", "heat"], ["cover.a", "open"], ["cover.a", "opening"], ["valve.a", "open"], ["lock.a", "unlocked"], ["lock.diag", "unlocked"], ["vacuum.a", "cleaning"], ["timer.a", "active"], ["binary_sensor.a", "on", "door"], ["binary_sensor.a", "on", "motion"], ["script.a", "on"]]) assert.ok(on(id, state, cls), `${id} ${state}`);
  for (const [id, state, cls] of [["light.a", "off"], ["light.a", "unavailable"], ["media_player.a", "idle"], ["media_player.a", "paused"], ["media_player.a", "off"], ["media_player.a", "standby", "tv"], ["climate.a", "off"], ["cover.a", "closed"], ["lock.a", "locked"], ["vacuum.a", "docked"], ["binary_sensor.a", "on", "battery"], ["binary_sensor.a", "off", "door"], ["switch.eco", "on"], ["sensor.a", "on"], ["automation.a", "on"], ["scene.a", "on"]]) assert.ok(!on(id, state, cls), `${id} ${state}`);
  assert.ok(!active(h, { id: "page:/x" }));
});

test("a kind or a state typed alone: those things themselves, on now first; and what does not answer", () => {
  const states = {}, entities = {}, things = [], devices = { d1: { id: "d1", name: "Porch plug" }, d2: { id: "d2", name: "Old radio" }, d3: { id: "d3", name: "Summer fan", labels: ["seasonal"] }, d4: { id: "d4", name: "Bed" } };
  const add = (id, title, state, more = {}, reg = {}) => { states[id] = st(id, state); entities[id] = reg; things.push({ id, kind: "control", entity: id, title, weight: 1, ...more }); };
  add("light.den", "Den lamp", "off", { area: "den" }); add("light.den_strip", "Den strip", "on", { area: "den" }); add("light.hall", "Hall lamp", "on", { area: "hall" }); add("light.dead", "Dead lamp", "unavailable", { area: "den" }); add("light.router", "Router light", "on", { area: "den" }, { entity_category: "config" });
  add("media_player.den_tv", "Den TV", "off", { area: "den", cls: "tv" }); add("media_player.hall_tv", "Hall TV", "on", { cls: "tv" }); add("media_player.den_speaker", "Den speaker", "playing", { area: "den" });
  add("lock.front", "Front door", "locked", { area: "hall" }); add("binary_sensor.back", "Back door", "off", { area: "hall", cls: "door" }); add("cover.blind", "Den blind", "closed", { area: "den", cls: "blind" });
  add("switch.porch", "Porch plug", "on", { device: "d1" }); add("media_player.radio", "Kitchen radio", "unavailable", { device: "d2", area: "den" }); add("sensor.radio_signal", "Old radio signal", "unavailable", { device: "d2" }, { entity_category: "diagnostic" });
  add("fan.summer", "Summer fan", "unavailable", { device: "d3" }); add("climate.bed", "Bed", "unavailable", { device: "d4" }); add("fan.bed", "Bed", "off", { device: "d4" }); add("sensor.helper", "Helper", "unavailable");
  const h = { states, entities, devices, areas: { den: { area_id: "den", name: "Den" }, hall: { area_id: "hall", name: "Hall" } } };
  const of = (q, o) => { const m = meant(h, things, read(q, h.areas), o); return [...m.list.map((t) => t.entity.split(".")[1]), ...(m.none ? ["(none)"] : [])]; };
  assert.deepEqual(of("lights"), ["den_strip", "hall", "den", "router", "dead"], "on, then off, then a device's setting, then what does not answer");
  assert.deepEqual(of("lights", { whole: (t) => t.entity === "light.hall" }), ["hall", "den_strip", "den", "router", "dead"], "a room's lights as a whole before single lights");
  assert.deepEqual(of("lights", { worth: (t) => (t.entity === "light.den" ? 1 : 0) }), ["den_strip", "hall", "den", "router", "dead"], "what is on comes before what is used more");
  assert.deepEqual(of("lights on"), ["den_strip", "hall"]); assert.deepEqual(of("den lights"), ["den_strip", "den", "router", "dead"]); assert.deepEqual(of("tv"), ["hall_tv", "den_tv"]);
  assert.deepEqual(of("hall tv"), ["hall_tv"], "in no room, but called after it"); assert.deepEqual(of("music"), ["den_speaker", "radio"]); assert.deepEqual(of("playing"), ["den_speaker"]);
  assert.deepEqual(of("on"), ["den_speaker", "den_strip", "hall", "hall_tv", "porch"], "not a device's setting");
  assert.deepEqual(of("unlocked"), ["front", "(none)"], "nothing is: what could be"); assert.deepEqual(of("open"), ["back", "blind", "(none)"]); assert.deepEqual(of("doors open"), ["back", "front", "(none)"]); assert.deepEqual(of("hall on"), ["hall", "hall_tv"]);
  assert.deepEqual(of("den open"), ["blind", "(none)"]); assert.deepEqual(of("blinds on"), ["blind"], "on cannot be told of blinds: the blinds alone, and no line"); assert.deepEqual(of("windows"), []);
  // offline: one row for a device whose main things all do not answer, under the device's name; never what may be away
  assert.deepEqual(offline(h, things).map((t) => [t.entity, t.title]), [["light.dead", "Dead lamp"], ["media_player.radio", "Old radio"], ["fan.summer", "Summer fan"]]);
  assert.deepEqual(offline(h, things, ["seasonal", "light.de*"]).map((t) => t.title), ["Old radio"]);
  assert.deepEqual(of("offline", { quiet: ["seasonal"] }), ["dead", "radio"]); assert.deepEqual(of("den offline", { quiet: "seasonal" }), ["dead", "radio"]); assert.deepEqual(of("hall offline"), ["(none)"]);
  assert.deepEqual(of("lights offline"), ["dead"]); assert.deepEqual(of("lights offline", { quiet: ["light.dead"] }), ["(none)"]); assert.deepEqual(of("fans", { quiet: ["seasonal"] }), ["bed"], "what may be away is not shown as broken");
  // a kind that the state alone does not list can still be asked for by name
  add("camera.yard", "Yard", "streaming"); add("automation.night", "Night", "on"); add("binary_sensor.den_motion", "Den motion", "on", { area: "den", cls: "motion" }); add("valve.drip", "Drip", "open"); add("scene.movie", "Movie", "unknown");
  assert.deepEqual(of("cameras on"), ["yard"]); assert.deepEqual(of("automations on"), ["night"]); assert.deepEqual(of("motion on"), ["den_motion"]); assert.deepEqual(of("sprinklers open"), ["drip"]); assert.deepEqual(of("sprinklers on"), ["drip"]);
  assert.ok(!of("on").some((x) => ["yard", "night", "den_motion"].includes(x)) && !of("open").includes("drip"), "alone the state lists what it always did");
  assert.deepEqual(of("scenes on"), ["movie"], "no line for what cannot be"); assert.deepEqual(of("windows offline"), [], "none of that kind here: no line either"); assert.equal(meant(h, things, read("scenes on", h.areas)).state, null); assert.deepEqual(of("windows open"), []);
  // a speaker left paused is not on; a TV on its home screen is
  states["media_player.den_speaker"] = st("media_player.den_speaker", "paused"); states["media_player.den_tv"] = st("media_player.den_tv", "idle");
  assert.deepEqual(of("speakers on"), ["den_speaker", "radio", "(none)"]); assert.deepEqual(of("tvs on"), ["den_tv", "hall_tv"]);
  add("media_player.a_box", "A TV box", "playing", { cls: "receiver" }); assert.deepEqual(of("tvs on"), ["den_tv", "hall_tv", "a_box"], "a TV before the box that plays on it"); delete states["media_player.a_box"];
  // a lock or a door that does not answer is said, not taken for locked or closed
  add("lock.side", "Side door", "unavailable", { area: "hall" }); add("binary_sensor.gate", "Gate", "unknown", { cls: "door" });
  let m = meant(h, things, read("unlocked", h.areas)); assert.deepEqual([m.list.map((t) => t.title), m.none, m.blind, m.silent.map((t) => t.title)], [["Front door"], true, false, ["Side door"]]);
  m = meant(h, things, read("open", h.areas)); assert.deepEqual([m.list.map((t) => t.title), m.none, m.silent.map((t) => t.title)], [["Back door", "Den blind"], true, ["Gate"]]);
  m = meant(h, things, read("doors open", h.areas)); assert.ok(m.none && m.list.some((t) => t.title === "Gate") && m.silent.length === 1, "with the kind named they are in its list (a lock cannot be open: it is not counted)");
  states["lock.front"] = st("lock.front", "unavailable"); m = meant(h, things, read("unlocked", h.areas)); assert.deepEqual([m.list, m.none, m.blind, m.silent.length], [[], false, true, 2], "nothing answers: it cannot be told");
  states["lock.front"] = st("lock.front", "unlocked"); m = meant(h, things, read("unlocked", h.areas)); assert.deepEqual([m.list.map((t) => t.title), m.none, m.silent.map((t) => t.title)], [["Front door"], false, ["Side door"]]);
  assert.deepEqual(meant({ ...h, states: { "light.x": st("light.x", "on") } }, [{ id: "light.x", entity: "light.x", title: "X", weight: 1 }], read("open", {})), { list: [], none: false, state: null, silent: [], blind: false }, "a home with nothing that opens: an ordinary search");
});

test("plugs are names, a question being typed keeps its answer, and another word for a kind is not its name", () => {
  const areas = { k: { area_id: "k", name: "Kitchen" }, l: { area_id: "l", name: "Living room" } };
  for (const t of ["plugs", "outlets", "socket", "on the", "lights in the", "what is on in"]) assert.ok(!read(t, areas).lead, t);
  for (const t of ["switches", "lights in the kitchen", "what is on in the kitchen", "on"]) assert.ok(read(t, areas).lead, t);
  for (const t of ["what is on i", "what is on in", "what is on in the", "what is on in the k", "tv on in t", "lights in the", "whats playing in the liv", "whats playing in the living", "what is on in the living r", "lights on in the living roo"]) assert.ok(unfinished(t, areas)?.lead, t);
  for (const t of ["what is on in the attic", "lights x", "on", "front d", "what is", "what is on in the room", "tv on in the roo", "living r"]) assert.equal(unfinished(t, areas), null, t); // "room" alone is no room
  assert.equal(unfinished("what is on in the k", areas).state.id, "on");
  const f = makeIndex([{ id: "a", title: "Night climate plan" }, { id: "b", title: "Heat pump" }, { id: "c", title: "Hall lights" }, { id: "d", title: "Television" }]), k = new Map(), own = (text) => { k.clear(); f(text, { marks: k }); return Object.fromEntries([...k].map(([t, x]) => [t.id, x.own])); };
  assert.deepEqual(own("heat"), { a: 0, b: 1 }, "found by another word for it, but not called so"); assert.equal(own("lights").c, 1); assert.equal(own("light").c, 1);
  const g = makeIndex([{ id: "t", title: "Den TV backlight" }]), km = new Map(); g("tvs", { marks: km }); assert.equal([...km.values()][0]?.own, 1, "tvs: called TV"); g("tv", { marks: km }); assert.equal([...km.values()][0].own, 1);
});

test("being on puts a thing earlier among what fits alike; how well it fits stays what it was", () => {
  const f = makeIndex([{ id: "a", title: "Shelf lamp" }, { id: "b", title: "Shelf lamp two" }, { id: "c", title: "Shelf" }]), m = new Map(), by = Object.fromEntries;
  assert.deepEqual(f("shelf", { marks: m }).map((t) => t.id), ["c", "a", "b"]); const fit = by([...m].map(([t, x]) => [t.id, x.s]));
  const n = new Map(); assert.deepEqual(f("shelf", { marks: n, order: (t) => (t.id === "b" ? 0.12 : 0) }).map((t) => t.id), ["c", "b", "a"]);
  assert.deepEqual(by([...n].map(([t, x]) => [t.id, x.s])), fit); assert.deepEqual([...n].filter(([, x]) => x.first).map(([t]) => t.id), ["c"], "the one that fits best is marked");
  // which words are in a thing's own name, and which are in it as a word at all
  const g = makeIndex([{ id: "tv", title: "Den TV" }, { id: "sp", title: "Den speaker", fields: [["Media player speaker tv", 0.88]] }, { id: "of", title: "Office lamp" }]), k = new Map(); g("den tv", { marks: k });
  const bits = by([...k].map(([t, x]) => [t.id, [x.own, x.firm]])); assert.deepEqual(bits, { tv: [0b11, 0b11], sp: [0b01, 0b11] });
  const s = new Map(); g("offline", { marks: s }); assert.deepEqual([...s].map(([t, x]) => [t.id, x.firm]), [["of", 0]], "found by a slip only");
});

test("in a room's group what is on now leads its part", () => {
  const states = { "media_player.a": st("media_player.a", "off"), "media_player.b": st("media_player.b", "playing"), "switch.c": st("switch.c", "on"), "switch.d": st("switch.d", "off") }, t = (id, title) => ({ id, kind: "control", entity: id, title });
  const list = [t("media_player.a", "A"), t("media_player.b", "B"), t("switch.d", "D"), t("switch.c", "C")], worth = (x) => ({ A: 3, B: 2, D: 1, C: 0 })[x.title];
  assert.deepEqual(roomGroup({ states, entities: {} }, list, worth, (x) => active({ states, entities: {} }, x)).list.map((x) => x.title), ["B", "A", "C", "D"]);
  assert.deepEqual(roomGroup({ states, entities: {} }, list, worth).list.map((x) => x.title), ["A", "B", "D", "C"]);
});
