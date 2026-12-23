// Everything in Home Assistant that can be found: { id, kind, title, sub, fields, weight, entity?, path?, area?, icon }.
import { listed } from "./actions.js";
import { dict } from "./match.js";

// What the card's `only` option calls each section.
export const ONLY = dict({ controls: "control", scenes: "run", rooms: "area", sensors: "sensor", camera_events: "event", activity: "activity", runs: "run_", pages: "page", integrations: "integration", devices: "device", actions: "action" });
export const onlyOf = (config) => [].concat(config?.only || []).map((k) => ONLY[k]).filter(Boolean);
export const KINDS = { control: "Controls", run: "Scenes & automations", area: "Rooms", sensor: "Sensors", event: "Camera events", activity: "Activity", run_: "Runs", page: "Pages", integration: "Integrations", device: "Devices", action: "Actions" };
const DOMAIN = dict({ light: ["Light", "control", 1], switch: ["Switch", "control", 0.98], input_boolean: ["Switch", "control", 0.96], fan: ["Fan", "control", 1], cover: ["Cover blind", "control", 1], lock: ["Lock", "control", 1], climate: ["Climate thermostat", "control", 1],
  media_player: ["Media player speaker tv", "control", 1], vacuum: ["Vacuum robot", "control", 1], humidifier: ["Humidifier", "control", 1], valve: ["Valve water", "control", 0.95], camera: ["Camera", "control", 0.95], alarm_control_panel: ["Alarm", "control", 1], siren: ["Siren", "control", 0.9],
  scene: ["Scene", "run", 0.98], script: ["Script", "run", 0.98], automation: ["Automation", "run", 0.8], button: ["Button", "run", 0.82], input_button: ["Button", "run", 0.9],
  sensor: ["Sensor", "sensor", 0.84], binary_sensor: ["Sensor", "sensor", 0.84], person: ["Person", "sensor", 0.95], weather: ["Weather", "sensor", 0.95], update: ["Update", "sensor", 0.6], calendar: ["Calendar", "sensor", 0.72], todo: ["To-do list", "sensor", 0.9], timer: ["Timer", "sensor", 0.9],
  input_select: ["Choice", "control", 0.92], select: ["Choice", "control", 0.7], number: ["Number", "control", 0.68], input_number: ["Number", "control", 0.88], input_text: ["Text", "control", 0.8], input_datetime: ["Date time", "control", 0.75] });
// What a kind of thing is called in one word, for the top hits.
export const WHAT = { area: "Room", device: "Device", integration: "Integration", page: "Page", action: "Action", event: "Camera", activity: "Activity", run_: "Run" };
export const wordOf = (domain) => (DOMAIN[domain]?.[0] || domain.replace(/_/g, " ")).split(" ")[0];

// Pages of Settings and the tools, for administrators. The tools moved twice: a panel of their own until 2026.1, under
// Settings as "Developer tools" from 2026.2, called "Tools" since 2026.8. Apps (add-ons) need the Supervisor.
const PAGES = [["Devices & services", "integrations/dashboard", "integrations", "puzzle"], ["Devices", "devices/dashboard", "", "devices"], ["Entities", "entities", "", "shape"], ["Helpers", "helpers", "", "tools"], ["Automations", "automation/dashboard", "", "robot"],
  ["Scenes", "scene/dashboard", "", "palette"], ["Scripts", "script/dashboard", "", "script-text"], ["Areas, labels & zones", "areas/dashboard", "rooms floors", "sofa"], ["Dashboards", "lovelace/dashboards", "resources", "view-dashboard"], ["Voice assistants", "voice-assistants/assistants", "assist expose alexa google", "microphone"],
  ["People & users", "person", "accounts", "account"], ["Updates", "updates", "upgrade", "update"], ["Backups", "backup", "restore", "backup-restore"], ["Logs", "logs", "errors", "math-log"], ["Repairs", "repairs", "problems", "wrench"], ["Storage", "storage", "disk space", "harddisk"], ["Network", "network", "address url ip", "network"], ["Hardware", "hardware", "cpu memory", "memory"],
  ["System information", "info", "about version", "information"]];
