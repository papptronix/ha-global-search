"""One browser and the demo's pretend Home Assistant. Run: npm run build && pytest test_browser"""
import subprocess

import pytest
from playwright.sync_api import sync_playwright


@pytest.fixture(scope="session")
def browsers():
    server = subprocess.Popen(["node", "demo/serve.mjs"], stdout=subprocess.PIPE)
    server.stdout.readline()
    with sync_playwright() as p:
        yield {}, p
    server.kill()


@pytest.fixture
def page(browsers):
    open_, p = browsers
    pages = []

    def make(query="", phone=True, engine="chromium", init=None, size=None, **more):
        """init: a script that runs in the page before anything else (an older browser, played). more: for the browser's context."""
        b = open_.setdefault(engine, None) or getattr(p, engine).launch()
        open_[engine] = b
        ctx = b.new_context(viewport={"width": 402, "height": 780}, has_touch=True, is_mobile=True, **more) if phone else b.new_context(viewport={"width": 1200, "height": 800}, **more)
        # A computer has a pointer that hovers and a phone has none, whatever machine the tests run on (a server
        # without a mouse says "none" for both): the card asks the browser, so the answer is given here.
        ctx.add_init_script("{ const real = window.matchMedia.bind(window); window.matchMedia = (q) => (q === '(hover: hover)' ? { matches: %s, media: q, addEventListener() {}, removeEventListener() {} } : real(q)); }" % ("false" if phone else "true"))
        if init:
            ctx.add_init_script(init)
        pg = ctx.new_page()
        if size:
            pg.set_viewport_size({"width": size[0], "height": size[1]})
        pg.set_default_timeout(4000)
        pg.problems = []
        pg.on("pageerror", lambda e: pg.problems.append(str(e)))
        pg.goto("http://127.0.0.1:8098/demo/?" + query)
        pg.wait_for_function("window.demo")
        pages.append((pg, ctx))
        return pg

    yield make
    for pg, ctx in pages:
        assert pg.problems == [] and pg.evaluate("window.bad") is None
        ctx.close()
