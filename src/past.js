// What happened: camera recordings, activity, and runs of automations and scripts, with time in plain words.
import { dict, makeIndex, norm } from "./match.js";
import { story, worth } from "./story.js";

const HOUR = 36e5, DAY = 24 * HOUR;

// ---- time ----
export const zoneOf = (hass) => (hass.locale?.time_zone === "server" && hass.config?.time_zone) || Intl.DateTimeFormat().resolvedOptions().timeZone;
const parts = (t, tz) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(t).map((p) => [p.type, p.value]));
export const dayOf = (t, tz) => { const p = parts(t, tz); return `${p.year}-${p.month}-${p.day}`; };
// A clock time in a time zone -> the moment it was.
export function moment(day, h, m, s, tz) {
  const want = Date.parse(`${day}T00:00:00Z`) + h * HOUR + m * 6e4 + s * 1e3, off = (t) => { const p = parts(t, tz); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1e3) * 1e3; };
  const a = want - off(want); return want - off(a);
}
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const HINTS = dict({ history: "activity", activity: "activity", happened: "activity", event: "event", events: "event", recording: "event", recordings: "event", clip: "event", clips: "event", footage: "event", ran: "run", runs: "run", triggered: "run", trace: "run", traces: "run" });
const SEEN_BY_CAMERAS = ["person", "people", "someone", "somebody", "visitor", "visitors", "delivery", "deliveries", "courier", "package", "packages", "parcel", "parcels"]; // these words are about the cameras, and stay part of the search
const NEWEST = ["last", "latest", "newest"], CAME = ["seen", "spotted", "detected", "delivered", "arrive", "arrived", "come", "came", "time"]; // "when did the last package come"

/**
 * "front door last night" -> { rest: "front door", from, to, said: true, first } (times in ms; said: the past was asked for).
 * cameras: this home keeps camera recordings. Without them "person" or "recordings" are words like any other.
 */
export function readWhen(text, now, tz, cameras = true) {
  let s = ` ${norm(text)} `, from = null, to = null, first = null;
  const today = dayOf(now, tz), at = (day, h) => moment(day, h, 0, 0, tz), back = (n) => dayOf(at(today, 12) - n * DAY, tz);
  const cut = (re, f) => { const m = from == null && s.match(re); if (m) { [from, to] = f(m); s = s.replace(m[0], "  "); } };
  cut(/ last night /, () => [at(back(1), 18), Math.min(now, at(today, 7))]);
  cut(/ (?:the )?day before yesterday /, () => [at(back(2), 0), at(back(1), 0)]);
  cut(/ yesterday (morning|afternoon|evening|night) /, (m) => { const [a, b] = { morning: [5, 12], afternoon: [12, 18], evening: [17, 24], night: [18, 31] }[m[1]]; return [at(back(1), a), Math.min(now, at(back(1), b))]; });
  cut(/ yesterday /, () => [at(back(1), 0), at(today, 0)]);
  cut(/ this (morning|afternoon|evening) /, (m) => { const [a, b] = { morning: [5, 12], afternoon: [12, 18], evening: [17, 24] }[m[1]]; return [at(today, a), Math.max(at(today, a) + 6e4, Math.min(now, at(today, b)))]; });
  cut(/ tonight /, () => [at(today, 17), now + 6e4]);
  cut(/ today /, () => [at(today, 0), now]);
  cut(/ (?:in the |the )?(?:last|past) (?:(\d{1,3}) )?(hour|day|week|minute|min)s? /, (m) => [now - (+m[1] || 1) * { minute: 6e4, min: 6e4, hour: HOUR, day: DAY, week: 7 * DAY }[m[2]], now]);
  cut(/ (\d{1,3}|an?) (min|minute|hour|day|week)s? ago /, (m) => { const n = +m[1] || 1; if (["day", "week"].includes(m[2])) { const d = n * (m[2] === "week" ? 7 : 1); return [at(back(d), 0), Math.min(now, at(back(d), 24))]; } const u = m[2] === "hour" ? HOUR : 6e4; return m[2] === "hour" ? [now - (n + 0.5) * u, now - (n - 0.5) * u] : [now - (n + 3) * u, Math.min(now, now - (n - 3) * u)]; });
  cut(new RegExp(` (?:on |last )?(${DAYS.join("|")})(?: (morning|afternoon|evening|night))? `), (m) => { const wd = new Date(`${today}T12:00:00Z`).getUTCDay(), n = (wd - DAYS.indexOf(m[1]) + 7) % 7 || 7; const [a, b] = { morning: [5, 12], afternoon: [12, 18], evening: [17, 24], night: [18, 31] }[m[2]] || [0, 24]; return [at(back(n), a), Math.min(now, at(back(n), b))]; });
  s = s.replace(/ most recent /, " latest ");
  const kept = s.trim().split(" ").filter((w) => { if (!w) return false; const hint = HINTS[w]; if (hint && (cameras || hint !== "event")) { first = first || hint; return false; } return true; });
  // "last package seen", "latest person at the front door": the newest one is meant, and those words are in no description.
  const about = (w) => SEEN_BY_CAMERAS.includes(w) || w === "ring" || w in ALIKE || [...CAR, ...PET, ...PARCEL].includes(w), newest = cameras && (!first || first === "event") && (kept.some((w, i) => NEWEST.includes(w) && kept[i + 1] && about(kept[i + 1])) || (kept.some(about) && kept.includes("seen")));
  if (newest) { for (let i = kept.length; i--;) if (NEWEST.includes(kept[i]) || CAME.includes(kept[i])) kept.splice(i, 1); }
  if (cameras && !first && kept.some((w) => SEEN_BY_CAMERAS.includes(w))) { first = "event"; kept.forEach((w, i) => { if (["people", "someone", "somebody", "visitor", "visitors"].includes(w)) kept[i] = "person"; }); }
  if (newest) first = "event";
  if ((from != null || first) && kept.length) for (const w of ["when", "did", "was", "were", "who", "what", "the", "at", "in", "on", "of", "from", "my"]) for (let i; kept.length > 1 && (i = kept.indexOf(w)) >= 0;) kept.splice(i, 1);
  return { rest: kept.join(" "), from, to, said: from != null || !!first, first, newest };
}

