"""A thing with a page of its own opens that page: a TV's remote, found by the TV's name."""
import pytest

from test_find import ask, did, heads, put, row, under

PAGES = [{"title": "Living room TV", "path": "tv-living", "subview": True, "icon": "mdi:television"}, {"title": "Cinema", "path": "cinema", "subview": True}]


def pages(pg, more=PAGES):
    pg.evaluate("(more) => demo.views.push(...more)", more)


def top(pg):
    return pg.evaluate("document.querySelector('global-search-panel').shadowRoot.querySelector('.g.top .t')?.textContent")


def test_a_tv_with_a_page_of_its_own_opens_it(page):
    pg = page()
    pages(pg)
    ask(pg, "living room tv")
    assert top(pg) == "Living room TV"
    r = row(pg, "Living room TV")
    assert r.locator(".go").inner_text() == "Open", "it plays, but its page does more than Pause"
    assert r.locator(".s").inner_text().startswith("TV")
    assert "Pages" not in heads(pg), "its page is not a second result"
    r.locator(".open").tap()
    assert pg.evaluate("demo.went") == "/home/tv-living" and pg.evaluate("demo.more") is None and did(pg) == []


def test_the_button_opens_the_page_too_and_so_does_the_kind_word(page):
    pg = page()
    pages(pg)
    ask(pg, "tv")
    assert top(pg) == "Living room TV"
    pg.wait_for_timeout(500)
    row(pg, "Living room TV").locator(".go").tap()
    assert pg.evaluate("demo.went") == "/home/tv-living" and did(pg) == []


def test_without_a_page_a_tv_is_as_before(page):
    pg = page()
    ask(pg, "living room tv")
    assert row(pg, "Living room TV").locator(".go").inner_text() == "Pause"
    row(pg, "Living room TV").locator(".open").tap()
    assert pg.evaluate("demo.more") == "media_player.tv" and pg.evaluate("demo.went") is None


def test_a_page_without_a_tab_is_found_as_a_page(page):
    pg = page()
    pages(pg)
    ask(pg, "cinema")
    assert row(pg, "Cinema").locator(".s").inner_text() == "Page · Home"
    row(pg, "Cinema").locator(".open").tap()
    assert pg.evaluate("demo.went") == "/home/cinema"


def test_something_to_switch_keeps_its_switch_and_the_row_opens_its_page(page):
    pg = page()
    pages(pg, [{"title": "Kitchen Lamp", "path": "lamp", "subview": True}, {"title": "Movie night", "path": "movie", "subview": True}])
    ask(pg, "kitchen lamp")
    r = row(pg, "Kitchen Lamp")
    assert r.locator(".tg").get_attribute("aria-checked") == "false"
    pg.wait_for_timeout(500)
    r.locator(".tg").tap()
    pg.wait_for_timeout(200)
    assert did(pg) == [["light", "turn_on", {"entity_id": "light.kitchen_lamp"}]] and pg.evaluate("demo.went") is None
    r.locator(".open").tap()
    assert pg.evaluate("demo.went") == "/home/lamp"
    pg2 = page()
    pages(pg2, [{"title": "Movie night", "path": "movie", "subview": True}])
    ask(pg2, "movie night")
    assert row(pg2, "Movie night").locator(".go").inner_text() == "Activate", "a scene still runs from its button"
    row(pg2, "Movie night").locator(".open").tap()
    assert pg2.evaluate("demo.went") == "/home/movie"


def test_the_card_can_be_told_which_page_is_whose(page):
    pg = page()
    pages(pg)
    pg.evaluate("demo.el.setConfig({ float: true, pages: { 'media_player.tv': '/home/cinema' } })")
    ask(pg, "living room tv")
    assert row(pg, "Living room TV").locator(".go").inner_text() == "Open"
    row(pg, "Living room TV").locator(".open").tap()
    assert pg.evaluate("demo.went") == "/home/cinema", "what the card was told wins over a page of the same name"
    ask(pg, "cinema")
    assert row(pg, "Cinema").locator(".s").inner_text() == "Page · Home", "the page is still found by its own name"
    for bad in ('["/home/cinema"]', '{ "media_player.tv": "cinema" }', '{ "media_player.tv": 3 }', '"x"', '{ "media_player.tv": "//elsewhere.example/x" }', '{ "media_player.tv": "/\\\\elsewhere.example/x" }'):
        assert pg.evaluate(f"(() => {{ try {{ demo.el.setConfig({{ pages: {bad} }}); return 'taken'; }} catch (e) {{ return e.message; }} }})()") != "taken", bad
    pg.evaluate("demo.el.setConfig({ float: true })")


def test_a_guest_gets_a_things_page_too(page):
    pg = page("guest")
    pages(pg)
    ask(pg, "living room tv")
    row(pg, "Living room TV").locator(".open").tap()
    assert pg.evaluate("demo.went") == "/home/tv-living"


def test_a_page_called_like_a_room_is_the_rooms_not_its_speakers(page):
    pg = page()
    put(pg, [["media_player.kitchen", "playing", "Kitchen", "kitchen"]])
    pages(pg, [{"title": "Kitchen", "path": "room-kitchen", "subview": True}])
    ask(pg, "kitche"); ask(pg, "kitchen")
    assert pg.locator(".g.top .row.big .t").inner_text() == "Kitchen" and under(pg, "Pages") == ["Kitchen"], "the page is listed as a page"
    speaker = pg.locator(".row").filter(has=pg.locator(".s", has_text="Playing")).first
    assert speaker.locator(".go").inner_text() == "Pause", "the speaker keeps its button"


def test_a_tv_and_its_box_with_one_page_are_one_tv(page):
    pg = page()
    put(pg, [["media_player.a_box", "playing", "A streaming box", "living_room", {"device_class": "receiver"}], ["media_player.den_tv", "off", "Den TV"]])
    pages(pg)
    pg.evaluate("demo.el.setConfig({ float: true, pages: { 'media_player.a_box': '/home/tv-living' } })")
    ask(pg, "t"); ask(pg, "tv")
    names = pg.evaluate("[...document.querySelector('global-search-panel').shadowRoot.querySelectorAll('.row .t')].map((x) => x.textContent)")
    assert top(pg) == "Living room TV" and under(pg, "TVs") == ["Den TV"] and "A streaming box" not in names, "the box is not a second TV"
    ask(pg, "streaming box")
    assert top(pg) == "A streaming box" and row(pg, "A streaming box").locator(".go").inner_text() == "Open", "by its own name it is found, and opens the TV's page"
    pg.evaluate("demo.el.setConfig({ float: true })")
