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

Divengine's colours: navy, black, grey and white, with a soft steel blue as the one accent, on a light
page (divengine.org is the dark one). Fraunces for headings and Inter for text, both served from
`assets/fonts/` (SIL Open Font License, licence files next to them). The mark is Divengine's brackets on
navy with a steel blue dot: the learner, held by a structure.

All illustrations are original, drawn by `_build/art.py`: flat, faceless figures of different ages,
skin tones and backgrounds, on the motif of learning paths. No photographs and no stock images.
`python3 _build/art.py` redraws them and renders the share card (`assets/img/og-en.png`)
and `apple-touch-icon.png` with `rsvg-convert` (librsvg).

## Campus Experience v0.1 (home page)

An experiment: the home page's hero shows a concept view of the institute's campus, where small scenes
of academic life play one after another (arriving and being welcomed, children discovering, young people
in the lab, a student with a mentor, the library, an adult learning a skill, an organization consulting
an expert, a project being presented). It is labelled as a concept view of an institute in development.

- `_build/campus.json`: the data. Spaces on an isometric grid (name, size, height, roof colour, the page
  they lead to), the people who can appear (age, skin, hair, clothes), and the scenes as roles and steps
  (`place`, `enter`, `walk`, `icon`, `prop`, `wait`). Text in English and Dutch.
- `assets/js/campus.js`: draws the campus in SVG and directs the tour. No library. The same file runs in
  node for the static picture.
- `_build/campus-snapshot.js`: draws `assets/img/art/campus-<lang>.svg` (every scene in its final state),
  shown without JavaScript and before the live campus starts. `_build/build.py` runs it (needs node) and
  inlines the campus data, the caption, the scene buttons and plain links to the institute's pages.

Behaviour: the tour runs only while the campus is on screen and the tab is visible; Pause stops it; each
scene has a button, and the caption links to the page of that part of the institute. No scroll handling.
Randomness (next scene, who plays it, a passer-by now and then) is seeded: `?campus-seed=42` replays the
same tour. Under prefers-reduced-motion nothing moves; a chosen scene appears in its final state. On small
screens the space names are hidden and passers-by are left out.

Why isometric SVG: the campus is a map whose spaces mean something (each is a part of the institute with
a page), so it must stay legible and navigable. SVG gives depth without a 3D engine, scales to any screen,
keeps text crisp, weighs a few kilobytes and can be pre-rendered as a picture. Three.js was considered and
left out (about 150 KB, WebGL, a 3D model pipeline, no gain in meaning at this stage), and so was canvas 2D
(no crisp text, no static export). None of this is a final architecture.

Weight of the home page (gzip): HTML 6 KB, CSS 5 KB, campus.js 9 KB, static campus picture 4 KB,
site.js and consent.js 3 KB, fonts 115 KB (shared by every page), plus Google Analytics. Not measured in a
browser: load time, frame rate and behaviour on phones and modest computers are still to be checked.

## Campus v0.2: a vertical slice in 3D (branch campus-v02-3d, not published)

A small prototype to compare a real 3D scene with the SVG campus (v0.1), on the English home page only.
It covers one building, the Science Lab, and one short sequence (about 29 seconds, in a loop): the
camera leaves the campus map for the lab, the lab opens (its front walls fade and its roof lifts), two
students wire a battery, a switch and a lamp, close the switch and the lamp lights up; then the lab
closes and the camera returns to the map. "Visit the lab" (or a click on the lab) and "Back to the map"
jump in the sequence, Pause stops it, and the caption links to Youth Development.

- `assets/js/campus3d.js`: the scene, the sequence and the controls. It reads the same campus data as
  v0.1 (spaces, sizes, heights, roof colours, paths, people). Models are original low-poly shapes built in
  code (boxes, cylinders, cones, spheres); no model files.
- `assets/vendor/three/three-campus.min.js`: Three.js 0.187.0 (MIT, `assets/vendor/three/LICENSE`),
  bundled with only the classes the scene uses (`_build/three/entry.js`). Rebuild it with
  `sh _build/three/build.sh` (needs node and npm; works in `~/.cache`, installs nothing in the repo).
- v0.1 stays as the reference and the fallback: the SVG campus loads first, as before. The 3D scene loads
  only if WebGL works, prefers-reduced-motion is off and the campus is on screen, then waits for an idle
  moment, stops the SVG tour and takes over the stage. If Three.js fails to load or the WebGL context is
  lost, the SVG campus is shown again. `?campus=svg` keeps v0.1. Like v0.1, it runs only on screen and in
  a visible tab; on phones and modest computers it drops antialiasing and limits the pixel ratio.
- To try it locally: `git switch campus-v02-3d`, then `python3 -m http.server 8000` in the repository's
  folder, and open http://localhost:8000/ (and http://localhost:8000/?campus=svg for v0.1).

Weight (gzip), what the campus adds to the home page: v0.1 about 24 KB (HTML, CSS, campus.js, the static
picture); v0.2 another 142 KB on top (campus3d.js 7 KB, Three.js 135 KB), loaded after the page and only
when the 3D scene is used. Not measured: frame time, load time, memory and behaviour on phones; no browser
was run for this prototype, so manual QA is pending and nothing is claimed about smoothness.

Reversible decisions: Three.js rather than raw WebGL (raw WebGL would save most of the 135 KB but cost far
more code for lights, cameras and picking); geometry in code rather than glTF models (no loader, no
assets, but limited detail); the walls fade instead of a cutaway shader; the 3D scene replaces the SVG
stage instead of sitting next to it. Removing v0.2 means removing `campus3d.js`, `assets/vendor/three/`,
`_build/three/` and the module script line in `_build/build.py`.

## Analytics, cookies and privacy

Every page loads Google Analytics (G-19TCKCQLK7) in Google's consent mode: no Analytics cookie is
stored until the visitor accepts. `consent.js` asks once (Accept or Reject, in Dutch on Dutch pages),
keeps the answer in the browser, links to the privacy statement (`<link rel="privacy-policy">`) and adds
a Cookie settings button to the footer. The same file serves divengine.org. The privacy statement
(`/privacy/`) describes exactly this, and the contact by email.

## License

Content © Divengine. Fonts under the SIL Open Font License.
