import re

import pytest
from playwright.sync_api import expect


def ask(pg, text, wait=700):
    if not pg.evaluate("document.querySelector('global-search-panel')?.shadowRoot.querySelector('dialog').open"):
        pg.locator(".bar").click()
    pg.locator("global-search-panel input[type=text]").fill(text)
    pg.wait_for_timeout(wait)


def row(pg, title):
    return pg.locator(".row").filter(has=pg.locator(".t", has_text=re.compile(f"^{re.escape(title)}$"))).first


def did(pg):
    return pg.evaluate("demo.calls.filter((c) => c.length > 1)")


@pytest.mark.parametrize("engine", ["chromium", "webkit"])
def test_the_bar_opens_with_the_field_ready_and_a_light_switches_right_there(page, engine):
    pg = page(engine=engine)
    pg.locator(".bar").tap()
    assert pg.evaluate("document.querySelector('global-search-panel').shadowRoot.activeElement.tagName") == "INPUT"
    pg.keyboard.type("hall ceiling")
    pg.wait_for_timeout(500)
    r = row(pg, "Hall Ceiling")
    r.get_by_role("switch").tap()
    pg.wait_for_timeout(200)
    assert did(pg) == [["light", "turn_on", {"entity_id": "light.hall_ceiling"}]]
    assert r.get_by_role("switch").get_attribute("aria-checked") == "true"
    assert r.locator("input[type=range]").is_visible()
    r.locator("input[type=range]").evaluate("(i) => { i.value = 30; i.dispatchEvent(new Event('change')); }")
    pg.wait_for_timeout(200)
    assert did(pg)[-1][2]["brightness_pct"] == 30 and "30%" in r.inner_text()


def test_a_lock_and_the_garage_ask_first(page):
    pg = page()
    ask(pg, "front door")
    b = row(pg, "Front door").locator(".go")
    b.tap()
    assert did(pg) == [] and b.inner_text() == "Unlock?"
    expect(b).to_have_text("Unlock", timeout=7000)  # it forgets the question (after 4 s)
    b.tap(); pg.wait_for_timeout(650); b.tap()
    pg.wait_for_timeout(200)
    assert did(pg) == [["lock", "unlock", {"entity_id": "lock.front_door"}]]
    ask(pg, "garage door")
    row(pg, "Garage door").locator(".go").tap()
    assert len(did(pg)) == 1


def test_a_scene_runs_and_says_so_and_a_failure_too(page):
    pg = page()
    ask(pg, "movie")
    b = row(pg, "Movie night").locator(".go")
    b.tap()
    pg.wait_for_timeout(150)
    assert did(pg) == [["scene", "turn_on", {"entity_id": "scene.movie_night"}]] and b.inner_text() == "Done"
    ask(pg, "coffee")
    row(pg, "Coffee machine").get_by_role("switch").tap()
    pg.wait_for_timeout(200)
    assert "said no" in row(pg, "Coffee machine").inner_text()
    assert row(pg, "Coffee machine").get_by_role("switch").get_attribute("aria-checked") == "false"


def test_opening_things(page):
    pg = page()
    ask(pg, "tv")
    row(pg, "Living room TV").locator(".open").tap()
    assert pg.evaluate("demo.more") == "media_player.tv"
    for text, title, path in (("hue", "Philips Hue", "/config/integrations/integration/hue"), ("backup", "Backups", "/config/backup"), ("turn on", "Turn on", "/config/tools/action?service=light.turn_on")):
        ask(pg, text)
        row(pg, title).locator(".open").tap()
        assert pg.evaluate("demo.went") == path
        assert not pg.evaluate("document.querySelector('global-search-panel').shadowRoot.querySelector('dialog').open")
        assert did(pg) == []


def test_a_room_shows_what_is_in_it(page):
    pg = page()
    ask(pg, "kitchen")
    row(pg, "Kitchen").locator(".open").tap()
    pg.wait_for_timeout(300)
    names = pg.locator(".t").all_inner_texts()
    assert "Kitchen Ceiling" in names and "Hall Ceiling" not in names
    pg.locator(".room").tap()
    assert "Kitchen Ceiling" not in pg.locator(".rows").inner_text() or "Suggestions" in pg.locator(".rows").inner_text()


