#!/usr/bin/env python3
"""Builds divengine.com, the site of Divengine Virtual Institute, from _build/pages into the repository root.

The site is in English for now (LANGS). _build/pages/nl/ keeps a Dutch translation, written but not built:
add "nl" to LANGS to publish it under /nl/. Each page is an HTML fragment in _build/pages/<lang>/ whose
first line is a JSON comment with its metadata:
<!--{"key": "about", "path": "/about/", "nav": "About", "crumb": "About", "title": "...", "description": "..."}-->
Pages with the same key in both languages are translations of each other (hreflang, language switch).

The layout adds the head (SEO, Open Graph, hreflang, JSON-LD, Analytics with consent), the header with the
menu and language switch, and the footer. Inside a page:
  {{art:name|alt text}}  an illustration from assets/img/art/name.svg (drawn by _build/art.py)
  {{mail:subject}}       a mailto: link to the contact address with that subject
  {{email}}              the contact address
  {{link:key}}           the path of another page, in the same language
It also writes the redirects from the old Divengine Studio paths (Studio now lives on divengine.org),
404.html and sitemap.xml. Plain Python 3, no dependencies. The generated files are committed: GitHub Pages
serves them as they are.   Run:  python3 _build/build.py
"""
import html
import json
import pathlib
import re
import shutil
import subprocess
import urllib.parse
import xml.sax.saxutils

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ROOT / "_build" / "pages"
SITE = "https://divengine.com"
EMAIL = "contact@divengine.com"
NAME = "Divengine Virtual Institute"
LASTMOD = "2026-12-07"
# English only for now; the owner will decide on more languages later. With "nl" here the Dutch pages are
# built under /nl/, with hreflang and a language switch; they still need a native speaker's review.
LANGS = ("en",)

# Old Divengine Studio paths, kept working: each one sends the visitor to the same page on divengine.org.
# /about/ is not here: it is the institute's About page now, and every footer points to Studio's new home.
STUDIO = "https://divengine.org/projects/studio/"
REDIRECTS = ["product", "knowledge", "process", "quality", "code-and-data", "work", "get-studio"]

MENU = ["about", "approach", "early-learning", "youth", "mentoring", "enterprise"]

TEXT = {
    "en": {
        "skip": "Skip to content",
        "menu": "Menu",
        "main_nav": "Main",
        "contact": "Contact",
        "home": "Home",
        "switch": ("nl", "NL", "Nederlands"),
        "status": "A new educational initiative, now in development",
        "tagline": "Beyond courses. Beyond classrooms.",
        "about_blurb": "Personal growth, guided learning and meaningful progress, beyond the walls of a classroom.",
        "areas": "Areas",
        "institute": "Institute",
        "write": "Write to us",
        "parent": 'A <a href="https://divengine.org/">Divengine</a> initiative.',
        "studio": 'Looking for Divengine Studio? It now lives at <a href="https://divengine.org/projects/studio/">divengine.org</a>.',
    },
    "nl": {
        "skip": "Naar de inhoud",
        "menu": "Menu",
        "main_nav": "Hoofdmenu",
        "contact": "Contact",
        "home": "Home",
        "switch": ("en", "EN", "English"),
        "status": "Een nieuw educatief initiatief, in ontwikkeling",
        "tagline": "Meer dan cursussen. Verder dan het klaslokaal.",
        "about_blurb": "Persoonlijke groei, begeleid leren en echte vooruitgang, voorbij de muren van een klaslokaal.",
        "areas": "Gebieden",
        "institute": "Instituut",
        "write": "Schrijf ons",
        "parent": 'Een initiatief van <a href="https://divengine.org/">Divengine</a>.',
        "studio": 'Op zoek naar Divengine Studio? Dat staat nu op <a href="https://divengine.org/projects/studio/">divengine.org</a>.',
    },
}

ART_SIZES = {"hero": (640, 540)}
CAMPUS = ROOT / "_build" / "campus.json"
DEMO = ROOT / "_build" / "demo.json"


