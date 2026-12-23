"""The rules of the search: a kind of thing, how things are right now, and what is on now first."""
from test_find import ask, did, heads, put, row, under

DEEP = "document.querySelector('global-search-panel').shadowRoot"


def note(pg):
    return pg.evaluate(f"{DEEP}.querySelector('.rows .note')?.textContent ?? null")


def top(pg):
    return pg.evaluate(f"{DEEP}.querySelector('.row.big .t')?.textContent ?? null")


def test_a_kind_of_thing_leads_with_those_things_and_what_is_on_comes_first(page):
    pg = page()
    put(pg, [["media_player.kitchen_speaker", "playing", "Kitchen speaker", "kitchen"], ["media_player.bedroom_tv", "off", "Bedroom TV", "bedroom"], ["light.router", "on", "Router light", "hall", {}, {"entity_category": "config"}]])
    ask(pg, "lights")
    assert top(pg) == "Bedroom Ceiling" and heads(pg)[:2] == ["Top Hit", "Lights"]
    assert under(pg, "Lights") == ["Garage Ceiling", "Kitchen Ceiling", "Living room Ceiling", "Bedroom Lamp"], "the ones that are on, then the others"
    pg.locator(".h", has_text="Lights").get_by_role("button").tap()
    rows = under(pg, "Lights")
    assert rows[3:9] == ["Bedroom Lamp", "Garage Lamp", "Hall Ceiling", "Hall Lamp", "Kitchen Lamp", "Living room Lamp"] and rows[-2:] == ["Router light", "Broken light"], "a device's setting light and what does not answer come last"
    ask(pg, "tv")
    assert top(pg) == "Living room TV" and under(pg, "TVs") == ["Bedroom TV"], "the one that plays first"
    assert "Kitchen speaker" not in pg.locator(".rows").inner_text(), "a speaker is no TV"
    ask(pg, "music")
    assert top(pg) == "Kitchen speaker" and "Speakers" not in heads(pg), "the only speaker is the hit itself"
    ask(pg, "doors")
    assert top(pg) == "Front door" and under(pg, "Doors") == ["Garage door"]
    row(pg, "Garage door").locator(".go").tap()
    assert did(pg) == [] and row(pg, "Garage door").locator(".go").inner_text() == "Open?", "it still asks first"


def test_something_called_exactly_that_is_the_hit_and_the_kind_follows(page):
    pg = page()
    put(pg, [["scene.tv", "unknown", "TV", "living_room"], ["script.all_lights_off", "off", "All lights off"]])
    ask(pg, "tv")
    assert top(pg) == "TV" and under(pg, "TVs") == ["Living room TV"]
    ask(pg, "all lights")
    assert top(pg) == "All lights off" and "Lights" not in heads(pg)[:2], "words of a name stay a name"
    ask(pg, "lights off")
    assert top(pg) == "All lights off", "being on does not make a light the hit over the thing that is called so"
    ask(pg, "kitchen")
    assert pg.locator(".g.top .row.big .t").inner_text() == "Kitchen", "a room typed by name keeps its card"


def test_how_things_are_right_now(page):
    pg = page()
    put(pg, [["media_player.kitchen_speaker", "paused", "Kitchen speaker", "kitchen"], ["switch.eco", "on", "Fridge Eco mode", "kitchen", {}, {"entity_category": "config"}], ["light.on_air", "off", "On air sign"]])
    ask(pg, "on")
    assert heads(pg)[:3] == ["Top Hit", "Lights on", "On now"] and top(pg) == "Bedroom Ceiling"
    assert under(pg, "Lights on") == ["Garage Ceiling", "Kitchen Ceiling", "Living room Ceiling"]
    assert under(pg, "On now") == ["Living room TV"], "not a speaker left paused, an automation that is switched on, or a device's setting"
    pg.evaluate("demo.set('media_player.kitchen_speaker', 'playing')")
    ask(pg, "o"); ask(pg, "on")
    assert under(pg, "On now") == ["Kitchen speaker", "Living room TV"]
    assert under(pg, "Lights") == ["On air sign"], "what is called so comes after"
    for text in ("what is on", "anything on", "what's on"):
        ask(pg, text)
        assert heads(pg)[:3] == ["Top Hit", "Lights on", "On now"], text
    ask(pg, "playing")
    assert top(pg) == "Kitchen speaker" and under(pg, "Playing now") == ["Living room TV"] and note(pg) is None
    ask(pg, "what is on in the kitchen")
    assert top(pg) == "Kitchen Ceiling" and under(pg, "On now") == ["Kitchen speaker"]
    ask(pg, "lights on")
    assert top(pg) == "Bedroom Ceiling" and heads(pg)[:2] == ["Top Hit", "Lights on"]


