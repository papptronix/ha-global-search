"""A folded phone with its clock at the side of the screen (iPhone Duo): the bar of a footer is a button in the strip under the clock."""
import pytest

# The footer as Home Assistant builds it, with the card in it, on a screen with these margins.
FOOTER = """async ([right, left, tag]) => { const root = document.documentElement.style; root.setProperty('--safe-area-inset-right', right); root.setProperty('--safe-area-inset-left', left);
  document.getElementById('foot').remove(); const f = document.createElement(tag); f.id = 'foot'; f.style.cssText = `position:fixed;bottom:98px;left:18px;right:calc(18px + ${right})`; const c = document.createElement('global-search-card');
  c.setConfig({ float: true }); c.hass = demo.hass(); f.append(c); document.body.append(f); await new Promise((r) => setTimeout(r, 300)); }"""


def box(pg):
    return pg.evaluate("() => { const r = document.querySelector('global-search-card').shadowRoot.querySelector('.bar').getBoundingClientRect(); return [r.left, r.right, r.width, r.bottom, document.querySelector('#foot').getBoundingClientRect().height]; }")


def test_in_the_strip_it_is_a_button_on_the_bar_s_own_line(page):
    pg = page(size=(466, 678))
    pg.evaluate(FOOTER, ["84px", "0px", "hui-view-footer"])
    left, right, width, bottom, height = box(pg)
    assert width == 48 and 466 - 84 < left and right == 466 - 24, "under the middle of the clock"
    assert bottom == 678 - 98 and height == 0, "on the line the bar stands on, and the page has the bar's place"
    pg.locator("global-search-card .bar").tap()
    pg.wait_for_timeout(600)
    field = pg.locator("input").first.bounding_box()
    assert field["y"] > 678 / 2 and field["x"] + field["width"] <= 466 - 84, "the search opens as everywhere: its field at the bottom, clear of the strip"


@pytest.mark.parametrize("right, left, tag", [("0px", "0px", "hui-view-footer"), ("59px", "59px", "hui-view-footer"), ("84px", "0px", "div")])
def test_elsewhere_it_stays_a_bar(page, right, left, tag):
    pg = page(size=(466, 678))
    pg.evaluate(FOOTER, [right, left, tag])
    assert box(pg)[2] > 250 and box(pg)[4] == 48, "no strip; a camera's margin on both sides; not in a footer"


def test_it_is_a_bar_again_when_the_phone_unfolds(page):
    pg = page(size=(466, 678))
    pg.evaluate(FOOTER, ["84px", "0px", "hui-view-footer"])
    assert box(pg)[2] == 48
    pg.evaluate("document.documentElement.style.setProperty('--safe-area-inset-right', '0px')")
    pg.set_viewport_size({"width": 669, "height": 951})
    pg.wait_for_timeout(300)
    assert box(pg)[2] > 400
