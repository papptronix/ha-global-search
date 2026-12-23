"""Everything a review found that acted on the house when it shouldn't, or got it wrong."""
from playwright.sync_api import expect

from test_find import ask, did, row

DEEP = "document.querySelector('global-search-panel').shadowRoot"


def test_an_answer_counts_only_for_what_was_asked(page):
    pg = page()
    pg.evaluate("demo.set('cover.garage_door', 'open')")
    ask(pg, "garage door")
    b = row(pg, "Garage door").locator(".go")
    b.tap()
    assert b.inner_text() == "Close?"
    pg.wait_for_timeout(700)
    pg.evaluate("demo.set('cover.garage_door', 'closed')")  # someone else was faster
    assert b.inner_text() == "Open"
    b.tap()
    pg.wait_for_timeout(200)
    assert did(pg) == [] and b.inner_text() == "Open?"


def test_a_double_tap_is_one_tap(page):
    pg = page()
    ask(pg, "front door")
    b = row(pg, "Front door").locator(".go").bounding_box()
    for _ in range(2):
        pg.touchscreen.tap(b["x"] + 20, b["y"] + 10)
        pg.wait_for_timeout(90)
    pg.wait_for_timeout(300)
    assert did(pg) == []


def test_after_done_the_next_question_is_asked_too(page):
    pg = page()
    ask(pg, "garage door")
    b = row(pg, "Garage door").locator(".go")
    b.tap(); pg.wait_for_timeout(650); b.tap(); pg.wait_for_timeout(200)
    assert b.inner_text() == "Done"
    b.tap()
    expect(b).to_have_text("Close", timeout=5000)  # (back after 1.6 s)
    b.tap(); pg.wait_for_timeout(200)
    assert len(did(pg)) == 1 and b.inner_text() == "Close?"


def test_the_second_half_of_a_double_tap_hits_nothing_new(page):
    pg = page()
    ask(pg, "kitchen")
    o = row(pg, "Kitchen").locator(".go").bounding_box()
    for _ in range(2):
        pg.touchscreen.tap(o["x"] + 20, o["y"] + 10)
        pg.wait_for_timeout(120)
    assert did(pg) == []
    pg.locator(".close").tap()
    pg.evaluate("localStorage.setItem('global-search-used', JSON.stringify({'script.good_night': [9, Date.now()], 'light.hall_lamp': [8, Date.now()]}))")
    pg.evaluate("document.getElementById('foot').style.cssText = 'position:fixed;left:16px;right:16px;top:60px'")
    b = pg.locator(".bar").bounding_box()
    for _ in range(2):
        pg.touchscreen.tap(b["x"] + 50, b["y"] + 24)
        pg.wait_for_timeout(120)
    assert did(pg) == []


def test_rows_do_not_move_when_the_top_light_goes_on(page):
    pg = page()
    ask(pg, "hall ceiling")
    y = "[..." + DEEP + ".querySelectorAll('.row')].map((r) => Math.round(r.getBoundingClientRect().top))"
    before = pg.evaluate(y)
    pg.locator(".row.big .tg").tap()
    pg.wait_for_timeout(400)
    assert pg.evaluate(y) == before
    assert pg.locator(".row.big .dim").is_visible()


def test_a_slow_device_can_be_switched_back(page):
    pg = page()
    pg.evaluate("() => { const h = demo.hass(); h.callService = async (...a) => { demo.calls.push(a); }; demo.el.hass = h; }")
    ask(pg, "hall ceiling")
    t = pg.locator(".row.big .tg")
    t.tap(); pg.wait_for_timeout(1900)
    assert t.get_attribute("aria-checked") == "true"
    t.tap(); pg.wait_for_timeout(200)
    assert [c[1] for c in did(pg)] == ["turn_on", "turn_off"]


