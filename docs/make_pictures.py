"""The pictures in the README: the built card on a made-up home. Run after a build: python docs/make_pictures.py
(needs playwright and a Mac's Didot for the heading). With a folder as argument it only saves the single screens there."""
import base64
import datetime
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
URL = "http://127.0.0.1:8098/demo/?"
NOW = datetime.datetime(2026, 6, 12, 20, 42)  # a Friday evening, by the clock of whoever runs this

# A home for the pictures, put in the place of the demo's own (which is made for the tests).
HOME = """() => {
  const now = Date.now(), MIN = 6e4, pad = (n) => String(n).padStart(2, "0"), day = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }, stamp = (t) => { const d = new Date(t); return pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()); };
  const st = (id, state, name, a = {}) => ({ entity_id: id, state, attributes: { friendly_name: name, ...a } });
  const light = (pct) => ({ supported_color_modes: ["color_temp"], ...(pct ? { brightness: Math.round(pct * 2.55) } : {}) }), temp = { device_class: "temperature", unit_of_measurement: "°C" };
  const AREAS = { living_room: "Living room", kitchen: "Kitchen", hall: "Hall", bedroom: "Bedroom", office: "Office", garage: "Garage" };
  const THINGS = [
    ["kitchen", "hue", st("light.kitchen_ceiling", "on", "Kitchen ceiling", light(80))], ["kitchen", "hue", st("light.counter_lights", "on", "Counter lights", light(45))], ["kitchen", "hue", st("light.kitchen_pendant", "off", "Pendant", light())],
    ["kitchen", "cast", st("media_player.kitchen_speaker", "playing", "Kitchen speaker", { device_class: "speaker" })], ["kitchen", "plug", st("switch.coffee_machine", "off", "Coffee machine", { device_class: "outlet" })],
    ["kitchen", "zha", st("sensor.kitchen_temperature", "21.5", "Kitchen temperature", temp)], ["kitchen", "zha", st("binary_sensor.kitchen_motion", "off", "Kitchen motion", { device_class: "motion" })],
    ["living_room", "hue", st("light.living_room_ceiling", "off", "Living room ceiling", light())], ["living_room", "hue", st("light.floor_lamp", "on", "Floor lamp", light(35))], ["living_room", "hue", st("light.shelf_lights", "on", "Shelf lights", light(60))],
    ["living_room", "cast", st("media_player.living_room_tv", "playing", "Living room TV", { device_class: "tv" })], ["living_room", "climate", st("climate.thermostat", "heat", "Thermostat", { current_temperature: 21, temperature: 21.5 })],
    ["living_room", "scene", st("scene.movie_night", "unknown", "Movie night")], ["living_room", "zha", st("sensor.living_room_temperature", "21.2", "Living room temperature", temp)],
    ["hall", "hue", st("light.hall", "off", "Hall light", light())], ["hall", "lock", st("lock.front_door", "locked", "Front door")], ["hall", "zha", st("binary_sensor.hall_motion", "off", "Hall motion", { device_class: "motion" })], ["hall", "vacuum", st("vacuum.robot", "docked", "Robot vacuum")],
    ["bedroom", "hue", st("light.bedroom_ceiling", "off", "Bedroom ceiling", light())], ["bedroom", "hue", st("light.bedside_lamp", "off", "Bedside lamp", light())], ["bedroom", "fan", st("fan.bedroom_fan", "on", "Ceiling fan")], ["bedroom", "zha", st("sensor.bedroom_temperature", "19.8", "Bedroom temperature", temp)],
    ["office", "hue", st("light.desk_lamp", "on", "Desk lamp", light(70))], ["office", "plug", st("switch.printer", "off", "Printer", { device_class: "outlet" })],
    ["garage", "cover", st("cover.garage_door", "closed", "Garage door", { device_class: "garage" })], ["garage", "plug", st("light.garage", "off", "Garage light", { supported_color_modes: ["onoff"] })],
    [null, "hue", st("light.front_door", "on", "Front door light", light(100))], [null, "script", st("script.good_night", "off", "Good night")], [null, "automation", st("automation.hall_motion_lights", "on", "Hall motion lights", { id: "a1", last_triggered: new Date(now - 11 * MIN).toISOString() })],
    [null, "person", st("person.alex", "home", "Alex", { user_id: "me" })],
  ];
  const states = {}, entities = {}, areas = {};
  for (const [k, name] of Object.entries(AREAS)) areas[k] = { area_id: k, name, aliases: [] };
  for (const [area, platform, s] of THINGS) { states[s.entity_id] = s; entities[s.entity_id] = { entity_id: s.entity_id, area_id: area, platform }; }
  // what happened lately: [thing, state, minutes ago, by whom]
  const LOG = [["lock.front_door", "unlocked", 37, "me"], ["lock.front_door", "locked", 30], ["binary_sensor.kitchen_motion", "on", 4], ["cover.garage_door", "open", 150, "me"], ["cover.garage_door", "closed", 146, "me"], ["light.kitchen_ceiling", "on", 95, "me"], ["light.counter_lights", "on", 95, "me"],
    ["lock.front_door", "unlocked", 760], ["lock.front_door", "locked", 755], ["cover.garage_door", "open", 752, "me"], ["cover.garage_door", "closed", 748, "me"]];
  // camera recordings, as Best Nest Camera names them: [minutes ago, camera, what was seen, where, seconds, what the AI wrote]
  const SEEN = [[31, "doorbell", "ring,person", "Porch", 24, "A courier leaves a parcel at the door"], [148, "driveway", "person", "Drive", 31, "A grey car backs out of the garage"], [322, "front_yard", "person", "Walkway", 18, "Someone walks a dog past the gate"], [1502, "doorbell", "person", "Porch", 12, ""]];
  const file = ([ago, cam, kinds, zone, len]) => `${stamp(now - ago * MIN)}.${cam}.${kinds}.${zone}.4.${len}.m1`;
  const svg = (s) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">${s}</svg>`)}`, who = (x, y, c, k = 1) => `<circle cx="${x}" cy="${y}" r="${5 * k}" fill="#e7c3a0"/><rect x="${x - 5 * k}" y="${y + 6 * k}" width="${10 * k}" height="${22 * k}" rx="${4 * k}" fill="${c}"/>`;
  const PICS = {
    doorbell: svg(`<rect width="160" height="100" fill="#d9d3c7"/><rect y="80" width="160" height="20" fill="#8d8478"/><rect x="10" y="8" width="46" height="72" rx="2" fill="#566979"/><circle cx="49" cy="46" r="2.5" fill="#d8ad48"/>${who(110, 28, "#c0563b", 2.1)}<rect x="128" y="64" width="26" height="20" rx="2" fill="#b98a55"/><path d="M128 73h26M141 64v20" stroke="#8e6537" stroke-width="2"/>`),
    driveway: svg(`<rect width="160" height="100" fill="#9db8d6"/><rect y="48" width="160" height="52" fill="#6f7378"/><rect y="40" width="160" height="10" fill="#5d8a55"/><rect x="50" y="46" width="64" height="20" rx="8" fill="#9aa1ab"/><rect x="40" y="60" width="84" height="20" rx="7" fill="#aeb5bf"/><rect x="58" y="49" width="48" height="11" rx="4" fill="#2c3440"/><circle cx="58" cy="80" r="7" fill="#23262b"/><circle cx="106" cy="80" r="7" fill="#23262b"/>`),
    front_yard: svg(`<rect width="160" height="100" fill="#f0b98a"/><rect y="52" width="160" height="48" fill="#5d8a55"/><path d="M0 86 L160 70 L160 100 L0 100Z" fill="#b7b0a4"/><rect x="0" y="44" width="160" height="6" fill="#e9e4da"/>${who(88, 50, "#2f4a66", 1.3)}<ellipse cx="112" cy="83" rx="9" ry="5" fill="#6b4a2f"/><circle cx="122" cy="79" r="4" fill="#6b4a2f"/>`),
  };
  const base = demo.hass();
  demo.el.hass = { ...base, states, entities, areas, user: { id: "me", is_admin: true },
    devices: { bridge: { id: "bridge", name: "Hue bridge", manufacturer: "Signify", model: "BSB002", area_id: "hall" }, robot: { id: "robot", name: "Robot vacuum", manufacturer: "Roborock", model: "S8", area_id: "hall" } },
    panels: { ...base.panels, energy: { url_path: "energy", component_name: "energy", title: "Energy", icon: "mdi:flash" } },
    services: { light: { turn_on: { name: "Turn on" }, turn_off: { name: "Turn off" } }, backup: { create: { name: "Create backup" } } },
    formatEntityState: (s) => ({ motion: { on: "Detected", off: "Clear" } })[s.attributes.device_class]?.[s.state] || (s.attributes.unit_of_measurement ? `${s.state} ${s.attributes.unit_of_measurement}` : s.state.replace(/^./, (c) => c.toUpperCase())),
    callWS: async (m) => { switch (m.type) {
      case "config_entries/get": return [{ domain: "hue", title: "Hue bridge", state: "loaded" }, { domain: "roborock", title: "Robot vacuum", state: "loaded" }, { domain: "zha", title: "Zigbee", state: "loaded" }];
      case "lovelace/config": return { views: [{ title: "Home", path: "home" }, { title: "Upstairs", path: "up" }, { title: "Energy", path: "energy" }] };
      case "trace/list": return m.domain === "automation" ? [{ run_id: "r1", item_id: "a1", domain: "automation", trigger: "state of binary_sensor.hall_motion", state: "stopped", script_execution: "finished", timestamp: { start: new Date(now - 11 * MIN).toISOString() } }] : [];
      case "logbook/get_events": return LOG.filter(([e]) => m.entity_ids.includes(e)).map(([entity_id, state, ago, context_user_id]) => ({ entity_id, state, when: (now - ago * MIN) / 1e3, context_user_id })).filter((e) => e.when * 1e3 >= Date.parse(m.start_time) && (!m.end_time || e.when * 1e3 <= Date.parse(m.end_time))).sort((a, b) => a.when - b.when);
      case "media_source/browse_media": return { children: m.media_content_id.endsWith("bestnest") ? [...new Set(SEEN.map((s) => day(now - s[0] * MIN)))].map((title) => ({ title })) : SEEN.filter((s) => m.media_content_id.endsWith(day(now - s[0] * MIN))).map((s) => ({ title: `${file(s)}.jpg` })) };
      case "best_nest/captions": return { captions: Object.fromEntries(SEEN.filter((s) => s[5]).map((s) => [`${day(now - s[0] * MIN)}/${file(s)}`, s[5]])) };
      case "auth/sign_path": return { path: PICS[Object.keys(PICS).find((c) => m.path.includes(`.${c}.`))] || PICS.front_yard };
    } return null; } };
}"""