def demo(lang, pages):
    """The demo's catalog for assets/js/demo/: the campus (spaces with the page each one belongs to, spots,
    paths, people) and _build/demo.json (profile, purposes and status of the spaces, activities)."""
    data = json.loads(CAMPUS.read_text(encoding="utf-8"))
    spaces = [{**s, "name": {lang: s["name"][lang]}, "href": pages[(lang, s["page"])]["path"],
               "pageName": pages[(lang, s["page"])]["crumb"]} for s in data["spaces"]]
    live = {"campus": {"lang": lang, "grid": data["grid"], "spaces": spaces, "spots": data["spots"],
                       "paths": data["paths"], "people": data["people"]},
            "demo": json.loads(DEMO.read_text(encoding="utf-8"))}
    blob = json.dumps(live, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f'<script type="application/json" id="demo-data">{blob}</script>'


def campus(lang, pages):
    """The campus of the home page's hero: the static picture (drawn by _build/campus-snapshot.js with the
    same code as the live campus), the caption, the scene buttons, real links to the institute's pages
    and the campus data for assets/js/campus.js, in one language."""
    data = json.loads(CAMPUS.read_text(encoding="utf-8"))
    ui = data["ui"][lang]
    page = lambda key: pages[(lang, key)]
    svg = ROOT / "assets" / "img" / "art" / f"campus-{lang}.svg"
    node = shutil.which("node")
    if not node:
        raise SystemExit("node is needed to draw the campus picture (_build/campus-snapshot.js)")
    subprocess.run([node, str(ROOT / "_build" / "campus-snapshot.js"), str(CAMPUS), lang, str(svg)], check=True)
    scenes = []
    for sc in data["scenes"]:
        scenes.append({"id": sc["id"], "space": sc["space"], "roles": sc["roles"], "steps": sc["steps"],
                       "title": sc["title"][lang], "caption": sc["caption"][lang],
                       "href": page(sc["page"])["path"], "pageName": page(sc["page"])["crumb"]})
    live = {"lang": lang, "grid": data["grid"], "label": data["label"][lang], "ui": ui,
            "spaces": [{**s, "name": {lang: s["name"][lang]}} for s in data["spaces"]],
            "spots": data["spots"], "paths": data["paths"], "people": data["people"], "scenes": scenes}
    blob = json.dumps(live, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    names = ", ".join(s["name"][lang] for s in data["spaces"])
    links, seen = [], set()
    for key in ("early-learning", "youth", "mentoring", "enterprise", "approach", "about"):
        if key not in seen:
            seen.add(key)
            links.append('<li><a href="%s">%s</a></li>' % (page(key)["path"], html.escape(page(key)["crumb"])))
    buttons = "".join('<button type="button" data-scene="%s" aria-pressed="false" hidden>%s</button>'
                      % (sc["id"], html.escape(sc["title"])) for sc in scenes)
    return f"""<div class="campus">
  <div class="campus-stage">
    <img class="campus-static" src="/assets/img/art/campus-{lang}.svg" width="860" height="573" alt="{html.escape(ui['region'])}: {html.escape(names)}." fetchpriority="high">
    <p class="campus-label">{html.escape(data['label'][lang])}</p>
  </div>
  <div class="campus-bar">
    <button class="campus-toggle" type="button" aria-pressed="false" hidden>{html.escape(ui['pause'])}</button>
    <p class="campus-caption"><strong class="campus-title">{html.escape(ui['tour'])}</strong> <span class="campus-text">{html.escape(ui['intro'])}</span> <a href="{page('approach')['path']}">{html.escape(ui['discover'])} {html.escape(page('approach')['crumb'])}</a></p>
  </div>
  <div class="campus-scenes" role="group" aria-label="{html.escape(ui['scenes'])}">{buttons}</div>
  <nav class="campus-links" aria-label="{html.escape(ui['explore'])}"><span>{html.escape(ui['explore'])}:</span><ul>{"".join(links)}</ul></nav>
  <script type="application/json" class="campus-data">{blob}</script>
</div>
<script src="/assets/js/campus.js" defer></script>
<script type="module" src="/assets/js/campus3d.js"></script>"""


def art(spec):
    name, _, alt = spec.partition("|")
    path = ROOT / "assets" / "img" / "art" / (name + ".svg")
    if not path.exists():
        raise SystemExit(f"missing illustration {path.relative_to(ROOT)}: run python3 _build/art.py")
    w, h = ART_SIZES.get(name, (480, 340))
    loading = 'fetchpriority="high"' if name == "hero" else 'loading="lazy" decoding="async"'
    return ('<img class="art" src="/assets/img/art/%s.svg" width="%d" height="%d" alt="%s" %s>'
            % (name, w, h, html.escape(alt.strip(), quote=True), loading))


def mailto(subject):
    return "mailto:%s?subject=%s" % (EMAIL, urllib.parse.quote(subject.strip()))


def load():
    pages = {}
    for lang in LANGS:
        for source in sorted((PAGES / lang).glob("*.html")):
            head, _, body = source.read_text(encoding="utf-8").partition("\n")
            meta = json.loads(head.strip()[4:-3])
            meta["lang"], meta["body"], meta["source"] = lang, body, source
            pages[(lang, meta["key"])] = meta
    for (lang, key) in pages:
        for other in LANGS:
            if (other, key) not in pages:
                raise SystemExit(f"{lang}/{key} has no {other} translation")
    return pages


def expand(meta, pages):
    lang = meta["lang"]
    body = meta["body"]
    body = re.sub(r"\{\{art:([^}]+)\}\}", lambda m: art(m.group(1)), body)
    body = re.sub(r"\{\{mail:([^}]+)\}\}", lambda m: html.escape(mailto(m.group(1)), quote=True), body)
    body = re.sub(r"\{\{link:([a-z0-9-]+)\}\}", lambda m: pages[(lang, m.group(1))]["path"], body)
    body = body.replace("{{email}}", EMAIL)
    if "{{demo}}" in body:
        body = body.replace("{{demo}}", demo(lang, pages))
    if "{{campus}}" in body:
        body = body.replace("{{campus}}", campus(lang, pages))
    left = re.findall(r"\{\{[^}]*\}\}", body)
    if left:
        raise SystemExit(f"{meta['source'].name}: unexpanded {left}")
    return body.strip()


def jsonld(meta, pages):
    lang = meta["lang"]
    home = pages[(lang, "home")]
    graph = [
        {"@type": "EducationalOrganization", "@id": SITE + "/#org", "name": NAME, "url": SITE + "/",
         "logo": SITE + "/apple-touch-icon.png", "email": EMAIL,
         "description": pages[("en", "home")]["description"],
         "parentOrganization": {"@type": "Organization", "name": "Divengine", "url": "https://divengine.org/"}},
        {"@type": "WebSite", "@id": SITE + "/#site", "name": NAME, "url": SITE + "/",
         "inLanguage": list(LANGS), "publisher": {"@id": SITE + "/#org"}},
        {"@type": "WebPage", "name": meta["title"], "url": SITE + meta["path"], "inLanguage": lang,
         "isPartOf": {"@id": SITE + "/#site"}},
    ]
    if meta["key"] != "home":
        graph.append({"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": TEXT[lang]["home"], "item": SITE + home["path"]},
            {"@type": "ListItem", "position": 2, "name": meta["crumb"], "item": SITE + meta["path"]}]})
    return json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, indent=1)


