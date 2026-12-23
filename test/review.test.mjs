// What the review before the first public release found: one test for each thing that was wrong.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync } from "node:fs";
import { byName, makeIndex, marked, norm, plural } from "../src/match.js";
import { controlOf, doorDevices, listed } from "../src/actions.js";
import { entityThings, ONLY, onlyOf, otherThings, toolsOf } from "../src/things.js";
import { roomOf, roomSays } from "../src/room.js";
import { mayBeAway, meant, offline, read, unfinished } from "../src/meant.js";
import { lookBack, readWhen, tell } from "../src/past.js";
import { serve } from "../demo/serve.mjs";

const st = (id, state = "off", attributes = {}) => ({ entity_id: id, state, attributes });
const TZ = "America/Los_Angeles", NOW = Date.parse("2026-12-22T17:30:00Z"); // a Tuesday, 9:30 in the morning there

test("a word that every object has ('constructor') is a word like any other", () => {
  const find = makeIndex([{ id: "a", title: "Constructor set" }, { id: "b", title: "Kitchen" }]);
  for (const q of ["constructor", "constructors", "constructor yesterday", "tostring", "valueof", "hasownproperty"]) assert.doesNotThrow(() => find(q), q);
  assert.deepEqual(find("constructor").map((t) => t.id), ["a"]);
  assert.deepEqual([readWhen("constructor", NOW, TZ).said, readWhen("kitchen constructor", NOW, TZ).rest], [false, "kitchen constructor"], "and no word about time");
  assert.deepEqual(onlyOf({ only: ["constructor", "controls"] }), ["control"]);
});

test("accents fold where an accent is only an accent; in other scripts the marks are letters", () => {
  assert.equal(norm("Küche"), "kuche"); assert.equal(norm("Crème brûlée"), "creme brulee"); assert.equal(norm("Ελληνικά"), "ελληνικα"); assert.equal(norm("İstanbul"), "istanbul"); assert.equal(norm("Don’t"), "dont");
  assert.notEqual(norm("कमरा"), norm("कमर"), "a Hindi vowel sign is part of the word"); assert.notEqual(norm("ガレージ"), norm("カレーシ"), "so are the two dots of Japanese"); assert.notEqual(norm("บ้าน"), norm("บาน"));
  assert.equal(norm("ｶﾞﾚｰｼﾞ"), norm("ガレージ"), "half-width letters are still the same letters"); assert.equal(norm("💡️ Lamp"), "lamp");
  const find = makeIndex([{ id: "room", title: "कमरा" }, { id: "ache", title: "कमर दर्द" }]), m = new Map(); find("कमर", { marks: m });
  assert.equal([...m].find(([t]) => t.id === "room")?.[1].exact, false, "a name that is only nearly what was typed is not called exactly that");
  assert.deepEqual(marked("주방 조명", "주방").filter(([, bold]) => bold).map(([part]) => part), ["주방"], "what was typed is shown bold in Korean too");
});

test("a page whose title is a number is found, and sorted, like any other", () => {
  const h = { states: {}, user: { is_admin: false }, panels: {} }, pages = otherThings(h, { views: [{ title: 2025, path: "/years/1", dashboard: "Years" }, { title: 2024, path: "/years/0", dashboard: "Years" }] });
  assert.deepEqual(pages.map((t) => t.title), ["2025", "2024"]);
  assert.deepEqual(makeIndex(pages)("years").map((t) => t.title), ["2024", "2025"]); assert.deepEqual(makeIndex([{ id: "a", title: 7 }, { id: "b", title: 7 }])("7").length, 2);
  assert.deepEqual(["Light 10", "Light 2", "Light 1"].sort(byName), ["Light 1", "Light 2", "Light 10"]);
});

test("in a home that speaks another language, a room's own word is not taken for an English kind of thing", () => {
  const areas = { a: { area_id: "a", name: "Camera da letto" }, b: { area_id: "b", name: "Bagno" } }, it = { english: false };
  assert.equal(read("camera", areas).kind?.id, "camera", "in English the word means the kind");
  assert.deepEqual([read("camera", areas, it).lead, read("camera", areas, it).kinds], [false, []], "in Italian it is how the bedroom's name begins: a name");
  assert.equal(read("lights", areas, it).kind?.id, "light", "a word no room begins with still means its kind"); assert.equal(read("camera da letto", areas, it).lead, false);
  assert.equal(unfinished("camera b", areas, it), null); assert.equal(unfinished("camera b", areas)?.kind?.id, "camera");
  assert.equal(read("open", { d: { area_id: "d", name: "Open keuken" } }, it).lead, false); assert.equal(read("open", { d: { area_id: "d", name: "Open" } }, it).lead, false, "(a room called just that was a room before, too)");
});

