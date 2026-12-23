"""What the review before the first release found, each kept fixed."""
import json

from playwright.sync_api import expect

from test_find import ask, did, heads, put, row, under
from test_rules import note, top

DEEP = "document.querySelector('global-search-panel').shadowRoot"
PANEL = "document.querySelector('global-search-panel')"


def is_open(pg):
    return pg.evaluate(f"{DEEP}.querySelector('dialog').open")


def test_words_every_object_has_are_words_like_any_other(page):
    pg = page()
    for text in ("constructor", "__proto__", "toString", "hasOwnProperty kitchen", "valueOf on"):
        ask(pg, text, 400)
        assert is_open(pg), text
    pg.evaluate("demo.el.setConfig({ float: true, only: ['constructor'] === 0 ? [] : undefined })")
    ask(pg, "kitchen ceiling")
    assert top(pg) == "Kitchen Ceiling"


def test_a_time_phrase_after_a_room_asks_what_happened_not_for_the_room(page):
    pg = page()
    ask(pg, "kitchen")
    assert "Kitchen" in heads(pg), "the room typed alone: the rest of it under its name"
    ask(pg, "kitchen yesterday", 1200)
    assert "Kitchen" not in heads(pg)


def test_a_line_makes_no_claim_once_nothing_can_tell(page):
    pg = page()
    pg.evaluate("() => { const h = demo.hass(); h.entities['lock.front_door'].labels = ['seasonal']; demo.el.setConfig({ float: true, may_be_offline: ['seasonal'] }); }")
    ask(pg, "unlocked")
    assert note(pg) == "Nothing is unlocked."
    pg.evaluate("demo.set('lock.front_door', 'unavailable')")
    pg.wait_for_timeout(150)
    said = note(pg)
    assert said == "" or said == "Cannot tell: 1 does not answer.", said
    assert "undefined" not in pg.locator(".rows").inner_text() and "  " not in (said or "")


def test_in_a_room_its_lights_come_first_its_own_light_then_what_is_on(page):
    pg = page()
    put(pg, [["light.kitchen", "on", "Kitchen", "kitchen", {"entity_id": ["light.kitchen_ceiling", "light.kitchen_lamp"]}], ["light.kitchen_accent", "on", "Kitchen Accent", "kitchen"], ["light.kitchen_bar", "off", "Kitchen Bar", "kitchen"]])
    ask(pg, "kitchen")
    pg.locator(".row.big .open").first.tap()
    pg.wait_for_timeout(500)
    assert pg.evaluate(f"!{DEEP}.querySelector('.room').hidden"), "inside the room"
    assert under(pg, "Lights") == ["Kitchen", "Kitchen Accent", "Kitchen Ceiling", "Kitchen Bar"], "the room's own light, then the ones that are on by name, then the rest by name"
    pg.locator(".h", has_text="Lights").get_by_role("button").tap()
    assert under(pg, "Lights") == ["Kitchen", "Kitchen Accent", "Kitchen Ceiling", "Kitchen Bar", "Kitchen Lamp", "Broken light"], "one that does not answer comes last"


def test_a_reading_that_ticks_does_not_redo_the_line_but_a_door_does(page):
    pg = page()
    ask(pg, "unlocked")
    assert note(pg) == "Nothing is unlocked."
    pg.evaluate(f"() => {{ const p = {PANEL}, real = p._fresh; window.fresh = 0; p._fresh = function () {{ window.fresh++; return real.call(this); }}; }}")
    for value in ("22", "23", "24"):
        pg.evaluate("(v) => demo.set('sensor.kitchen_temperature', v)", value)
    pg.wait_for_timeout(100)
    assert pg.evaluate("window.fresh") == 0, "a thermometer ticks all day"
    pg.evaluate("demo.set('lock.front_door', 'unlocked')")
    pg.wait_for_timeout(100)
    assert pg.evaluate("window.fresh") == 1 and note(pg) == "Front door is unlocked now."
    pg.evaluate("demo.set('sensor.kitchen_temperature', 'unavailable')")
    pg.wait_for_timeout(100)
    assert pg.evaluate("window.fresh") == 2, "a sensor that goes away is a change of what can be told"


def test_the_same_answer_from_the_server_changes_nothing(page):
    pg = page()
    ask(pg, "kitchen ceiling")
    pg.wait_for_timeout(300)
    assert pg.evaluate(f"() => {{ const p = {PANEL}; window.was = p._search; p._told({{ entries: JSON.parse(JSON.stringify(p._more.entries)), views: JSON.parse(JSON.stringify(p._more.views)), labels: p._more.labels }}); return p._search === window.was; }}"), "the index is not made again for the same answer"
    assert pg.evaluate(f"() => {{ const p = {PANEL}; p._told({{ entries: p._more.entries, views: [...p._more.views, {{ title: 'Attic', path: 'attic' }}], labels: p._more.labels }}); return p._search !== window.was; }}"), "but it is for a new page"
    ask(pg, "attic")
    assert top(pg) == "Attic"


def test_confirm_on_one_light_holds_for_the_rooms_lights_as_a_whole(page):
    pg = page()
    pg.evaluate("demo.el.setConfig({ float: true, confirm: ['light.kitchen_lamp'] })")
    ask(pg, "kitchen lights")
    big = pg.locator(".row.big")
    assert big.locator(".t").inner_text() == "Kitchen lights"
    assert big.locator("input[type=range]").count() == 0, "no slider on what asks first"
    big.locator(".tg").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [] and "Tap again" in big.inner_text()
    pg.wait_for_timeout(500)
    big.locator(".tg").tap(); pg.wait_for_timeout(250)
    assert [c[:2] for c in did(pg)] == [["light", "turn_off"]]
    # the room's card too
    ask(pg, "kitche"); ask(pg, "kitchen")
    card = pg.locator(".g.top")
    assert card.locator("input[type=range]").count() == 0
    before = len(did(pg))
    card.get_by_role("switch").first.tap(); pg.wait_for_timeout(250)
    assert len(did(pg)) == before, "the first tap asks"