HEAD = """<!doctype html>
<!-- Built by _build/build.py from _build/pages/{source}: edit that file, not this one. -->
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Google Analytics: no cookies until the visitor accepts them (consent.js asks) -->
<script>
window.dataLayer = window.dataLayer || [];
function gtag() {{ dataLayer.push(arguments); }}
(function () {{
  var granted = false;
  try {{ granted = localStorage.getItem("cookie-consent") === "granted"; }} catch (e) {{}}
  gtag("consent", "default", {{ ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: granted ? "granted" : "denied" }});
}})();
gtag("js", new Date());
gtag("config", "G-19TCKCQLK7");
</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-19TCKCQLK7"></script>
<script defer src="/consent.js"></script>
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{url}">
<meta name="robots" content="{robots}">
{alternates}
<meta name="theme-color" content="#142846">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{name}">
<meta property="og:locale" content="{locale}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{site}/assets/img/og-{lang}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{name}: {tagline}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{description}">
<meta name="twitter:image" content="{site}/assets/img/og-{lang}.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="privacy-policy" href="{privacy}">
<link rel="preload" href="/assets/fonts/fraunces-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/site.css">
<script>document.documentElement.classList.add("js")</script>
<script type="application/ld+json">
{jsonld}
</script>
</head>
"""

BODY = """<body>
<a class="skip" href="#main">{t[skip]}</a>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="{home}"><img src="/assets/img/mark.svg" alt="" width="40" height="37"><span><small>Divengine</small>Virtual Institute</span></a>
    <button class="menu-toggle" type="button" aria-controls="nav" aria-expanded="false"><span class="sr">{t[menu]}</span><span class="bars" aria-hidden="true"></span></button>
    <nav class="nav" id="nav" aria-label="{t[main_nav]}">
{menu}
      <a class="btn btn-primary" href="{contact}"{contact_current}>{t[contact]}</a>
      <a class="lang" href="{switch_href}" hreflang="{switch[0]}" lang="{switch[0]}" title="{switch[2]}"><span aria-hidden="true">{switch[1]}</span><span class="sr">{switch[2]}</span></a>
    </nav>
  </div>
</header>
<main id="main">
{body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <a class="brand brand-light" href="{home}"><img src="/assets/img/mark.svg" alt="" width="40" height="37"><span><small>Divengine</small>Virtual Institute</span></a>
        <p>{t[about_blurb]}</p>
        <p class="status-line">{t[status]}</p>
      </div>
      <div>
        <h2>{t[areas]}</h2>
        <ul>
{areas}
        </ul>
      </div>
      <div>
        <h2>{t[institute]}</h2>
        <ul>
{institute}
        </ul>
      </div>
      <div>
        <h2>{t[contact]}</h2>
        <ul>
          <li><a href="mailto:{email}">{email}</a></li>
          <li><a href="{contact}">{t[write]}</a></li>
          <li><a href="{switch_href}" hreflang="{switch[0]}" lang="{switch[0]}">{switch[2]}</a></li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>&copy; 2026 Divengine. {t[parent]}</span>
      <span>{t[studio]}</span>
    </div>
  </div>
</footer>
<script src="/assets/js/site.js" defer></script>
</body>
</html>
"""