// "9:41 PM", "Yesterday 9:41 PM", "Fri 9:41 PM", "Dec 3, 9:41 PM"
const days = new Map();
const yesterday = (lang) => { if (!days.has(lang)) { let w = "Yesterday"; try { w = new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(-1, "day").replace(/^./u, (c) => c.toUpperCase()); } catch (_) { /* an old browser */ } days.set(lang, w); } return days.get(lang); };
export function tell(t, hass, now = Date.now()) {
  const tz = zoneOf(hass), lang = hass.locale?.language || undefined, f = (o) => new Intl.DateTimeFormat(lang, { timeZone: tz, ...o }).format(t), tf = hass.locale?.time_format;
  const clock = f({ hour: "numeric", minute: "2-digit", ...(tf === "24" ? { hourCycle: "h23" } : tf === "12" ? { hour12: true } : {}) }), d = Math.round((Date.parse(dayOf(now, tz)) - Date.parse(dayOf(t, tz))) / DAY);
  return d === 0 ? clock : d === 1 ? `${yesterday(lang)} ${clock}` : d < 7 ? `${f({ weekday: "short" })} ${clock}` : `${f({ month: "short", day: "numeric" })}, ${clock}`;
}

// ---- activity ----
const people = (hass) => { const by = new Map(); for (const id in hass.states) if (id.startsWith("person.")) { const a = hass.states[id].attributes; if (a.user_id && !by.has(a.user_id)) by.set(a.user_id, a.friendly_name || ""); } return by; };
const english = (hass) => /^en\b/i.test(hass.locale?.language || hass.language || "en"), BEFORE = 12 * HOUR; // how far back is looked to know what a thing was before
export async function activity(hass, ids, from, to, most = 60) {
  if (!ids.length) return [];
  const rows = await hass.callWS({ type: "logbook/get_events", start_time: new Date(from - BEFORE).toISOString(), ...(to ? { end_time: new Date(to).toISOString() } : {}), entity_ids: ids });
  const names = people(hass), who = (id) => (!id ? "" : id === hass.user?.id ? "you" : names.get(id) || ""), en = english(hass);
  const by = (r) => who(r.context_user_id) || (r.context_name && r.context_entity_id !== r.entity_id ? r.context_name : "");
  return worth(story(hass, rows, from)).slice(0, most).map((x) => {
    const st = hass.states[x.entity], b = by(x.row), said = en ? x.did : String((st && hass.formatEntityState ? hass.formatEntityState({ ...st, state: x.row.state }) : x.row.state) ?? x.did).replace(/^./, (c) => c.toUpperCase()); // (the sentences are English; elsewhere the thing's name, and its state in the home's own words)
    return { id: `activity:${x.entity}:${x.row.when}`, kind: "activity", past: true, entity: x.entity, all: [...x.all], title: en ? x.title : st?.attributes.friendly_name || x.row.name || x.entity, did: said, icon: (en && x.icon) || undefined, runs: x.runs, t: x.t,
      sub: [en ? "" : said, tell(x.t, hass), ...(en ? x.more : []), en && x.began ? `since ${tell(x.began * 1e3, hass)}` : "", b && `by ${b}`].filter(Boolean).join(" · ") };
  });
}