test("what lets someone in asks first, whatever kind of thing it is and in more than English", () => {
  const ask = (id, friendly_name, more = {}, how = {}) => !!controlOf(st(id, ["scene", "button"].includes(id.split(".")[0]) ? "unknown" : "off", { friendly_name, ...more }), how)?.ask;
  for (const [id, name] of [["scene.open_garage", "Open garage"], ["scene.arrive", "Unlock front door"], ["switch.water_valve", "Water valve"], ["switch.water_main", "Water main shutoff"], ["switch.front_door_lock", "Front door lock"], ["script.disarm_alarm", "Disarm alarm"], ["switch.garage_door", "Garage door"],
    ["switch.turoeffner", "Türöffner"], ["button.haustuer_oeffnen", "Haustür öffnen"], ["script.portail", "Ouvrir le portail"], ["switch.porte_garage", "Porte de garage"], ["switch.garagentor", "Garagentor"], ["switch.cancello", "Cancello"], ["script.portao", "Abrir portão"], ["switch.poort", "Poort"], ["button.brama", "Otwórz bramę"],
    ["switch.front_door", "Front door"], ["switch.garage", "Garage"], ["switch.haustuer", "Haustür"], ["switch.entree", "Porte d’entrée"]]) assert.ok(ask(id, name), `${name} asks`);
  for (const [id, name] of [["switch.tv_child_lock", "TV child lock"], ["switch.projector", "Projector"], ["switch.monitor", "Monitor"], ["switch.openwrt", "OpenWrt guest wifi"], ["scene.movie_night", "Movie night"], ["script.lock_all", "Lock all doors"], ["switch.auto_lock", "Front door auto lock"], ["switch.usb", "USB port"], ["switch.trv", "Radiator valve detection"],
    ["switch.motor", "Motor"], ["switch.front_door_light", "Front door light"], ["switch.garage_light", "Garage light"], ["switch.haustuer_licht", "Haustür Licht"], ["switch.natur", "Natur"], ["scene.garage", "Garage"], ["switch.abnormal", "Abnormal temperature alarm"]]) assert.ok(!ask(id, name), `${name} does not ask`);
  assert.ok(controlOf(st("button.router", "unknown", { friendly_name: "Router neu starten" })).ask, "a restart in German");
  assert.ok(controlOf(st("cover.roller", "closed", { friendly_name: "Garage roller", device_class: "shutter" })).ask, "a garage door that says it is a shutter"); assert.ok(!controlOf(st("cover.blind", "closed", { friendly_name: "Kitchen blind", device_class: "blind" })).ask);
  // a scene says what it sets: a lock, a valve or a way in
  const hass = { states: { "cover.garage": st("cover.garage", "closed", { device_class: "garage" }), "cover.blind": st("cover.blind", "closed", { device_class: "blind" }) }, entities: { "lock.front": { device_id: "lock" }, "cover.garage": { device_id: "opener" }, "cover.blind": { device_id: "blind" }, "switch.relay": { device_id: "opener" }, "button.sync": { device_id: "lock" }, "switch.tilt": { device_id: "blind" } } };
  assert.ok(ask("scene.home", "Arrive home", { entity_id: ["light.hall", "lock.front"] }, { hass })); assert.ok(ask("scene.car", "Car", { entity_id: ["cover.garage"] }, { hass })); assert.ok(!ask("scene.evening", "Evening", { entity_id: ["light.hall", "cover.blind"] }, { hass }));
  // and a switch or a button of the device that is the lock or the garage door, whatever it is called
  const doors = doorDevices(hass); assert.deepEqual([...doors].sort(), ["lock", "opener"]);
  assert.ok(ask("switch.relay", "Relay 1", {}, { hass, doors })); assert.ok(ask("button.sync", "Sync", {}, { hass, doors })); assert.ok(!ask("switch.tilt", "Tilt", {}, { hass, doors }));
  assert.ok(ask("light.nursery", "Nursery", {}, { confirm: ["light.nursery*"] }), "and whatever the card was told to ask for");
});

test("a room's Lights is the room's: not a floor's group that was put in its area, not a device's setting light", () => {
  const L = (id, name, more = {}) => st(id, "on", { friendly_name: name, supported_color_modes: ["brightness"], ...more });
  const light = (states, entities) => { const h = { states: Object.fromEntries(states.map((s) => [s.entity_id, s])), entities, devices: {}, areas: { k: { area_id: "k", name: "Kitchen" } } }, r = roomOf(h, "k", entityThings(h), () => 0).light; return r && [r.entity || r.lights, r.title]; };
  const at = (o) => Object.fromEntries(Object.entries(o).map(([id, area_id]) => [id, { area_id }]));
  assert.deepEqual(light([L("light.kitchen_lights", "Kitchen lights", { entity_id: ["light.a", "light.b"] }), L("light.downstairs", "Downstairs", { entity_id: ["light.a", "light.b", "light.d", "light.e", "light.f"] }), L("light.a", "A"), L("light.b", "B")], at({ "light.kitchen_lights": "k", "light.downstairs": "k", "light.a": "k", "light.b": "k", "light.d": "den", "light.e": "den", "light.f": "hall" })), ["light.kitchen_lights", "Lights"]);
  assert.deepEqual(light([L("light.downstairs", "Downstairs", { entity_id: ["light.a", "light.b", "light.d"] }), L("light.a", "A"), L("light.b", "B")], at({ "light.downstairs": "k", "light.a": "k", "light.b": "k", "light.d": "den" })), [["light.a", "light.b"], "Lights"], "no group of its own: its single lights together");
  assert.deepEqual(light([L("light.downstairs", "Downstairs", { entity_id: ["light.d", "light.e"] })], at({ "light.downstairs": "k", "light.d": "den", "light.e": "hall" })), ["light.downstairs", "Downstairs"], "alone, it shows under its own name");
  assert.deepEqual(light([L("light.zone", "Evening", { is_hue_group: true, hue_type: "zone" }), L("light.a", "A")], at({ "light.zone": "k", "light.a": "k" })), ["light.a", "A"], "a zone that does not say what is in it is taken to reach further");
  assert.deepEqual(light([L("light.kitchen", "Kitchen", { is_hue_group: true, hue_type: "room", entity_id: ["light.a", "light.x"] }), L("light.a", "A")], at({ "light.kitchen": "k", "light.a": "k", "light.x": "den" })), ["light.kitchen", "Lights"], "one called after the room is the room's");
  assert.deepEqual(light([L("light.counter", "Counter", { entity_id: ["light.a"] }), L("light.cooking", "Cooking", { entity_id: ["light.a", "light.b"] }), L("light.a", "A"), L("light.b", "B")], at({ "light.counter": "k", "light.cooking": "k", "light.a": "k", "light.b": "k" })), ["light.cooking", "Lights"], "of two inside it, the one that covers more");
  assert.deepEqual(light([L("light.lamp", "Lamp"), L("light.plug_led", "Plug LED")], { "light.lamp": { area_id: "k" }, "light.plug_led": { area_id: "k", entity_category: "config" } }), ["light.lamp", "Lamp"]);
  // a group that has only some of the room's lights is not "Lights": switching it would leave the others as they are
  assert.deepEqual(light([L("light.counter", "Counter", { entity_id: ["light.a"] }), L("light.a", "A"), L("light.b", "B")], at({ "light.counter": "k", "light.a": "k", "light.b": "k" })), [["light.counter", "light.b"], "Lights"], "a part of the room: it and the lights that are not in it, together");
  assert.deepEqual(light([L("light.kitchen_counter", "Kitchen counter", { entity_id: ["light.a"] }), L("light.cooking", "Cooking", { entity_id: ["light.a", "light.b"] }), L("light.a", "A"), L("light.b", "B")], at({ "light.kitchen_counter": "k", "light.cooking": "k", "light.a": "k", "light.b": "k" })), ["light.cooking", "Lights"], "the one that has them all, not the part that is called after the room");
  // but the one called just like the room is the room's light, as its owner made it: a Hue room, also beside a lamp of another make (that one has its own row)
  assert.deepEqual(light([L("light.kitchen", "Kitchen", { is_hue_group: true, hue_type: "room", entity_id: ["light.a", "light.b"] }), L("light.a", "A"), L("light.b", "B"), L("light.other", "Floor lamp")], at({ "light.kitchen": "k", "light.a": "k", "light.b": "k", "light.other": "k" })), ["light.kitchen", "Lights"], "the room's own group, not the lamp it has not");
  assert.deepEqual(light([L("light.kitchen", "Kitchen", { is_hue_group: true, hue_type: "room" }), L("light.a", "A"), L("light.other", "Floor lamp")], at({ "light.kitchen": "k", "light.a": "k", "light.other": "k" })), ["light.kitchen", "Lights"], "one that does not say what is in it is taken at its word");
  // a room of groups only (their bulbs are in no room): neither is the whole room
  const two = [L("light.island", "Island", { entity_id: ["light.i1", "light.i2"] }), st("light.counter", "off", { friendly_name: "Counter", entity_id: ["light.c1", "light.c2"] })];
  assert.deepEqual(light(two, at({ "light.island": "k", "light.counter": "k" })), [["light.counter", "light.island"], "Lights"]);
  // a group of a group and a lamp has them all; two groups of the same lights are one
  assert.deepEqual(light([L("light.cooking", "Cooking", { entity_id: ["light.spots", "light.pendant"] }), L("light.spots", "Spots", { entity_id: ["light.a", "light.b"] }), L("light.a", "A"), L("light.b", "B"), L("light.pendant", "Pendant")], at({ "light.cooking": "k", "light.spots": "k", "light.a": "k", "light.b": "k", "light.pendant": "k" })), ["light.cooking", "Lights"]);
  assert.deepEqual(light([L("light.one", "One", { entity_id: ["light.a"] }), L("light.same", "Same", { entity_id: ["light.a"] }), L("light.a", "A"), L("light.b", "B")], at({ "light.one": "k", "light.same": "k", "light.a": "k", "light.b": "k" })), [["light.one", "light.b"], "Lights"]);
  // and the line under the room's name counts what the row switches: bulbs that are in no room count as their group
  const says = (states, entities) => { const h = { states: Object.fromEntries(states.map((x) => [x.entity_id, x])), entities, devices: {}, areas: { k: { area_id: "k", name: "Kitchen" } } }; return roomSays(h, roomOf(h, "k", entityThings(h), () => 0)); };
  assert.equal(says(two, at({ "light.island": "k", "light.counter": "k" })), "1 light on");
  assert.equal(says([L("light.strip", "Strip", { entity_id: ["light.s1", "light.s2"] }), st("light.lamp", "off", { friendly_name: "Lamp" })], at({ "light.strip": "k", "light.lamp": "k" })), "1 light on", "not 'Lights off' while the row is on");
  assert.equal(says([L("light.kitchen", "Kitchen", { entity_id: ["light.a", "light.b"] }), L("light.a", "A"), st("light.b", "off", { friendly_name: "B" })], at({ "light.kitchen": "k", "light.a": "k", "light.b": "k" })), "1 light on", "a group of the room's own lights is not counted again");
  assert.equal(says([st("light.kitchen", "off", { friendly_name: "Kitchen", is_hue_group: true, hue_type: "room", entity_id: ["light.a"] }), st("light.a", "off", { friendly_name: "A" }), L("light.other", "Floor lamp")], at({ "light.kitchen": "k", "light.a": "k", "light.other": "k" })), "1 light on", "the line is about the room: a lamp that the room's group has not is counted");
});

