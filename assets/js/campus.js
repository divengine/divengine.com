// Campus Experience v0.1: a concept view of Divengine Virtual Institute, in the home page's hero.
//
// What it is: an isometric (2.5D) campus drawn in SVG, where small scenes of academic life play one after
// another: someone arriving and being welcomed, children discovering, young people in the lab, a student
// with a mentor, the library, an adult learning a skill, an organization consulting an expert, a project
// being presented. The spaces, people and scenes are data (_build/campus.json, inlined in the page by
// _build/build.py); this file only draws them and directs the tour.
//
// Why SVG and isometric: the campus is a map that has to stay legible and navigable: every space is a
// part of the institute, with a name and a page. Isometric SVG gives depth without a 3D engine, scales to
// any screen, weighs a few kilobytes, can be pre-rendered as a static picture (no JavaScript, reduced
// motion) and keeps text crisp. Three.js would add some 150 KB, a WebGL context and a 3D model pipeline for
// no gain in meaning at this stage; canvas 2D would lose crisp text and the static export.
//
// Behaviour: the tour starts only when the campus is on screen, stops when it leaves the screen or the tab
// is hidden, and can be paused. Every scene can be chosen with a button, and the caption carries a real
// link to the page of that part of the institute. Randomness (which scene comes next, who plays it, small
// events) comes from a seeded generator: ?campus-seed=42 replays the same tour. Under prefers-reduced-motion
// nothing moves: scenes appear in their final state when chosen.
//
// The same code runs in node (module.exports) to draw the static picture: _build/campus-snapshot.js.
(function () {
  "use strict";

  const TILE_W = 64;
  const TILE_H = 32;
  const VIEW = { x: -430, y: -96, w: 860, h: 573 };
  const FOCUS_W = 470;
  const WALK = 1.7; // tiles per second
  const NS = "http://www.w3.org/2000/svg";
  const C = {
    navy: "#142846",
    black: "#0C0F16",
    steel: "#3D5A87",
    accent: "#8FA6CC",
    slate: "#5A6A84",
    grey: "#C8D0DB",
    mist: "#E3E7EE",
    cloud: "#EEF1F6",
    white: "#FFFFFF",
  };
  const SCALE = { child: 0.72, teen: 0.88, adult: 1, senior: 1 };

  // ------------------------------------------------------------------ geometry
  const iso = (gx, gy) => [(gx - gy) * (TILE_W / 2), (gx + gy) * (TILE_H / 2)];
  const f = (n) => Math.round(n * 10) / 10;
  const pts = (list) => list.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function spaceById(data, id) {
    const s = data.spaces.find((x) => x.id === id);
    if (!s) throw new Error(`campus: unknown space ${id}`);
    return s;
  }

  // A named spot on the grid: "gate", "plaza" (data.spots) or "<space>.<door|left|center|right|screen>".
  function spot(data, name) {
    if (data.spots[name]) return data.spots[name];
    const [id, where = "door"] = name.split(".");
    const s = spaceById(data, id);
    const [x, y] = s.at;
    const [w, d] = s.size;
    if (!s.h || s.kind) {
      // Open spaces (garden, forum): people stand inside them
      const inside = {
        door: [x + w / 2, y + d + 0.2],
        left: [x + 0.7, y + d - 0.6],
        center: [x + w / 2 + 0.1, y + d / 2 + 0.2],
        right: [x + w - 0.5, y + 0.9],
        screen: [x + w / 2, y + 0.45],
      };
      return inside[where] || inside.center;
    }
    const front = {
      door: [x + w / 2, y + d + 0.55],
      left: [x + 0.35, y + d + 0.95],
      center: [x + w / 2 + 0.25, y + d + 1.35],
      right: [x + w + 0.95, y + d - 0.35],
    };
    return front[where] || front.door;
  }

  // ------------------------------------------------------------------ icons (24 x 24, centred on 0,0)
  const ICON = {
    question: '<path d="M-3.5 -4a3.8 3.8 0 1 1 5.5 3.4c-1.2.6-2 1.3-2 2.6v.6"/><circle cy="6.2" r=".6"/>',
    compass: '<circle r="7.5"/><path d="M3 -3l-1.5 4.5-4.5 1.5 1.5-4.5z"/>',
    path: '<circle cx="-6" cy="5" r="1.8"/><circle cx="6" cy="-5" r="1.8"/><path d="M-4.5 4c3 0 2-5 5-5s2.5-3 4-3" stroke-dasharray="2 2"/>',
    bulb: '<path d="M-3 5h6M-2 7.5h4M-3 3c0-2.5-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5.5-4 8z"/>',
    sprout: '<path d="M0 7v-7M0 0c-1-4.5-4.5-6-7.5-5 0 3.5 3 6 7.5 5zM0 -1.5c1-4.5 4.5-6 7.5-5 0 3.5-3 6-7.5 5z"/>',
    blocks: '<rect x="-7" y="1" width="6" height="6"/><rect x="1" y="1" width="6" height="6"/><rect x="-3" y="-6" width="6" height="6"/>',
    flask: '<path d="M-2.5 -7.5h5M-1.5 -7.5v5l-5.5 9c-.8 1.4 0 2 1.4 2h11.2c1.4 0 2.2-.6 1.4-2l-5.5-9v-5M-4 3h8"/>',
    atom: '<ellipse rx="8" ry="3.2"/><ellipse rx="8" ry="3.2" transform="rotate(60)"/><ellipse rx="8" ry="3.2" transform="rotate(-60)"/><circle r="1.2"/>',
    check: '<path d="M-6 0l4 4 8-8"/>',
    book: '<path d="M-7.5 -5c3-1.5 5.5-1.5 7.5 0v11c-2-1.5-4.5-1.5-7.5 0zM7.5 -5c-3-1.5-5.5-1.5-7.5 0v11c2-1.5 4.5-1.5 7.5 0z"/>',
    chart: '<path d="M-7.5 7h15M-5 7v-4M0 7v-8M5 7v-12"/>',
    gear: '<circle r="2.8"/><path d="M0 -7.5v2.5M0 5v2.5M-7.5 0h2.5M5 0h2.5M-5.3 -5.3l1.8 1.8M3.5 3.5l1.8 1.8M-5.3 5.3l1.8-1.8M3.5 -3.5l1.8-1.8"/>',
    graph: '<circle cx="-5" cy="4" r="2.2"/><circle cx="5" cy="-4.5" r="2.2"/><circle cx="6" cy="6" r="2.2"/><circle cx="-4.5" cy="-6" r="2.2"/><path d="M-3.4 2.6l6.8-5.4M-4.6 -3.8v5.6M-2.8 4.4l6.6 1.2M5.5 -2.2v6"/>',
    star: '<path d="M0 -7.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z"/>',
  };

  function iconSymbols() {
    return Object.entries(ICON)
      .map(([n, d]) => `<symbol id="ci-${n}" viewBox="-12 -12 24 24"><g fill="none" stroke="${C.navy}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</g></symbol>`)
      .join("");
  }

  // A round badge with an icon: bubbles above people (r 11) and props on the ground (r 15)
  function badge(name, r) {
    return `<circle r="${r}" fill="${C.white}" stroke="${C.accent}" stroke-width="1.5"/>` +
      `<use href="#ci-${name}" x="${-r * 0.72}" y="${-r * 0.72}" width="${r * 1.44}" height="${r * 1.44}"/>`;
  }

  // ------------------------------------------------------------------ people
  // A small standing figure, feet at 0,0. Faceless, like the site's other illustrations.
  function personSvg(p) {
    const s = (SCALE[p.age] || 1) * 1.45;
    const hair = p.hair;
    const parts = [];
    parts.push(`<ellipse cy="0.5" rx="7" ry="2.2" fill="${C.black}" opacity=".12"/>`);
    parts.push(`<g class="legs"><path class="leg-a" d="M-2.4 0v-8.5" stroke="${C.black}" stroke-width="2.6" stroke-linecap="round"/>` +
      `<path class="leg-b" d="M2.4 0v-8.5" stroke="${C.black}" stroke-width="2.6" stroke-linecap="round"/></g>`);
    if (p.style === "long") parts.push(`<path d="M-5.6 -15v-9a5.6 5.6 0 0 1 11.2 0v9z" fill="${hair}"/>`);
    parts.push(`<path d="M-5.6 -7.5v-8.5a5.6 5.6 0 0 1 11.2 0v8.5z" fill="${p.shirt}"/>`);
    if (p.style === "hijab") {
      parts.push(`<path d="M-6 -16c-.6-4 1-9.5 6-9.5s6.6 5.5 6 9.5c-2 1.4-10 1.4-12 0z" fill="${hair}"/>`);
      parts.push(`<ellipse cy="-21.6" rx="3.4" ry="3.9" fill="${p.skin}"/>`);
    } else {
      parts.push(`<rect x="-1.6" y="-19" width="3.2" height="3.4" fill="${p.skin}"/>`);
      parts.push(`<circle cy="-22.5" r="4.9" fill="${p.skin}"/>`);
      if (p.style === "short" || p.style === "bun" || p.style === "long")
        parts.push(`<path d="M-5 -22.6c-.4-6.4 10.4-6.4 10 0-1.6-2.6-7.8-3-10 0z" fill="${hair}"/>`);
      if (p.style === "bun") parts.push(`<circle cx="1" cy="-28.6" r="2.3" fill="${hair}"/>`);
      if (p.style === "curly")
        for (let i = 0; i < 7; i++) {
          const a = Math.PI * (1.08 + i * 0.14);
          parts.push(`<circle cx="${f(4.4 * Math.cos(a))}" cy="${f(-22.8 + 4.4 * Math.sin(a))}" r="2.3" fill="${hair}"/>`);
        }
      if (p.glasses)
        parts.push(`<g fill="none" stroke="${C.black}" stroke-width=".7"><circle cx="-1.9" cy="-22.2" r="1.4"/><circle cx="1.9" cy="-22.2" r="1.4"/></g>`);
    }
    return { svg: `<g transform="scale(${f(s * 100) / 100})">${parts.join("")}</g>`, top: -31 * s };
  }

  // ------------------------------------------------------------------ the campus, drawn once
  function box(s, lang) {
    const [x, y] = s.at;
    const [w, d] = s.size;
    const h = s.h;
    const A = iso(x, y), B = iso(x + w, y), Cc = iso(x + w, y + d), D = iso(x, y + d);
    const up = (p, k = h) => [p[0], p[1] - k];
    const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const out = [];
    // Faces: front-left (D to C) and front-right (C to B), then the roof
    out.push(`<polygon points="${pts([D, Cc, up(Cc), up(D)])}" fill="${C.white}" stroke="${C.grey}" stroke-width="1"/>`);
    out.push(`<polygon points="${pts([Cc, B, up(B), up(Cc)])}" fill="${C.mist}" stroke="${C.grey}" stroke-width="1"/>`);
    // Windows: rows along both faces, a door in the middle of the front-left face
    const rows = Math.max(1, Math.floor((h - 14) / 18));
    const win = (P, Q, t0, t1, k0, k1, cls) => {
      const a = lerp(P, Q, t0), b = lerp(P, Q, t1);
      return `<polygon class="${cls}" fill="${cls === "door" ? C.navy : C.slate}" points="${pts([up(a, k0), up(b, k0), up(b, k1), up(a, k1)])}"/>`;
    };
    for (let r = 0; r < rows; r++) {
      const k0 = 12 + r * 18, k1 = k0 + 9;
      for (const t of [0.12, 0.72]) if (!(r === 0 && t > 0.3 && t < 0.7)) out.push(win(D, Cc, t, t + 0.16, k0, k1, "win"));
      for (const t of [0.14, 0.44, 0.74]) out.push(win(Cc, B, t, t + 0.13, k0, k1, "win"));
    }
    out.push(win(D, Cc, 0.42, 0.58, 0, 15, "door"));
    out.push(`<polygon points="${pts([up(A), up(B), up(Cc), up(D)])}" fill="${s.roof}"/>`);
    // A small sign above the roof's front corner
    const [lx, ly] = up(lerp(D, B, 0.5), h + 26);
    return { body: out.join(""), sign: label(s.name[lang] || s.name.en, lx, ly) };
  }

  function label(text, x, y) {
    const w = text.length * 6.6 + 18;
    return `<g class="campus-sign" transform="translate(${f(x)} ${f(y)})"><rect x="${f(-w / 2)}" y="-10" width="${f(w)}" height="20" rx="10" fill="${C.white}" stroke="${C.grey}"/>` +
      `<text y="4" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="600" fill="${C.navy}">${esc(text)}</text></g>`;
  }

  function tree(gx, gy, k = 1) {
    const [x, y] = iso(gx, gy);
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${k})"><ellipse cy="1" rx="8" ry="3" fill="${C.black}" opacity=".1"/>` +
      `<rect x="-1.5" y="-12" width="3" height="12" fill="${C.slate}"/><circle cy="-19" r="10" fill="${C.accent}"/>` +
      `<circle cx="-4" cy="-23" r="6" fill="#A9BAD6"/></g>`;
  }

  function flat(s, lang) {
    const [x, y] = s.at;
    const [w, d] = s.size;
    const A = iso(x, y), B = iso(x + w, y), Cc = iso(x + w, y + d), D = iso(x, y + d);
    const out = [];
    if (s.kind === "garden") {
      out.push(`<polygon points="${pts([A, B, Cc, D])}" fill="#DCE4EF" stroke="${C.grey}"/>`);
      for (let i = 1; i < w; i++) {
        const [a, b] = [iso(x + i, y), iso(x + i, y + d)];
        out.push(`<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" stroke="${C.white}" stroke-width="2"/>`);
      }
      out.push(tree(x + 0.4, y + 0.5, 0.8) + tree(x + w - 0.3, y + d - 0.2, 0.7));
      for (const [a, b] of [[0.6, 1.8], [1.6, 2.4], [2.3, 1.2]]) {
        const [fx, fy] = iso(x + a, y + b);
        out.push(`<circle cx="${f(fx)}" cy="${f(fy)}" r="3" fill="${C.steel}"/><circle cx="${f(fx + 6)}" cy="${f(fy + 2)}" r="2.4" fill="${C.white}"/>`);
      }
    } else {
      // The forum: a low platform with a screen and benches
      const h = s.h;
      const up = (p) => [p[0], p[1] - h];
      out.push(`<polygon points="${pts([D, Cc, up(Cc), up(D)])}" fill="${C.mist}" stroke="${C.grey}"/>`);
      out.push(`<polygon points="${pts([Cc, B, up(B), up(Cc)])}" fill="${C.grey}"/>`);
      out.push(`<polygon points="${pts([up(A), up(B), up(Cc), up(D)])}" fill="${C.cloud}" stroke="${C.grey}"/>`);
      const s0 = iso(x + 0.7, y + 0.15), s1 = iso(x + w - 0.7, y + 0.15);
      out.push(`<polygon points="${pts([[s0[0], s0[1] - h - 4], [s1[0], s1[1] - h - 4], [s1[0], s1[1] - h - 40], [s0[0], s0[1] - h - 40]])}" fill="${C.navy}"/>`);
      for (const t of [0.35, 0.65]) {
        const b0 = iso(x + 0.5, y + d * t + 0.6), b1 = iso(x + w - 0.8, y + d * t + 0.6);
        out.push(`<path d="M${f(b0[0])} ${f(b0[1] - h - 3)}L${f(b1[0])} ${f(b1[1] - h - 3)}" stroke="${C.slate}" stroke-width="3" stroke-linecap="round"/>`);
      }
    }
    const [lx, ly] = iso(x + w / 2, y + d / 2);
    return { body: out.join(""), sign: label(s.name[lang] || s.name.en, lx, ly - (s.h || 0) - (s.kind === "forum" ? 62 : 46)) };
  }

  function baseSvg(data, lang) {
    const n = data.grid;
    const g = [iso(0, 0), iso(n, 0), iso(n, n), iso(0, n)];
    const out = [];
    out.push(`<defs>${iconSymbols()}</defs>`);
    out.push(`<rect x="${VIEW.x - 400}" y="${VIEW.y - 400}" width="${VIEW.w + 800}" height="${VIEW.h + 800}" fill="${C.cloud}"/>`);
    out.push(`<polygon points="${pts(g)}" fill="${C.white}" stroke="${C.grey}" stroke-width="1.5"/>`);
    for (let i = 1; i < n; i++) {
      const a = iso(i, 0), b = iso(i, n), c = iso(0, i), d = iso(n, i);
      out.push(`<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}M${f(c[0])} ${f(c[1])}L${f(d[0])} ${f(d[1])}" stroke="${C.cloud}" stroke-width="1"/>`);
    }
    // Paths between the spaces
    const node = (name) => (data.spots[name] ? data.spots[name] : spot(data, `${name}.door`));
    for (const chain of data.paths) {
      const p = chain.map((k) => iso(...node(k)));
      out.push(`<polyline points="${pts(p)}" fill="none" stroke="${C.mist}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
    // The gate
    const [gx, gy] = iso(...data.spots.gate);
    out.push(`<g transform="translate(${f(gx)} ${f(gy - 4)})"><rect x="-26" y="-34" width="4" height="34" fill="${C.navy}"/><rect x="22" y="-34" width="4" height="34" fill="${C.navy}"/>` +
      `<rect x="-30" y="-40" width="60" height="8" rx="2" fill="${C.navy}"/></g>`);
    // Trees along the edge
    for (const [a, b, k] of [[0.5, 0.6, 1], [11.4, 0.6, 0.9], [0.4, 11.2, 0.9], [7.5, 0.4, 0.8], [0.4, 2.6, 0.8], [11.6, 3.8, 0.8], [3.8, 11.7, 0.8], [9.4, 11.6, 0.8], [11.6, 9.4, 0.8]])
      out.push(tree(a, b, k));
    // Spaces, back to front
    const order = [...data.spaces].sort((s, t) => s.at[0] + s.at[1] + s.size[0] + s.size[1] - (t.at[0] + t.at[1] + t.size[0] + t.size[1]));
    for (const s of order) out.push(`<g class="campus-space" data-space="${s.id}">${(s.h && !s.kind ? box(s, lang) : flat(s, lang)).body}</g>`);
    return out.join("");
  }

  // The names of the spaces, drawn above everything else so that people and props never hide them
  function signsSvg(data, lang) {
    return `<g class="campus-signs">${data.spaces.map((s) => (s.h && !s.kind ? box(s, lang) : flat(s, lang)).sign).join("")}</g>`;
  }

  // The static picture: every scene in its final state at once (no bubbles), from a fixed seed
  function tableau(data) {
    const rng = mulberry32(7);
    const out = [];
    const used = new Set();
    for (const sc of data.scenes) {
      const cast = castScene(sc, data, rng, used);
      for (const st of sc.steps) {
        if (st[0] === "prop") out.push(propAt(data, st[1], st[2]));
      }
      for (const [role, p] of Object.entries(cast)) {
        const last = [...sc.steps].reverse().find((st) => st[1] === role && (st[0] === "enter" || st[0] === "place" || st[0] === "walk"));
        if (!last) continue;
        const at = spot(data, last[0] === "enter" ? last[3] : last[2]);
        out.push(placed(p, at));
      }
    }
    return sortByDepth(out).join("");
  }

  function placed(p, at) {
    const [x, y] = iso(...at);
    return { y, svg: `<g transform="translate(${f(x)} ${f(y)})">${personSvg(p).svg}</g>` };
  }

  function propAt(data, where, name) {
    const [x, y] = iso(...spot(data, where));
    return { y: y - 1, svg: `<g transform="translate(${f(x)} ${f(y - 30)})">${badge(name, 15)}</g>` };
  }

  const sortByDepth = (items) => items.sort((a, b) => a.y - b.y).map((i) => i.svg);

  function staticSvg(data, lang) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}" width="${VIEW.w}" height="${VIEW.h}" role="img" aria-label="${esc(data.ui[lang].region)}">` +
      baseSvg(data, lang) + tableau(data) + signsSvg(data, lang) + "</svg>\n";
  }

  // ------------------------------------------------------------------ randomness
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (rng, list) => list[Math.floor(rng() * list.length)];

  // Who plays each role of a scene: people of the right age, never the same person twice in a scene
  function castScene(scene, data, rng, usedOut) {
    const used = new Set();
    const cast = {};
    for (const [role, ages] of Object.entries(scene.roles)) {
      const pool = data.people.filter((p) => ages.includes(p.age) && !used.has(p.id));
      const p = pick(rng, pool.length ? pool : data.people);
      used.add(p.id);
      if (usedOut) usedOut.add(p.id);
      cast[role] = p;
    }
    return cast;
  }

  // ------------------------------------------------------------------ the live campus (browser)
  function mount(root) {
    const data = JSON.parse(root.querySelector(".campus-data").textContent);
    const lang = data.lang;
    const ui = data.ui;
    const stage = root.querySelector(".campus-stage");
    const caption = root.querySelector(".campus-caption");
    const toggle = root.querySelector(".campus-toggle");
    const chips = [...root.querySelectorAll("[data-scene]")];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const small = window.matchMedia("(max-width: 560px)");
    const modest = (navigator.hardwareConcurrency || 4) <= 2 || small.matches;

    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "campus-svg");
    svg.setAttribute("viewBox", `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", ui.region);
    svg.innerHTML = baseSvg(data, lang) + '<g class="campus-props"></g><g class="campus-people"></g>' + signsSvg(data, lang);
    const props = svg.querySelector(".campus-props");
    const peopleLayer = svg.querySelector(".campus-people");
    stage.querySelector(".campus-static").replaceWith(svg);
    root.classList.add("is-live");

    const params = new URLSearchParams(location.search);
    const seed = Number(params.get("campus-seed")) || (Date.now() % 100000);
    const rng = mulberry32(seed);
    root.dataset.seed = String(seed);

    // Time runs only while the tour is playing, the campus is on screen and the tab is visible
    let paused = false, onScreen = false, tabShown = !document.hidden;
    let now = 0, last = 0, frame = 0;
    let waiters = [];
    let tweens = [];
    let run = 0;
    let stopped = false;
    const playing = () => !stopped && !paused && onScreen && tabShown && !reduced.matches;
    // The 3D campus (assets/js/campus3d.js, an experiment) calls this when it takes over the stage
    root.campusStop = () => { stopped = true; run++; tweens = []; waiters = []; };

    const tick = (ts) => {
      frame = 0;
      if (!playing()) { last = 0; return; }
      const dt = last ? Math.min(ts - last, 100) : 16;
      last = ts;
      now += dt;
      tweens = tweens.filter((tw) => tw.step(now));
      const due = waiters.filter((w) => w.at <= now);
      waiters = waiters.filter((w) => w.at > now);
      due.forEach((w) => w.resolve());
      frame = requestAnimationFrame(tick);
    };
    const wake = () => { if (playing() && !frame) frame = requestAnimationFrame(tick); };
    const wait = (ms, token) => new Promise((resolve, reject) => {
      if (reduced.matches || ms <= 0) return token === run ? resolve() : reject(new Error("stopped"));
      waiters.push({ at: now + ms, resolve: () => (token === run ? resolve() : reject(new Error("stopped"))) });
    });
    const tween = (ms, fn) => {
      if (reduced.matches) { fn(1); return; }
      const start = now;
      tweens.push({ step: (t) => { const k = Math.min(1, (t - start) / ms); fn(k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2); return k < 1; } });
    };

    // Camera: the viewBox, between the whole campus and one space
    let cam = { ...VIEW };
    const setCam = (b) => { cam = b; svg.setAttribute("viewBox", `${f(b.x)} ${f(b.y)} ${f(b.w)} ${f(b.h)}`); };
    const focusBox = (s) => {
      const [cx, cy] = iso(s.at[0] + s.size[0] / 2, s.at[1] + s.size[1] / 2 + 0.6);
      const w = FOCUS_W, h = (FOCUS_W * VIEW.h) / VIEW.w;
      return { x: cx - w / 2, y: cy - (s.h || 0) / 2 - h / 2 - 10, w, h };
    };
    const camTo = (b, ms) => { const a = { ...cam }; tween(ms, (k) => setCam({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k })); };

    // People on stage
    const actors = new Map();
    const addActor = (p, at) => {
      const el = document.createElementNS(NS, "g");
      el.setAttribute("class", "campus-person");
      const fig = personSvg(p);
      el.innerHTML = `<g class="body">${fig.svg}</g><g class="bubble"></g>`;
      peopleLayer.append(el);
      const a = { el, p, at: [...at], top: fig.top };
      move(a, at);
      return a;
    };
    const move = (a, at) => {
      a.at = at;
      const [x, y] = iso(...at);
      a.el.setAttribute("transform", `translate(${f(x)} ${f(y)})`);
      a.y = y;
      a.el.__y = y;
    };
    // Nearer people are drawn last. Moving a node restarts its CSS animations, so only when the order changes.
    const restack = () => {
      const want = [...peopleLayer.children].sort((m, n) => (m.__y || 0) - (n.__y || 0));
      if (want.some((el, i) => el !== peopleLayer.children[i])) want.forEach((el) => peopleLayer.append(el));
    };
    const walk = (a, to, token) => {
      const from = [...a.at];
      const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const ms = (dist / WALK) * 1000;
      a.el.classList.add("walking");
      tween(ms, (k) => { move(a, [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]); restack(); });
      return wait(ms, token).finally(() => a.el.classList.remove("walking"));
    };
    const bubble = (a, name) => {
      const b = a.el.querySelector(".bubble");
      b.innerHTML = `<g transform="translate(0 ${f(a.top - 14)})">${badge(name, 11)}</g>`;
      b.classList.remove("pop");
      void b.getBoundingClientRect(); // restart the pop animation
      b.classList.add("pop");
    };
    const prop = (where, name) => {
      const it = propAt(data, where, name);
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "campus-prop");
      g.innerHTML = it.svg;
      props.append(g);
    };
    const clear = () => {
      actors.forEach((a) => a.el.remove());
      actors.clear();
      props.replaceChildren();
    };

    const sceneLink = caption.querySelector("a");
    const showCaption = (sc) => {
      caption.querySelector(".campus-title").textContent = sc.title;
      caption.querySelector(".campus-text").textContent = sc.caption;
      sceneLink.href = sc.href;
      sceneLink.textContent = `${ui.discover} ${sc.pageName}`;
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.scene === sc.id)));
    };

    async function play(sc, token) {
      const space = spaceById(data, sc.space);
      clear();
      showCaption(sc);
      camTo(focusBox(space), 1300);
      await wait(1100, token);
      const cast = castScene(sc, data, rng);
      for (const st of sc.steps) {
        const [op, a, b, c] = st;
        if (op === "place") actors.set(a, addActor(cast[a], spot(data, b)));
        else if (op === "enter") {
          const actor = addActor(cast[a], spot(data, b));
          actors.set(a, actor);
          await walk(actor, spot(data, c), token);
        } else if (op === "walk") await walk(actors.get(a), spot(data, b), token);
        else if (op === "icon") { bubble(actors.get(a), b); await wait(1300, token); }
        else if (op === "prop") { prop(a, b); await wait(800, token); }
        else if (op === "wait") await wait(a, token);
        restack();
        // A small event now and then: a passer-by crossing the campus
        if (!modest && rng() < 0.08) passerBy(token);
      }
      await wait(2200, token);
    }

    function passerBy(token) {
      const ends = data.spaces.filter((s) => s.h && !s.kind).map((s) => `${s.id}.door`).concat(["gate"]);
      const from = pick(rng, ends);
      let to = pick(rng, ends);
      if (to === from) to = "plaza";
      const p = pick(rng, data.people);
      const a = addActor(p, spot(data, from));
      a.el.classList.add("passer");
      walk(a, spot(data, to), token).catch(() => {}).finally(() => a.el.remove());
    }

    let lastScenes = [];
    async function tour(startWith) {
      const token = ++run;
      tweens = []; // the previous tour's camera and walks stop here
      let next = startWith;
      try {
        for (;;) {
          if (!next) {
            const choices = data.scenes.filter((s) => !lastScenes.includes(s.id));
            next = pick(rng, choices.length ? choices : data.scenes);
          }
          lastScenes = [next.id, ...lastScenes].slice(0, 3);
          await play(next, token);
          next = null;
          camTo(VIEW, 1200);
          await wait(1500, token);
        }
      } catch (e) {
        // A newer tour took over
      }
    }

    // Reduced motion: no tour; a chosen scene appears in its final state
    function still(sc) {
      run++;
      tweens = [];
      clear();
      showCaption(sc);
      setCam(focusBox(spaceById(data, sc.space)));
      const cast = castScene(sc, data, rng);
      for (const st of sc.steps) {
        const [op, a, b, c] = st;
        if (op === "place") actors.set(a, addActor(cast[a], spot(data, b)));
        else if (op === "enter") actors.set(a, addActor(cast[a], spot(data, c)));
        else if (op === "walk") move(actors.get(a), spot(data, b));
        else if (op === "prop") prop(a, b);
      }
      restack();
    }

    chips.forEach((chip) => {
      chip.hidden = false;
      chip.addEventListener("click", () => {
        const sc = data.scenes.find((s) => s.id === chip.dataset.scene);
        caption.setAttribute("aria-live", "polite");
        if (reduced.matches) still(sc);
        else { tour(sc); wake(); }
      });
    });

    toggle.hidden = !!reduced.matches;
    const setPaused = (v) => {
      paused = v;
      toggle.setAttribute("aria-pressed", String(v));
      toggle.textContent = v ? ui.play : ui.pause;
      root.classList.toggle("is-paused", v);
      wake();
    };
    toggle.addEventListener("click", () => setPaused(!paused));

    new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting;
      wake();
    }, { threshold: 0.15 }).observe(root);
    document.addEventListener("visibilitychange", () => { tabShown = !document.hidden; wake(); });
    reduced.addEventListener?.("change", () => { toggle.hidden = reduced.matches; if (!reduced.matches) { tour(); wake(); } });

    if (reduced.matches) still(data.scenes[0]);
    else tour();
  }

  const api = { baseSvg, staticSvg, spot, iso, mulberry32, castScene, personSvg, VIEW };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else {
    const start = () => document.querySelectorAll(".campus").forEach((el) => {
      try { mount(el); } catch (e) { /* the static picture stays */ }
    });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  }
})();