def test_after_show_less_the_picked_row_is_the_one_enter_opens(page):
    pg = page(phone=False)
    put(pg, [[f"light.den_{i}", "off", f"Den light {i}", "living_room"] for i in range(1, 7)] + [[f"switch.den_{i}", "off", f"Den plug {i}", "living_room"] for i in range(1, 8)])
    ask(pg, "den")
    a, b = pg.locator(".h", has_text="Lights").get_by_role("button"), pg.locator(".h", has_text="Controls").get_by_role("button")
    a.click(); pg.wait_for_timeout(450)
    b.click(); pg.wait_for_timeout(450)
    assert len(under(pg, "Lights")) == 5 and len(under(pg, "Controls")) == 7, "both sections are open (the first light is the top hit)"
    pg.locator("global-search-panel input[type=text]").focus()
    wanted = "Den plug 6"
    for _ in range(40):
        if pg.locator(".row.sel .t").inner_text() == wanted:
            break
        pg.keyboard.press("ArrowDown")
    assert pg.locator(".row.sel .t").inner_text() == wanted
    a.click(); pg.wait_for_timeout(450)  # Show Less: the rows above it go
    assert len(under(pg, "Lights")) < 5 and pg.locator(".row.sel").count() == 1 and pg.locator(".row.sel .t").inner_text() == wanted
    pg.locator("global-search-panel input[type=text]").focus()
    pg.keyboard.press("Enter"); pg.wait_for_timeout(250)
    assert did(pg) == [["switch", "turn_on", {"entity_id": "switch.den_6"}]] or pg.evaluate("demo.more") == "switch.den_6"
    # and when the picked row itself goes, the first one is picked: never none, never one that is not there
    ask(pg, "de"); ask(pg, "den")
    a = pg.locator(".h", has_text="Lights").get_by_role("button")
    a.click(); pg.wait_for_timeout(450)
    pg.locator("global-search-panel input[type=text]").focus()
    for _ in range(40):
        if pg.locator(".row.sel .t").inner_text() == "Den light 6":
            break
        pg.keyboard.press("ArrowDown")
    a.click(); pg.wait_for_timeout(450)
    assert pg.locator(".row.sel").count() == 1 and pg.evaluate(f"{PANEL}._shown[{PANEL}._sel].n.classList.contains('sel')")


def test_the_enter_that_ends_a_word_being_composed_opens_nothing(page):
    pg = page(phone=False)
    ask(pg, "kitchen ceiling")
    pg.evaluate(f"{DEEP}.querySelector('input[type=text]').dispatchEvent(new KeyboardEvent('keydown', {{ key: 'Enter', keyCode: 229, bubbles: true, cancelable: true }}))")
    pg.wait_for_timeout(200)
    assert is_open(pg) and did(pg) == [] and pg.evaluate("demo.more ?? null") is None
    pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
    assert len(did(pg)) == 1 or pg.evaluate("demo.more") == "light.kitchen_ceiling", "a plain Enter still does"


def test_without_recordings_camera_words_are_names(page):
    pg = page()
    pg.evaluate("() => { const h = demo.hass(); h.config = { ...h.config, components: [] }; demo.el.hass = h; }")
    put(pg, [["person.sam", "home", "Sam"], ["switch.person_lamp", "off", "Person lamp"]])
    before = pg.evaluate("demo.calls.length")
    ask(pg, "person", 1000)
    asked = [c[0] for c in pg.evaluate("demo.calls")[before:] if len(c) == 1]
    assert "media_source/browse_media" not in asked and "best_nest/search" not in asked
    assert "Camera events" not in heads(pg) and top(pg) in ("Sam", "Person lamp")
    ask(pg, "front yard yesterday", 1000)
    assert "Camera events" not in heads(pg)


def test_a_wrong_name_under_only_says_which_names_there_are(page):
    pg = page()
    said = pg.evaluate("(() => { try { demo.el.setConfig({ only: ['light'] }); return ''; } catch (e) { return e.message; } })()")
    assert "light" in said and "controls" in said and "camera_events" in said
    assert pg.evaluate("(() => { try { demo.el.setConfig({ only: ['controls', 'rooms'] }); return ''; } catch (e) { return e.message; } })()") == ""
    assert pg.evaluate("(() => { try { demo.el.setConfig({ only: 'scenes' }); return ''; } catch (e) { return e.message; } })()") == "", "one name alone is fine too"


STRIP = """() => {
  // A browser that cannot mix colours drops every declaration that tries to, and takes the rules kept for it.
  // (A shorthand with var() in it keeps its text only under its own name, so those are looked at too.)
  let dropped = 0, taken = 0, left = 0;
  const SHORT = ['background', 'border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'border-color', 'outline', 'box-shadow', 'color', 'fill', 'stroke'];
  const walk = (rules) => { for (const r of rules) {
    if (r.style) { for (const p of [...new Set([...r.style, ...SHORT])]) if (r.style.getPropertyValue(p).includes('color-mix(')) { r.style.removeProperty(p); dropped++; } if (r.cssText.includes('color-mix(')) left++; }
    if (r.cssRules && !(r instanceof CSSSupportsRule)) walk(r.cssRules); } };
  for (const root of [document.querySelector('global-search-card').shadowRoot, document.querySelector('global-search-panel').shadowRoot]) for (const sheet of root.styleSheets) {
    walk(sheet.cssRules);
    for (const r of [...sheet.cssRules]) if (r instanceof CSSSupportsRule && r.conditionText.includes('color-mix')) { for (const inner of r.cssRules) { sheet.insertRule(inner.cssText, sheet.cssRules.length); taken++; } }
  }
  return [dropped, taken, left];
}"""