def link(href, label, current):
    return '<a href="%s"%s>%s</a>' % (href, ' aria-current="page"' if current else "", label)


def render(meta, pages):
    lang, key = meta["lang"], meta["key"]
    t = TEXT[lang]
    many = len(LANGS) > 1
    other = pages[(t["switch"][0], key)] if many else None
    alternates = ""
    if many:
        alternates = "\n".join(
            '<link rel="alternate" hreflang="%s" href="%s%s">' % (l, SITE, pages[(l, key)]["path"]) for l in LANGS)
        alternates += '\n<link rel="alternate" hreflang="x-default" href="%s%s">' % (SITE, pages[("en", key)]["path"])
    menu = "\n".join("      " + link(pages[(lang, k)]["path"], html.escape(pages[(lang, k)]["nav"]), k == key) for k in MENU)
    areas = "\n".join('          <li><a href="%s">%s</a></li>' % (pages[(lang, k)]["path"], html.escape(pages[(lang, k)]["crumb"]))
                      for k in ("early-learning", "youth", "mentoring", "enterprise"))
    institute = "\n".join('          <li><a href="%s">%s</a></li>' % (pages[(lang, k)]["path"], html.escape(pages[(lang, k)]["crumb"]))
                          for k in ("about", "approach", "privacy"))
    head = HEAD.format(
        source=f"{lang}/{meta['source'].name}", lang=lang, title=html.escape(meta["title"]),
        description=html.escape(meta["description"], quote=True), url=SITE + meta["path"],
        robots=meta.get("robots", "index, follow"), alternates=alternates, name=NAME,
        locale={"en": "en_US", "nl": "nl_NL"}[lang], site=SITE, tagline=html.escape(t["tagline"], quote=True),
        jsonld=jsonld(meta, pages), privacy=pages[(lang, "privacy")]["path"])
    body = BODY.format(
        t=t, home=pages[(lang, "home")]["path"], menu=menu, contact=pages[(lang, "contact")]["path"],
        contact_current=' aria-current="page"' if key == "contact" else "", switch=t["switch"],
        switch_href=other["path"] if many else "", body=expand(meta, pages), areas=areas, institute=institute, email=EMAIL)
    if meta.get("layout") == "app":
        # An application page (the demo): its own interface, no site menu or footer
        head = head.replace('<link rel="stylesheet" href="/assets/css/site.css">',
                            '<link rel="stylesheet" href="/assets/css/site.css">\n<link rel="stylesheet" href="/assets/css/demo.css">')
        body = '<body class="app">\n<a class="skip" href="#demo-panel">%s</a>\n<main id="main">\n%s\n</main>\n</body>\n</html>\n' % (
            html.escape(t["skip"]), expand(meta, pages))
    elif not many:
        # One language: no language switch in the menu or the footer.
        body = re.sub(r'\n\s*<a class="lang" [^\n]*</a>', "", body)
        body = re.sub(r'\n\s*<li><a href="" hreflang[^\n]*</li>', "", body)
    return head.replace("\n\n<meta name=\"theme-color\"", "\n<meta name=\"theme-color\"") + body


