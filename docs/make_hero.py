"""docs/hero.gif, what the README opens with: a search typed letter by letter, on the made-up home of make_pictures.py.
hero.png is its best moment, for where nothing moves. Run after a build: python docs/make_hero.py (needs ffmpeg and a Mac's Didot)"""
import subprocess
import tempfile
from pathlib import Path

from make_pictures import HOME, NOW, URL
from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
W, H = 1000, 690
PAGE = """body > * { display: none !important; } html, body { margin: 0; height: 100%%; overflow: hidden; background: radial-gradient(760px 520px at 50%% 52%%, #1d1f2e 0, #0c0c12 62%%, #060608 100%%) !important; }
  body > h1 { display: block !important; position: fixed; z-index: 9; top: 34px; left: 0; right: 0; margin: 0; text-align: center; font: 400 50px/1.2 Didot, 'Bodoni 72', serif; letter-spacing: 1px; background: linear-gradient(#f9ebb8, #d8ad48 55%%, #a8781f); -webkit-background-clip: text; color: transparent; }
  body > global-search-panel { display: block !important; }"""
SHEET = ".dot { position: fixed; z-index: 10; pointer-events: none; width: 46px; height: 46px; margin: -23px; border-radius: 50%%; background: #ffffff66; box-shadow: 0 0 0 1.5px #ffffffb0, 0 2px 10px #0006; opacity: 0; } .glass { background: none !important; } .sheet { top: 128px !important; max-height: 500px !important; width: 760px !important; margin-left: -380px !important; } .close { display: none !important; } .list { mask-image: linear-gradient(#000 86%%, transparent); -webkit-mask-image: linear-gradient(#000 86%%, transparent); }"


def film(shoot, out, still, width=W):
    """shoot(frame): frame(ms, still=False) takes the page as it is and shows it that long."""
    with tempfile.TemporaryDirectory() as t:
        shots, best = [], [None]

        def frame(pg, ms, keep=False):
            f = f"{t}/{len(shots):04}.png"
            pg.screenshot(path=f, caret="initial")
            shots.append((f, ms))
            if keep:
                best[0] = f

        shoot(frame)
        Path(f"{t}/list").write_text("".join(f"file '{f}'\nduration {ms / 1000}\n" for f, ms in shots) + f"file '{shots[-1][0]}'\n")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{t}/list", "-vf", f"scale={width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=200:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", "-fps_mode", "vfr", str(out)], check=True)
        still.write_bytes(Path(best[0]).read_bytes())
        print("made", out, out.stat().st_size // 1024, "KB", len(shots), "frames")


def main():
    server = subprocess.Popen(["node", "demo/serve.mjs"], cwd=HERE.parent, stdout=subprocess.PIPE)
    server.stdout.readline()
    try:
        with sync_playwright() as p:
            b = p.webkit.launch()
            pg = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1.6)
            pg.clock.install(time=NOW)
            pg.goto(URL)
            pg.wait_for_function("window.demo")
            pg.evaluate(HOME)
            pg.locator(".bar").click()
            pg.add_style_tag(content=PAGE.replace("%%", "%"))
            pg.evaluate("""([css]) => { const s = document.createElement('style'); s.textContent = css; document.querySelector('global-search-panel').shadowRoot.append(s); document.body.insertAdjacentHTML('beforeend', '<h1>Find anything in your home.</h1>'); const dot = document.createElement('div'); dot.className = 'dot'; s.parentNode.querySelector('dialog').append(dot);
              const h = demo.el._hass, act = h.callService; demo.el.hass = { ...h, callService: async (d, s, x) => { const st = { ...demo.el._hass.states }; for (const e of [].concat(x.entity_id)) st[e] = { ...st[e], state: s === 'turn_off' ? 'off' : 'on' }; demo.el.hass = { ...demo.el._hass, states: st }; } }; }""", [SHEET.replace("%%", "%")])
            field = pg.locator("global-search-panel input[type=text]")

            def shoot(frame):
                def tap(what):
                    r = what.bounding_box()
                    dot = "([x, y, o]) => { const d = document.querySelector('global-search-panel').shadowRoot.querySelector('.dot'); d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.opacity = o; }"
                    at = [r["x"] + r["width"] / 2, r["y"] + r["height"] / 2]
                    pg.evaluate(dot, [*at, 1])
                    frame(pg, 260)
                    what.click()
                    pg.wait_for_timeout(330)
                    frame(pg, 220)
                    pg.evaluate(dot, [*at, 0])

                def write(text, hold, keep=False):
                    for i in range(1, len(text) + 1):
                        field.fill(text[:i])
                        pg.wait_for_timeout(60)
                        frame(pg, 105 if text[i - 1] != " " else 150)
                    pg.wait_for_timeout(900)
                    frame(pg, hold, keep)

                pg.wait_for_timeout(500)
                field.fill("")
                pg.wait_for_timeout(300)
                frame(pg, 900)
                write("kitchen", 1500, True)
                tap(pg.locator("global-search-panel .top .tg").first)
                frame(pg, 1100)
                field.fill("")
                frame(pg, 250)
                write("what is on", 1900)
                field.fill("")
                frame(pg, 250)
                write("front door today", 2300)

            film(shoot, HERE / "hero.gif", HERE / "hero.png")
            b.close()
    finally:
        server.kill()


if __name__ == "__main__":
    main()
