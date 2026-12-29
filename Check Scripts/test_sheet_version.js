#!/usr/bin/env node
/* test_sheet_version.js: the sheet's version stamp moves with every sheet delivery (Kameron, 2026-12-29, Todo 169).
 *
 * SHEET_VERSION and SHEET_BUILD are written to every character on open (sheet_version, sheet_build) and shown at the top of
 * the sheet; the migration report reads sheet_build to tell whether a character has been opened since a migration shipped.
 * They had not moved from 2026-12-13 for two weeks of deliveries, so the rule is now held here:
 *   V1 SHEET_BUILD is a date (YYYY-MM-DD) and SHEET_VERSION is "3." and the same date as YY.MM.DD
 *   V2 SHEET_BUILD is not older than the newest commit that changed ghost_of_arcadia.html, ghost_of_arcadia.css or
 *      translation.json
 *   V3 when the sheet files under test differ from the commit checked out (a delivery being built), SHEET_BUILD is newer than
 *      that commit's, or is today's date
 * V2 and V3 need git and the repository; without them they are skipped with a note, and V1 still runs.
 *
 * Usage: node test_sheet_version.js <ghost_of_arcadia.html> [ghost_of_arcadia.css]
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const htmlPath = path.resolve(process.argv[2] || path.join(ROOT, "ghost_of_arcadia.html"));
const dir = path.dirname(htmlPath);
const FILES = ["ghost_of_arcadia.html", "ghost_of_arcadia.css", "translation.json"];
const fails = [], notes = [];
const read = (html) => ({
	version: (html.match(/^const SHEET_VERSION\s*=\s*"([^"]*)";/m) || [])[1],
	build: (html.match(/^const SHEET_BUILD\s*=\s*"([^"]*)";/m) || [])[1],
});
const norm = (s) => String(s).replace(/\r/g, "");

const now = read(fs.readFileSync(htmlPath, "utf8"));
/* V1 */
if (!now.version || !now.build) fails.push("V1 SHEET_VERSION or SHEET_BUILD was not found as a plain string constant");
else {
	const m = now.build.match(/^20(\d\d)-(\d\d)-(\d\d)$/);
	if (!m || isNaN(Date.parse(now.build))) fails.push(`V1 SHEET_BUILD "${now.build}" is not a date (YYYY-MM-DD)`);
	else if (now.version !== `3.${m[1]}.${m[2]}.${m[3]}`) fails.push(`V1 SHEET_VERSION "${now.version}" does not match SHEET_BUILD "${now.build}" (want "3.${m[1]}.${m[2]}.${m[3]}")`);
}

/* V2 and V3: from the repository */
const git = (...args) => spawnSync("git", ["-C", ROOT, ...args], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const inRepo = git("rev-parse", "--is-inside-work-tree");
if (inRepo.status !== 0 || inRepo.stdout.trim() !== "true") notes.push("V2 and V3 skipped: no git repository");
else {
	const last = git("log", "-1", "--format=%cs", "--", ...FILES).stdout.trim();
	if (last && now.build && now.build < last) fails.push(`V2 SHEET_BUILD ${now.build} is older than ${last}, the newest commit that changed the sheet files`);
	const headHtml = git("show", "HEAD:ghost_of_arcadia.html");
	if (headHtml.status !== 0) notes.push("V3 skipped: HEAD has no ghost_of_arcadia.html");
	else {
		const changed = FILES.filter((f) => {
			const p = path.join(dir, f);
			if (!fs.existsSync(p)) return false;
			const head = git("show", `HEAD:${f}`);
			return head.status !== 0 || norm(head.stdout) !== norm(fs.readFileSync(p, "utf8"));
		});
		const head = read(headHtml.stdout);
		const d = new Date();
		const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
		if (changed.length && now.build && head.build && !(now.build > head.build || now.build === today))
			fails.push(`V3 ${changed.join(", ")} changed since the commit checked out, but SHEET_BUILD is still ${now.build} (that commit has ${head.build}); bump SHEET_BUILD and SHEET_VERSION to the delivery's date`);
	}
}

if (fails.length) {
	console.log(`FAIL test_sheet_version: ${fails.length} problem(s)`);
	fails.forEach((f) => console.log("  " + f));
	process.exit(1);
}
console.log(`PASS test_sheet_version: v${now.version} (${now.build})${notes.length ? `; ${notes.join("; ")}` : ""}`);