def test_what_happened(page):
    pg = page()
    ask(pg, "front door last hour")  # (not "today": a minute after midnight nothing has happened yet)
    text = pg.locator(".rows").inner_text()
    assert text.index("Top Hit") < text.index("Activity\n") and "Front door unlocked, then locked" in text and "by you" in text
    ask(pg, "front")
    text = pg.locator(".rows").inner_text()
    assert text.index("Top Hit") < text.index("Camera events") and "Person · Front yard" in text
    row(pg, "Person · Front yard").locator(".open").tap()
    assert "/best-nest?camera=front_yard&day=" in pg.evaluate("demo.went")
    ask(pg, "hall motion runs")
    row(pg, "Hall motion lights").locator(".open").tap()
    assert pg.evaluate("demo.went") == "/config/automation/trace/a1?run_id=r1"
    ask(pg, "red car")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(500)
    assert pg.get_by_text("in camera pictures").count() == 0 and asked(pg) == 0, "the AI search is off until it is turned on"


def asked(pg):
    return pg.evaluate("demo.calls.filter((c) => c[0] === 'best_nest/search').length")


def test_the_ai_looks_at_the_pictures_on_a_tap(page):
    pg = page("ai")
    ask(pg, "red car")
    pg.wait_for_timeout(1800)
    assert asked(pg) == 0, "never by typing alone"
    pg.get_by_text("in camera pictures").tap()
    pg.wait_for_timeout(500)
    assert "A red car in the drive" in pg.locator(".rows").inner_text() and asked(pg) == 1


@pytest.mark.parametrize("phone", [True, False])
def test_search_on_the_keyboard_looks_at_the_pictures_when_nothing_else_is_found(page, phone):
    pg = page("ai", phone=phone)
    assert pg.evaluate("document.querySelector('global-search-card') && true")
    ask(pg, "red car", 600)
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(500)
    assert "A red car in the drive" in pg.locator(".rows").inner_text() and asked(pg) == 1
    pg.locator("input").fill("blue")
    pg.locator("input").fill("red car")
    pg.wait_for_timeout(600)
    pg.locator("input").press("Enter")
    pg.wait_for_timeout(500)
    assert "A red car in the drive" in pg.locator(".rows").inner_text() and asked(pg) == 1, "the same words are asked once"


def test_search_pressed_early_waits_for_the_other_answers(page):
    pg = page("ai")
    ask(pg, "red car", 0)
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(1000)
    assert asked(pg) == 1 and "A red car in the drive" in pg.locator(".rows").inner_text()


@pytest.mark.parametrize("words", ["kitchen", "front", "anything unlocked", "last person seen", "zz"])
def test_search_on_the_keyboard_asks_no_ai_when_there_is_an_answer(page, words):
    pg = page("ai")
    ask(pg, words, 0)
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(1000)
    assert asked(pg) == 0


def test_room_between_the_results_and_the_field(page):
    pg = page()
    ask(pg, "kitchen")
    gap = pg.evaluate("(() => { const r = document.querySelector('global-search-panel').shadowRoot, b = (q) => r.querySelector(q).getBoundingClientRect(); return b('.box').top - b('.list').bottom; })()")
    assert 10 <= gap <= 16


def test_nothing_moves_when_late_results_come(page):
    pg = page()
    pg.emulate_media(reduced_motion="reduce")  # else the panel itself is still sliding in
    ask(pg, "front", 120)
    pg.evaluate("window.kept = document.querySelector('global-search-panel').shadowRoot.querySelector('.row')")
    y = pg.evaluate("kept.getBoundingClientRect().top")
    pg.wait_for_function("document.querySelector('global-search-panel').shadowRoot.querySelector('.rows').innerText.includes('Camera events')")
    assert pg.evaluate("kept.isConnected") and abs(pg.evaluate("kept.getBoundingClientRect().top") - y) < 2


def test_suggestions_live_updates_hostile_names_and_guests(page):
    pg = page()
    ask(pg, "movie")
    row(pg, "Movie night").locator(".go").tap()
    pg.wait_for_timeout(300)
    pg.locator(".close").tap()
    pg.locator(".bar").tap()
    assert "Suggestions" in pg.locator(".rows").inner_text()
    pg.wait_for_timeout(450)
    pg.locator(".tile", has_text="Movie night").tap()
    pg.wait_for_timeout(200)
    assert did(pg) == [["scene", "turn_on", {"entity_id": "scene.movie_night"}]] * 2
    ask(pg, "front door")
    pg.evaluate("demo.set('lock.front_door', 'unlocked')")
    assert "Unlocked" in row(pg, "Front door").inner_text() and row(pg, "Front door").locator(".go").inner_text() == "Lock"
    ask(pg, "img src")
    assert "<img" in pg.locator(".rows").inner_text()
    g = page("guest")
    ask(g, "hue")
    assert "Philips Hue" not in g.locator(".rows").inner_text()
    assert "config_entries/get" not in str(g.evaluate("demo.calls"))