// ---- runs of automations and scripts (kept by Home Assistant: the last few of each) ----
let kept = null;
export async function runs(hass) {
  if (!hass.user?.is_admin) return [];
  if (kept && Date.now() - kept.at < 15e3) return kept.list;
  const lists = await Promise.all(["automation", "script"].map((domain) => hass.callWS({ type: "trace/list", domain }).catch(() => [])));
  const auto = new Map(Object.values(hass.states).filter((s) => s.entity_id.startsWith("automation.") && s.attributes.id).map((s) => [s.attributes.id, s]));
  const list = lists.flat().map((r) => {
    const why = String(r.trigger || "").replace(/^time pattern$/, "on schedule").replace(/^time$/, "at its time").replace(/\b[a-z_]+\.[a-z0-9_]+\b/g, (e) => hass.states[e]?.attributes.friendly_name || e).replace(/^(numeric )?state of /, "");
    const name = (r.domain === "automation" ? auto.get(r.item_id)?.attributes.friendly_name : hass.states[`script.${r.item_id}`]?.attributes.friendly_name) || r.item_id, t = Date.parse(r.timestamp?.start), bad = r.script_execution === "error" || !!r.error, idle = r.script_execution === "failed_conditions";
    return { id: `run:${r.run_id}`, kind: "run_", past: true, of: r.domain === "automation" ? auto.get(r.item_id)?.entity_id : `script.${r.item_id}`, title: name, bad, idle, routine: /^time pattern|Home Assistant starting/.test(String(r.trigger || "")), t, icon: r.domain === "script" ? "mdi:script-text" : "mdi:robot", path: `/config/${r.domain}/trace/${encodeURIComponent(r.item_id)}?run_id=${encodeURIComponent(r.run_id)}`,
      sub: [bad ? "Failed" : idle ? "Conditions not met" : r.state === "running" ? "Running" : "Ran", tell(t, hass), why].filter(Boolean).join(" · "), fields: [["automation script run", 0.6], [why, 0.5]] };
  }).filter((r) => r.t).sort((a, b) => b.t - a.t);
  kept = { at: Date.now(), list };
  return list;
}

