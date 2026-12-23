"""Writes demo/icons.js: stand-ins for Home Assistant's <ha-icon> and <ha-state-icon> on the demo page, with the few
Material Design Icons the demo needs. Usage: python make_demo_icons.py <path to @mdi/js mdi.js> <out file>"""
import re
import sys

NAMES = """tab script-text robot puzzle page-next-outline page-layout-body package-variant-closed lightbulb-group image-search
gesture-tap-button floor-plan dots-grid devices cctv shape tools palette sofa view-dashboard microphone account update
backup-restore math-log wrench harddisk network memory information application code-braces code-tags bell chart-line
file-code lightbulb toggle-switch-variant toggle-switch-variant-off power-plug lock lock-open-variant garage garage-open
television cast speaker thermometer water-percent motion-sensor motion-sensor-off door-closed door-open video robot-vacuum
thermostat fan home cog water water-off bed countertop hanger eye help-circle play flash bell-ring blinds
blinds-open doorbell gas-cylinder gate gate-open home-export-outline home-import-outline lightbulb-on lightbulb-outline lock-alert
map-marker molecule-co music music-off robot-vacuum-alert shield-lock shield-off-outline smoke-detector-variant-alert television-off
water-alert window-closed window-open""".split()

src = open(sys.argv[1], encoding="utf-8").read()
found = dict(re.findall(r'export (?:var|const) (mdi[A-Za-z0-9]+)\s*=\s*"([^"]+)"', src))
camel = lambda n: "mdi" + "".join(p.capitalize() for p in n.split("-"))
missing = [n for n in NAMES if camel(n) not in found]
if missing:
    sys.exit(f"not in this version of the icons: {missing}")
rows = ",\n".join(f'  "{n}": "{found[camel(n)]}"' for n in sorted(set(NAMES)))
open(sys.argv[2], "w", encoding="utf-8").write(f"""// Stand-ins for Home Assistant's own icon elements, so the demo looks like the card does there.
// The paths are Material Design Icons (Apache-2.0), https://pictogrammers.com. Made by docs/make_demo_icons.py.
const PATH = {{
{rows},
}};
const DOMAIN = {{ light: "lightbulb", lock: "lock", scene: "palette", script: "script-text", automation: "robot", camera: "video", vacuum: "robot-vacuum", climate: "thermostat", fan: "fan", person: "account", media_player: "cast", switch: "toggle-switch-variant", sensor: "eye", binary_sensor: "eye", cover: "garage" }};
const CLASS = {{ temperature: "thermometer", humidity: "water-percent", tv: "television", speaker: "speaker", outlet: "power-plug", power: "flash" }};
// What Home Assistant would draw for a thing: by its own icon, then its kind and state.
function ofState(s) {{
  const [domain] = s.entity_id.split("."), a = s.attributes || {{}}, on = !["off", "closed", "locked", "unavailable", "unknown"].includes(s.state);
  if (a.icon) return a.icon.replace(/^mdi:/, "");
  if (domain === "lock") return s.state === "unlocked" ? "lock-open-variant" : "lock";
  if (domain === "cover") return on ? "garage-open" : "garage";
  if (domain === "switch" && !a.device_class) return on ? "toggle-switch-variant" : "toggle-switch-variant-off";
  if (domain === "binary_sensor") return {{ motion: on ? "motion-sensor" : "motion-sensor-off", door: on ? "door-open" : "door-closed", moisture: on ? "water" : "water-off" }}[a.device_class] || "eye";
  return CLASS[a.device_class] || DOMAIN[domain] || "help-circle";
}}
class Icon extends HTMLElement {{
  set icon(v) {{ this._icon = v; this._draw(); }}
  get icon() {{ return this._icon; }}
  set stateObj(v) {{ this._state = v; this._draw(); }}
  get stateObj() {{ return this._state; }}
  _draw() {{
    const name = this._icon ? String(this._icon).replace(/^mdi:/, "") : this._state ? ofState(this._state) : "";
    if (name === this._drawn) return;
    this._drawn = name;
    (this.shadowRoot || this.attachShadow({{ mode: "open" }})).innerHTML = `<style>:host{{display:inline-flex;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)}}svg{{width:100%;height:100%;fill:currentColor}}</style><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${{PATH[name] || PATH["help-circle"]}}"/></svg>`;
  }}
}}
for (const tag of ["ha-icon", "ha-state-icon"]) if (!customElements.get(tag)) customElements.define(tag, class extends Icon {{}});
""")
print(len(set(NAMES)), "icons ->", sys.argv[2])