test("what this browser remembers is read with care: a broken note is left out, not tripped over", async () => {
  const kept = {}; globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } };
  const { scores, used } = await import("../src/usage.js");
  for (const bad of ['{"light.a":3}', "[1,2]", '"x"', "{", '{"light.a":["x",1],"light.b":[2]}', "null"]) { kept["global-search-used"] = bad; assert.deepEqual(scores(), {}, bad); assert.doesNotThrow(() => used("light.c")); assert.ok(scores()["light.c"] > 0.9); }
  kept["global-search-used"] = JSON.stringify({ "light.a": [3, Date.now()], "light.b": "junk" }); assert.deepEqual(Object.keys(scores()), ["light.a"]);
  delete globalThis.localStorage;
});

test("Settings and the tools are where this version of Home Assistant has them", () => {
  const paths = (version, components = []) => { const h = { states: {}, user: { is_admin: true }, config: { version, components }, services: { light: { turn_on: {} } } }, o = otherThings(h, {}), of = (title) => o.find((t) => t.title === title); return [of("Template editor").path, of("Template editor").sub, of("Apps")?.path ?? null, o.find((t) => t.kind === "action").path]; };
  assert.deepEqual(paths("2026.12.3", ["hassio"]), ["/config/tools/template", "Tools", "/config/apps/installed", "/config/tools/action?service=light.turn_on"]);
  assert.deepEqual(paths("2026.8.0"), ["/config/tools/template", "Tools", null, "/config/tools/action?service=light.turn_on"], "no Supervisor, no Apps");
  assert.deepEqual(paths("2026.7.4", ["hassio"]), ["/config/developer-tools/template", "Developer tools", "/config/apps/installed", "/config/developer-tools/action?service=light.turn_on"]);
  assert.deepEqual(paths("2026.2.0", ["hassio"])[0], "/config/developer-tools/template");
  assert.deepEqual(paths("2026.1.3", ["hassio"]), ["/developer-tools/template", "Developer tools", null, "/developer-tools/action?service=light.turn_on"]);
  assert.deepEqual(toolsOf({}), ["/config/tools", "Tools"], "not told: as the newest has it");
  const find = makeIndex(otherThings({ states: {}, user: { is_admin: true }, config: { version: "2026.12.3" }, services: {} }, {})); assert.equal(find("developer tools")[0]?.sub, "Tools", "still found by the old name");
});

test("camera words mean the cameras only in a home that has recordings", () => {
  for (const q of ["person", "people counter", "delivery", "someone"]) { assert.equal(readWhen(q, NOW, TZ, false).said, false, q); assert.equal(readWhen(q, NOW, TZ, false).rest, q); assert.equal(readWhen(q, NOW, TZ).first, "event"); }
  assert.deepEqual([readWhen("person yesterday", NOW, TZ, false).said, readWhen("person yesterday", NOW, TZ, false).rest], [true, "person"], "a time is still a time");
});

