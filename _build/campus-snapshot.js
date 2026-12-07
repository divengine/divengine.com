#!/usr/bin/env node
// Draws the campus's static picture with the same code the page runs (assets/js/campus.js): every scene
// in its final state, from a fixed seed. It is what visitors see without JavaScript, and what the page
// shows before the live campus starts.  Usage: node _build/campus-snapshot.js <data.json> <lang> <out.svg>
"use strict";
const fs = require("fs");
const path = require("path");
const campus = require(path.join(__dirname, "..", "assets", "js", "campus.js"));
const [data, lang, out] = process.argv.slice(2);
const json = JSON.parse(fs.readFileSync(data, "utf8"));
const flat = {
  ...json,
  ui: { [lang]: json.ui[lang] },
  spaces: json.spaces.map((s) => ({ ...s, name: { [lang]: s.name[lang] } })),
};
fs.writeFileSync(out, campus.staticSvg(flat, lang));
