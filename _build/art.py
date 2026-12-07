#!/usr/bin/env python3
"""Draws the site's illustrations (assets/img/art/*.svg) and renders its PNG images with rsvg-convert:
the Open Graph card (assets/img/og-en.png; a Dutch one is ready in card()) and apple-touch-icon.png.

Original artwork, made here, in Divengine's colours (navy, black, grey, white, a steel blue accent):
flat, faceless figures of different ages, skin tones and hair, on the site's
motif of learning paths. No photographs, no stock images. Run it after changing a drawing or a card:
    python3 _build/art.py        (Python 3; PNGs need rsvg-convert, from librsvg)
"""
import pathlib
import shutil
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
ART = ROOT / "assets" / "img" / "art"

NAVY = "#142846"
STEEL = "#3D5A87"
MIST = "#E3E7EE"
ACCENT = "#8FA6CC"
SLATE = "#5A6A84"
CLOUD = "#E9EDF3"
PAPER = "#FFFFFF"
INK = "#0C0F16"

SKIN = ["#5A3825", "#8D5524", "#B97A4B", "#D9A066", "#F1C9A0"]
HAIR = {"black": "#1E1A18", "brown": "#4A3326", "grey": "#B9B4AC"}


def person(cx, cy, s, skin, hair, style, shirt, extra=""):
    """A bust: head centred on (cx, cy), scale s. style: short, long, curly, bun, hijab, cap."""
    def P(*pts):
        return " ".join(f"{cx + x * s:.1f} {cy + y * s:.1f}" if isinstance(x, (int, float)) else x for x, y in pts)
    out = []
    # The body runs well below the frame: scenes and badges clip it at their edge.
    body = (f'<path d="M{P((-36, 220))} L{P((-36, 60))} C{P((-36, 42))} {P((-22, 30))} {P((0, 30))} '
            f'C{P((22, 30))} {P((36, 42))} {P((36, 60))} L{P((36, 220))} Z" fill="{shirt}"/>')
    if style == "hijab":
        out.append(body)
        out.append(f'<path d="M{P((-25, 34))} C{P((-30, 0))} {P((-26, -30))} {P((0, -30))} '
                   f'C{P((26, -30))} {P((30, 0))} {P((25, 34))} C{P((12, 42))} {P((-12, 42))} {P((-25, 34))} Z" fill="{hair}"/>')
        out.append(f'<ellipse cx="{cx:.1f}" cy="{cy + 2 * s:.1f}" rx="{14 * s:.1f}" ry="{16 * s:.1f}" fill="{skin}"/>')
        return "".join(out) + extra
    if style == "long":
        out.append(f'<path d="M{P((-23, 30))} L{P((-23, -2))} C{P((-23, -30))} {P((23, -30))} {P((23, -2))} '
                   f'L{P((23, 30))} Z" fill="{hair}"/>')
    out.append(body)
    out.append(f'<rect x="{cx - 7 * s:.1f}" y="{cy + 12 * s:.1f}" width="{14 * s:.1f}" height="{20 * s:.1f}" fill="{skin}"/>')
    out.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{20 * s:.1f}" fill="{skin}"/>')
    if style in ("short", "bun", "long", "cap"):
        out.append(f'<path d="M{P((-20.5, -1))} C{P((-22, -27))} {P((22, -27))} {P((20.5, -1))} '
                   f'C{P((14, -13))} {P((-8, -15))} {P((-20.5, -1))} Z" fill="{hair}"/>')
    if style == "bun":
        out.append(f'<circle cx="{cx + 4 * s:.1f}" cy="{cy - 24 * s:.1f}" r="{8.5 * s:.1f}" fill="{hair}"/>')
    if style == "curly":
        import math
        for i in range(9):
            a = math.radians(195 + i * 18.75)
            out.append(f'<circle cx="{cx + 17 * s * math.cos(a):.1f}" cy="{cy + 17 * s * math.sin(a):.1f}" '
                       f'r="{8.5 * s:.1f}" fill="{hair}"/>')
    return "".join(out) + extra


