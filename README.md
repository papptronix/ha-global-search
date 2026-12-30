<img src="docs/banner.png" alt="Global Search" width="100%">

[![Release](https://img.shields.io/github/v/release/papptronix/ha-global-search?color=c8922a&label=release)](https://github.com/papptronix/ha-global-search/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/papptronix/ha-global-search/total?color=c8922a)](https://github.com/papptronix/ha-global-search/releases)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2026.2%2B-41BDF5?logo=homeassistant&logoColor=white)](https://www.home-assistant.io/)
[![HACS default list](https://img.shields.io/github/pulls/detail/state/hacs/default/17093?label=HACS%20default%20list&logo=homeassistantcommunitystore&logoColor=white)](https://github.com/hacs/default/pull/17093)
[![License: MIT](https://img.shields.io/github/license/papptronix/ha-global-search?color=c8922a)](LICENSE)

[![Tests](https://github.com/papptronix/ha-global-search/actions/workflows/tests.yml/badge.svg)](https://github.com/papptronix/ha-global-search/actions/workflows/tests.yml)
[![HACS validation](https://github.com/papptronix/ha-global-search/actions/workflows/hacs.yml/badge.svg)](https://github.com/papptronix/ha-global-search/actions/workflows/hacs.yml)
[![CodeQL](https://github.com/papptronix/ha-global-search/actions/workflows/codeql.yml/badge.svg)](https://github.com/papptronix/ha-global-search/actions/workflows/codeql.yml)

**One search bar for your whole home.** Type a few letters and the thing is there, ready to use, like Spotlight for Home
Assistant.

<p align="center"><img src="docs/hero.gif" alt="Global Search in use: “kitchen” is typed letter by letter and the room appears with its lights, which are switched off right there; then “what is on” lists what is on, and “front door today” shows who used the door and when" width="800"></p>

## Why Global Search

- 💡 **Use it right there.** Lights, switches, scenes, scripts, locks, covers and players work in the list. No page to open first.
- 🛋️ **Whole rooms.** Type `kitchen` for its lights as one, each light, then everything else in the room.
- ❓ **Ask it.** `what is on`, `doors open`, `anything unlocked`, `offline`.
- 🕘 **What happened, and who did it.** `front door last night`, `today`. Real events in plain words: "Front door unlocked, then locked", "Alex came home", "TV was on for 2 h".
- 🎬 **Camera events too.** Recordings show up beside everything else, with [Best Nest Camera](https://github.com/papptronix/ha-best-nest-camera).
- ⚙️ **The rest of Home Assistant.** Automations and dashboard pages, and for administrators integrations, devices, settings and runs.
- ⌨️ **Forgives a slip.** `kichen` finds the kitchen, and what you use most comes first.
- ⏳ **Shows what's still coming.** Results appear at once. While history or recordings load, a small wheel turns in the search field and grey rows hold their place.
- 🛑 **Careful.** Unlocking, a garage door or a valve asks before it does anything.
- ⚡ **Nothing to set up.** One card. It already knows your home.
- 🔒 **Private.** It runs in your browser and talks only to your Home Assistant. AI search of camera pictures is off until you turn it on.

<p align="center"><img src="docs/screens.png" alt="Global Search on three phones: “what is on” lists the lights that are on, “kitchen” shows the room with its lights and a dimmer, and “front door” shows the lock and who used it" width="800"></p>

<p align="center"><img src="docs/more.png" alt="Three more screens: “today” shows a camera recording (these come from Best Nest Camera), other recordings and who used the front door; “hue” shows the integration, its device and its lights; “garage door” asks “Open?” before it opens" width="800"></p>

<p align="center"><sub>The camera recordings in “What happened today” come from <a href="https://github.com/papptronix/ha-best-nest-camera">Best Nest Camera</a>. Everything else is Global Search alone.</sub></p>

## How it works

The card reads what you type as a room, a kind of thing ("lights"), a state ("on", "open", "offline"), a time ("last
night") or a name, and shows the likeliest answer first. Names, rooms and states are already in your browser, so they
appear as you type. History, runs and recordings are asked from your Home Assistant when they fit what you typed.

## Install (about 2 minutes)

1. **Get it.** [![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=papptronix&repository=ha-global-search&category=plugin)
   then **Download**. By hand: open HACS (Settings → Marketplace in Home Assistant 2026.11 and later), ⋮ → **Custom
   repositories**, add `papptronix/ha-global-search` as a **Dashboard**, then find **Global Search** in the list.
2. **Reload the page**, so your browser loads the card.
3. **Add the card.** Edit a dashboard → **Add card** → **Global Search**.
4. **Better: in the footer.** There it stays at the bottom of the screen while you scroll. In a sections view press **Add
   footer**, pick Global Search and turn on **Raised**. On a folded phone whose clock is at the side
   (iPhone Duo) it is a round button in the free strip under the clock, and the page gets the bar's place.

---

## Using it

| Type | Get |
|---|---|
| `kit` | Anything with that in its name, as you type. A slip is forgiven: `kichen` |
| `kitchen` | The room: its lights as one, each light, then everything else in it |
| `lights` · `tv` · `locks` · `kitchen lights` | That kind of thing, what is on first |
| `what is on` · `doors open` · `unlocked` · `offline` | What is on, open, unlocked or offline right now, or a line saying that nothing is |
| `front door last night` · `garage yesterday` · `today` | What happened, and who did it |
| `last package seen` · `last person` | The newest camera recording of it |
| `hue` · `backup` · `template` | Integrations, devices, settings pages and tools, for administrators |

Tap a row to open it, or use its switch or button without leaving the search. With a keyboard: the arrows, Enter, and
Tab to finish a word.

## Options

None are needed. All but `pages` are in the card's editor.

| Option | What it does |
|---|---|
| `placeholder` | The text in the bar. Without it: Search your home |
| `float` | `true` raises the bar with a shadow, for a view's footer |
| `shift` | Moves the bar up or down by a CSS length, such as `-8px` |
| `ai_search` | `true` lets your AI look through the camera pictures. Off unless you turn it on, see [below](#ai-search-of-camera-pictures) |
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

## AI search of camera pictures

Off by default. It finds what no description says, such as `red car` or `someone with an umbrella`.

1. Install [Best Nest Camera](https://github.com/papptronix/ha-best-nest-camera) and choose an AI in its settings.
2. In this card's editor turn on **Search camera pictures with AI** (`ai_search: true`).

Then press **Search** on the keyboard (Enter on a computer): when nothing else is found, your AI looks through the pictures. When
there are other results, tap **Find “…” in camera pictures** at the end of the list. Typing alone never asks the AI, and
the same words again within five minutes are not asked twice. Your AI provider may charge for each search.

## Good to know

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
- **What counts as an event:** something that happened, not every state Home Assistant writes down. A state that is only
  repeated after a restart is left out, a beginning and its end are told as one ("was on for 2 h"), and an automation
  shows under Runs once, by the last time it really ran. In languages other than English you see the name and the state.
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

## Privacy

Everything happens in your browser, with your own Home Assistant. Nothing is sent anywhere else, unless you turn on
`ai_search`: then your words, the camera pictures and their descriptions go to the AI you chose in Best Nest Camera, when you
ask for it.

## Development

`npm ci`, then `npm test` for the search itself, `npm run demo` for the card on a made-up home, and
`npm run build && pytest test_browser` for the browser tests (`pip install pytest playwright pillow`, then
`playwright install chromium webkit`). Commit `dist` with your change.

## Help

[Open an issue](https://github.com/papptronix/ha-global-search/issues). A picture of a search shows the names in your
home, so only attach one if you're comfortable with everyone seeing it. Found a security problem? See
[SECURITY.md](SECURITY.md).

## Credits

Icons are [Material Design Icons](https://pictogrammers.com).

## Licence

MIT