def test_nothing_is_so_right_now_says_it_and_shows_what_could_be(page):
    pg = page()
    ask(pg, "unlocked")
    assert note(pg) == "Nothing is unlocked." and heads(pg)[0] == "Locked" and "Top Hit" not in heads(pg) and under(pg, "Locked") == ["Front door"], "no top hit: nothing is put forward"
    assert pg.evaluate(f"{DEEP}.querySelector('.say').textContent").startswith("Nothing is unlocked.")
    ask(pg, "open")
    assert note(pg) == "Nothing is open." and under(pg, "Closed") == ["Garage door"]
    ask(pg, "hall on")
    assert note(pg) == "Hall: nothing is on." and heads(pg) == [] and "Nothing found" not in pg.locator(".rows").inner_text()
    ask(pg, "hall lights on")
    assert note(pg) == "Hall: no lights on." and under(pg, "Lights") == ["Hall Ceiling", "Hall Lamp"]
    pg.evaluate("demo.set('cover.garage_door', 'open')")
    ask(pg, "ope"); ask(pg, "open")
    assert note(pg) is None and top(pg) == "Garage door"
    ask(pg, "is the garage door open")
    assert note(pg) is None and top(pg) == "Garage door"
    pg.evaluate("demo.set('lock.front_door', 'unlocked')")
    ask(pg, "anything unlocked")
    assert top(pg) == "Front door"


def test_what_does_not_answer_and_what_may_be_away(page):
    pg = page()
    pg.evaluate("() => { const h = demo.hass(); h.devices.d5 = { id: 'd5', name: 'Old radio', area_id: 'kitchen', labels: [] }; h.devices.d6 = { id: 'd6', name: 'Summer fan', area_id: 'bedroom', labels: ['seasonal'] }; }")
    put(pg, [["media_player.radio", "unavailable", "Old radio", "kitchen", {}, {"device_id": "d5"}], ["sensor.radio_signal", "unavailable", "Old radio Signal", "kitchen", {}, {"device_id": "d5", "entity_category": "diagnostic"}],
             ["fan.summer", "unavailable", "Summer fan", "bedroom", {}, {"device_id": "d6"}], ["fan.desk", "off", "Desk fan"], ["sensor.helper", "unavailable", "Helper total"]])
    ask(pg, "offline")
    assert top(pg) == "Broken light" and under(pg, "Offline") == ["Old radio", "Summer fan"], "one row for a device; a helper's missing reading is no device"
    pg.evaluate("() => { demo.el.setConfig({ float: true, may_be_offline: ['seasonal', 'light.brok*'] }); document.querySelector('global-search-panel').close(); }")  # the setting counts from the next time it opens
    ask(pg, "offline")
    assert top(pg) == "Old radio" and "Offline" not in heads(pg), "by a label of the device, or by a pattern"
    ask(pg, "fans")
    assert top(pg) == "Desk fan" and "Unavailable" not in pg.locator(".rows").inner_text(), "what may be away is not shown as broken under its kind either"
    ask(pg, "summer fan")
    assert top(pg) == "Summer fan", "by its name it is still found"
    ask(pg, "bedroom offline")
    assert note(pg) == "Bedroom: nothing is offline."
    ask(pg, "unavailable")
    assert top(pg) == "Old radio"