// ---- camera recordings (Best Nest Camera): one folder a day, the names say what was seen ----
// Descriptions are the AI's own words: "parcel left at the door" is what "package" means.
// (a word as it is, one or several of it; with * every word that begins so: "delivery", "delivered", "mailbox")
const PARCEL = ["package", "parcel", "box", "deliver*", "courier", "driver", "mail*", "envelope", "carton"], CAR = ["car", "vehicle", "suv", "truck", "van", "sedan", "pickup"], PET = ["dog", "cat", "animal", "pet", "puppy", "kitten"], CHILD = ["child*", "kid", "boy", "girl", "toddler", "baby"];
const ALIKE = dict({ package: PARCEL, parcel: PARCEL, delivery: PARCEL, courier: PARCEL, mail: PARCEL, box: PARCEL, amazon: PARCEL, car: CAR, vehicle: CAR, truck: CAR, van: CAR, animal: PET, pet: PET, kid: CHILD, child: CHILD, children: CHILD, person: ["man", "men", "woman", "women", "people", "someone", "driver", "courier"] });
const FILE = /^(\d{2})(\d{2})(\d{2})\.([a-z0-9_]+)\.([a-z,]+)\.([A-Za-z0-9,-]+)\.(\d+)\.(\d+)\.(m[01])\.(jpg|webp|mp4)$/, SEEN = [["ring", "Doorbell"], ["person", "Person"], ["open", "Door opened"], ["unlock", "Door unlocked"], ["motion", "Motion"], ["sound", "Sound"]];
const ROOT = "media-source://media_source/local/bestnest", folders = new Map();
export const hasRecordings = (hass) => (hass.config?.components || []).includes("best_nest");
const browse = (hass, id) => hass.callWS({ type: "media_source/browse_media", media_content_id: id }).then((r) => r.children || []).catch(() => null);
async function folder(hass, day) {
  const had = folders.get(day); const tz = hass.config.time_zone || zoneOf(hass), by = new Map(); if (had && (Date.now() - had.at < 3e4 || had.at > moment(day, 24, 10, 0, tz))) return had.list; // a day is final once it was read after its end
  const files = await browse(hass, `${ROOT}/${day}`); if (!files) return had?.list || [];
  for (const { title } of files) {
    const m = FILE.exec(title); if (!m) continue;
    const base = title.slice(0, title.lastIndexOf(".")); let e = by.get(base);
    if (!e) {
      const [, h, mi, s, stream, kinds, zones, , len] = m, t = moment(day, +h, +mi, +s, tz), kind = SEEN.find(([k]) => kinds.split(",").includes(k))?.[1] || "Event", cam = stream.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()), where = zones.split(",").map((z) => (z.startsWith("D-") ? z.slice(2).replace(/-/g, " ") : z.replace(/-/g, "/"))).filter((z) => /[A-Za-z]/.test(z)).join(", ");
      by.set(base, (e = { id: `event:${day}/${base}`, kind: "event", past: true, title: `${kind} · ${cam}`, t, stream, where, len: +len, key: `${day}/${base}`, icon: "mdi:cctv", dir: `/media/local/bestnest/${day}/`, base, path: `/best-nest?camera=${stream}&day=${day}&event=${encodeURIComponent(base)}`, words: [[cam, 1], [kinds.replace(/,/g, " "), 0.95], [where, 0.8], ["camera recording video", 0.7]] }));
    }
    if (m[10] === "jpg") e.still = title;
    if (m[10] === "webp" || (m[10] === "jpg" && !e.pic)) e.pic = title;
  }
  const list = [...by.values()].sort((a, b) => b.t - a.t); folders.set(day, { at: Date.now(), list }); return list;
}
// What the AI wrote about them, by "day/recording". It comes later than the recording, and may be written again: asked each time.
let told = null;
async function captions(hass) {
  if (told && Date.now() - told.at < 2e4) return told.by;
  try { told = { at: Date.now(), by: (await hass.callWS({ type: "best_nest/captions" })).captions || {} }; } catch (_) { /* an older Best Nest: only the newest have one, below */ }
  return told?.by || {};
}
// Best Nest's package watch looks at the porch also while someone is home, and says what lies there: that belongs to the
// doorbell's recording of just before. Its past is in the history of its sensor ({ what, seen_at }).
export const watchOf = (hass) => Object.values(hass.states).find((s) => s.entity_id.startsWith("binary_sensor.") && /package/.test(s.entity_id) && (hass.entities?.[s.entity_id]?.platform === "best_nest" || "seen_at" in s.attributes))?.entity_id;
let seen = null;
async function packages(hass, from, to) {
  const id = watchOf(hass); if (!id) return [];
  if (!seen || seen.id !== id || seen.from > from || Date.now() - seen.at > 3e4) {
    try {
      const r = await hass.callWS({ type: "history/history_during_period", start_time: new Date(from).toISOString(), entity_ids: [id], include_start_time_state: false, significant_changes_only: false, minimal_response: false, no_attributes: false }), by = new Map(); let a = {};
      for (const x of r?.[id] || []) { a = x.a || a; const t = Date.parse(a.seen_at); if (x.s === "on" && t && a.what && !by.has(t)) by.set(t, a.what); }
      seen = { id, from, at: Date.now(), list: [...by].map(([t, what]) => ({ t, what: String(what) })) };
    } catch (_) { return []; }
  }
  return seen.list.filter((p) => p.t >= from && p.t <= to + 6e5);
}
export async function recordings(hass, from, to) {
  const tz = hass.config.time_zone || zoneOf(hass), a = dayOf(from, tz), b = dayOf(to, tz), days = ((await browse(hass, ROOT)) || []).map((c) => c.title).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= a && d <= b).sort().reverse().slice(0, 14);
  const [by, found, ...lists] = await Promise.all([captions(hass), packages(hass, from, to), ...days.map((d) => folder(hass, d))]), entries = hass.states["sensor.bestnest_timeline"]?.attributes.entries || [];
  const all = lists.flat().filter((e) => e.t >= from && e.t <= to), box = new Map(), alone = [], watch = found.length ? watchOf(hass) : null;
  for (const p of found) { // the doorbell's last recording before it was seen; a person before a door that was unlocked
    const near = all.filter((e) => /doorbell/.test(e.stream) && p.t - e.t > -6e4 && p.t - e.t < 6 * 6e4).sort((a, b) => /person/.test(b.words[1][0]) - /person/.test(a.words[1][0]) || b.t - a.t)[0];
    if (near && !box.has(near)) box.set(near, p.what); else if (!near) alone.push({ id: `event:package:${p.t}`, kind: "event", past: true, t: p.t, title: `Package: ${p.what}`, sub: ["Doorbell", tell(p.t, hass)].join(" · "), icon: "mdi:package-variant-closed", entity: watch, fields: [[p.what, 0.95], ["package delivery parcel doorbell", 0.95]] });
  }
  // What Best Nest saw without keeping a recording (indoors at night): in its own words, when they say something.
  for (const x of entries) {
    const t = x.t * 1e3, cam = x.n || String(x.s || "").replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()); if (x.d || !x.c || t < from || t > to || /^(no ?one|nobody|nothing|empty)\b/i.test(x.c) || all.some((e) => e.stream === x.s && Math.abs(e.t - t) < 12e4)) continue;
    alone.push({ id: `event:seen:${x.s}:${x.t}`, kind: "event", past: true, t, stream: x.s, title: x.c.replace(/^./, (c) => c.toUpperCase()), sub: [cam, tell(t, hass)].join(" · "), icon: "mdi:cctv", path: `/best-nest?camera=${x.s}`, words: [[cam, 1], [(x.k || []).join(" "), 0.95]], fields: [[cam, 1], [(x.k || []).join(" "), 0.95], [x.c, 0.95]] });
  }
  return [...alone, ...all.map((e) => box.has(e) ? { ...e, title: `Package: ${box.get(e)}`, sub: [e.words[0][0], tell(e.t, hass)].join(" · "), fields: [...e.words, [`${box.get(e)} ${by[e.key] || ""}`, 0.95], ["package delivery parcel", 0.95]] } : described(e, by[e.key] || entries.find((x) => (x.d && x.b ? `${x.d}/${x.b}` === e.key : x.s === e.stream && Math.abs(x.t * 1e3 - e.t) < 9e4))?.c || "", hass))].sort((a, b) => b.t - a.t);
}