def test_a_browser_that_cannot_mix_colours_still_shows_plates_and_switches(page, tmp_path):
    pg = page()
    ask(pg, "kitchen")
    dropped, taken, left = pg.evaluate(STRIP)
    assert dropped > 15 and taken > 10 and left == 0
    ask(pg, "kitche"); ask(pg, "kitchen")  # new rows, drawn under the plain rules
    clear = ("rgba(0, 0, 0, 0)", "transparent")
    back = lambda q, root=DEEP: pg.evaluate(f"getComputedStyle({root}.querySelector('{q}')).backgroundColor")
    for q in (".box", ".close", ".tg", ".glass", ".row .ic"):
        assert back(q) not in clear, q
    assert back(".bar", "document.querySelector('global-search-card').shadowRoot") not in clear
    assert back(".tg[aria-checked=true]") == "rgb(52, 199, 89)" and back(".tg[aria-checked=false]") == "rgb(142, 142, 147)", "on and off can be told apart"
    assert pg.evaluate(f"getComputedStyle({DEEP}.querySelector('dialog')).getPropertyValue('--plate').trim()").startswith("rgba(")
    pg.screenshot(path=str(tmp_path / "plain.png"))


def test_high_contrast_gives_the_switch_and_the_picked_row_an_outline(page):
    pg = page(phone=False, forced_colors="active")
    ask(pg, "kitchen ceiling")
    assert pg.evaluate(f"getComputedStyle({DEEP}.querySelector('.tg')).outlineStyle") == "solid"
    pg.keyboard.press("ArrowDown"); pg.keyboard.press("ArrowUp")
    assert pg.evaluate(f"getComputedStyle({DEEP}.querySelector('.row.sel')).outlineStyle") == "solid"


def test_icons_that_come_late_replace_the_letters(page):
    pg = page("noicons")
    ask(pg, "kitchen ceiling")
    letters = pg.evaluate(f"{DEEP}.querySelectorAll('.row .ic > span').length")
    assert letters > 0 and pg.evaluate(f"{DEEP}.querySelectorAll('.row ha-state-icon, .row ha-icon').length") == 0
    pg.evaluate("() => { for (const tag of ['ha-icon', 'ha-state-icon']) customElements.define(tag, class extends HTMLElement {}); }")
    pg.wait_for_timeout(200)
    assert pg.evaluate(f"{DEEP}.querySelectorAll('.row .ic > span').length") == 0 and pg.evaluate(f"{DEEP}.querySelectorAll('.row ha-state-icon, .row ha-icon').length") >= letters


def test_the_button_that_hides_itself_hands_the_focus_on(page):
    pg = page(phone=False)
    put(pg, [[f"light.den_{i}", "off", f"Den light {i}", "living_room"] for i in range(1, 13)])
    ask(pg, "den light")
    head = pg.locator(".h", has_text="Lights")
    head.get_by_role("button").click(); pg.wait_for_timeout(450)
    low = pg.locator("button.next:not([hidden])")
    assert low.inner_text() == "Show Less"
    low.focus()
    pg.keyboard.press("Enter"); pg.wait_for_timeout(450)
    assert pg.evaluate(f"{DEEP}.activeElement?.textContent") == "Show More" and pg.evaluate(f"{DEEP}.activeElement.closest('.h').querySelector('h3').textContent") == "Lights"


def lately(pg):
    return pg.evaluate(f"{DEEP}.querySelector('.lately')?.textContent ?? null")


def test_nothing_new_is_said_only_of_a_full_answer(page):
    pg = page()
    ask(pg, "garage door", 1200)
    assert lately(pg) == "Nothing new in the last 7 days", "asked, answered in full, and nothing in it"
    ask(pg, "front door", 1200)
    assert lately(pg).startswith("Last: ")
    pg.locator(".close").tap()
    pg.evaluate("demo.el.setConfig({ float: true, only: ['controls'] })")
    ask(pg, "garage door", 1200)
    assert lately(pg).strip() == "", "the activity was not asked for: no word about it"
    pg.locator(".close").tap()
    pg.evaluate("() => { demo.el.setConfig({ float: true }); const h = demo.hass(), real = h.callWS; h.callWS = (m) => (m.type === 'logbook/get_events' ? new Promise(() => {}) : real(m)); demo.el.hass = h; }")
    ask(pg, "garage door", 4600)
    assert lately(pg).strip() == "", "the log never answered"


def test_what_may_be_offline_can_be_said_by_a_labels_name(page):
    pg = page()
    pg.evaluate("""() => { const h = demo.hass(); h.devices.d6 = { id: 'd6', name: 'Summer fan', area_id: 'bedroom', labels: ['x1'] }; demo.labels.push({ label_id: 'x1', name: 'Away in winter', icon: null, color: null }); demo.el.setConfig({ float: true, may_be_offline: ['away in winter'] }); }""")
    put(pg, [["fan.summer", "unavailable", "Summer fan", "bedroom", {}, {"device_id": "d6"}], ["fan.desk", "unavailable", "Desk fan", "bedroom"]])
    pg.locator(".bar").click(); pg.wait_for_timeout(300)  # the names come a moment after the first opening
    ask(pg, "offline", 900)
    assert under(pg, "Offline") == ["Desk fan"] and "Summer fan" not in pg.locator(".rows").inner_text()
    assert "config/label_registry/list" in [c[0] for c in pg.evaluate("demo.calls") if len(c) == 1]


def test_label_names_put_in_later_count_from_the_next_opening(page):
    pg = page()
    pg.evaluate("""() => { const h = demo.hass(); h.devices.d6 = { id: 'd6', name: 'Summer fan', area_id: 'bedroom', labels: ['x1'] }; demo.labels.push({ label_id: 'x1', name: 'Away in winter' }); }""")
    put(pg, [["fan.summer", "unavailable", "Summer fan", "bedroom", {}, {"device_id": "d6"}]])
    pg.locator(".bar").click(); pg.wait_for_timeout(300)
    ask(pg, "offline", 700)
    assert "Summer fan" in (under(pg, "Offline") or []) or top(pg) == "Summer fan", "nothing says it may be away yet"
    pg.evaluate("() => { demo.el.setConfig({ float: true, may_be_offline: ['Away in winter'] }); document.querySelector('global-search-panel').close(); }")
    pg.locator(".bar").click(); pg.wait_for_timeout(300)
    ask(pg, "offline", 700)
    assert "Summer fan" not in pg.locator(".rows").inner_text(), "asked for when the option first uses a label, not ten minutes later"


