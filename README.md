<p align="center"><img src="docs/brand/logo@2x.png" alt="Global Search" width="470"></p>

<h3 align="center">One search bar for your Home Assistant dashboard.</h3>

<p align="center">
  <a href="https://github.com/papptronix/ha-global-search/releases/latest"><img src="https://img.shields.io/github/v/release/papptronix/ha-global-search?color=c8922a&label=release" alt="Release"></a>
  <a href="https://github.com/papptronix/ha-global-search/releases"><img src="https://img.shields.io/github/downloads/papptronix/ha-global-search/total?color=c8922a" alt="Downloads"></a>
  <a href="https://www.home-assistant.io/"><img src="https://img.shields.io/badge/Home%20Assistant-2026.2%2B-41BDF5?logo=homeassistant&logoColor=white" alt="Home Assistant 2026.2 or later"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/papptronix/ha-global-search?color=c8922a" alt="MIT license"></a>
</p>
<p align="center">
  <a href="https://github.com/papptronix/ha-global-search/actions/workflows/tests.yml"><img src="https://github.com/papptronix/ha-global-search/actions/workflows/tests.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/papptronix/ha-global-search/actions/workflows/hacs.yml"><img src="https://github.com/papptronix/ha-global-search/actions/workflows/hacs.yml/badge.svg" alt="HACS validation"></a>
  <a href="https://github.com/papptronix/ha-global-search/actions/workflows/codeql.yml"><img src="https://github.com/papptronix/ha-global-search/actions/workflows/codeql.yml/badge.svg" alt="CodeQL security scan"></a>
</p>

<p align="center"><img src="docs/hero.png" alt="Find anything in your home. Three phone screens: the search “kitchen” shows the room with its lights and a dimmer, “what is on” lists the lights that are on, “front door” shows the lock and who used it" width="880"></p>

Type a few letters and the thing is there, ready to use: a light with its switch and dimmer, a room with everything
in it, a door with who used it last.

- 💡 **Use it in place:** lights, switches, scenes, scripts, locks, covers and players work right in the list
- 🛋️ **Rooms:** a room's lights as one, each light, then the rest of the room
- ❓ **Questions:** `what is on`, `doors open`, `anything unlocked`, `offline`
- 🕘 **What happened:** `front door last night`, `garage yesterday`, and who did it
- ⚙️ **Everything else:** automations and, for administrators, integrations, devices, settings pages and runs
- 🔒 **Careful:** unlocking, a garage door or a valve asks before it does anything

One card, nothing else to install. It runs in your browser and talks only to your Home Assistant.

<p align="center"><img src="docs/more.png" alt="Three more screens: “today” shows a camera recording (these come from Best Nest Camera), other recordings and who used the front door; “hue” shows the integration, its device and its lights; “garage door” asks “Open?” before it opens" width="880"></p>

<p align="center"><sub>The camera recordings in “What happened today” come from <a href="https://github.com/papptronix/ha-best-nest-camera">Best Nest Camera</a>. Everything else is Global Search alone.</sub></p>

## Install