/**
 * Everything that fits, by kind: { event: [...], activity: [...], run_: [...], told, late }. ids: the things the words found.
 * told: the things whose last 7 days are known in full, so "nothing new" can be said of them. Not after a time phrase
 * (then only that time was asked), not when the answer failed or was cut short, and not when `kinds` leaves activity out.
 * failed: something could not be read. late: what has not answered within three seconds, by kind, as a promise of { list, told } (null: it failed). One slow
 * answer does not hold up the others, and is not lost either.
 */
const LATE = Symbol("late"), MOST = 60, SOON = 3000;
export async function lookBack(hass, when, now = Date.now(), soon = SOON) {
  const ids = (when.ids || []).filter(when.may || (() => true)), may = when.may || (() => true), want = (k) => !when.kinds || when.kinds.includes(k);
  const from = when.from ?? now - 7 * DAY, to = when.to ?? now, within = (l) => l.filter((x) => x.t >= from && x.t <= to), find = (l) => (when.rest ? makeIndex(l, l[0]?.kind === "event" ? ALIKE : {})(when.rest, { limit: 200 }).sort((x, y) => y.t - x.t) : l);
  const ask = {}, none = { list: [], told: [] };
  if (hasRecordings(hass) && want("event")) ask.event = recordings(hass, when.newest && when.from == null ? now - 14 * DAY : from, to).then((l) => ({ list: find(l), told: [] }));
  if (want("activity")) ask.activity = activity(hass, ids, from, when.to, MOST).then((l) => ({ list: l, told: when.from == null && l.length < MOST ? ids : [] }));
  if (want("run_")) ask.run_ = runs(hass).then((l) => ({ list: real(find(within(l).filter((x) => !x.of || may(x.of)))), told: [] }));
  const late = {}, got = {}; let failed = false;
  await Promise.all(Object.entries(ask).map(async ([k, p]) => {
    const safe = p.catch(() => null); let timer;
    const r = await Promise.race([safe, new Promise((ok) => { timer = setTimeout(ok, soon, LATE); })]); clearTimeout(timer);
    if (r === LATE) late[k] = safe; else { got[k] = r || none; if (!r && (k !== "activity" || (hass.config?.components || ["logbook"]).includes("logbook"))) failed = true; } // (a home without the logbook has no activity: nothing failed)
  }));
  const g = (k) => (got[k] || none).list;
  return { event: g("event"), activity: unrun(g("activity"), g("run_")), run_: g("run_"), told: new Set((got.activity || none).told), late, failed };
}
/**
 * What really ran: each automation once, by its latest run. One whose conditions were not met did nothing, so it comes
 * after all others, and only when it did not run at all. A single automation that was searched for shows every run.
 */
