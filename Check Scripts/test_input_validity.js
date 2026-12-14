#!/usr/bin/env node
/* test_input_validity.js — no input on the sheet starts in a state the browser calls invalid.
 *
 * A control that fails HTML constraint validation while it is hidden makes the browser log "The invalid form control with
 * name='…' is not focusable" for each such control every time a button validates the form (adding a repeating row does).
 * It was 29 warnings per click: the career usage counters were declared value="0" min="1". Nothing breaks, but the console
 * is unreadable, so the defaults are held to their own constraints.
 *
 *   V1  a number input's default value is within its own min and max
 *   V2  a number input's default value sits on its step grid (counted from min, or from 0 without one)
 *   V3  a number input's default value is numeric
 *   V4  no input declares required, pattern or minlength: each makes an empty default invalid, and the sheet has none
 *
 * Comment-stripped markup outside the worker is scanned.
 * Usage: node test_input_validity.js ghost_of_arcadia.html
 */
const fs = require("fs");
const say = console.log.bind(console);

const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const raw = fs.readFileSync(htmlPath, "utf8").replace(/\r\n/g, "\n");
const markup = raw.replace(/<script type="text\/worker">[\s\S]*?<\/script>/, "").replace(/<!--[\s\S]*?-->/g, "");

const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };

const attr = (tag, name) => { const m = tag.match(new RegExp(`(?<![\\w-])${name}\\s*=\\s*"([^"]*)"`)); return m ? m[1] : null; };
const bare = (tag, name) => new RegExp(`(?<![\\w-])${name}(\\s*=|\\s|/|$)`).test(tag.replace(/^<input\b/, ""));

let nNumber = 0, nChecked = 0;
for (const m of markup.matchAll(/<input\b[^>]*>/g)) {
  const tag = m[0];
  const name = attr(tag, "name") || "(unnamed)";
  if (bare(tag, "required") || bare(tag, "pattern") || bare(tag, "minlength")) check("V4 no input declares required, pattern or minlength", false, name);
  if ((attr(tag, "type") || "text") !== "number") continue;
  nNumber++;
  const val = attr(tag, "value");
  if (val === null || val === "") continue;          // an empty number input is valid
  nChecked++;
  const v = Number(val);
  if (!Number.isFinite(v)) { check("V3 a number input's default is numeric", false, `${name} value="${val}"`); continue; }
  const min = attr(tag, "min"), max = attr(tag, "max"), step = attr(tag, "step");
  if (min !== null && min !== "" && v < Number(min)) check("V1 a number input's default is within its min and max", false, `${name} value ${val} is below min ${min}`);
  if (max !== null && max !== "" && v > Number(max)) check("V1 a number input's default is within its min and max", false, `${name} value ${val} is above max ${max}`);
  if (step !== null && step !== "" && step !== "any" && Number(step) > 0) {
    const base = min !== null && min !== "" ? Number(min) : 0;
    const k = (v - base) / Number(step);
    if (Math.abs(k - Math.round(k)) > 1e-9) check("V2 a number input's default sits on its step grid", false, `${name} value ${val}, min ${min}, step ${step}`);
  }
}
check("V0 number inputs were found and defaults were checked", nNumber > 50 && nChecked > 20, `number ${nNumber}, with a default ${nChecked}`);

if (fails.length) {
  say(`FAIL — ${fails.length} check(s):`);
  fails.slice(0, 40).forEach((f) => say("  " + f));
  if (fails.length > 40) say(`  … and ${fails.length - 40} more`);
  process.exit(1);
}
say(`PASS — all ${nChecked} number inputs that carry a default start valid (${nNumber} number inputs in all), and no input declares required, pattern or minlength`);