test("`only` goes by the names of the sections, and runs are their own", async () => {
  assert.deepEqual(Object.keys(ONLY), ["controls", "scenes", "rooms", "sensors", "camera_events", "activity", "runs", "pages", "integrations", "devices", "actions"]);
  assert.deepEqual(onlyOf({ only: ["controls", "runs"] }), ["control", "run_"]); assert.deepEqual(onlyOf({ only: "rooms" }), ["area"]); assert.deepEqual(onlyOf({}), []);
  const h = { states: { "automation.a": st("automation.a", "on", { id: "a1", friendly_name: "Hall motion" }) }, entities: {}, user: { is_admin: true, id: "u" }, config: { components: [], time_zone: TZ }, locale: { language: "en" },
    callWS: async (m) => (m.type === "trace/list" && m.domain === "automation" ? [{ run_id: "r1", item_id: "a1", domain: "automation", trigger: "state of motion", state: "stopped", script_execution: "finished", timestamp: { start: new Date(NOW - 36e5).toISOString() } }] : []) };
  const runs = async (kinds) => (await lookBack(h, { ...readWhen("hall motion", NOW, TZ), ids: [], kinds }, NOW)).run_.length;
  assert.deepEqual([await runs(null), await runs(onlyOf({ only: ["runs"] })), await runs(onlyOf({ only: ["scenes"] })), await runs(onlyOf({ only: ["controls"] }))], [1, 1, 0, 0]);
});

test("'nothing new' is said only of what the logbook answered in full, for the whole week", async () => {
  const base = { states: { "lock.front": st("lock.front", "locked", { friendly_name: "Front door" }) }, entities: {}, user: { is_admin: false, id: "u" }, config: { components: [], time_zone: TZ }, locale: { language: "en" } };
  const told = async (callWS, when = readWhen("front door", NOW, TZ), more = {}) => [...(await lookBack({ ...base, callWS }, { ...when, ids: ["lock.front"], ...more }, NOW)).told];
  assert.deepEqual(await told(async () => []), ["lock.front"], "asked, answered, nothing there: that is known");
  assert.deepEqual(await told(async () => { throw new Error("no logbook here"); }), [], "an answer that failed says nothing");
  assert.deepEqual(await told(async () => []), ["lock.front"]);
  assert.deepEqual(await told(async () => [], readWhen("front door yesterday", NOW, TZ)), [], "asked about one day only");
  assert.deepEqual(await told(async () => [], undefined, { kinds: ["control"] }), [], "the logbook was not asked at all");
  const many = Array.from({ length: 80 }, (_, i) => ({ entity_id: "lock.front", state: i % 2 ? "locked" : "unlocked", when: NOW / 1e3 - 300 * (80 - i) })); // oldest first, as the logbook gives them
  assert.deepEqual(await told(async () => many), [], "more happened than was read");
});
test("a logbook that does not answer in three seconds is not taken for a quiet week", async () => {
  const h = { states: { "lock.front": st("lock.front", "locked", { friendly_name: "Front door" }) }, entities: {}, user: { is_admin: false, id: "u" }, config: { components: [], time_zone: TZ }, locale: { language: "en" }, callWS: () => new Promise(() => {}) };
  const got = await lookBack(h, { ...readWhen("front door", NOW, TZ), ids: ["lock.front"] }, NOW);
  assert.deepEqual([got.activity, [...got.told]], [[], []]);
});

test("what may be offline can be said by a label's name as well as its id", () => {
  const hass = { states: { "light.den": st("light.den", "unavailable", { friendly_name: "Den" }), "light.shed": st("light.shed", "unavailable", { friendly_name: "Shed" }), "light.hall": st("light.hall", "unavailable", { friendly_name: "Hall" }) }, entities: { "light.den": { labels: ["sometimes_offline"] }, "light.shed": { device_id: "d1" }, "light.hall": {} }, devices: { d1: { labels: ["l_2"] } }, areas: {} };
  const things = entityThings(hass).map((t) => ({ ...t, device: hass.entities[t.entity]?.device_id })), labels = [{ id: "sometimes_offline", name: "Sometimes offline" }, { id: "l_2", name: "Garden stuff" }];
  const away = (quiet, l) => things.filter(mayBeAway(hass, quiet, l)).map((t) => t.entity);
  assert.deepEqual(away(["sometimes_offline"]), ["light.den"]); assert.deepEqual(away(["Sometimes offline"]), [], "a name means nothing until the server has said whose it is");
  assert.deepEqual(away(["Sometimes offline", "garden stuff"], labels), ["light.den", "light.shed"]); assert.deepEqual(away("light.h*", labels), ["light.hall"]); assert.deepEqual(away(undefined, labels), []);
  assert.deepEqual(offline(hass, things, ["Sometimes Offline"], labels).map((t) => t.entity).sort(), ["light.hall", "light.shed"]);
  assert.deepEqual(meant(hass, things, read("lights"), { quiet: ["Garden stuff"], labels }).list.map((t) => t.entity).sort(), ["light.den", "light.hall"], "and is left out of an answer while it is away");
});

test("'yesterday' is said in the language of the dates around it", () => {
  const at = Date.parse("2026-12-21T20:05:00Z"), h = (language) => ({ locale: { language, time_format: "24", time_zone: "server" }, config: { time_zone: "UTC" } });
  assert.match(tell(at, h("de"), NOW), /^Gestern 20:05/); assert.match(tell(at, h("fr"), NOW), /^Hier 20:05/); assert.match(tell(at, h("en"), NOW), /^Yesterday 20:05/);
});

test("the demo's little server gives out nothing beside its own folder, and a bad address does not stop it", async () => {
  const s = await serve(8091), get = (path) => new Promise((ok) => http.get({ host: "127.0.0.1", port: 8091, path }, (r) => { r.resume(); ok(r.statusCode); }));
  try { assert.deepEqual([await get("/demo/"), await get("/%2e%2e/ha-global-search-other/secret.txt"), await get("/%2e%2e/%2e%2e/etc/passwd"), await get("/%"), await get("/demo/none.js"), await get("/demo/")], [200, 403, 403, 400, 404, 200]); } finally { s.close(); }
});