def test_a_rooms_lights_as_a_whole(page):
    pg = page()
    ask(pg, "kitchen lights")
    assert top(pg) == "Kitchen lights" and under(pg, "Lights") == ["Kitchen Ceiling", "Kitchen Lamp", "Broken light"]
    pg.locator(".g.top").get_by_role("switch").tap()
    pg.wait_for_timeout(200)
    assert did(pg) == [["light", "turn_off", {"entity_id": ["light.kitchen_ceiling", "light.kitchen_lamp"]}]], "one switch for all of them"
    put(pg, [["light.hall", "off", "Hall", "hall", {"entity_id": ["light.hall_ceiling", "light.hall_lamp"]}]])
    for text in ("hall lights", "lights in the hall", "lights hall"):
        ask(pg, text)
        assert top(pg) == "Hall" and under(pg, "Lights") == ["Hall Ceiling", "Hall Lamp"], text


def test_being_on_orders_a_section_but_the_name_picks_the_hit(page):
    pg = page()
    put(pg, [["light.desk", "off", "Desk lamp"], ["light.desk_strip", "on", "Desk lamp strip"], ["light.desk_3", "off", "Desk lamp three"], ["light.shelf_1", "off", "Shelf 1"], ["light.shelf_2", "on", "Shelf 2"]])
    ask(pg, "desk")
    assert top(pg) == "Desk lamp" and under(pg, "Lights") == ["Desk lamp strip", "Desk lamp three"], "the better name is the hit; under it the one that is on first"
    ask(pg, "shelf")
    assert top(pg) == "Shelf 2" and under(pg, "Lights") == ["Shelf 1"], "of two that fit alike, the one that is on"


def test_nothing_moves_under_a_kind_when_late_results_come(page):
    pg = page()
    pg.emulate_media(reduced_motion="reduce")
    ask(pg, "locks", 120)
    pg.evaluate(f"window.kept = {DEEP}.querySelector('.row')")
    y, before = pg.evaluate("kept.getBoundingClientRect().top"), heads(pg)
    pg.wait_for_function(f"{DEEP}.querySelector('.rows').innerText.includes('Activity')")
    assert pg.evaluate("kept.isConnected") and abs(pg.evaluate("kept.getBoundingClientRect().top") - y) < 2 and heads(pg)[:len(before)] == before


def test_what_does_not_answer_is_said_and_not_taken_for_locked(page):
    pg = page()
    put(pg, [["lock.side", "unavailable", "Side door", "hall"], ["binary_sensor.gate", "unknown", "Gate", "garage", {"device_class": "door"}], ["automation.left", "on", "Doors left unlocked"]])
    ask(pg, "unlocked")
    assert note(pg) == "Nothing is unlocked. 1 does not answer." and under(pg, "Locked") == ["Front door"] and under(pg, "Not answering") == ["Side door"] and "Top Hit" not in heads(pg)
    ask(pg, "anything open")
    assert note(pg) == "Nothing is open. 1 does not answer." and under(pg, "Closed") == ["Garage door"] and under(pg, "Not answering") == ["Gate"], "not known is not closed"
    pg.evaluate("demo.set('lock.front_door', 'unavailable')")
    ask(pg, "unlocke"); ask(pg, "unlocked")
    assert note(pg) == "Cannot tell: 2 do not answer." and "Locked" not in heads(pg) and "Top Hit" not in heads(pg) and under(pg, "Not answering") == ["Front door", "Side door"]
    pg.evaluate("demo.set('lock.front_door', 'unlocked')")
    ask(pg, "unlocke"); ask(pg, "unlocked")
    assert note(pg) is None and top(pg) == "Front door" and under(pg, "Not answering") == ["Side door"], "one is unlocked: the one that does not answer is still said"


def test_the_line_stays_true_while_the_search_is_open(page):
    pg = page()
    ask(pg, "unlocked")
    assert note(pg) == "Nothing is unlocked." and heads(pg)[0] == "Locked"
    see = f"[...{DEEP}.querySelectorAll('.row .t')].map((x) => x.textContent)"
    before = pg.evaluate(see)
    pg.evaluate("demo.set('lock.front_door', 'unlocked')")
    pg.wait_for_timeout(100)
    assert note(pg) == "Front door is unlocked now." and heads(pg)[0] == "Locks" and pg.evaluate(see) == before, "the words change, no row moves"
    assert "Front door is unlocked now." in pg.evaluate(f"{DEEP}.querySelector('.say').textContent")
    pg.evaluate("demo.set('lock.front_door', 'locked')")
    pg.wait_for_timeout(100)
    assert note(pg) == "Nothing is unlocked." and heads(pg)[0] == "Locked"
    pg.evaluate("demo.set('lock.front_door', 'unavailable')")
    pg.wait_for_timeout(100)
    assert note(pg) == "Cannot tell: 1 does not answer." and heads(pg)[0] == "Locks", "it stopped answering: it is not called locked"
    pg.evaluate("demo.set('lock.front_door', 'locked')")
    pg.wait_for_timeout(100)
    assert note(pg) == "Nothing is unlocked." and heads(pg)[0] == "Locked"
    ask(pg, "hall lights on")
    assert note(pg) == "Hall: no lights on."
    pg.evaluate("demo.set('light.hall_lamp', 'on')")
    pg.wait_for_timeout(100)
    assert note(pg) == "Hall Lamp is on now." and under(pg, "Lights") == ["Hall Ceiling", "Hall Lamp"]