def test_broken_things_are_never_the_top_hit(page):
    pg = page()
    ask(pg, "kitchen light")
    assert "Broken" not in pg.locator(".top").inner_text()


def test_the_keyboard_on_a_computer(page):
    pg = page(phone=False)
    ask(pg, "garage")
    pg.keyboard.press("ArrowDown")
    assert pg.locator(".row.sel").count() == 1
    pg.keyboard.press("Enter")
    assert pg.evaluate("!!demo.more || !!document.querySelector('global-search-panel').shadowRoot.querySelector('.room:not([hidden])')")
    ask(pg, "xx")
    pg.keyboard.press("Escape"); pg.keyboard.press("Escape")
    assert not pg.evaluate("document.querySelector('global-search-panel').shadowRoot.querySelector('dialog').open")
    assert did(pg) == []


def test_what_is_typed_completes_itself(page):
    pg = page(phone=False)
    ask(pg, "coff")
    assert pg.locator(".ghost").inner_text().endswith("ee machine")
    pg.keyboard.press("Tab")
    assert pg.locator("global-search-panel input[type=text]").input_value().lower() == "coffee machine"


def test_a_room_is_a_card_of_its_own(page):
    pg = page()
    ask(pg, "garage")
    card = pg.locator(".g.top")
    text = card.inner_text()
    assert "21°" in text and "1 light on" in text and "Everything" in text and "Last: " in text
    assert pg.locator(".also").count() == 0
    card.get_by_role("switch").tap(); pg.wait_for_timeout(200)
    assert did(pg) == [["light", "turn_off", {"entity_id": ["light.garage_ceiling", "light.garage_lamp"]}]]
    pg.wait_for_timeout(200)
    pg.evaluate("() => { for (const l of ['ceiling', 'lamp']) demo.set('light.garage_' + l, 'off'); }")
    assert "Lights off" in card.inner_text()
    card.locator(".tile", has_text="Door").tap(); pg.wait_for_timeout(200)
    assert len(did(pg)) == 1 and pg.evaluate("demo.more") == "cover.garage_door", "what would ask is opened, not done"


def test_what_was_meant(page):
    pg = page()
    pg.evaluate("""() => { const h = demo.hass(), s = (id, state, friendly_name, a = {}) => { h.states[id] = { entity_id: id, state, attributes: { friendly_name, ...a } }; }; s('person.alex', 'home', 'Alex'); s('light.alex_bed', 'on', 'Alex bed'); s('light.den_tv_left', 'on', 'Den TV left'); }""")
    for text, title in (("alex", "Alex"), ("living", "Living room"), ("tv", "Living room TV"), ("backup", "Backups"), ("kitchen temp", "Kitchen Temperature"), ("hue", "Philips Hue"), ("hall light", "Hall lights")):  # a room's lights: as a whole
        ask(pg, text, 500)
        assert pg.locator(".row.big .t").inner_text() == title, text
    ask(pg, "kitchen temp")
    assert pg.locator(".value").inner_text() == "21 °C"


def test_a_recording_is_shown_big(page):
    pg = page()
    ask(pg, "person front yard")
    assert pg.locator(".shot").is_visible() and "Person · Front yard" in pg.locator(".g.top").inner_text()
    pg.wait_for_timeout(500)
    assert pg.evaluate("() => { const f = (n) => { for (const e of n.querySelectorAll('*')) { if (e.matches('.shot img')) return e; const x = e.shadowRoot && f(e.shadowRoot); if (x) return x; } }; const g = f(document); return !!g && g.complete && g.naturalWidth > 0; }"), "its picture is there"
    pg.locator(".shot").tap()
    assert "/best-nest?camera=front_yard" in pg.evaluate("demo.went")


