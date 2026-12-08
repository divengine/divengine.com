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

## Campus in 3D (v0.2 and v0.3, English home page)

The home page's hero shows the campus in a real-time Three.js scene. The SVG campus (v0.1) is only the
fallback: the picture shown before the 3D scene loads, and the campus without WebGL or with reduced motion.

- v0.2 (task 594) was a vertical slice: the Science Lab, which opens (front walls fade, roof lifts) while
  two students wire a battery, a switch and a lamp and light it.
- v0.3 (task 596) works on the outside and the camera. Each of the eight spaces has its own architecture:
  - the Welcome Hall has a full-height glass entrance and a canopy;
  - the Library is wrapped in wooden fins, with a glass lantern;
  - the Mentoring Studio has a deep gable roof and a veranda;
  - the Science Lab has a glass band, solar panels and an inside;
  - the Skills Workshop has a sawtooth roof and a sliding door;
  - the Consulting House is a glass pavilion under a deep roof, with sun shades;
  - the Project Forum has stepped seats, a screen and a shade sail;
  - the Discovery Garden has raised beds, a pergola and a pond.

  Each space also has a small sign with its name. Around them:
  - lawns and paths;
  - a central plaza with a fountain and benches;
  - lamps and benches along the paths;
  - palms and round trees, and a ring of trees beyond;
  - a gate with the institute's name;
  - people standing and walking.

  The light is a warm sun with soft shadows and a sky and ground ambient, with haze in the distance.

The camera is a guided tour, round after round:
- the overview;
- three of six shots, in an order that follows a seed (`?campus-seed=42` replays it): an aerial view from
  the other side, eye-level views of the plaza, the Welcome Hall, the garden and forum, and the Consulting
  House, and a lateral track along the labs;
- a partial orbit around the whole campus;
- the visit to the lab.

Transitions rise a little halfway, so the camera never cuts through a building. "Campus overview" and
"Orbit campus" hold that view, "Visit the lab" plays the lab and then returns to the tour, and Pause keeps
the current frame. The caption names each place and links to the page of its area.

Files:
- `assets/js/campus3d.js`: the scene, the camera shots and the director. The shots and the tour are plain
  functions, exported, so they can be checked without a browser.
- `_build/campus3d-check.mjs`: run `node _build/campus3d-check.mjs` to check every shot and every transition,
  at three screen shapes. It checks that the camera is never inside a building nor below 2 m, that the
  overview and the orbit keep the whole campus in frame, and that a seed gives the same tour.
- `assets/vendor/three/three-campus.min.js`: Three.js 0.187.0 (MIT, `assets/vendor/three/LICENSE`), bundled
  with only the classes the scene uses (`_build/three/entry.js`). Rebuild it with `sh _build/three/build.sh`
  (needs node and npm; works in `~/.cache` and installs nothing in the repo).
- All models are original low-poly shapes built in code. There are no model files and no image textures
  besides the small signs, which are drawn on a canvas.

Costs are kept low on purpose:
- Repeated parts are instanced and share geometries and materials: windows, fins, trees, fronds, shrubs,
  lamps, benches and path stones. In total that is about 230 draw objects and 22,000 triangles (counted in
  node).
- The shadow map is drawn once, and again only while the lab's roof moves.
- People get a soft contact shadow instead of a real one.
- The pixel ratio is capped at 1.5.
- On phones and modest computers the shadow map is 1024 instead of 2048, there is no antialiasing, and
  there are fewer trees.

Loading and fallback:
- The 3D scene loads only if WebGL works, prefers-reduced-motion is off and the campus is on screen. It then
  waits for an idle moment, stops the SVG tour and takes over the stage.
- If Three.js fails to load, or the WebGL context is lost, the SVG campus comes back.
- Like v0.1, the scene runs only while it is on screen and the tab is visible.

Weight (gzip) of what the campus adds to the home page: v0.1 about 24 KB (HTML, CSS, campus.js and the
static picture). The 3D scene adds about 150 KB on top (campus3d.js and Three.js), loaded after the page and
only when the 3D scene is used. Not measured: frame time, load time, memory and behaviour on phones. No
browser was run for these versions, so manual QA is pending and nothing is claimed about smoothness.

Reversible decisions:
- Three.js rather than raw WebGL.
- Geometry in code rather than glTF models.
- Fading walls rather than a cutaway shader.
- A static shadow map rather than dynamic shadows.
- A scripted camera rather than free navigation.

Removing the 3D scene means removing `campus3d.js`, `_build/campus3d-check.mjs`, `assets/vendor/three/`,
`_build/three/` and the module script line in `_build/build.py`.

## Demo v0.1: the first walk through the institute (/demo/)