def test_scrolling_over_the_slider_dims_nothing(page):
    pg = page()
    ask(pg, "kitchen ceiling")
    s = pg.locator(".dim input").bounding_box()
    c = pg.context.new_cdp_session(pg)
    x, y = s["x"] + s["width"] * 0.9, s["y"] + 15
    c.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    for i in range(1, 10):
        c.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y - i * 12}]})
    c.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    pg.wait_for_timeout(300)
    assert did(pg) == [] and pg.locator(".dim input").input_value() == "55"


def test_exclude_only_and_confirm_hold_for_the_past_too(page):
    pg = page()
    pg.evaluate("demo.el.setConfig({ exclude: ['lock.*', 'automation.*'] })")
    ask(pg, "last hour")
    text = pg.locator(".rows").inner_text()
    assert "Front door" not in text and "Hall motion" not in text and "Front yard" in text
    pg.locator(".close").tap()
    pg.evaluate("demo.el.setConfig({ only: ['controls'], confirm: ['light.kitchen_*'] })")
    ask(pg, "front last hour")
    assert "Camera events" not in pg.locator(".rows").inner_text()
    ask(pg, "kitchen ceiling")
    assert pg.locator(".dim").count() == 0
    pg.locator(".row.big .tg").tap(); pg.wait_for_timeout(200)
    assert did(pg) == [] and "Tap again" in pg.locator(".row.big").inner_text()


def test_pages_called_like_a_hint_word_are_found(page):
    pg = page()
    for text, title in (("events", "Events"), ("people", "People & users")):
        ask(pg, text)
        assert row(pg, title).count() == 1, text


def test_late_answers_come_once(page):
    pg = page()
    ask(pg, "front", 300)
    pg.keyboard.press("Backspace"); pg.keyboard.type("t")
    pg.wait_for_timeout(900)
    heads = pg.locator("h3").all_inner_texts()
    assert len(heads) == len(set(heads))


def test_the_panel_follows_its_card_and_the_page(page):
    pg = page()
    ask(pg, "tv")
    pg.evaluate("""() => { const c = document.createElement('global-search-card'); c.setConfig({ float: true }); demo.el.replaceWith(c); demo.el = c; demo.set('media_player.tv', 'paused'); c.hass = demo.hass(); }""")
    assert row(pg, "Living room TV").locator(".go").inner_text() == "Play"
    row(pg, "Living room TV").locator(".open").tap()
    assert pg.evaluate("demo.more") == "media_player.tv"
    ask(pg, "tv")
    pg.evaluate("dispatchEvent(new PopStateEvent('popstate'))")
    assert not pg.evaluate(DEEP + ".querySelector('dialog').open")


def test_a_logbook_that_never_answers(page):
    pg = page()
    pg.evaluate("() => { const h = demo.hass(), real = h.callWS; h.callWS = (m) => (m.type === 'logbook/get_events' ? new Promise(() => {}) : real(m)); demo.el.hass = h; }")
    ask(pg, "front door last hour")
    expect(pg.locator(".rows")).to_contain_text("Unlock", timeout=7000)  # (it is waited for 3 s, then the rest is shown)


def test_picture_links_are_signed_again_before_they_expire(page):
    pg = page()
    signed = "demo.calls.filter((c) => c[0] === 'auth/sign_path').length"
    ask(pg, "front"); n = pg.evaluate(signed)
    ask(pg, "fron"); assert pg.evaluate(signed) == n
    pg.evaluate("() => { const now = Date.now.bind(Date); Date.now = () => now() + 50 * 60000; }")
    ask(pg, "front"); assert pg.evaluate(signed) > n


def test_renamed_things_are_found_by_their_new_name(page):
    pg = page()
    ask(pg, "coffee")
    pg.locator(".close").tap()
    pg.evaluate("demo.set('switch.coffee', 'off', { friendly_name: 'Espresso' })")
    ask(pg, "espresso")
    assert row(pg, "Espresso").count() == 1


def test_a_screen_reader_hears_the_question(page):
    pg = page()
    ask(pg, "front door")
    b = row(pg, "Front door").locator(".go")
    b.tap()
    assert "Unlock?" in b.get_attribute("aria-label") and "Unlock?" in pg.locator("[role=status]").inner_text()