def test_something_to_use_comes_before_something_to_read(page):
    pg = page()
    pg.evaluate("""() => { const h = demo.hass(); h.states['calendar.sprinklers'] = { entity_id: 'calendar.sprinklers', state: 'off', attributes: { friendly_name: 'Sprinklers' } }; h.states['valve.back'] = { entity_id: 'valve.back', state: 'closed', attributes: { friendly_name: 'Lawn Sprinklers Zone 1' } }; }""")
    ask(pg, "sprink")
    big = pg.locator(".row.big").inner_text()
    assert "Zone 1" in big and "Valve" in big and "Open" in big
    assert "Sprinklers" in pg.locator(".rows").inner_text()


def test_show_more_opens_in_place_and_closes_again(page):
    pg = page()
    ask(pg, "lamp")
    pg.wait_for_timeout(300)
    see = "() => [...document.querySelector('global-search-panel').shadowRoot.querySelectorAll('.rows h3, .rows .t, .rows .go, .rows .h button')].map((x) => x.textContent)"
    before = pg.evaluate(see)
    head = pg.locator(".h", has_text="Lights")
    y = head.bounding_box()["y"]
    head.get_by_role("button").click()
    during = pg.evaluate(see)
    assert len(during) > len(before) and "Top Hit" in during and "Show Less" in during and abs(head.bounding_box()["y"] - y) < 2
    pg.wait_for_timeout(450)
    head.get_by_role("button").click()
    pg.wait_for_timeout(100)
    assert pg.evaluate(see) == before


def heads(pg):
    return pg.locator(".rows h3").all_inner_texts()


def under(pg, name):
    """The names of the rows under one heading."""
    return pg.evaluate("(name) => { for (const h of document.querySelector('global-search-panel').shadowRoot.querySelectorAll('.rows .h')) if (h.querySelector('h3').textContent === name) return [...h.nextElementSibling.querySelectorAll('.t')].map((x) => x.textContent); return null; }", name)


def put(pg, things):
    """More things in the pretend home: [entity id, state, name, room, more attributes, more for the registry]."""
    pg.evaluate("(things) => { const h = demo.hass(); for (const [id, state, friendly_name, area, a, e] of things) { h.states[id] = { entity_id: id, state, attributes: { friendly_name, ...a } }; h.entities[id] = { entity_id: id, area_id: area, platform: 'demo', ...e }; } }", things)


def test_lights_come_right_under_the_top_hit(page):
    pg = page()
    for text in ("kitchen", "hall", "living", "lamp", "ceiling"):
        ask(pg, text, 500)
        assert heads(pg)[:2] == ["Top Hit", "Lights"], text
    ask(pg, "kitchen")
    assert under(pg, "Lights") == ["Kitchen Ceiling", "Kitchen Lamp"], "the one that is on first; the broken one is not among them"
    row(pg, "Kitchen Lamp").get_by_role("switch").tap()
    pg.wait_for_timeout(200)
    assert did(pg) == [["light", "turn_on", {"entity_id": "light.kitchen_lamp"}]]
    pg.wait_for_timeout(300)
    pg.locator(".h", has_text="Lights").get_by_role("button").tap()
    assert under(pg, "Lights") == ["Kitchen Ceiling", "Kitchen Lamp", "Broken light"], "nothing moved when the lamp went on"


def test_lights_keep_their_place_when_something_else_was_asked_for(page):
    pg = page()
    put(pg, [["light.den_tv_left", "on", "Den TV left"], ["media_player.bedroom_tv", "off", "Bedroom TV", "bedroom"], ["light.clock", "off", "Clock light"], ["lock.back_door", "locked", "Back door", "hall"]])
    ask(pg, "tv")
    assert heads(pg)[:3] == ["Top Hit", "TVs", "Lights"], "a TV was asked for: the other TV comes before a TV's backlight"
    assert under(pg, "TVs") == ["Bedroom TV"] and under(pg, "Lights") == ["Den TV left"]
    ask(pg, "loc")
    h = heads(pg)
    assert h.index("Controls") < h.index("Lights") and under(pg, "Lights") == ["Clock light"], "'loc' is only inside 'Clock': that light was not meant"