test("the file that ships loads in the older browsers Home Assistant still serves, and says which version it is", () => {
  const js = readFileSync(new URL("../dist/ha-global-search.js", import.meta.url), "utf8"), { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  for (const [what, found] of [["??=, ||=, &&=", /\?\?=|\|\|=|&&=/], ["?.", /\?\.(?!\d)/], ["??", /\?\?/], ["replaceChildren", /replaceChildren/], ["Object.hasOwn", /hasOwn\(/], [".at()", /\.at\(/], ["a look behind", /\(\?<[=!]/]]) assert.ok(!found.test(js), `no ${what} in it`);
  assert.ok(js.startsWith(`/*! Global Search ${version} `)); assert.ok(js.includes(`"${version}"`), "and it knows its own number");
});

// ---- what the review of 0.2.0 found ----

test("one of several ('switches', 'boxes') is the thing itself, not a slip that gets dropped", () => {
  assert.deepEqual(["switches", "porches", "boxes", "dishes", "glasses", "buzzes", "batteries", "lights", "houses", "sizes", "axes", "tomatoes", "heroes", "shoes", "glass", "bus"].map(plural), ["switch", "porch", "box", "dish", "glass", "buzz", "battery", "light", "house", "size", "axe", "tomato", "hero", "shoe", null, null]);
  const find = makeIndex([{ id: "rule", title: "Outdoor switches off" }, { id: "a", title: "Outdoor switch" }, { id: "b", title: "Porch switch outdoor" }, { id: "slip", title: "Outdoor stitches" }]);
  assert.deepEqual(find("outdoor switches").map((t) => t.id).sort(), ["a", "b", "rule"], "the switches stay beside what is called exactly that; only the slip goes");
  assert.deepEqual(makeIndex([{ id: "a", title: "Shoe box" }, { id: "b", title: "Boxes to recycle" }])("boxes").map((t) => t.id).sort(), ["a", "b"]);
});

test("a word that means about the same is a whole word: a car is no carpet, a man not many", () => {
  const alike = { vehicle: ["car", "truck"], person: ["man", "men"], package: ["parcel", "deliver*", "mail*"] };
  const find = makeIndex([{ id: "carpet", title: "Someone carrying a carpet" }, { id: "trucks", title: "Two trucks in the drive" }, { id: "car", title: "A red car" }, { id: "many", title: "Many leaves on the lawn" }, { id: "man", title: "A man at the door" }, { id: "men", title: "Two men at the gate" }, { id: "delivered", title: "A box was delivered" }, { id: "parcels", title: "Parcels on the porch" }, { id: "mailbox", title: "At the mailbox" }], alike);
  const ids = (q) => find(q).map((t) => t.id).sort();
  assert.deepEqual(ids("vehicle"), ["car", "trucks"]); assert.deepEqual(ids("vehicles"), ["car", "trucks"], "asked for several of them");
  assert.deepEqual(ids("person"), ["man", "men"]); assert.deepEqual(ids("package"), ["delivered", "mailbox", "parcels"], "a * is the beginning of a word, and one of several is the word");
});

test("what was typed is bold also where a word is written longer than it is read", () => {
  const bold = (title, text) => marked(title, text).filter(([, b]) => b).map(([part]) => part), whole = (title, text) => marked(title, text).map(([part]) => part).join("");
  assert.deepEqual(bold("Don't disturb", "dont dist"), ["Don't", "dist"]); assert.deepEqual(bold("Don’t disturb", "don"), ["Don"]);
  assert.deepEqual(bold("Cafe\u0301 lights", "cafe"), ["Cafe\u0301"], "an accent that is a sign of its own stays with its letter"); assert.deepEqual(bold("Cafe\u0301 lights", "caf"), ["Caf"]);
  assert.deepEqual(bold("कमरा बत्ती", "कमरा"), ["कमरा"], "a Hindi word is not cut at its vowel signs"); assert.deepEqual(bold("कमरा बत्ती", "बत्ती"), ["बत्ती"]);
  assert.deepEqual(bold("ｶﾞﾚｰｼﾞ", "ガ"), ["ｶﾞ"]); assert.deepEqual(bold("Küche Licht", "kuche l"), ["Küche", "L"]);
  for (const [title, text] of [["Don't disturb", "dont"], ["Cafe\u0301 lights", "cafe li"], ["कमरा बत्ती", "कम"], ["O'Neill's lamp", "oneills"], ["½ bath", "1"]]) assert.equal(whole(title, text), title, "and nothing of the name is lost");
});

test("a pattern in the card's options means what was meant, and none can make the search slow", () => {
  assert.ok(listed(["sensor.*_battery"], "sensor.door_battery")); assert.ok(listed("light.h*", "light.hall")); assert.ok(listed(["*"], "switch.any")); assert.ok(listed(["a*b*c"], "aXbYc")); assert.ok(listed(["*_battery"], "sensor.a_batt_battery"));
  assert.ok(!listed(["sensor.x"], "sensorax"), "a dot is a dot"); assert.ok(!listed(["a*b*c"], "aXbY")); assert.ok(!listed(["light.hall"], "light.hallway")); assert.ok(!listed([""], "light.hall")); assert.ok(!listed(["light.*"], undefined)); assert.ok(!listed([7, null], "light.hall"));
  assert.ok(listed(["Switch.Relay_1 "], "switch.relay_1"), "a capital letter or a space at the end does not turn the entry off");
  const from = performance.now(), long = `sensor.${"a".repeat(200)}`;
  for (let i = 0; i < 200; i++) assert.equal(listed(["****battery", "*a*a*a*a*a*a*a*b", "*******************x"], long), false);
  assert.ok(performance.now() - from < 500, "stars in a row are one star");
});

test("more names that let someone in ask first, in more languages; a setting that is only about a door does not", () => {
  const ask = (id, friendly_name, more = {}, how = {}) => !!controlOf(st(id, ["scene", "button"].includes(id.split(".")[0]) ? "unknown" : "off", { friendly_name, ...more }), how)?.ask;
  for (const name of ["Voordeur slot", "Zamek drzwi", "Ytterdörr lås", "Dørlås", "Front deadbolt", "Door latch", "Garage relay", "Garagedoor", "Garasjeport", "Main water", "Hauptwasserventil", "Wasserventil", "Vanne eau", "Valvola acqua", "Válvula de agua", "Zawór wody", "Hoofdkraan", "Front gates", "Gates", "Door relays", "Garage doors", "Rolltor"]) assert.ok(ask("switch.x", name), `the switch ${name} asks`);
  assert.ok(ask("input_boolean.x", "Alarm armed"));
  for (const name of ["Alarm unscharf schalten", "Désarmer l’alarme", "Desarmar alarma", "Disattiva allarme", "Alarm uitschakelen", "Rozbrój alarm", "Avlarma", "Slå av alarmen", "Lås upp ytterdörren", "Lås op hoveddør", "Lås opp døra", "Odblokuj drzwi", "Avaa ovi"]) assert.ok(ask("script.x", name), `the script ${name} asks`);
  for (const name of ["Thermostat Open window detection", "Bedroom TRV Open window", "Garage door motion detection", "Front door open alert", "Lock notifications", "Auto shutoff", "Luces de las escaleras", "Sonos alarm 7:00", "Heizkörperventil", "Ventilator", "Restart NAS", "Atlas"]) assert.ok(!ask("switch.x", name), `the switch ${name} does not ask`);
  // covers: a gate or a garage door by its name, whatever kind it says it is
  for (const name of ["Rolltor", "Hoftor", "Portone", "Garasjeport", "Side gates", "Garagedoor"]) assert.ok(controlOf(st("cover.x", "closed", { friendly_name: name, device_class: "shutter" })).ask, `the cover ${name} asks`);
  assert.ok(!controlOf(st("cover.x", "closed", { friendly_name: "Motor blind", device_class: "blind" })).ask); assert.ok(!controlOf(st("cover.x", "closed", { friendly_name: "Skylight", device_class: "window" })).ask, "a window does not");
  // what cannot be taken back: a script called so asks like a button; "Preset" is no reset
  for (const name of ["Reboot router", "Factory reset Zigbee", "Server herstarten", "Shut down NAS"]) assert.ok(ask("script.x", name), `the script ${name} asks`);
  assert.ok(!ask("script.x", "Fan preset high")); assert.ok(!ask("button.x", "Preset 1")); assert.ok(ask("button.x", "Reset filter")); assert.ok(!ask("script.x", "Good night"));
  assert.ok(!ask("script.x", "Reset the counters"), "a script that resets something harms nothing; one that says factory does"); assert.ok(ask("script.x", "Zigbee factory reset"));
});

test("a group asks when one of its members would, and so does a scene that sets one", () => {
  const S = [st("switch.gate_relay", "off", { friendly_name: "Gate relay" }), st("switch.porch", "off", { friendly_name: "Porch" }), st("switch.outside", "off", { friendly_name: "Outside", entity_id: ["switch.gate_relay", "switch.porch"] }), st("switch.relay_1", "off", { friendly_name: "Relay 1" }), st("switch.both", "off", { friendly_name: "Both", entity_id: ["switch.relay_1"] }), st("switch.lamps", "off", { friendly_name: "Lamps", entity_id: ["switch.porch"] }),
    st("light.crib", "on", { friendly_name: "Crib lamp" }), st("light.nursery", "on", { friendly_name: "Nursery", entity_id: ["light.crib", "light.ceiling"] }), st("light.upstairs", "on", { friendly_name: "Upstairs", entity_id: ["light.nursery", "light.hall"] }), st("light.loop", "on", { friendly_name: "Loop", entity_id: ["light.loop"] }), st("light.hall", "on", { friendly_name: "Hall", entity_id: ["light.ceiling"] }),
    st("alarm_control_panel.home", "armed_away", {}), st("scene.welcome", "unknown", { friendly_name: "Welcome home", entity_id: ["alarm_control_panel.home"] }), st("scene.arrive", "unknown", { friendly_name: "Arrive", entity_id: ["switch.gate_relay"] }), st("scene.nap", "unknown", { friendly_name: "Nap", entity_id: ["light.crib"] }),
    st("automation.x", "on", {}), st("vacuum.robot", "docked", {}), st("scene.evening", "unknown", { friendly_name: "Evening", entity_id: ["light.hall", "automation.x", "vacuum.robot", "switch.porch"] }),
    st("cover.blind", "closed", { device_class: "blind" }), st("cover.garage", "closed", { device_class: "garage" }), st("cover.all", "closed", { friendly_name: "All covers", device_class: "blind", entity_id: ["cover.blind", "cover.garage"] }), st("cover.blinds", "closed", { friendly_name: "Blinds", device_class: "blind", entity_id: ["cover.blind"] })];
  const hass = { states: Object.fromEntries(S.map((s) => [s.entity_id, s])), entities: {} }, how = { hass, doors: doorDevices(hass), confirm: ["switch.relay_1", "light.crib"] }, asks = (id) => !!controlOf(hass.states[id], how)?.ask;
  for (const id of ["switch.outside", "switch.both", "light.nursery", "light.upstairs", "scene.welcome", "scene.arrive", "scene.nap", "cover.all"]) assert.ok(asks(id), `${id} asks`);
  for (const id of ["switch.lamps", "switch.porch", "light.hall", "light.loop", "scene.evening", "cover.blinds"]) assert.ok(!asks(id), `${id} does not`);
  assert.ok(!controlOf(hass.states["switch.outside"])?.ask, "(without the home to look into, a group is only its name)");
});

test("a dashboard keeps the name its owner gave it; only a panel's key is made readable", () => {
  const h = { states: {}, user: { is_admin: false }, localize: (k) => ({ "panel.todo": "To-do lists" })[k] || "", panels: { wifi: { url_path: "wifi", component_name: "lovelace", title: "Wi-Fi" }, media: { url_path: "media-browser", component_name: "media-browser", title: "media_browser" }, todo: { url_path: "todo", component_name: "todo", title: "todo" }, config: { url_path: "config", component_name: "config", title: "config" } } };
  assert.deepEqual(otherThings(h, {}).map((t) => t.title), ["Wi-Fi", "Media browser", "To-do lists", "Settings"]);
});

// ---- what the second look at 0.2.0 found ----

test("a script or a scene is called after what it does: one that unlocks and notifies asks; only a switch can be a mere setting", () => {
  const ask = (id, friendly_name) => !!controlOf(st(id, ["scene", "button"].includes(id.split(".")[0]) ? "unknown" : "off", { friendly_name }))?.ask;
  for (const name of ["Unlock front door and notify", "Open garage and notify", "Disarm alarm and notify", "Unlock doors on fire alert", "Buzz in with notification", "Open gate with warning"]) assert.ok(ask("script.x", name), `the script ${name} asks`);
  assert.ok(ask("scene.x", "Open gate reminder")); assert.ok(ask("button.x", "Unlock and notify"));
  for (const name of ["Gate alert", "Garage door schedule", "Front door lock alert", "Unlock warning", "Détection fenêtre ouverte", "Open raam detectie", "Fenster offen Erkennung", "Open window", "Window open", "Open plan lights", "Main water heater"]) assert.ok(!ask("switch.x", name), `the switch ${name} does not`);
});

test("a restart or a reset inside a longer word still asks; a preset does not, nor a script that puts a light out", () => {
  const ask = (id, friendly_name) => !!controlOf(st(id, "unknown", { friendly_name }))?.ask;
  for (const name of ["Werksreset", "Softreset", "AutoRestart", "Fabrieksreset", "Systemneustart", "Routerneustart", "Hard-Reset", "Starta om", "Genstart", "Uruchom ponownie", "Nulstil", "Tilbakestill"]) assert.ok(ask("button.x", name), `the button ${name} asks`);
  for (const name of ["Systemneustart", "Reboot NAS", "Starta om routern"]) assert.ok(ask("script.x", name), `the script ${name} asks`);
  for (const name of ["Preset 1", "Presets", "Fan preset high", "Identify", "Ring"]) assert.ok(!ask("button.x", name), `the button ${name} does not`);
  for (const name of ["Licht löschen", "Lichter löschen", "Reset the counters", "Werksreset der Zähler"]) assert.ok(!ask("script.x", name), `the script ${name} does not`);
});

test("openers, gates, shut-offs and the alarm turned off, as they are called in more homes; the lamp at the gate is no gate", () => {
  const ask = (d, friendly_name) => !!controlOf(st(`${d}.x`, d === "button" ? "unknown" : "off", { friendly_name }))?.ask;
  const lets = ["Alarm off", "Turn off alarm", "Electric strike", "Maglock", "Front door intercom", "Shut off water", "Haustüröffner", "Garagentoröffner", "Türsummer", "Wasser absperren", "Gas absperren", "Gashahn", "Hauptwasserhahn", "Wasserhaupthahn", "Alarmanlage aus", "Alarm deaktivieren", "Pforte", "Torantrieb",
    "Portillon", "Couper l’eau", "Coupure d'eau", "Couper le gaz", "Désactiver l’alarme", "Alarme off", "Deuropener", "Hek", "Toegangshek", "Elektrisch hek", "Deurzoemer", "Water afsluiten", "Gas afsluiten", "Elektrisch slot", "Apriporta", "Cancelletto", "Elettroserratura", "Chiudi acqua", "Chiusura acqua", "Allarme off",
    "Abrepuertas", "Portero automático", "Verja", "Cerrojo", "Desactivar alarma", "Cortar agua", "Corte de agua", "Trinco", "Porteiro", "Registro de água", "Desativar alarme", "Elektrozamek", "Domofon", "Wyłącz alarm", "Otwieranie bramy", "Zamknij wodę",
    "Grind", "Garagedörr", "Larm av", "Larma av", "Slå av larmet", "Stäng av larmet", "Koppla från larmet", "Stäng av vattnet", "Porttelefon", "Garasjedør", "Hovedkran", "Skru av alarmen", "Steng vannet", "Garagedør", "Hovedhane", "Slå alarmen fra", "Luk for vandet"];
  for (const name of lets) for (const d of ["switch", "button"]) assert.ok(ask(d, name), `the ${d} ${name} asks`);
  for (const name of ["Alarm", "Alarmanlage", "Gas", "Water", "Security system", "Port", "Låge", "Slot"]) assert.ok(ask("switch", name), `a switch called nothing but ${name} asks`);
  const not = ["Gate light", "Garage door light", "Driveway gate lights", "Tor Licht", "Licht am Tor", "Torbeleuchtung", "Lumière portail", "Éclairage garage", "Prise garage", "Lamp poort", "Luce cancello", "Luce garage", "Luce portone", "Presa garage", "Luz portón", "Luz do portão", "Światło brama", "Zamek błyskawiczny lampka", "Luz de las",
    "Charging slot", "Time slot", "Slot 1", "Zeitslot", "Port 1", "USB port", "Lage temperatuur", "Alarm clock", "Wake-up alarm", "Water heater", "Gas fireplace", "Gas heater", "Garage freezer", "Summer mode", "Monitor", "Motor", "Cancela temporizador", "Kaffebryggare", "Portlys", "Garasjelys"];
  for (const name of not) assert.ok(!ask("switch", name), `the switch ${name} does not ask`);
  // so a scene or a group with nothing but such a lamp in it does not ask either
  const S = [st("switch.gate_light", "off", { friendly_name: "Gate light" }), st("switch.luce_garage", "off", { friendly_name: "Luce garage" }), st("scene.evening", "unknown", { friendly_name: "Evening", entity_id: ["switch.gate_light", "switch.luce_garage"] })], hass = { states: Object.fromEntries(S.map((x) => [x.entity_id, x])), entities: {} };
  assert.ok(!controlOf(hass.states["scene.evening"], { hass })?.ask);
});

test("something is called by a word only when the word itself is in its name; a word with an ending the name has not is no slip", () => {
  const ids = (list, q) => makeIndex(list)(q).map((t) => t.id).sort();
  // "heater" means a thermostat, but the thermostat is not called so: what has "heated" in its name stays
  assert.deepEqual(ids([{ id: "climate", title: "Bathroom climate", fields: [["climate", 0.6]] }, { id: "floor", title: "Bathroom heated floor" }, { id: "rail", title: "Bathroom heated towel rail" }], "bathroom heater"), ["climate", "floor", "rail"]);
  // an ending the name has not: tomatoes, movies, calories, the German "Lampen"
  assert.deepEqual(ids([{ id: "rule", title: "Water tomatoes" }, { id: "bed", title: "Tomato bed" }, { id: "wet", title: "Tomato plant moisture" }], "tomatoes"), ["bed", "rule", "wet"]);
  assert.deepEqual(ids([{ id: "play", title: "Play movies" }, { id: "time", title: "Movie time" }, { id: "back", title: "Movie backlight" }, { id: "move", title: "Moving sale" }], "movies"), ["back", "play", "time"]);
  assert.deepEqual(ids([{ id: "all", title: "Calories" }, { id: "goal", title: "Daily calorie goal" }], "calories"), ["all", "goal"]);
  assert.deepEqual(ids([{ id: "aus", title: "Alle Lampen aus" }, { id: "flur", title: "Lampe Flur" }, { id: "rampe", title: "Rampen Licht" }], "lampen"), ["aus", "flur"], "the Lampe stays, the slip (Rampen) goes");
  // and a slip is still dropped when something is called exactly so
  assert.deepEqual(ids([{ id: "night", title: "Good night" }, { id: "light", title: "Hall light" }], "night"), ["night"]);
  // a description that only means about the same calls nothing: "packaging" stays beside the parcel
  const find = makeIndex([{ id: "parcel", title: "A woman delivering a parcel" }, { id: "wrap", title: "Packaging left on step" }], { package: ["parcel", "deliver*"] });
  assert.deepEqual(find("package").map((t) => t.id).sort(), ["parcel", "wrap"]);
});

test("a Korean name is found while its last syllable is still being typed", () => {
  const find = makeIndex([{ id: "living", title: "거실 조명" }, { id: "kitchen", title: "주방 조명" }, { id: "fan", title: "선풍기" }]), ids = (q) => find(q).map((t) => t.id).sort();
  assert.deepEqual(ids("거시"), ["living"]); assert.deepEqual(ids("조며"), ["kitchen", "living"]); assert.deepEqual(ids("선푸"), ["fan"]); assert.deepEqual(ids("거실"), ["living"]);
  assert.deepEqual(marked("거실 조명", "거시").filter(([, b]) => b).map(([part]) => part), ["거실"], "and the whole syllable is bold");
  assert.equal(norm("ガレージ"), "ガレージ", "(Japanese keeps its voicing marks in the letter)");
});

// ---- what the third look at 0.2.0 found ----

test("the plug of a lock is the lock; the everyday words for the alarm and the water turned off; openers in the north", () => {
  const ask = (d, friendly_name) => !!controlOf(st(`${d}.x`, d === "button" ? "unknown" : "off", { friendly_name }))?.ask;
  for (const name of ["Front door lock plug", "Deadbolt outlet", "Maglock plug", "Lock socket", "Türschloss Steckdose", "Hot water valve", "Warm water valve", "Hot water shutoff", "Hot water main", "Water valves", "Garage slot", "Kluis slot", "Slot schuur", "Tuinpoort", "Oprijpoort"]) assert.ok(ask("switch", name), `the switch ${name} asks`);
  for (const name of ["Deactivate alarm", "Turn off the house alarm", "Disable burglar alarm", "Spegni allarme", "Spegni l'allarme", "Apagar alarma", "Quitar la alarma", "Desligar o alarme", "Couper l'alarme", "Éteindre l’alarme", "Alarm uitzetten", "Dezaktywuj alarm", "Wylacz alarm", "Sluk alarmen", "Koble fra alarmen",
    "Turn off water", "Turn off the water", "Shut off water upstairs", "Shut off water on leak", "Shut off the water before vacation", "Water off", "Gas off", "Close water", "Wasser aus", "Wasser abstellen", "Gas zu", "Fermer l'eau", "Cerrar el agua", "Fechar água", "Water dicht", "Stäng vattnet", "Steng vann", "Luk vandet", "Zakręć wodę",
    "Dörröppnare", "Portöppnare", "Døråpner", "Portåpner", "Garageportåbner"]) for (const d of ["switch", "script"]) assert.ok(ask(d, name), `the ${d} ${name} asks`);
  assert.ok(controlOf(st("switch.relay_4", "off", { friendly_name: "Døråpner" })).ask, "by its name alone");
  for (const name of ["Door lock light", "Prise garage", "Hot water off", "Warm water uit", "Turn off hot water", "Couper l'eau chaude", "Turn off water heater", "Turn off gas fireplace", "Water feature", "Éteindre l'armoire", "Netwerkpoort", "Grind coffee", "Coffee grind", "Światło brama", "Swiatlo brama", "Morgenstart", "Time slot", "Alarm clock"]) for (const d of ["switch", "script"]) assert.ok(!ask(d, name), `the ${d} ${name} does not`);
  for (const name of ["Systemgenstart", "Open windows and doors", "Open window and garage", "Close windows, open door"]) assert.ok(ask("script", name), name);
});

test("the line of a room counts a lit lamp once, also in a group with a bulb that is gone or does not answer", () => {
  const says = (states) => { const h = { states: Object.fromEntries(states.map((x) => [x.entity_id, x])), entities: Object.fromEntries(states.map((x) => [x.entity_id, x.attributes.nowhere ? {} : { area_id: "k" }])), devices: {}, areas: { k: { area_id: "k", name: "Kitchen" } } }; return roomSays(h, roomOf(h, "k", entityThings(h), () => 0)); };
  const L = (id, state, more = {}) => st(`light.${id}`, state, { friendly_name: id, ...more }), of = (...ids) => ({ entity_id: ids.map((x) => `light.${x}`) });
  assert.equal(says([L("counter", "on", of("a", "b")), L("a", "on"), L("b", "unavailable"), L("table", "off")]), "1 light on");
  assert.equal(says([L("counter", "on", of("a", "old")), L("a", "on"), L("table", "off")]), "1 light on", "a bulb that was replaced");
  assert.equal(says([L("counter", "on", of("a", "b")), L("a", "off"), L("b", "on", { nowhere: true })]), "1 light on", "lit by the one that is in no room");
  assert.equal(says([L("counter", "on", of("a", "b")), L("a", "on"), L("b", "on")]), "2 lights on");
});

test("Korean: the letter that is still under the syllable before it; buses, shelves; one word written together", () => {
  const find = makeIndex([{ id: "living", title: "거실 조명" }, { id: "kitchen", title: "주방 조명" }, { id: "book", title: "읽기 등" }]), ids = (q, f = find) => f(q).map((t) => t.id).sort();
  assert.deepEqual(ids("줍"), ["kitchen"]); assert.deepEqual(ids("것"), ["living"]); assert.deepEqual(ids("주방 좀"), ["kitchen"]); assert.deepEqual(ids("읽"), ["book"]);
  assert.deepEqual(marked("주방 조명", "줍").filter(([, b]) => b).map(([part]) => part), ["주방"]);
  const more = makeIndex([{ id: "bus", title: "School bus" }, { id: "gas", title: "Gas meter" }, { id: "shelf", title: "Shelf light" }]);
  assert.deepEqual([ids("buses", more), ids("gases", more), ids("shelves", more)], [["bus"], ["gas"], ["shelf"]]);
  assert.deepEqual(ids("zwave", makeIndex([{ id: "a", title: "Zwave stick status" }, { id: "b", title: "Z-Wave JS UI" }, { id: "c", title: "Wave" }])), ["a", "b"]);
});

test("an app's page keeps its name too", () => {
  const h = { states: {}, user: { is_admin: true }, localize: () => "", panels: { zw: { url_path: "zwave", component_name: "custom", title: "Z-Wave JS UI" }, nr: { url_path: "nodered", component_name: "custom", title: "Node-RED" }, fr: { url_path: "router", component_name: "iframe", title: "Wi-Fi router" }, my: { url_path: "my_panel", component_name: "custom", title: "my_panel" } } };
  assert.deepEqual(otherThings(h, {}).filter((t) => t.kind === "page").map((t) => t.title).slice(0, 4), ["Z-Wave JS UI", "Node-RED", "Wi-Fi router", "My panel"]);
});