def test_the_names_of_labels_are_not_asked_for_when_no_label_is_used(page):
    pg = page()
    ask(pg, "kitchen", 600)
    assert "config/label_registry/list" not in [c[0] for c in pg.evaluate("demo.calls") if len(c) == 1]


def test_a_browser_without_dialogs_opens_and_closes_the_same_sheet(page):
    pg = page(init="delete HTMLDialogElement.prototype.showModal; delete HTMLDialogElement.prototype.close;")
    pg.locator(".bar").tap()
    pg.wait_for_timeout(300)
    assert is_open(pg) and pg.evaluate(f"getComputedStyle({DEEP}.querySelector('dialog')).display") == "block"
    assert pg.evaluate(f"{DEEP}.activeElement?.tagName") == "INPUT"
    pg.keyboard.type("hall ceiling"); pg.wait_for_timeout(500)
    row(pg, "Hall Ceiling").get_by_role("switch").tap(); pg.wait_for_timeout(200)
    assert did(pg) == [["light", "turn_on", {"entity_id": "light.hall_ceiling"}]]
    pg.locator(".close").tap(); pg.wait_for_timeout(200)
    assert not is_open(pg) and pg.evaluate(f"getComputedStyle({DEEP}.querySelector('dialog')).display") == "none"
    pg.locator(".bar").tap(); pg.wait_for_timeout(300)
    assert is_open(pg)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    assert not is_open(pg)


def test_the_card_says_its_version(page):
    pg = page()
    version = json.load(open("package.json"))["version"]
    assert pg.evaluate("customElements.get('global-search-card').version") == version
    assert pg.evaluate("window.customCards.find((c) => c.type === 'global-search-card').documentationURL").startswith("https://github.com/")


# ---- what the review of 0.2.0 found ----


def chip(pg):
    """The room the search is in: [its name on the chip, what the chip says to a screen reader], or None."""
    return pg.evaluate(f"(() => {{ const r = {DEEP}.querySelector('.room'); return r.hidden ? null : [r.querySelector('.rn').textContent, r.getAttribute('aria-label')]; }})()")


def test_only_activity_still_finds_what_happened_to_a_thing_by_its_name(page):
    pg = page()
    pg.evaluate("demo.el.setConfig({ float: true, only: ['activity'] })")
    ask(pg, "front door", 1300)
    assert heads(pg) == ["Activity"] and under(pg, "Activity") == ["Front door unlocked, then locked"] * 2, "the lock is not shown, its history is"
    assert "Nothing found" not in pg.locator(".rows").inner_text()
    pg.evaluate("demo.el.setConfig({ float: true, only: ['controls', 'activity'] })")
    put(pg, [["binary_sensor.side_gate", "off", "Side gate", "hall", {"device_class": "door"}]])
    pg.evaluate("() => { const ws = demo.hass().callWS; demo.hass().callWS = async (m) => (m.type === 'logbook/get_events' && m.entity_ids.includes('binary_sensor.side_gate') ? [{ entity_id: 'binary_sensor.side_gate', state: 'on', when: Date.now() / 1e3 - 300 }] : ws(m)); }")
    pg.keyboard.press("Escape"); pg.keyboard.press("Escape")
    ask(pg, "side gate", 1300)
    assert under(pg, "Activity") == ["Side gate opened"], "a door sensor is no control, and its history is still found"


def test_the_everything_tile_opens_the_room_under_the_rooms_own_name(page):
    pg = page()
    ask(pg, "living room")
    pg.locator(".quick .tile", has_text="Everything").tap()
    expect(pg.locator(".room .rn")).to_have_text("Living room", timeout=4000)
    assert chip(pg) == ["Living room", "Leave Living room"]
    ask(pg, "zzz", 500)
    assert pg.locator(".rows .none").inner_text() == "Nothing found for “zzz” in Living room"


def test_a_room_that_only_leaves_empty_is_shown_whole_and_an_empty_room_says_so(page):
    pg = page()
    pg.evaluate("() => { demo.hass().areas.attic = { area_id: 'attic', name: 'Attic', aliases: [] }; demo.el.setConfig({ float: true, only: ['rooms'] }); }")
    ask(pg, "kitchen")
    assert top(pg) == "Kitchen"
    pg.locator(".row.big .go").tap()
    pg.wait_for_timeout(700)
    assert chip(pg) == ["Kitchen", "Leave Kitchen"] and "Lights" in heads(pg) and "Kitchen Ceiling" in under(pg, "Lights"), "the room was asked for: it is what is in it"
    ask(pg, "coffee", 600)
    assert top(pg) == "Coffee machine", "and it can be searched"
    pg.locator(".room").tap(); pg.wait_for_timeout(300)
    ask(pg, "coffee", 600)
    assert top(pg) is None, "outside a room, only rooms are found"
    ask(pg, "attic")
    pg.locator(".row.big .open").tap()
    pg.wait_for_timeout(900)
    assert chip(pg) == ["Attic", "Leave Attic"] and pg.locator(".rows .none").inner_text() == "Nothing in Attic yet"


def test_a_rooms_lights_under_only_controls_still_lead_into_the_room(page):
    pg = page()
    pg.evaluate("demo.el.setConfig({ float: true, only: ['controls'] })")
    ask(pg, "kitchen lights")
    assert top(pg) == "Kitchen lights"
    pages = pg.evaluate("history.length")
    pg.locator(".row.big .open").tap()
    pg.wait_for_timeout(600)
    assert is_open(pg) and chip(pg) == ["Kitchen", "Leave Kitchen"] and pg.evaluate("history.length") == pages and pg.evaluate("demo.went") is None


def test_a_group_asks_when_a_light_in_it_is_one_that_asks_first(page):
    pg = page()
    put(pg, [["light.kitchen", "on", "Kitchen", "kitchen", {"entity_id": ["light.kitchen_ceiling", "light.kitchen_lamp"], "supported_color_modes": ["brightness"], "brightness": 140}],
             ["switch.gate_relay", "off", "Gate relay", None], ["switch.outside", "off", "Outside", None, {"entity_id": ["switch.gate_relay", "switch.coffee"]}]])
    pg.evaluate("demo.el.setConfig({ float: true, confirm: ['light.kitchen_lamp'] })")
    ask(pg, "kitchen")
    card = pg.locator(".g.top")
    assert card.locator(".row .t").all_inner_texts() == ["Kitchen", "Lights"] and card.locator("input[type=range]").count() == 0, "the room's own group: no slider on what asks first"
    card.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [] and "Tap again" in card.inner_text()
    pg.wait_for_timeout(500)
    card.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [["light", "turn_off", {"entity_id": "light.kitchen"}]]
    ask(pg, "outside")
    r = row(pg, "Outside")
    r.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert len(did(pg)) == 1 and "Tap again" in r.inner_text(), "a switch group with a gate's relay in it"