def test_a_rooms_own_light_is_not_listed_again_under_its_card(page):
    pg = page()
    put(pg, [["light.kitchen", "on", "Kitchen", "kitchen", {"entity_id": ["light.kitchen_ceiling", "light.kitchen_lamp"], "supported_color_modes": ["color_temp"], "brightness": 140}],
             ["light.kitchen_router", "on", "Kitchen Router light", "kitchen", {}, {"entity_category": "config"}],
             ["light.hall_all", "off", "Whole hall", "hall", {"entity_id": ["light.hall_ceiling", "light.hall_lamp"]}]])
    ask(pg, "kitchen")
    assert heads(pg)[:2] == ["Top Hit", "Lights"]
    assert under(pg, "Lights") == ["Kitchen Ceiling", "Kitchen Lamp"], "not the room's own light again, and no setting light or broken one among the first"
    pg.locator(".g.top").get_by_role("switch").tap()
    pg.wait_for_timeout(200)
    assert did(pg) == [["light", "turn_off", {"entity_id": "light.kitchen"}]]
    pg.wait_for_timeout(300)
    row(pg, "Kitchen").locator(".open").tap()  # into the room: there is no card, so its own light leads the list
    pg.wait_for_timeout(500)
    assert heads(pg)[0] == "Lights" and under(pg, "Lights") == ["Kitchen", "Kitchen Ceiling", "Kitchen Lamp"]
    pg.locator(".room").tap()
    ask(pg, "hall")
    row(pg, "Hall").locator(".open").tap()
    pg.wait_for_timeout(500)
    assert under(pg, "Lights") == ["Whole hall", "Hall Ceiling", "Hall Lamp"], "whatever it is called"


def test_what_happened_still_comes_before_the_lights(page):
    pg = page()
    ask(pg, "hall last hour")
    h = heads(pg)
    assert h[0] == "Top Hit" and h.index("Activity") < h.index("Lights") < h.index("Controls"), h
    assert "Hall" not in h, "what happened was asked for: no group for the room"


def test_a_room_typed_by_name_gathers_the_rest_of_it_under_its_name(page):
    pg = page()
    ask(pg, "kitchen")
    assert heads(pg) == ["Top Hit", "Lights", "Kitchen"], "what is in the kitchen is not listed again under Controls and Sensors"
    assert under(pg, "Kitchen") == ["Coffee machine", "Kitchen Motion", "Kitchen Temperature"]
    pg.evaluate("() => { const h = demo.hass(); h.devices.d2 = { id: 'd2', name: 'Purifier', area_id: 'kitchen' }; h.devices.d3 = { id: 'd3', name: 'Bed', area_id: 'kitchen' }; }")
    put(pg, [["media_player.kitchen_tv", "off", "Kitchen TV"],  # in no room, but called after it
             ["fan.purifier", "on", "Purifier", "kitchen", {}, {"device_id": "d2"}], ["switch.purifier_night", "off", "Purifier Night mode", "kitchen", {}, {"device_id": "d2"}],
             ["climate.bed", "off", "Bed", "kitchen", {}, {"device_id": "d3"}], ["fan.bed", "off", "Bed", "kitchen", {}, {"device_id": "d3"}],
             ["scene.kitchen_read", "unknown", "Kitchen Read", "kitchen"], ["sensor.kitchen_power", "3", "Kitchen Power", "kitchen", {"device_class": "power", "unit_of_measurement": "W"}],
             ["sensor.kitchen_link", "21", "Kitchen Link", "kitchen", {"device_class": "temperature"}, {"entity_category": "diagnostic"}], ["media_player.kitchen_radio", "unavailable", "Kitchen Radio", "kitchen"],
             ["switch.kitchen_door_chime", "off", "Kitchen door chime", "hall"]])  # called after it, but in another room
    ask(pg, "kitche"); ask(pg, "kitchen")
    assert heads(pg)[:4] == ["Top Hit", "Lights", "Kitchen", "Controls"]
    first = ["Purifier", "Kitchen TV", "Bed", "Coffee machine", "Kitchen Read"]  # the purifier is on
    assert under(pg, "Kitchen") == first, "what it has to use, its switch, its scene: five at first"
    assert under(pg, "Controls") == ["Kitchen door chime"], "what is in another room stays out of it"
    row(pg, "Kitchen Read").locator(".go").tap()
    pg.wait_for_timeout(200)
    assert did(pg) == [["scene", "turn_on", {"entity_id": "scene.kitchen_read"}]]
    pg.wait_for_timeout(300)
    head = pg.locator(".h", has_text=re.compile("^Kitchen")).last
    assert head.get_by_role("button").get_attribute("aria-label") == "Show all 14: Kitchen"
    head.get_by_role("button").tap()
    rows = under(pg, "Kitchen")
    assert rows[:7] == first + ["Kitchen Motion", "Kitchen Temperature"], "then what it measures"
    assert sorted(rows[7:]) == ["Bed", "Bed", "Kitchen Link", "Kitchen Power", "Kitchen Radio", "Purifier", "Purifier Night mode"], "the rest: a device's own setting, the bed's fan, diagnostics, what does not answer, the devices"
    assert heads(pg)[:4] == ["Top Hit", "Lights", "Kitchen", "Controls"]
    for text in ("kitchen lamp", "coffee", "tv"):
        ask(pg, text, 500)
        assert "Kitchen" not in heads(pg), text
    ask(pg, "kitchen")
    row(pg, "Kitchen").locator(".open").tap()  # inside the room everything is by kind, as before
    pg.wait_for_timeout(500)
    assert "Kitchen" not in heads(pg) and heads(pg)[0] == "Lights"