export function real(list) {
  const by = new Map(); for (const r of list) { const k = r.of || r.title; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  if (by.size < 2) return list;
  const ran = [], routine = [], not = []; for (const l of by.values()) { const r = l.find((x) => !x.idle && !x.routine) || l.find((x) => !x.idle); (!r ? not : r.routine && !r.bad ? routine : ran).push(r || l[0]); }
  for (const l of [ran, routine, not]) l.sort((a, b) => b.t - a.t);
  return [...ran, ...routine, ...not]; // (what runs every few minutes by the clock, or at each start, after what something set off)
}
/** Runs say more than "ran": what is told as a run is not told again as something that happened. */
export const unrun = (activity, runs) => { const ran = new Set(runs.map((r) => r.title)); return activity.filter((a) => !(/^(automation|script)\./.test(a.entity) && ran.has(a.runs || a.title))); };
// With only a time ("last night"): the things worth telling.
export const notable = (hass) => Object.values(hass.states).filter((s) => { const d = s.entity_id.split(".")[0], c = s.attributes.device_class; return ["lock", "person", "alarm_control_panel", "vacuum"].includes(d) || (d === "media_player" && c === "tv") || (d === "cover" && ["garage", "gate", "door"].includes(c)) || (d === "binary_sensor" && ["lock", "door", "garage_door", "window", "opening", "moisture", "smoke", "gas", "carbon_monoxide"].includes(c)); }).map((s) => s.entity_id);

// Its description is its title, once there is one.
const described = (e, said, hass) => ({ ...e, ...(said ? { title: said.split(" · ")[0].replace(/^./, (c) => c.toUpperCase()) } : {}), sub: said ? [e.words[0][0], tell(e.t, hass)].join(" · ") : [tell(e.t, hass), e.where, e.len ? `${e.len} sec` : ""].filter(Boolean).join(" · "), fields: [...e.words, [said, 0.95]] });

// Best Nest Camera can also look at the pictures themselves ("red car"), with the AI chosen in its settings: only when asked.
// The same words again within five minutes get the same answer: each question may cost something.
let last = null;
export async function askPictures(hass, words) {
  if (last?.words !== words || Date.now() - last.at > 3e5) last = { words, at: Date.now(), answer: hass.callWS({ type: "best_nest/search", query: words }) };
  const mine = last, r = await mine.answer.catch((e) => { if (last === mine) last = null; throw e; });
  if (r.error && last === mine) last = null;
  if (r.error) throw new Error(r.error === "no_ai" ? "Choose an AI in Best Nest Camera's settings first" : "The AI didn't answer");
  const out = [];
  for (const m of r.matches || []) { const e = (await folder(hass, m.day)).find((x) => x.base === m.base); if (e) out.push(described(e, m.why || "", hass)); }
  return out;
}