def test_a_scene_that_sets_an_alarm_or_a_gates_relay_asks(page):
    pg = page()
    put(pg, [["alarm_control_panel.home", "armed_away", "Alarm", None], ["switch.gate_relay", "off", "Gate relay", None], ["scene.welcome", "unknown", "Welcome home", None, {"entity_id": ["alarm_control_panel.home", "light.hall_lamp"]}],
             ["scene.arrive", "unknown", "Arriving", None, {"entity_id": ["switch.gate_relay"]}], ["scene.reading", "unknown", "Reading", None, {"entity_id": ["light.hall_lamp"]}]])
    for text, name in (("welcome", "Welcome home"), ("arriving", "Arriving")):
        ask(pg, text)
        b = row(pg, name).locator(".go")
        b.tap(); pg.wait_for_timeout(200)
        assert did(pg) == [] and b.inner_text() == "Activate?", name
    ask(pg, "reading")
    row(pg, "Reading").locator(".go").tap(); pg.wait_for_timeout(200)
    assert did(pg) == [["scene", "turn_on", {"entity_id": "scene.reading"}]]


def test_backspace_held_down_clears_the_words_and_stops_at_the_room(page):
    pg = page(phone=False)
    ask(pg, "kitchen")
    pg.locator(".row.big .open").click(); pg.wait_for_timeout(500)
    assert chip(pg)[0] == "Kitchen"
    pg.keyboard.type("d"); pg.wait_for_timeout(300)
    pg.keyboard.down("Backspace"); pg.keyboard.down("Backspace"); pg.keyboard.down("Backspace"); pg.keyboard.up("Backspace")
    pg.wait_for_timeout(300)
    assert pg.locator("global-search-panel input[type=text]").input_value() == "" and chip(pg) is not None, "the key held down stops at the room"
    pg.keyboard.press("Backspace"); pg.wait_for_timeout(300)
    assert chip(pg) is None, "pressed once more, it leaves the room"


def test_a_long_room_name_is_cut_short_but_never_the_cross_that_leaves_it(page):
    pg = page()
    pg.evaluate("() => { demo.hass().areas.closet = { area_id: 'closet', name: 'Master Bedroom Closet Upstairs', aliases: [] }; }")
    put(pg, [["light.closet", "on", "Closet light", "closet"]])
    ask(pg, "master bedroom closet")
    pg.locator(".row.big .open").tap(); pg.wait_for_timeout(600)
    cut, inside, field = pg.evaluate(f"(() => {{ const r = {DEEP}.querySelector('.room'), n = r.querySelector('.rn'), a = r.getBoundingClientRect(), x = r.querySelector('.rx').getBoundingClientRect(); return [n.scrollWidth > n.clientWidth, x.width > 6 && x.left >= a.left && x.right <= a.right, {DEEP}.querySelector('.f').getBoundingClientRect().width]; }})()")
    assert cut and inside and field > 100


def test_a_phone_held_sideways_keeps_the_rows_and_the_field_out_from_under_its_notch(page):
    pg = page()
    pg.set_viewport_size({"width": 852, "height": 393})
    pg.evaluate("for (const side of ['left', 'right']) document.documentElement.style.setProperty(`--safe-area-inset-${side}`, '59px')")
    ask(pg, "kitchen")
    assert pg.evaluate(f"[getComputedStyle({DEEP}.querySelector('.list')).paddingLeft, getComputedStyle({DEEP}.querySelector('.list')).paddingRight, getComputedStyle({DEEP}.querySelector('.in')).paddingLeft, getComputedStyle({DEEP}.querySelector('.in')).paddingRight]") == ["75px"] * 4
    pg.evaluate("for (const side of ['left', 'right']) document.documentElement.style.removeProperty(`--safe-area-inset-${side}`)")
    assert pg.evaluate(f"getComputedStyle({DEEP}.querySelector('.list')).paddingLeft") == "16px"


def test_right_to_left_the_sheet_is_mirrored(page):
    for phone in (True, False):
        pg = page(phone=phone)
        pg.evaluate("document.documentElement.dir = 'rtl'")
        ask(pg, "kitchen")
        ic, tg, plate, more = pg.evaluate(f"(() => {{ const q = (s) => {DEEP}.querySelector(s).getBoundingClientRect(), g = q('.g.top'); return [g.right - q('.g.top .row.big .ic').right, q('.g.top .tg').left - g.left, g.width, getComputedStyle({DEEP}.querySelector('.more')).transform]; }})()")
        assert 12 <= ic <= 16, "the icon stands at the right, as far in as it stands at the left otherwise"
        assert 12 <= tg <= 16, "and the switch at the left, not against the edge"
        assert more != "matrix(0.707107, 0.707107, -0.707107, 0.707107, 0, 0)", "the arrow of a row points the other way"
        line = pg.evaluate(f"(() => {{ const r = [...{DEEP}.querySelectorAll('.row + .row')].find((x) => !x.matches('.big + .row') && !x.closest('.top')), s = getComputedStyle(r, '::before'); return [s.left, s.right]; }})()")
        assert line == ["0px", "66px"], "the line between two rows starts beside the icons"
    pg = page()
    ask(pg, "kitchen")
    assert pg.evaluate(f"{DEEP}.querySelector('dialog').classList.contains('rtl')") is False