An interactive concept demo, linked from the home page ("Explore the virtual campus"). It is labelled on
every screen as an interactive concept demo, not an operational institute. The visitor enters as an
example learner (Maya, 15, not a real person) and does the whole walk on their own, without an account:

1. choose a place on the campus, by pointer on the 3D campus or in the HTML list of the eight places;
2. read its panel: name, purpose and status (only the Science Lab is available; the others are Preview);
3. enter the Science Lab and open its activity, "The lamp that decides": `lamp = dark ? presence`;
4. choose AND, OR or XOR and try the program with the two inputs, while the lab in 3D follows (the light
   dims when it is dark, the students leave when nobody is there, the lamp lights when the program says so);
5. check the four test cases (deterministic) and read the feedback, which explains the first failing case;
6. find each attempt in the journal, as demonstration evidence (one exercise is evidence, not mastery);
7. go back to the campus.

Help explains the controls, and Reset starts again.

Since task 603 (Demo v0.1a) the page is a full-window campus application, not a page with a scene in it:
- the world fills the window under a compact bar: the way back to divengine.com, the concept label, the
  example learner and her goal, and Campus, Journal (with its count), Help and Reset;
- a HUD in HTML floats over it: Places (the list of the eight places, in a drawer), the contextual panel
  (what the selected place is for, whether it is available, and Enter building only where there is
  something inside; it can be hidden down to its title), the journal (in the same drawer as Places, without
  changing where the visitor is), and, in 3D, the camera buttons and a minimap;
- the strategic camera (`assets/js/demo/camera.js`) starts high and oblique over the campus and moves only
  when the visitor moves it: drag to pan, right button or Shift and drag to turn, the wheel to zoom; on a
  touch screen one finger pans, two pinch and twist; keys on the map (arrows or WASD, Q and E, plus and
  minus, Home); and the buttons. Distance, tilt and panning are bounded to the campus; a press that moves
  more than a few pixels is a drag and never selects;
- the selected place has a navy footprint on the ground, a pin and its name; the place under the pointer
  shows its name;
- the minimap (`assets/js/demo/minimap.js`) is a small SVG in the scene's own grid coordinates, with no
  second renderer: it shows where the camera looks, a click on a place selects it and a click on the ground
  moves the camera there. It is hidden from assistive technology because Places and the keys do the same;
- the panel covers the right of the window (or the bottom, on a phone): the camera frames the scene in the
  part that stays free (a view offset), so the HUD does not hide what is being looked at;
- on a phone the bar takes two lines, the panel is a bottom sheet that can be hidden, the camera buttons
  are a column on the right (turn, zoom, whole campus; panning is by finger) and there is no minimap. There is no currency, XP, ranking or prize, and nothing
is stored or sent: the state lives in the tab's memory.

Layers, so that each can be replaced on its own:
- catalog: `_build/demo.json` (profile, purposes and status of the spaces, the activity with its cases and
  explanations) plus `_build/campus.json`. `_build/build.py` inlines both in `/demo/` (`{{demo}}`), and the
  page uses the "app" layout: no site menu or footer.
- adapter: `assets/js/demo/adapter.js`, simulated data. Its contract is the seam for a future service:
  `load()` gives profile, spaces and activities; `recordAttempt(attempt)` gives a journal entry; `reset()`.
  It is not tied to any backend.
- rules: `assets/js/demo/rules.js`, a closed list of operators (no code is executed) and `check()`.
- session: `assets/js/demo/session.js`. State (view, space, activity, operator, inputs, result, journal),
  actions (`enter`, `select`, `enterSpace`, `openActivity`, `setInput`, `setOperator`, `check`,
  `backToLab`, `backToCampus`, `reset`) and events (`view`, `select`, `try`, `check`, `journal`, `reset`).
- views: `assets/js/demo/view3d.js` and `view2d.js`, with the same interface (select, show, setLab, the
  camera moves, setInset, dispose); `camera.js` (limits and gestures, no Three.js) and `minimap.js`.
- shell: `app.js` wires the HUD, the panel and the keys to the session and the view.
  - The 3D view reuses the v0.3 campus through `assets/js/campus-scene.js`, which the home page's hero
    uses too. The camera is the visitor's, and it does nothing inside the lab. It draws only when
    something changes, and frees the renderer and its WebGL context when the page is left. Under reduced
    motion, camera moves are instant.
  - Without WebGL, or if the 3D view fails, the 2D view shows the campus picture and a small lab in CSS, and
    the same flow works.
  - Every control is HTML: keyboard, focus moved to the panel's heading on each step, dialogs that close
    with Escape.

Checks, without a browser:
- `node _build/demo-check.mjs`: the catalog, the rules, the whole flow through the session and the camera's
  limits.