const TOOLS = [["Template editor", "template", "jinja", "code-braces"], ["States", "state", "entities attributes", "code-tags"], ["Actions", "action", "services call", "gesture-tap-button"], ["Events", "event", "fire listen", "bell"], ["Statistics", "statistics", "fix", "chart-line"], ["YAML & restart", "yaml", "reload check configuration", "file-code"]];
const versionOf = (hass) => { const m = /^(\d+)\.(\d+)/.exec(hass.config?.version || ""); return m ? +m[1] * 100 + +m[2] : 999999; }; // 2026.8 -> 202608; not told: the newest
export const toolsOf = (hass) => { const v = versionOf(hass); return v >= 202608 ? ["/config/tools", "Tools"] : v >= 202602 ? ["/config/developer-tools", "Developer tools"] : ["/developer-tools", "Developer tools"]; };
const settings = (hass) => {
  const [tools, called] = toolsOf(hass), apps = versionOf(hass) >= 202602 && (hass.config?.components || []).includes("hassio") ? [["Apps", "apps/installed", "add-ons addons", "application"]] : [];
  return [...PAGES, ...apps].map(([title, p, more, icon]) => ({ title, path: `/config/${p}`, more: `settings ${more}`, sub: "Settings", icon: `mdi:${icon}` })).concat(TOOLS.map(([title, p, more, icon]) => ({ title, path: `${tools}/${p}`, more: `developer tools ${more}`, sub: called, icon: `mdi:${icon}` })));
};

const title = (s) => String(s || "").replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export function entityThings(hass, { exclude } = {}) {
  const out = [], reg = hass.entities || {}, dev = hass.devices || {}, areas = hass.areas || {}, floors = hass.floors || {};
  for (const [id, st] of Object.entries(hass.states)) {
    const e = reg[id];
    if (e?.hidden || listed(exclude, id)) continue;
    const d = id.split(".")[0], [word, kind, w] = DOMAIN[d] || [title(d), "sensor", 0.55], device = e?.device_id && dev[e.device_id], area = areas[e?.area_id || device?.area_id], cls = st.attributes.device_class;
    const name = st.attributes.friendly_name || title(id.split(".")[1]), cat = e?.entity_category != null;
    out.push({ id, kind, entity: id, device: e?.device_id, cls, title: name, area: area?.area_id, where: area?.name || "", word: word.split(" ")[0],
      fields: [[area?.name, 0.88], [area?.aliases?.join?.(" "), 0.8], [floors[area?.floor_id]?.name, 0.45], [word, 0.88], [cls && title(cls), 0.88], [device?.name_by_user || device?.name, 0.6], [id.replace(".", " "), 0.62], [e?.platform, 0.5], [e?.labels?.join?.(" "), 0.5]],
      weight: w * (cat ? 0.72 : 1) });
  }
  return out;
}