def glasses(cx, cy, s):
    return (f'<g fill="none" stroke="{INK}" stroke-width="{1.6 * s:.1f}">'
            f'<circle cx="{cx - 7 * s:.1f}" cy="{cy + 1 * s:.1f}" r="{5 * s:.1f}"/>'
            f'<circle cx="{cx + 7 * s:.1f}" cy="{cy + 1 * s:.1f}" r="{5 * s:.1f}"/>'
            f'<path d="M{cx - 2 * s:.1f} {cy + 1 * s:.1f}h{4 * s:.1f}"/></g>')


def badge(uid, cx, cy, r, bg, figures):
    """A round portrait: figures clipped to a circle."""
    return (f'<clipPath id="{uid}"><circle cx="{cx}" cy="{cy}" r="{r}"/></clipPath>'
            f'<circle cx="{cx}" cy="{cy}" r="{r + 5}" fill="{PAPER}"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{bg}"/>'
            f'<g clip-path="url(#{uid})">{figures}</g>')


# Small line icons, 24 units wide, drawn around (0, 0)
ICONS = {
    "book": '<path d="M-10 -7c4-2 7-2 10 0v15c-3-2-6-2-10 0zM10 -7c-4-2-7-2-10 0v15c3-2 6-2 10 0z"/>',
    "flask": '<path d="M-3 -10h6M-2 -10v6l-7 12c-1 2 0 3 2 3h14c2 0 3-1 2-3l-7-12v-6M-5 4h10"/>',
    "bulb": '<path d="M-4 7h8M-3 10h6M-4 4c0-3-5-5-5-10a9 9 0 0 1 18 0c0 5-5 7-5 10z"/>',
    "graph": '<circle cx="-7" cy="5" r="3"/><circle cx="7" cy="-6" r="3"/><circle cx="8" cy="8" r="3"/>'
             '<circle cx="-6" cy="-8" r="3"/><path d="M-5 3l10-7M-6 -5v7M-4 6l9 2M8 -3v8"/>',
    "chart": '<path d="M-10 10h20M-7 10v-6M-1 10v-11M5 10v-16"/>',
    "sprout": '<path d="M0 10v-9M0 1c-1-6-6-8-10-7 0 5 4 8 10 7zM0 -1c1-6 6-8 10-7 0 5-4 8-10 7z"/>',
    "atom": '<ellipse rx="11" ry="4.5"/><ellipse rx="11" ry="4.5" transform="rotate(60)"/>'
            '<ellipse rx="11" ry="4.5" transform="rotate(-60)"/><circle r="1.6"/>',
    "flag": '<path d="M-7 11v-21M-7 -10h14l-3 5 3 5h-14"/>',
    "compass": '<circle r="10"/><path d="M4 -4l-2 6-6 2 2-6z"/>',
}


def icon(name, cx, cy, r=22, color=NAVY, bg="#FFFFFF"):
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{bg}" stroke="{MIST}" stroke-width="2"/>'
            f'<g transform="translate({cx} {cy}) scale({r / 22:.2f})" fill="none" stroke="{color}" '
            f'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</g>')


def sun(cx, cy, r):
    rays = "".join(f'<path d="M0 {-r - 8}v-10" transform="rotate({a})"/>' for a in range(0, 360, 45))
    return (f'<g transform="translate({cx} {cy})"><circle r="{r}" fill="{ACCENT}"/>'
            f'<g stroke="{ACCENT}" stroke-width="4" stroke-linecap="round">{rays}</g></g>')


def svg(w, h, body, label):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" '
            f'role="img" aria-label="{label}">{body}</svg>\n')