def test_high_contrast_shows_the_dimmer(page, tmp_path):
    pg = page(phone=False, forced_colors="active")
    ask(pg, "kitchen ceiling")
    box = pg.evaluate(f"(() => {{ const r = {DEEP}.querySelector('.dim input').getBoundingClientRect(); return {{ x: r.x, y: r.y, width: r.width, height: r.height }}; }})()")
    shot = tmp_path / "dimmer.png"
    pg.screenshot(path=str(shot), clip=box)
    seen = pg.evaluate("""async (url) => { const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data, n = new Map(); for (let k = 0; k < d.length; k += 4) { const key = `${d[k]},${d[k + 1]},${d[k + 2]}`; n.set(key, (n.get(key) || 0) + 1); }
      return [...n].filter(([, count]) => count > 150).length; }""", "data:image/png;base64," + __import__("base64").b64encode(shot.read_bytes()).decode())
    assert seen >= 4, "the page, the part that is filled, the rest of the track and the knob are four colours"


def test_without_dialogs_the_sheet_says_it_is_one_and_tab_stays_inside(page):
    pg = page(phone=False, init="delete HTMLDialogElement.prototype.showModal; delete HTMLDialogElement.prototype.close;")
    ask(pg, "hall")
    assert pg.evaluate(f"[{DEEP}.querySelector('dialog').getAttribute('role'), {DEEP}.querySelector('dialog').getAttribute('aria-modal')]") == ["dialog", "true"]
    seen = set()
    for _ in range(40):
        pg.keyboard.press("Tab")
        assert pg.evaluate("document.activeElement === document.querySelector('global-search-panel')"), "the focus never leaves for the page behind"
        seen.add(pg.evaluate(f"{DEEP}.activeElement.className || {DEEP}.activeElement.tagName"))
    assert "INPUT" in seen and len(seen) > 3, "and it goes round"
    stops = f"[...{DEEP}.querySelectorAll('dialog button, dialog input')].filter((x) => !x.disabled && x.getClientRects().length)"
    pg.evaluate(f"{stops}[0].focus()")
    pg.keyboard.press("Shift+Tab")
    assert pg.evaluate(f"{DEEP}.activeElement === {stops}.pop()"), "back from the first stop is the last one"
    pg.keyboard.press("Tab")
    assert pg.evaluate(f"{DEEP}.activeElement === {stops}[0]"), "and on from the last one, the first"


def test_a_page_of_its_own_must_be_a_path_of_this_home_assistant(page):
    pg = page()
    take = "(p) => { try { demo.el.setConfig({ float: true, pages: { 'media_player.tv': p } }); return 'taken'; } catch (e) { return e.message; } }"
    for path in ("/\t/elsewhere.example", "/\n/elsewhere.example", "//elsewhere.example", "/\\elsewhere.example", "https://elsewhere.example", "/home/tv room"):
        assert pg.evaluate(take, path) == "pages must give the path of a page for each thing", repr(path)
    assert pg.evaluate(take, "/home/tv?edit=0#top") == "taken"


# ---- what the second look at 0.2.0 found ----


def rebuilt(pg, config):
    """The dashboard builds the card again: a new one in the old one's place, with these options."""
    pg.evaluate("(config) => { const n = document.createElement('global-search-card'); n.setConfig(config); demo.el.replaceWith(n); n.hass = demo.hass(); demo.el = n; }", config)


def test_a_card_built_again_with_the_same_options_carries_the_open_search_on(page):
    pg = page()
    same = {"float": True, "confirm": ["light.hall_lamp"]}
    pg.evaluate("(config) => demo.el.setConfig(config)", same)
    ask(pg, "hall lamp")
    rebuilt(pg, same)
    pg.wait_for_timeout(1800)
    assert is_open(pg), "the card that went away does not close the search: the new one has it"
    pg.evaluate("() => { const h = demo.hass(); demo.el.hass = { ...h, states: { ...h.states, 'light.hall_lamp': { ...h.states['light.hall_lamp'], state: 'on' } } }; }")
    pg.wait_for_timeout(150)
    r = row(pg, "Hall Lamp")
    assert r.get_by_role("switch").get_attribute("aria-checked") == "true", "and what changes in the house comes in through the new card"
    r.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [] and "Tap again" in r.inner_text(), "what asked first still does"


def test_a_card_built_again_with_other_options_lets_the_open_search_close(page):
    pg = page()
    ask(pg, "hall lamp")
    rebuilt(pg, {"float": True, "confirm": ["light.hall_lamp"]})
    pg.wait_for_timeout(300)
    assert is_open(pg), "not at once: the dashboard may just be moving the card"
    pg.wait_for_timeout(1600)
    assert not is_open(pg), "no card with these options is left: the search closes, as when its card goes away"
    ask(pg, "hall lamp")
    r = row(pg, "Hall Lamp")
    r.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [] and "Tap again" in r.inner_text(), "opened again, it goes by the new card's options"


def test_a_second_search_bar_with_other_options_never_takes_an_open_search_over(page):
    pg = page()
    mine = {"float": True, "confirm": ["light.hall_lamp"]}
    pg.evaluate("(config) => demo.el.setConfig(config)", mine)
    ask(pg, "hall lamp")
    pg.evaluate("() => { const n = document.createElement('global-search-card'); n.setConfig({ float: true }); document.getElementById('foot').append(n); n.hass = demo.hass(); n.hass = { ...demo.hass() }; window.other = n; }")
    r = row(pg, "Hall Lamp")
    r.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [] and "Tap again" in r.inner_text(), "beside the bar it was opened from"
    pg.wait_for_timeout(2600)  # (with the 1.8 s below: the question has passed, the next tap is a first one again)
    # the dashboard builds both bars again, and the other one hears of the house first
    pg.evaluate("""(mine) => { const make = (config) => { const n = document.createElement('global-search-card'); n.setConfig(config); return n; }, other = make({ float: true }), n = make(mine);
      demo.el.replaceWith(n); window.other.replaceWith(other); other.hass = demo.hass(); n.hass = demo.hass(); other.hass = { ...demo.hass() }; demo.el = n; }""", mine)
    pg.wait_for_timeout(1800)
    assert is_open(pg)
    r = row(pg, "Hall Lamp")
    r.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [] and "Tap again" in r.inner_text(), "and when its own bar is built again: it still asks, as that bar says"