REDIRECT = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Divengine Studio has moved to divengine.org</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="{target}">
<meta http-equiv="refresh" content="0; url={target}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{{font:17px/1.6 system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem;color:#0C0F16}}a{{color:#3D5A87}}</style>
</head>
<body>
<p>Divengine Studio now lives on divengine.org: <a href="{target}">{target}</a></p>
</body>
</html>
"""

NOT_FOUND = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found | Divengine Virtual Institute</title>
<meta name="robots" content="noindex, follow">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/css/site.css">
</head>
<body class="not-found">
<main id="main" class="wrap narrow">
  <img src="/assets/img/mark.svg" alt="Divengine Virtual Institute" width="64" height="59">
  <h1>Page not found</h1>
  <p>The page you are looking for does not exist. <a href="/">Go to the home page</a>.</p>
  <p>Looking for Divengine Studio? It now lives at <a href="https://divengine.org/projects/studio/">divengine.org</a>.</p>
</main>
</body>
</html>
"""


def target_of(path):
    return ROOT / path.strip("/") / "index.html" if path != "/" else ROOT / "index.html"


def build():
    pages = load()
    for meta in pages.values():
        target = target_of(meta["path"])
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(render(meta, pages), encoding="utf-8")
    for name in REDIRECTS:
        if any(m["path"] == f"/{name}/" for m in pages.values()):
            raise SystemExit(f"/{name}/ is a page of the site and a Studio redirect")
        target = ROOT / name / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(REDIRECT.format(target=STUDIO + name + "/"), encoding="utf-8")
    (ROOT / "404.html").write_text(NOT_FOUND, encoding="utf-8")

    q = xml.sax.saxutils.quoteattr
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for (lang, key), meta in sorted(pages.items(), key=lambda kv: (kv[0][0] != "en", kv[1]["path"])):
        if meta.get("robots", "").startswith("noindex"):
            continue
        lines.append("  <url>")
        lines.append(f"    <loc>{SITE}{meta['path']}</loc>")
        for l in LANGS if len(LANGS) > 1 else ():
            lines.append(f'    <xhtml:link rel="alternate" hreflang="{l}" href={q(SITE + pages[(l, key)]["path"])}/>')
        lines.append(f"    <lastmod>{LASTMOD}</lastmod>")
        lines.append("  </url>")
    lines.append("</urlset>")
    (ROOT / "sitemap.xml").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("built %d pages (%s), %d redirects, 404.html and sitemap.xml" % (len(pages), ", ".join(LANGS), len(REDIRECTS)))


if __name__ == "__main__":
    build()