def hero():
    paths = (
        f'<path d="M30 470 C190 450 170 320 300 312 S470 190 560 96" fill="none" stroke="{STEEL}" stroke-width="5" stroke-linecap="round"/>'
        f'<path d="M30 372 C150 352 220 420 330 392 S520 270 560 96" fill="none" stroke="{ACCENT}" stroke-width="5" stroke-dasharray="2 12" stroke-linecap="round"/>'
        f'<path d="M110 510 C260 510 380 430 418 314 S520 156 560 96" fill="none" stroke="{SLATE}" stroke-width="4" stroke-dasharray="14 10" stroke-linecap="round" opacity=".8"/>'
    )
    blobs = (f'<path d="M80 120 C160 30 330 40 400 110 S560 230 520 330 S330 470 200 430 S10 220 80 120Z" fill="{MIST}" opacity=".55"/>'
             f'<circle cx="540" cy="420" r="70" fill="{CLOUD}"/>')
    people = (
        badge("h1", 120, 420, 50, CLOUD, person(120, 410, 0.95, SKIN[1], HAIR["black"], "curly", ACCENT))
        + badge("h2", 300, 300, 54, "#EEF1F6", person(300, 290, 1.05, SKIN[3], HAIR["black"], "long", STEEL))
        + badge("h3", 440, 400, 50, CLOUD, person(440, 390, 1.0, SKIN[2], SLATE, "hijab", NAVY))
        + badge("h4", 210, 170, 50, "#EEF1F6", person(210, 160, 1.0, SKIN[4], HAIR["brown"], "short", SLATE)
                + glasses(210, 160, 1.0))
    )
    icons = icon("book", 360, 180) + icon("flask", 500, 250) + icon("bulb", 90, 280) + icon("graph", 300, 450)
    dots = "".join(f'<circle cx="{x}" cy="{y}" r="6" fill="{c}"/>' for x, y, c in
                   ((170, 395, STEEL), (372, 270, STEEL), (470, 302, ACCENT), (520, 170, SLATE)))
    return svg(640, 540, blobs + paths + dots + sun(560, 96, 26) + people + icons,
               "Learning paths of different people, a child, a young woman, a woman in a hijab and a man "
               "with glasses, rising towards the same sun")


def scene(uid, bg, figures, icons):
    return (f'<rect x="20" y="20" width="440" height="300" rx="40" fill="{bg}"/>'
            f'<clipPath id="{uid}"><rect x="20" y="20" width="440" height="300" rx="40"/></clipPath>'
            f'<g clip-path="url(#{uid})">{figures}</g>{icons}')


def early():
    figs = (person(190, 170, 1.55, SKIN[0], HAIR["black"], "bun", STEEL)
            + person(300, 215, 1.05, SKIN[1], HAIR["black"], "curly", ACCENT))
    blocks = (f'<rect x="352" y="284" width="34" height="34" rx="5" fill="{SLATE}"/>'
              f'<rect x="390" y="284" width="34" height="34" rx="5" fill="{ACCENT}"/>'
              f'<rect x="371" y="248" width="34" height="34" rx="5" fill="{NAVY}"/>')
    body = scene("e", "#EEF1F6", figs + blocks, icon("sprout", 80, 80) + icon("compass", 400, 70) + icon("atom", 70, 250))
    return svg(480, 340, body, "A mother and a young child exploring together, with building blocks, a sprout and a compass")


def youth():
    figs = (person(180, 175, 1.25, SKIN[2], HAIR["black"], "short", NAVY)
            + person(300, 180, 1.2, SKIN[4], HAIR["brown"], "long", SLATE))
    net = (f'<g stroke="{STEEL}" stroke-width="3" fill="{PAPER}"><path d="M370 110 L420 150 L380 200 L430 240" fill="none"/>'
           f'<circle cx="370" cy="110" r="9"/><circle cx="420" cy="150" r="9"/><circle cx="380" cy="200" r="9"/><circle cx="430" cy="240" r="9"/></g>')
    body = scene("y", "#E8EDF5", figs + net, icon("atom", 80, 80) + icon("graph", 70, 250) + icon("bulb", 250, 60))
    return svg(480, 340, body, "Two teenagers with a network of connected ideas, an atom and a light bulb")