def test_new_options_hold_at_once_in_an_open_search_and_no_slider_stays_beside_a_question(page):
    pg = page()
    ask(pg, "kitchen ceiling")
    sliders = pg.locator(".g.top input[type=range]")
    assert sliders.count() == 1
    pg.evaluate(f"() => {{ window.kept = {DEEP}.querySelector('.row'); demo.el.setConfig({{ float: true }}); }}")
    pg.wait_for_timeout(150)
    assert pg.evaluate(f"window.kept === {DEEP}.querySelector('.row')"), "the same options given again: no row is made anew"
    pg.evaluate("demo.el.setConfig({ float: true, confirm: ['light.kitchen_ceiling'] })")
    pg.wait_for_timeout(250)
    assert is_open(pg) and top(pg) == "Kitchen Ceiling" and sliders.count() == 0, "a slider cannot ask"
    r = row(pg, "Kitchen Ceiling")
    r.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [] and "Tap again" in r.inner_text()
    # the same when a group comes to hold a light that asks first, while its row is shown
    pg.evaluate("demo.el.setConfig({ float: true, confirm: ['light.hall_lamp'] })")
    put(pg, [["light.lamps", "on", "Reading lamps", None, {"entity_id": ["light.kitchen_lamp"], "supported_color_modes": ["brightness"], "brightness": 140}]])
    pg.keyboard.press("Escape"); pg.keyboard.press("Escape")
    ask(pg, "reading lamps")
    assert top(pg) == "Reading lamps" and sliders.count() == 1
    pg.evaluate("demo.set('light.lamps', 'on', { entity_id: ['light.kitchen_lamp', 'light.hall_lamp'] })")
    pg.wait_for_timeout(200)
    assert sliders.count() == 0
    r = row(pg, "Reading lamps")
    r.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [] and "Tap again" in r.inner_text()


def test_under_only_a_room_gone_into_is_whole_also_when_something_of_it_fits(page):
    pg = page()
    pg.evaluate("(more) => demo.views.push(...more)", [{"title": "Living room TV", "path": "tv-living", "subview": True}])
    pg.evaluate("demo.el.setConfig({ float: true, only: ['rooms', 'scenes'] })")
    ask(pg, "living room")
    assert top(pg) == "Living room"
    pg.locator(".row.big .open").tap(); pg.wait_for_timeout(800)
    assert chip(pg) == ["Living room", "Leave Living room"]
    assert "Lights" in heads(pg) and "Living room Ceiling" in under(pg, "Lights"), "the room has a scene, which fits `only`: it is still shown whole, not as that scene alone"
    names = pg.locator(".rows .row .t").all_inner_texts()
    assert "Movie night" in names and "Living room TV" in names
    ask(pg, "tv", 600)
    assert top(pg) == "Living room TV", "the room can be searched"
    assert row(pg, "Living room TV").locator(".go").inner_text() == "Open", "and a thing with a page of its own still opens it there"
    pg.locator(".room").tap(); pg.wait_for_timeout(300)
    ask(pg, "ceiling", 600)
    assert top(pg) is None, "outside a room, only rooms and scenes are found"


def test_backspace_leaves_the_room_only_as_a_press_of_its_own(page):
    pg = page(phone=False)
    ask(pg, "kitchen")
    pg.locator(".row.big .open").click(); pg.wait_for_timeout(500)
    assert chip(pg)[0] == "Kitchen"
    # a phone's keyboard: the key held down comes as presses that do not say they are repeats, and it is not let go between them
    key = f"(type) => {DEEP}.querySelector('input[type=text]').dispatchEvent(new KeyboardEvent(type, {{ key: 'Backspace', bubbles: true, composed: true }}))"
    pg.keyboard.type("d"); pg.wait_for_timeout(300)
    pg.evaluate(key, "keydown")
    pg.evaluate(f"() => {{ const i = {DEEP}.querySelector('input[type=text]'); i.value = ''; i.dispatchEvent(new Event('input')); }}")
    pg.wait_for_timeout(250)
    pg.evaluate(key, "keydown"); pg.wait_for_timeout(250)
    assert chip(pg) is not None, "still down: it stops at the room"
    pg.evaluate(f"() => {{ const key = {key}; key('keydown'); key('keyup'); key('keydown'); key('keyup'); }}"); pg.wait_for_timeout(250)
    assert chip(pg) is not None, "and a press that comes right after another is the same hold"
    pg.wait_for_timeout(200)
    pg.evaluate(key, "keydown"); pg.evaluate(key, "keyup"); pg.wait_for_timeout(300)
    assert chip(pg) is None, "pressed once more, after a moment, it leaves the room"
    # a Mac: ⌘ and Backspace clear the words, and the browser never says that the key was let go
    ask(pg, "kitchen"); pg.locator(".row.big .open").click(); pg.wait_for_timeout(500)
    pg.keyboard.type("d"); pg.wait_for_timeout(250)
    pg.evaluate(key.replace("key: 'Backspace'", "key: 'Backspace', metaKey: true"), "keydown")
    pg.evaluate(f"() => {{ const i = {DEEP}.querySelector('input[type=text]'); i.value = ''; i.dispatchEvent(new Event('input')); }}"); pg.wait_for_timeout(250)
    assert chip(pg) is not None
    pg.evaluate(key, "keydown"); pg.wait_for_timeout(250)
    assert chip(pg) is None, "one press more is enough"


def field(pg):
    """How the field runs, and where the grey rest of a name stands in it: [dir of the field, dir of the grey text, the rest, the gap between the start of the typed words and the field's own start (px)]."""
    return pg.evaluate(f"""(() => {{ const i = {DEEP}.querySelector('input[type=text]'), g = {DEEP}.querySelector('.ghost'), f = {DEEP}.querySelector('.f').getBoundingClientRect(), a = g.querySelector('i').getBoundingClientRect(), way = getComputedStyle(i).direction;
      return [i.dir, g.dir, g.querySelector('span').textContent, Math.round(way === 'rtl' ? f.right - a.right : a.left - f.left), way, getComputedStyle(g).direction]; }})()""")


