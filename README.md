# divengine.com

The website of **Divengine Virtual Institute**, a new educational initiative of Divengine, in development.
In English for now; more languages will be decided later. A static site: plain HTML and CSS, a few lines of JavaScript, no
framework, no backend. The generated pages are committed and served by GitHub Pages as they are (custom
domain in `CNAME`).

Divengine Studio's website, which this repository served until December 2026, now lives on divengine.org:
<https://divengine.org/projects/studio/>. Its old paths here redirect there (see below).

## What the site says, and does not

- The institute is presented as it is: **in development**. No programs, places, teachers, students,
  results, prices, dates, testimonials or partnerships are claimed. Every call to action is an email to
  contact@divengine.com; there are no forms and no registration.
- About says, discreetly, that no official degrees or accredited certificates are awarded at this stage.
- The site speaks to parents, young people, students, professionals and organizations. It does not
  describe how the institute works inside (systems, software, methods behind the scenes).

## Pages

Nine pages: `/`, `/about/`, `/approach/`, `/early-learning/`, `/youth/`, `/mentoring/`, `/enterprise/`,
`/contact/` and `/privacy/`.

Languages: `LANGS` in `_build/build.py` lists the languages built, only `"en"` for now.
`_build/pages/nl/` keeps a complete Dutch translation (`/nl/`, `/nl/over-ons/`, `/nl/aanpak/`,
`/nl/vroeg-leren/`, `/nl/jongeren/`, `/nl/begeleiding/`, `/nl/organisaties/`, `/nl/contact/`,
`/nl/privacy/`), written but not published and not yet reviewed by a native speaker. Adding `"nl"` to
`LANGS` builds it, with hreflang, a language switch and sitemap alternates; `card("nl")` in
`_build/art.py` draws its share card, and `consent.js` already speaks Dutch on Dutch pages.

Old Divengine Studio paths (`/product/`, `/knowledge/`, `/process/`, `/quality/`, `/code-and-data/`,
`/work/`, `/get-studio/`) are small pages that send the visitor to the same page on divengine.org (meta
refresh, canonical, noindex). `/about/` is the institute's page now; every footer points to Studio's new home.

## Editing

1. Edit a fragment in `_build/pages/en/` (and its Dutch counterpart, if you keep it in step). The first
   line is a JSON comment with the page metadata (key, path, menu label, breadcrumb, title, description).
2. Rebuild: `python3 _build/build.py` (Python 3, no dependencies). It writes the pages with the shared
   header, footer and SEO tags (canonical, Open Graph, JSON-LD `EducationalOrganization`), the Studio
   redirects, `404.html` and `sitemap.xml`.
3. Preview: `python3 -m http.server 8000` and open http://localhost:8000.

Shortcuts inside a page: `{{art:name|alt text}}` (an illustration), `{{mail:subject}}` (a mailto link to
the contact address with that subject), `{{email}}`, `{{link:key}}` (a page in the same language).

## Identity and images

Forest green, river teal and sun amber on warm paper; Fraunces for headings and Inter for text, both
served from `assets/fonts/` (SIL Open Font License, licence files next to them). The mark is Divengine's
brackets with an amber dot: the learner, held by a structure.

All illustrations are original, drawn by `_build/art.py`: flat, faceless figures of different ages,
skin tones and backgrounds, on the motif of learning paths. No photographs and no stock images.
`python3 _build/art.py` redraws them and renders the share card (`assets/img/og-en.png`)
and `apple-touch-icon.png` with `rsvg-convert` (librsvg).

## Analytics, cookies and privacy

Every page loads Google Analytics (G-19TCKCQLK7) in Google's consent mode: no Analytics cookie is
stored until the visitor accepts. `consent.js` asks once (Accept or Reject, in Dutch on Dutch pages),
keeps the answer in the browser, links to the privacy statement (`<link rel="privacy-policy">`) and adds
a Cookie settings button to the footer. The same file serves divengine.org. The privacy statement
(`/privacy/`) describes exactly this, and the contact by email.

## License

Content © Divengine. Fonts under the SIL Open Font License.