def mentoring():
    figs = (person(170, 170, 1.35, SKIN[3], HAIR["grey"], "short", INK) + glasses(170, 170, 1.35)
            + person(300, 180, 1.25, SKIN[1], SLATE, "hijab", STEEL))
    rise = f'<path d="M330 300 C370 280 380 230 410 200 S440 140 440 120" fill="none" stroke="{ACCENT}" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 11"/>'
    body = scene("m", "#E9EDF3", figs + rise, icon("book", 80, 80) + icon("flag", 430, 90) + icon("compass", 70, 250))
    return svg(480, 340, body, "An older mentor with glasses and a young woman in a hijab, with a book, a compass and a path to a flag")


def enterprise():
    figs = (person(140, 190, 1.1, SKIN[4], HAIR["brown"], "bun", NAVY)
            + person(240, 175, 1.2, SKIN[0], HAIR["black"], "short", SLATE)
            + person(340, 190, 1.1, SKIN[2], HAIR["black"], "long", STEEL))
    bars = (f'<g fill="{ACCENT}"><rect x="380" y="70" width="16" height="40" rx="3"/>'
            f'<rect x="402" y="55" width="16" height="55" rx="3"/><rect x="424" y="38" width="16" height="72" rx="3"/></g>')
    body = scene("n", "#E6EAF1", figs + bars, icon("graph", 80, 80) + icon("bulb", 70, 250))
    return svg(480, 340, body, "A team of three colleagues of different backgrounds, with rising bars and connected ideas")


def card(lang):
    t = {"en": ("Divengine Virtual Institute", "Beyond courses. Beyond classrooms.",
                "A new educational initiative, now in development"),
         "nl": ("Divengine Virtual Institute", "Meer dan cursussen. Verder dan het klaslokaal.",
                "Een nieuw educatief initiatief, in ontwikkeling")}[lang]
    mark = (ROOT / "assets" / "img" / "mark.svg").read_text().split(">", 1)[1].rsplit("</svg>", 1)[0]
    art = hero().split(">", 1)[1].rsplit("</svg>", 1)[0]
    body = (f'<rect width="1200" height="630" fill="{PAPER}"/>'
            f'<g transform="translate(70 70) scale(.62)">{mark}</g>'
            f'<text x="70" y="250" font-family="Bitstream Charter, serif" font-size="54" font-weight="bold" fill="{NAVY}">{t[0]}</text>'
            f'<text x="70" y="330" font-family="Bitstream Charter, serif" font-size="36" fill="{INK}">{t[1]}</text>'
            f'<rect x="70" y="420" width="{len(t[2]) * 11.5 + 44:.0f}" height="50" rx="25" fill="{MIST}"/>'
            f'<text x="90" y="453" font-family="Lato, sans-serif" font-size="24" fill="{NAVY}">{t[2]}</text>'
            f'<g transform="translate(650 60) scale(.84)">{art}</g>')
    return svg(1200, 630, body, t[0])


def icon_card():
    mark = (ROOT / "assets" / "img" / "mark.svg").read_text().split(">", 1)[1].rsplit("</svg>", 1)[0]
    return svg(180, 180, f'<rect width="180" height="180" fill="{NAVY}"/><g transform="translate(18 24) scale(1)">{mark}</g>',
               "Divengine Virtual Institute")


def render(svg_text, target, w, h):
    tool = shutil.which("rsvg-convert")
    if not tool:
        raise SystemExit("rsvg-convert is needed for the PNG images (librsvg)")
    subprocess.run([tool, "-w", str(w), "-h", str(h), "-o", str(target)], input=svg_text.encode(), check=True)


def main():
    ART.mkdir(parents=True, exist_ok=True)
    for name, draw in (("hero", hero), ("early-learning", early), ("youth", youth),
                       ("mentoring", mentoring), ("enterprise", enterprise)):
        (ART / f"{name}.svg").write_text(draw(), encoding="utf-8")
    for lang in ("en",):  # the site is in English for now; card("nl") is ready for a Dutch version
        render(card(lang), ROOT / "assets" / "img" / f"og-{lang}.png", 1200, 630)
    render(icon_card(), ROOT / "apple-touch-icon.png", 180, 180)
    print("drew", len(list(ART.glob("*.svg"))), "illustrations, the share card and the touch icon")


if __name__ == "__main__":
    main()