def test_the_field_runs_as_the_typed_words_do(page):
    pg = page(phone=False)
    pg.evaluate("document.documentElement.dir = 'rtl'")  # a Hebrew or Arabic home with English names
    ask(pg, "kitch")
    way = field(pg)
    assert way[2].startswith("en") and way[:2] + way[3:] == ["ltr", "ltr", 0, "ltr", "ltr"], "English words start at the left, and the grey rest follows them"
    ask(pg, "")
    assert field(pg)[:2] == ["", ""] and field(pg)[4] == "rtl", "nothing typed: as the page runs"
    ask(pg, "21")
    assert field(pg)[0] == "", "a number says nothing about it"
    pg = page(phone=False)  # and an English home with a Hebrew name in it
    put(pg, [["light.study", "on", "\u05de\u05e0\u05d5\u05e8\u05d4 \u05d1\u05d7\u05d3\u05e8", "hall"]])
    ask(pg, "\u05de\u05e0\u05d5")
    assert field(pg) == ["rtl", "rtl", "\u05e8\u05d4 \u05d1\u05d7\u05d3\u05e8", 0, "rtl", "rtl"], "Hebrew words start at the right"
    assert top(pg) == "\u05de\u05e0\u05d5\u05e8\u05d4 \u05d1\u05d7\u05d3\u05e8"
    pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(200)
    assert pg.locator("global-search-panel input[type=text]").input_value() == "\u05de\u05e0\u05d5", "the arrow that goes back in Hebrew words finishes nothing"
    pg.keyboard.press("End"); pg.keyboard.press("ArrowLeft"); pg.wait_for_timeout(300)
    assert pg.locator("global-search-panel input[type=text]").input_value() == "\u05de\u05e0\u05d5\u05e8\u05d4 \u05d1\u05d7\u05d3\u05e8", "the one that goes on does"
    ask(pg, "hall l")
    assert field(pg)[:2] == ["ltr", "ltr"]
    put(pg, [["light.tv", "on", "TV \u05e1\u05dc\u05d5\u05df", "hall"]])
    pg.evaluate("demo.el.hass = { ...demo.hass(), entities: { ...demo.hass().entities } }")
    ask(pg, "tv \u05e1\u05dc")
    assert top(pg) == "TV \u05e1\u05dc\u05d5\u05df" and field(pg)[2] == "", "a name in both: no grey rest, it would land on the typed letters"


def test_without_dialogs_tab_and_escape_still_work_when_the_focus_has_fallen_out(page):
    pg = page(phone=False, init="delete HTMLDialogElement.prototype.showModal; delete HTMLDialogElement.prototype.close;")
    ask(pg, "hall")
    pg.evaluate(f"{DEEP}.activeElement.blur()")
    assert pg.evaluate("document.activeElement === document.body"), "the focus is on nothing, as after the row that had it went away"
    pg.keyboard.press("Tab")
    assert pg.evaluate(f"{DEEP}.activeElement === {DEEP}.querySelector('input[type=text]')"), "Tab brings it back to the field"
    pg.evaluate(f"{DEEP}.activeElement.blur()")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    assert not is_open(pg), "and Escape still closes"
    pg.evaluate("document.activeElement.blur()")
    pg.keyboard.press("Tab")
    assert not pg.evaluate("document.activeElement === document.querySelector('global-search-panel')"), "closed, it takes no key of the page any more"


def test_high_contrast_keeps_the_outline_of_a_switch_that_was_clicked(page):
    pg = page(phone=False, forced_colors="active")
    ask(pg, "hall ceiling")
    tg = pg.locator(".row.big .tg")
    tg.click(); pg.wait_for_timeout(300)
    assert pg.evaluate(f"(() => {{ const t = {DEEP}.querySelector('.row.big .tg'), s = getComputedStyle(t); return [{DEEP}.activeElement === t, s.outlineStyle, s.outlineWidth]; }})()") == [True, "solid", "1px"], "the outline is all there is of a switch: it stays after a click"
    pg.keyboard.press("Shift+Tab"); pg.keyboard.press("Tab")
    assert pg.evaluate(f"(() => {{ const s = getComputedStyle({DEEP}.activeElement); return [{DEEP}.activeElement.className, s.outlineWidth]; }})()") == ["tg", "2px"], "and with the keyboard on it, it is thicker"
    pg.evaluate(f"{DEEP}.querySelector('input[type=text]').focus()"); pg.keyboard.press("Tab")
    seen = pg.evaluate(f"(() => {{ const a = {DEEP}.activeElement; return [a.className, a.matches(':focus-visible'), getComputedStyle(a).borderRadius]; }})()")
    if seen[0] != "x":  # (Tab finished the word first)
        pg.keyboard.press("Tab"); seen = pg.evaluate(f"(() => {{ const a = {DEEP}.activeElement; return [a.className, a.matches(':focus-visible'), getComputedStyle(a).borderRadius]; }})()")
    assert seen == ["x", True, "50%"], "a round button stays round with the keyboard on it"


def test_a_rooms_lights_ask_when_one_inside_a_group_of_theirs_asks_first(page):
    pg = page()
    pg.evaluate("() => { demo.hass().areas.den = { area_id: 'den', name: 'Den', aliases: [] }; demo.el.setConfig({ float: true, confirm: ['light.pump'] }); }")
    dims = {"supported_color_modes": ["brightness"], "brightness": 140}
    put(pg, [["light.shed", "on", "Shed", "den", {"entity_id": ["light.bulb", "light.pump"], **dims}], ["light.bulb", "on", "Bulb", "den", dims], ["light.pump", "on", "Pump relay", "den", dims], ["light.path", "on", "Path", "den", dims]])
    ask(pg, "den")
    card = pg.locator(".g.top")
    assert card.locator(".row .t").all_inner_texts() == ["Den", "Lights"] and card.locator("input[type=range]").count() == 0
    card.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [] and "Tap again" in card.inner_text()
    pg.wait_for_timeout(500)
    card.get_by_role("switch").tap(); pg.wait_for_timeout(250)
    assert did(pg) == [["light", "turn_off", {"entity_id": ["light.shed", "light.path"]}]]