def test_all_of_a_big_room_is_in_its_group(page):
    pg = page()
    put(pg, [[f"sensor.kitchen_n{i}", "1", f"Kitchen N{i}", "kitchen", {"device_class": "power", "unit_of_measurement": "W"}] for i in range(230)])
    ask(pg, "kitchen")
    assert heads(pg)[:3] == ["Top Hit", "Lights", "Kitchen"]
    assert under(pg, "Kitchen") == ["Coffee machine", "Kitchen Motion", "Kitchen Temperature"], "also when the search itself found 200 better-named things first"
    head = pg.locator(".h", has_text=re.compile("^Kitchen")).last
    assert head.get_by_role("button").get_attribute("aria-label") == "Show all 233: Kitchen"


def test_what_happened_comes_under_a_rooms_group_and_nothing_moves(page):
    pg = page()
    pg.emulate_media(reduced_motion="reduce")
    ask(pg, "hall", 120)
    assert heads(pg)[:3] == ["Top Hit", "Lights", "Hall"] and under(pg, "Hall") == ["Front door", "Hall Motion", "Hall Temperature"]
    pg.evaluate("window.kept = [...document.querySelector('global-search-panel').shadowRoot.querySelectorAll('.row')].pop()")
    y = pg.evaluate("kept.getBoundingClientRect().top")
    pg.wait_for_function("document.querySelector('global-search-panel').shadowRoot.querySelector('.rows').innerText.includes('Activity')")
    h = heads(pg)
    assert h[:3] == ["Top Hit", "Lights", "Hall"] and h.index("Hall") < h.index("Activity") and pg.evaluate("kept.isConnected") and abs(pg.evaluate("kept.getBoundingClientRect().top") - y) < 2
    pg.locator(".h", has_text=re.compile("^Hall")).last.get_by_role("button").tap()
    assert under(pg, "Hall") == ["Front door", "Hall Motion", "Hall Temperature", "Hall motion lights", "Vacuum"], "its automation, in no room but called after it, and its device"


# ---- what is still on its way ----
SLOW = """([type, ms, fail]) => { const h = demo.hass(), ws = h.callWS; demo.el.hass = { ...h, callWS: async (m) => { if (m.type === type || (type === 'all' && m.type !== 'auth/sign_path')) { await new Promise((r) => setTimeout(r, ms)); if (fail) throw new Error('no'); } return ws(m); } }; }"""


def slow(pg, kind, ms, fail=False):
    pg.evaluate(SLOW, [kind, ms, fail])


def loading(pg):
    return pg.evaluate("""() => { const r = document.querySelector('global-search-panel').shadowRoot, seen = (e) => !!e && +getComputedStyle(e).opacity > .3; return { wheel: r.querySelector('.box').classList.contains('busy'), bones: seen(r.querySelector('.bones')), busy: r.querySelector('.rows').getAttribute('aria-busy') }; }""")


