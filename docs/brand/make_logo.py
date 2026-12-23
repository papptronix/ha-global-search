"""The logo: icon.svg and logo.svg, and icon.png / logo@2x.png for the README. Run: python docs/brand/make_logo.py (needs a Mac's Didot)"""
import math
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
CX, CY, R, T = 226, 226, 112, 40  # the lens: centre, radius, thickness of its ring
A = math.radians(45)              # the handle leaves the ring towards the lower right
HX0, HY0 = CX + (R + T / 2 - 6) * math.cos(A), CY + (R + T / 2 - 6) * math.sin(A)
HX1, HY1 = 404, 404


def star(x, y, r):
    k = r * 0.22
    return f"M{x},{y - r} Q{x + k},{y - k} {x + r},{y} Q{x + k},{y + k} {x},{y + r} Q{x - k},{y + k} {x - r},{y} Q{x - k},{y - k} {x},{y - r} Z"


ICON = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.38" r="0.75"><stop offset="0" stop-color="#23201b"/><stop offset="0.6" stop-color="#0d0c0a"/><stop offset="1" stop-color="#030303"/></radialGradient>
    <linearGradient id="metal" gradientUnits="userSpaceOnUse" x1="80" y1="70" x2="400" y2="420"><stop offset="0" stop-color="#6b4709"/><stop offset="0.14" stop-color="#c8922a"/><stop offset="0.27" stop-color="#fff4c2"/><stop offset="0.36" stop-color="#e2b54a"/><stop offset="0.5" stop-color="#7d560f"/><stop offset="0.63" stop-color="#d9a940"/><stop offset="0.74" stop-color="#fff0b0"/><stop offset="0.86" stop-color="#b9862a"/><stop offset="1" stop-color="#5e3e08"/></linearGradient>
    <linearGradient id="handle" gradientUnits="userSpaceOnUse" x1="{HX0 - 22:.0f}" y1="{HY0 + 22:.0f}" x2="{HX0 + 22:.0f}" y2="{HY0 - 22:.0f}"><stop offset="0" stop-color="#5e3e08"/><stop offset="0.3" stop-color="#c8922a"/><stop offset="0.52" stop-color="#fff0b0"/><stop offset="0.75" stop-color="#d9a940"/><stop offset="1" stop-color="#6b4709"/></linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d98a" stop-opacity=".85"/><stop offset=".5" stop-color="#7a5512" stop-opacity=".45"/><stop offset="1" stop-color="#f3d98a" stop-opacity=".75"/></linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffd877" stop-opacity=".16"/><stop offset="1" stop-color="#ffd877" stop-opacity="0"/></radialGradient>
    <radialGradient id="sky" cx="0.5" cy="0.32" r="0.7"><stop offset="0" stop-color="#1a1c2c"/><stop offset="0.7" stop-color="#0a0b12"/><stop offset="1" stop-color="#050507"/></radialGradient>
    <radialGradient id="innershade" cx="0.5" cy="0.5" r="0.5"><stop offset="0.8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".65"/></radialGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fffbe8" stop-opacity="0"/><stop offset="0.5" stop-color="#fffbe8" stop-opacity=".75"/><stop offset="1" stop-color="#fffbe8" stop-opacity="0"/></linearGradient>
    <radialGradient id="twinkle" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff3c8" stop-opacity=".8"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
  </defs>
  <rect x="8" y="8" width="496" height="496" rx="112" fill="url(#bg)"/>
  <rect x="19" y="19" width="474" height="474" rx="101" fill="none" stroke="url(#rim)" stroke-width="2.5"/>
  <circle cx="{CX}" cy="{CY}" r="{R + 62}" fill="url(#glow)"/>
  <!-- the handle, under the ring -->
  <path d="M{HX0:.1f},{HY0:.1f} L{HX1},{HY1}" stroke="#2a1c05" stroke-opacity=".8" stroke-width="50" stroke-linecap="round"/>
  <path d="M{HX0:.1f},{HY0:.1f} L{HX1},{HY1}" stroke="url(#handle)" stroke-width="44" stroke-linecap="round"/>
  <!-- the lens -->
  <circle cx="{CX}" cy="{CY}" r="{R - T / 2 + 2}" fill="url(#sky)"/>
  <circle cx="{CX}" cy="{CY}" r="{R - T / 2 + 2}" fill="url(#innershade)"/>
  <circle cx="{CX}" cy="{CY}" r="{R}" fill="none" stroke="url(#metal)" stroke-width="{T}"/>
  <circle cx="{CX}" cy="{CY}" r="{R + T / 2}" fill="none" stroke="#3b2805" stroke-opacity=".75" stroke-width="1.5"/>
  <circle cx="{CX}" cy="{CY}" r="{R - T / 2}" fill="none" stroke="#3b2805" stroke-opacity=".7" stroke-width="2"/>
  <circle cx="{CX}" cy="{CY}" r="{R + T / 2 - 8}" fill="none" stroke="#fff8dc" stroke-opacity=".35" stroke-width="2"/>
  <path d="M{CX - 92} {CY - 70} A 116 116 0 0 1 {CX + 92} {CY - 70}" fill="none" stroke="url(#sheen)" stroke-width="6" stroke-linecap="round" opacity=".55"/>
  <!-- the one thing you were looking for -->
  <circle cx="{CX}" cy="{CY}" r="54" fill="url(#twinkle)"/>
  <path d="{star(CX, CY, 34)}" fill="#fffbe6"/>
  <circle cx="{CX - 52}" cy="{CY - 34}" r="2.4" fill="#f3d98a" opacity=".6"/><circle cx="{CX + 50}" cy="{CY - 44}" r="2.6" fill="#f3d98a" opacity=".7"/><circle cx="{CX + 40}" cy="{CY + 52}" r="2.2" fill="#f3d98a" opacity=".5"/><circle cx="{CX - 44}" cy="{CY + 46}" r="1.8" fill="#f3d98a" opacity=".45"/>
</svg>
'''
W = 1190
LOGO = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} 256" width="{W}" height="256">
  <defs><linearGradient id="word" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e3a1"/><stop offset="0.45" stop-color="#d8ad48"/><stop offset="0.55" stop-color="#b8862a"/><stop offset="1" stop-color="#8e6214"/></linearGradient></defs>
  {ICON.replace('width="512" height="512"', 'x="0" y="0" width="256" height="256"', 1)}
  <text x="306" y="168" font-family="Didot, 'Bodoni 72', serif" font-size="126" letter-spacing="4" fill="url(#word)">Global Search</text>
</svg>
'''
(HERE / "icon.svg").write_text(ICON)
(HERE / "logo.svg").write_text(LOGO)
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, svg, w, h in (("icon", ICON, 512, 512), ("logo@2x", LOGO, W, 256)):
        pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=1 if name == "icon" else 1.5)
        pg.set_content(f"<style>*{{margin:0}}svg{{display:block}}</style>{svg}")
        pg.screenshot(path=str(HERE / f"{name}.png"), omit_background=True)
    b.close()
print("made", [f.name for f in HERE.iterdir()])