export function otherThings(hass, more = {}) {
  const out = [], admin = !!hass.user?.is_admin, L = (k) => hass.localize?.(k) || "", areas = hass.areas || {};
  for (const a of Object.values(areas)) out.push({ id: `area:${a.area_id}`, kind: "area", title: a.name, sub: ["Room", hass.floors?.[a.floor_id]?.name].filter(Boolean).join(" · "), area: a.area_id, icon: a.icon || "mdi:floor-plan", fields: [[a.aliases?.join?.(" "), 0.9], ["area room", 0.6]], weight: 1.03 });
  for (const p of Object.values(hass.panels || {})) {
    if (p.component_name === "my" || ["notfound", "app", "_my_redirect"].includes(p.url_path) || (p.require_admin && !admin)) continue;
    // (a dashboard or an app keeps the name it was given, "Wi-Fi", "Node-RED"; only a panel's key is made readable, "media_browser")
    const said = L(`panel.${p.title}`), name = said || p.title || (p.url_path === "profile" ? "Profile" : p.url_path === "lovelace" ? "Overview" : ""); if (!name) continue;
    out.push({ id: `page:/${p.url_path}`, kind: "page", title: p.url_path === "config" ? "Settings" : said || p.component_name === "lovelace" || !/^[a-z0-9_]+$/.test(String(name)) ? String(name) : title(name), sub: p.component_name === "lovelace" ? "Dashboard" : "Page", path: `/${p.url_path}`, icon: p.icon || "mdi:page-layout-body", fields: [["page dashboard open", 0.5]], weight: 0.92 });
  }
  // own: a page without a tab, reached from a card (a "subview"): often one thing's own page, a TV's remote
  for (const v of more.views || []) out.push({ id: `page:${v.path}`, kind: "page", title: String(v.title), sub: v.own ? `Page · ${v.dashboard}` : `${v.dashboard} · Tab`, own: !!v.own, path: v.path, icon: v.icon || (v.own ? "mdi:page-next-outline" : "mdi:tab"), fields: [[v.dashboard, 0.6], ["page tab view", 0.5]], weight: 0.9 });
  if (!admin) return out;
  const [tools] = toolsOf(hass);
  for (const s of settings(hass)) out.push({ id: `page:${s.path}`, kind: "page", title: s.title, sub: s.sub, path: s.path, icon: s.icon, fields: [[s.more, 0.75]], weight: 0.88 });
  const by = new Map();
  for (const c of more.entries || []) { if (c.source === "ignore") continue; if (!by.has(c.domain)) by.set(c.domain, []); by.get(c.domain).push(c); }
  for (const [domain, list] of by) {
    const bad = list.filter((c) => !c.disabled_by && ["setup_error", "setup_retry", "migration_error", "failed_unload"].includes(c.state)).length;
    out.push({ id: `integration:${domain}`, kind: "integration", title: L(`component.${domain}.title`) || title(domain), sub: `Integration${list.length > 1 ? ` · ${list.length} entries` : ""}${bad ? " · needs attention" : ""}`, bad: !!bad, path: `/config/integrations/integration/${domain}`, icon: "mdi:puzzle",
      fields: [[list.map((c) => c.title).join(" "), 0.7], [domain, 0.95], ["integration", 0.72]], weight: 0.9 });
  }
  for (const d of Object.values(hass.devices || {})) {
    const name = d.name_by_user || d.name; if (!name || d.disabled_by) continue;
    out.push({ id: `device:${d.id}`, device: d.id, kind: "device", title: name, sub: ["Device", areas[d.area_id]?.name, d.manufacturer].filter(Boolean).join(" · "), area: d.area_id, path: `/config/devices/device/${d.id}`, icon: "mdi:devices", fields: [[areas[d.area_id]?.name, 0.7], [`${d.manufacturer || ""} ${d.model || ""}`, 0.6], ["device", 0.72]], weight: 0.8 });
  }
  for (const [d, list] of Object.entries(hass.services || {})) if (d !== "script") for (const [s, def] of Object.entries(list)) {
    const name = L(`component.${d}.services.${s}.name`) || def.name || title(s);
    out.push({ id: `action:${d}.${s}`, kind: "action", title: name, sub: `Action · ${d}.${s}`, path: `${tools}/action?service=${encodeURIComponent(`${d}.${s}`)}`, icon: "mdi:gesture-tap-button", fields: [[`${d} ${s}`, 0.8], [L(`component.${d}.title`), 0.7], ["action service", 0.72]], weight: 0.66 });
  }
  return out;
}

// What only the server knows: the integrations, the names of the labels, and the tabs and other pages of each dashboard.
export async function askServer(hass, { labels: wanted = false } = {}) {
  const ok = (p) => p.catch(() => null), boards = Object.values(hass.panels || {}).filter((p) => p.component_name === "lovelace");
  const [entries, labels, ...configs] = await Promise.all([hass.user?.is_admin ? ok(hass.callWS({ type: "config_entries/get" })) : null, wanted ? ok(hass.callWS({ type: "config/label_registry/list" })) : null, ...boards.map((p) => ok(hass.callWS({ type: "lovelace/config", url_path: p.url_path === "lovelace" ? null : p.url_path })))]);
  const views = boards.flatMap((p, i) => (configs[i]?.views || []).map((v, n) => ({ v, n })).filter(({ v }) => v.title && v.visible !== false && (!Array.isArray(v.visible) || v.visible.some((x) => x.user === hass.user?.id))).map(({ v, n }) => ({ title: String(v.title), icon: v.icon, own: !!v.subview, dashboard: p.title || "Overview", path: `/${p.url_path}/${v.path || n}` })));
  return { entries: !hass.user?.is_admin ? [] : Array.isArray(entries) ? entries.map(({ domain, title, source, state, disabled_by }) => ({ domain, title, source, state, disabled_by })) : null, labels: Array.isArray(labels) ? labels.filter((l) => l?.label_id).map((l) => ({ id: l.label_id, name: String(l.name ?? "") })) : null, views: configs.length && configs.every((c) => !c) ? null : views }; // null: not answered
}

// The room's temperature: what Home Assistant was told for the area, else its best sensor.
export const tempWord = (hass, area, mine) => hass.areas?.[area]?.temperature_entity_id || mine.filter((t) => t.entity.startsWith("sensor.") && t.cls === "temperature" && !/target|setpoint|dew|device|chip/i.test(t.title)).sort((a, b) => b.weight - a.weight || a.title.length - b.title.length)[0]?.entity || null;