def test_a_state_that_cannot_be_told_of_a_kind_is_no_line(page):
    pg = page()
    ask(pg, "scenes on")
    assert note(pg) is None and top(pg) == "Movie night" and "Scenes on" not in heads(pg), "a scene is never on: the scenes alone"
    ask(pg, "windows open")
    assert note(pg) is None and heads(pg) == [], "this home has no window to tell of: an ordinary search"
    ask(pg, "automations on")
    assert note(pg) is None and top(pg) == "Hall motion lights"
    ask(pg, "motion on")
    assert note(pg) == "No motion." and "Top Hit" not in heads(pg) and len(under(pg, "Motion")) == 5
    pg.evaluate("demo.set('binary_sensor.hall_motion', 'on')")
    ask(pg, "motion o"); ask(pg, "motion on")
    assert note(pg) is None and top(pg) == "Hall Motion"
    put(pg, [["climate.heat", "off", "Thermostat", "hall"]])
    ask(pg, "heat o"); ask(pg, "heat on")
    assert note(pg) == "No heating or cooling on."


def test_plugs_are_found_by_their_name_and_another_word_for_a_kind_is_not_its_name(page):
    pg = page()
    put(pg, [["switch.porch_plug", "off", "Porch plug"], ["switch.pump", "on", "Pump"], ["climate.heat", "heat", "Thermostat", "hall"], ["switch.climate_plan", "off", "Night climate plan"], ["switch.heat_boost", "off", "Heat boost"]])
    ask(pg, "plugs")
    assert top(pg) == "Porch plug" and "Switches" not in heads(pg), "not every switch of the house"
    put(pg, [["light.tv_back", "off", "TV backlight"]])
    ask(pg, "tvs")
    assert top(pg) == "Living room TV" and under(pg, "Lights") == ["TV backlight"], "called TV: it stays under the TVs"
    ask(pg, "heat")
    assert top(pg) == "Thermostat"
    names = pg.evaluate(f"[...{DEEP}.querySelectorAll('.row .t')].map((x) => x.textContent)")
    assert "Heat boost" in names and "Night climate plan" not in names, "called heat: yes; only found as climate: no"


def test_a_question_keeps_its_answer_while_it_is_typed(page):
    pg = page()
    for text in ("what is on", "what is on i", "what is on in", "what is on in t", "what is on in the", "what is on in the k", "what is on in the kitc", "what is on in the l", "what is on in the living", "what is on in the living r", "what is on in the living roo"):
        ask(pg, text, 250)
        assert heads(pg)[:3] == ["Top Hit", "Lights on", "On now"] and "Nothing found" not in pg.locator(".rows").inner_text(), text
    ask(pg, "what is on in the kitchen")
    assert top(pg) == "Kitchen Ceiling"
    ask(pg, "what is on in the living room")
    assert top(pg) == "Living room Ceiling"
    for text in ("what is on in the attic", "what is on in the room"):
        ask(pg, text)
        assert heads(pg) == [] and note(pg) is None, "no such room: no answer is made up"
    ask(pg, "windows offline")
    assert note(pg) is None, "this home has no window: nothing is said of them"
    put(pg, [["script.on_the_way", "off", "On the way home"]])
    ask(pg, "on th"); ask(pg, "on the")
    assert top(pg) == "On the way home" and "Lights on" not in heads(pg), "on its way to a name"