def test_a_wheel_and_grey_rows_show_only_while_something_is_on_its_way(page):
    pg = page()
    slow(pg, "logbook/get_events", 1800)
    ask(pg, "hall", 150)
    rows = pg.locator(".row").count()
    assert loading(pg) == {"wheel": True, "bones": False, "busy": "true"}, "a quick answer shows no grey rows: they wait a moment"
    pg.wait_for_timeout(1300)
    assert loading(pg)["bones"] and pg.locator(".row").count() == rows and pg.locator(".lately.wait").count() == 1
    y = pg.evaluate("[...document.querySelector('global-search-panel').shadowRoot.querySelectorAll('.row')].pop().getBoundingClientRect().top")
    pg.wait_for_function("document.querySelector('global-search-panel').shadowRoot.querySelector('.rows').innerText.includes('Activity')")
    assert loading(pg) == {"wheel": False, "bones": False, "busy": "false"} and pg.locator(".bones, .lately.wait").count() == 0
    assert abs(pg.locator(".row").nth(rows - 1).evaluate("(e) => e.getBoundingClientRect().top") - y) < 1, "nothing above moved"


def test_what_happened_shows_the_shape_of_the_answer_at_once(page):
    pg = page()
    slow(pg, "logbook/get_events", 1200)
    ask(pg, "front door today", 600)
    assert loading(pg)["bones"] and pg.locator(".bone.big").count() == 1 and pg.locator(".row").count() == 0
    pg.wait_for_function("document.querySelector('global-search-panel').shadowRoot.querySelectorAll('.row').length > 0")
    assert pg.locator(".bones").count() == 0 and heads(pg)[0] == "Top Hit"


def test_an_answer_that_takes_longer_than_the_rest_still_comes(page):
    pg = page()
    slow(pg, "logbook/get_events", 4200)
    ask(pg, "hall", 3700)
    assert "Runs" in heads(pg) and "Activity" not in heads(pg) and loading(pg)["bones"] and loading(pg)["wheel"], "the others did not wait for it"
    pg.wait_for_function("document.querySelector('global-search-panel').shadowRoot.querySelector('.rows').innerText.includes('Activity')")
    assert heads(pg)[-1] == "Activity" and not loading(pg)["wheel"] and pg.locator(".bones").count() == 0
    assert pg.locator(".lately").inner_text().startswith("Last:")


def test_a_slow_answer_to_an_older_search_is_dropped(page):
    pg = page()
    slow(pg, "logbook/get_events", 3600)
    ask(pg, "hall", 3400)
    ask(pg, "zzz", 5000)
    assert "Activity" not in heads(pg) and pg.locator(".rows .none").inner_text() == "Nothing found for “zzz”" and not loading(pg)["wheel"]


def test_nothing_found_is_not_said_before_everything_was_asked(page):
    pg = page()
    slow(pg, "config_entries/get", 1500)
    ask(pg, "hue bridge", 900)
    text = lambda: pg.evaluate("document.querySelector('global-search-panel').shadowRoot.querySelector('.rows').innerText")
    assert "Nothing found" not in text()
    pg.wait_for_timeout(1500)
    assert not loading(pg)["wheel"] and pg.locator(".bones").count() == 0


def test_the_wheel_stops_when_the_search_is_closed(page):
    pg = page()
    slow(pg, "all", 1500)
    ask(pg, "hall", 100)
    pg.locator(".close").tap()
    pg.wait_for_timeout(200)
    assert loading(pg)["wheel"] is False


def bar_text(pg):
    return pg.evaluate("document.querySelector('global-search-card').shadowRoot.querySelector('span').textContent")


def test_the_bar_shows_what_can_be_typed_once_and_rests(page):
    pg = page()
    first = bar_text(pg)
    seen = []
    for _ in range(90):
        t = bar_text(pg)
        if t not in seen:
            seen.append(t)
        pg.wait_for_timeout(200)
    assert first == "Search your home" and len(seen) == 4 and all(x.startswith("Try “") for x in seen[1:]) and "Try “what is on”" in seen, seen
    assert bar_text(pg) == "Search your home" and pg.locator(".bar").get_attribute("aria-label") == "Search your home"
    for x in seen[1:]:
        ask(pg, x[5:-1], 900)
        assert pg.locator(".row").count() > 0, f"{x} finds something in this home"


def test_the_bar_keeps_its_own_words_when_told_to_or_when_nothing_should_move(page):
    pg = page()
    pg.evaluate("document.querySelector('global-search-card').setConfig({ placeholder: 'Find it' })")
    pg.wait_for_timeout(3800)
    assert bar_text(pg) == "Find it"
    pg = page(reduced_motion="reduce")
    pg.wait_for_timeout(3800)
    assert bar_text(pg) == "Search your home"