# name, the demo's page, what is typed, then what is pressed (a pretend home: nothing real is switched)
SCREENS = [("room", "", "kitchen", None), ("question", "", "what is on", None), ("door", "", "front door", None),
           ("today", "light", "today", None), ("integration", "light", "hue", None), ("garage", "light", "garage door", "Open")]


def screens(b, out, size=(402, 760)):
    made = {}
    for name, query, text, press in SCREENS:
        ctx = b.new_context(viewport={"width": size[0], "height": size[1]}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = ctx.new_page()
        pg.clock.install(time=NOW)
        pg.goto(URL + query)
        pg.wait_for_function("window.demo")
        pg.evaluate(HOME)
        pg.locator(".bar").click()
        pg.locator("global-search-panel input[type=text]").fill(text)
        pg.wait_for_timeout(1500)
        if press:
            pg.locator("global-search-panel .go", has_text=press).first.click()
            pg.wait_for_timeout(400)
        made[name] = pg.screenshot(path=str(out / f"{name}.png") if out else None)
        ctx.close()
    return made


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    server = subprocess.Popen(["node", "demo/serve.mjs"], cwd=HERE.parent, stdout=subprocess.PIPE)
    server.stdout.readline()
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            made = screens(b, out)
            if not out:
                compose(b, made)
            b.close()
    finally:
        server.kill()


CSS = """*{margin:0;box-sizing:border-box}body{width:1280px;font-family:-apple-system,'SF Pro Display',Inter,sans-serif}
.hero{position:relative;width:1280px;height:880px;overflow:hidden;color:#f3ead2;background:radial-gradient(1000px 640px at 50% 46%,#1b1d2b 0,#0b0b10 62%,#050506 100%)}
h1{font-family:Didot,'Bodoni 72',serif;font-weight:400;font-size:62px;letter-spacing:1px;text-align:center;padding-top:44px;background:linear-gradient(#f9ebb8,#d8ad48 55%,#a8781f);-webkit-background-clip:text;color:transparent;line-height:1.2}
.row{display:flex;justify-content:center;gap:44px;margin-top:38px}.row figure{width:356px}.row img{display:block;width:356px;border-radius:34px;box-shadow:0 0 0 1px #ffffff24,0 24px 60px #000a}
figcaption{text-align:center;color:#cfc6ad;font-size:21px;letter-spacing:.2px;margin-top:20px}
.more{width:1280px;display:flex;justify-content:center;gap:44px;padding:8px 0 16px}.more figure{width:356px}.more img{display:block;width:356px;border-radius:34px;box-shadow:0 0 0 1px #8b8f9866}.more figcaption{color:#8b8f98}"""


def compose(b, made):
    tag = lambda name: f'<img src="data:image/png;base64,{base64.b64encode(made[name]).decode()}">'
    pg = b.new_page(viewport={"width": 1280, "height": 880}, device_scale_factor=1.5)
    pg.set_content(f"""<style>{CSS}</style><div class="hero"><h1>Find anything in your home.</h1><div class="row">
      <figure>{tag("room")}<figcaption>A room</figcaption></figure><figure>{tag("question")}<figcaption>A question</figcaption></figure><figure>{tag("door")}<figcaption>A door, and who used it</figcaption></figure></div></div>
      <div class="more"><figure>{tag("today")}<figcaption>What happened today</figcaption></figure><figure>{tag("integration")}<figcaption>An integration, its devices and lights</figcaption></figure><figure>{tag("garage")}<figcaption>A way into the house asks first</figcaption></figure></div>""")
    pg.locator(".hero").screenshot(path=str(HERE / "hero.png"))
    pg.locator(".more").screenshot(path=str(HERE / "more.png"), omit_background=True)
    pg.close()
    print("made", HERE / "hero.png", HERE / "more.png")


if __name__ == "__main__":
    main()