[![Open Global Search in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=papptronix&repository=ha-global-search&category=plugin)

1. Press the button and download **Global Search**. Or in HACS (Settings → Marketplace in Home Assistant 2026.11 and
   later), open **Custom repositories** and add `papptronix/ha-global-search` as a **Dashboard**.
2. Reload the page, then add the **Global Search** card to a dashboard.

It is at its best in a view's footer, where it stays at the bottom of the screen while you scroll: in a sections view
press **Add footer**, pick Global Search and turn on **Raised**.

## What to type

| Type | Get |
|---|---|
| `kit` | Anything with that in its name, as you type. A slip is forgiven: `kichen` |
| `kitchen` | The room: its lights as one, each light, then everything else in it |
| `lights` · `tv` · `locks` · `kitchen lights` | That kind of thing, what is on first |
| `what is on` · `doors open` · `unlocked` · `offline` | What is on, open, unlocked or offline right now, or a line saying that nothing is |
| `front door last night` · `garage yesterday` · `today` | What happened, and who did it |
| `hue` · `backup` · `template` | Integrations, devices, settings pages and tools, for administrators |

Tap a row to open it, or use its switch or button without leaving the search. With a keyboard: the arrows, Enter, and
Tab to finish a word.

<details>
<summary><b>Options</b></summary>
<br>

All but `pages` are in the card's editor.

| Option | What it does |
|---|---|
| `placeholder` | The text in the bar. Without it: Search your home |
| `float` | `true` raises the bar with a shadow, for a view's footer |
| `shift` | Moves the bar up or down by a CSS length, such as `-8px` |
| `only` | Search only these: `controls`, `scenes` (with scripts, automations and buttons), `rooms`, `sensors`, `camera_events`, `activity`, `runs`, `pages`, `integrations`, `devices`, `actions` |
| `exclude` | Entities to leave out. `*` stands for anything: `sensor.*_battery` |
| `confirm` | Entities that ask first, besides the ones that always do: `script.party*` |
| `may_be_offline` | Labels, or entities with `*`, that are never listed as offline |
| `pages` | A page that opens for a thing instead of its details: `media_player.tv: /dashboard-home/tv` |

```yaml
type: custom:global-search-card
float: true
exclude:
  - sensor.*_battery
confirm:
  - switch.relay_1
may_be_offline:
  - Seasonal
pages:
  media_player.tv: /dashboard-home/tv
```

</details>

<details>
<summary><b>Good to know</b></summary>
<br>

- **What asks first:** unlocking, garage doors, gates, valves, covers that don't say what kind they are, starting a
  vacuum, running an automation by hand, buttons that restart, reset or delete, and scripts that restart or delete.
  So does a switch, button, script or scene whose name says it opens or unlocks something, turns an alarm off or
  shuts off the water or gas; a switch or button named after a lock, a gate or a garage door, or called just
  "Alarm", "Gas" or "Water"; a scene or a group with such a thing in it; and every switch and button of a lock's or
  a garage door's own device. The words are English and, as far as a list can go, German, French, Dutch, Italian,
  Spanish, Portuguese, Polish and the Nordic languages. A light at the gate and a setting such as "Garage door
  notifications" switch right away. A relay that is only called "Relay 1" cannot be told apart: put it under
  `confirm`.
- **A room's lights** are the light group named after the room if there is one (a Hue room, for example).
  Otherwise they are all of the room's lights together.
- **Words** like `lights`, `on` and `yesterday` are English. Names are found in any language, and the search is
  mirrored where Home Assistant reads right to left.
- **Who did it** is what Home Assistant's own activity says.
- **Camera recordings** come from [Best Nest Camera](https://github.com/papptronix/ha-best-nest-camera). Without it
  that part is left out.
- **Administrators** also find integrations, devices, settings pages, actions and runs. Everyone else finds what
  they can use.
- **A page of its own:** a dashboard page without a tab (a subview) with the same name as a thing opens instead of
  that thing's details. `pages` does the same for any other page.
- **What you use most comes first.** That is kept in the browser, so each phone and computer learns by itself.
- **Browsers:** it looks as pictured in Safari and iOS 16.2, Chrome 111 and Firefox 113, or newer. Older ones get
  plainer colours.
- Without HACS: copy `dist/ha-global-search.js` to `/config/www/` and add `/local/ha-global-search.js` as a JavaScript
  module resource.

</details>

<details>
<summary><b>Development</b></summary>
<br>

`npm ci`, then `npm test` for the search itself, `npm run demo` for the card on a made-up home, and
`npm run build && pytest test_browser` for the browser tests (`pip install pytest playwright`, then
`playwright install chromium webkit`). Commit `dist` with your change.

</details>

## Help

[Open an issue](https://github.com/papptronix/ha-global-search/issues). A picture of a search shows the names in your
home, so only attach one if you're comfortable with everyone seeing it.

Found a security problem? See [SECURITY.md](SECURITY.md).

MIT License. Icons are [Material Design Icons](https://pictogrammers.com).