- During development, the whole page was also walked in jsdom (a DOM emulation, 2D view, and the fallback
  when 3D cannot start; Places, journal, Campus, Hide and Escape), and the 3D view was driven with a stub
  renderer (selection and its highlight, lab, light, camera limits, pan, turn, wheel, a drag that does not
  select, picking, the HUD's inset, dispose).

Weight (gzip):
- with the 3D view, about 180 KB: page 5 KB, CSS 10 KB, demo scripts 17 KB, campus-scene.js 11 KB,
  Three.js 137 KB;
- with the 2D view, about 30 KB;
- plus the fonts (115 KB, shared with the site) and the consent banner.

Expected costs: one WebGL context, about 230 draw objects and 22,000 triangles per frame, drawn only on
change (a drag draws once per pointer event, at most once per frame). Frame time, load time, behaviour on
phones and touch gestures on real devices were not measured or tried.

## Campus v0.4: people and academic life (task 597)

The 3D campus's people, shared by the home page's hero and the demo: `assets/js/campus-people.js`, used by
`assets/js/campus-scene.js`.

- Figures: stylized low-poly people with human proportions: a rounded head with hair (short, curly, bun,
  long, hijab), glasses for some, a neck, a tapered torso, arms and legs in two parts with simple joints
  (shoulders, elbows, hips, knees), hands and shoes. No faces: the camera is too far for them. Children,
  young people, adults and seniors differ in proportions (head to body, legs, height), clothes and what they
  do. What each person wears is data in `_build/campus.json` (`top`: tee, long, hoodie or jacket; `legs`:
  trousers, shorts or skirt; `bottom`, a colour; `bag`), added to the existing fields, which the SVG campus
  ignores.
- Life: small scenes with a purpose, each at the place it belongs to: a visitor walking from the gate round
  the plaza to the Welcome Hall and back; a student carrying books to the Library; a conversation at the
  plaza, taking turns; someone reading on a plaza bench; a student with a laptop beside the Library;
  two children planting at a raised bed with a mentor who explains and points; a project presented at the
  Forum's screen, with people listening and applauding; a mentor and a student talking face to face in
  front of the Mentoring Studio; an adult learner at a computer by the Skills Workshop; an expert showing a
  tablet at the Consulting House. Animations: walking, standing, talking and listening, sitting, reading,
  typing, crouching to plant, pointing, presenting, applauding. Nobody wanders at random.
- 18 people outside and the 2 students of the lab; 16 outside on phones and modest computers. Who plays
  each scene and when follows the seed (`?campus-seed=42`, on the home page and in the demo); someone who
  appears twice wears another colour.
- Cost: the figures are joints (plain Object3D, never drawn) and all their parts are drawn as seven
  instanced meshes shared by everyone, with a colour per instance: seven draw calls for all the people.
  They cast no real shadow (the sun's shadow map is static) but a soft contact shadow. Counted in node, the
  whole scene goes from 226 draw objects and about 21,500 triangles (v0.3) to 142 draw objects and about
  37,600 triangles (21,200 on modest devices). Not measured in a browser.
- Home page: the people move with the tour's clock, so Pause, the campus leaving the screen and a hidden tab
  stop them; the lab's two students act out the circuit as before, with the new figures.
- Demo: the camera still moves only when the visitor moves it. The scene is drawn when something changes,
  and now also while the people move, which they do only while the campus is shown (not inside the lab),
  the tab is visible, the visitor has not paused them (the pause button in the camera group, or P), the
  system does not ask for reduced motion, and the visitor did something in the last two minutes; then they
  stop where they are until the next interaction. Their frames are drawn at most about 30 times a second.
  Under reduced motion they keep one still frame and there is no pause button. Inside the lab the two
  students hold still poses (one at the bench, one watching, who raises an arm when the lamp lights).
- Check: `node _build/campus-life-check.mjs`: nobody walks through a building, a lamp, a bench or a tree
  (except the bench someone reads on), every pose and instance matrix is finite, a seed gives the same
  casting and frames, the modest version has fewer people, and the cost in draw calls and triangles.
- The site's Three.js bundle is unchanged: `Matrix4`, which it does not export, is taken from an Object3D.

## Analytics, cookies and privacy

Every page loads Google Analytics (G-19TCKCQLK7) in Google's consent mode: no Analytics cookie is
stored until the visitor accepts. `consent.js` asks once (Accept or Reject, in Dutch on Dutch pages),
keeps the answer in the browser, links to the privacy statement (`<link rel="privacy-policy">`) and adds
a Cookie settings button to the footer. The same file serves divengine.org. The privacy statement
(`/privacy/`) describes exactly this, and the contact by email.

## License

Content © Divengine. Fonts under the SIL Open Font License.
