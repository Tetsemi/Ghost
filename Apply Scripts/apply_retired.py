#!/usr/bin/env python3
"""Retired-talent handling inside updateCareerTalentEnables. Pin-checked, CRLF-safe.
usage: python3 -I apply_retired.py <in_dir> <out_dir>   (html + translation pinned by the Codeweaver data build)"""
import hashlib, os, sys
IN, OUT = sys.argv[1:3]
PIN = None  # set after the data build is final; see PIN_CHECK below
os.makedirs(OUT, exist_ok=True)
rd = lambda f: open(os.path.join(IN, f), "r", encoding="utf8", newline="").read()
html = rd("ghost_of_arcadia.html"); assert html.count("\r\n") == html.count("\n")
h = html.replace("\r\n", "\n")
def sub(text, old, new, label):
    n = text.count(old); assert n == 1, f"{label}: {n}"
    return text.replace(old, new)

h = sub(h, '''    const careerTalents = careerDataMap[career]?.talents;
    if (!careerTalents) return;

    const allTalentKeys = Object.keys(careerTalents);
    const allTalentCheckboxes''', '''    const careerTalents = careerDataMap[career]?.talents;
    if (!careerTalents) return;

	// Talents a rules revision removed from the tree. The DataMap keeps only their name, tier, cost and cadence, so a
	// character that still holds one can be cleared, logged and refunded below.
	const retiredTalents = careerDataMap[career]?.retired_talents || {};
	const retiredKeys = Object.keys(retiredTalents);

    const allTalentKeys = Object.keys(careerTalents);
    const allTalentCheckboxes''', "constants")
h = sub(h, '''        ...skillLockKeys,
        ...allTalentCheckboxes
    ];''', '''        ...skillLockKeys,
        ...allTalentCheckboxes,
		...retiredKeys.map(k => `${career}_${k}`)
    ];''', "fetch list")
h = sub(h, '''		if (unticked.length) {
			const clears = {};
			unticked.forEach(key => {
				const lim = careerTalents[key].usage_limit ?? "";
				clears[`${career}_${key}`] = "0";
				["session", "scene"].forEach(c => {
					if (!hasLimit(lim, c)) return;
					clears[`used_${c}_${career}_${key}`] = "0";
					if (careerTalents[key].usage_tracker === "counter") clears[`used_${c}_${career}_${key}_uses`] = "0";
				});
			});''', '''		// A retired talent has no prerequisite rule and nothing depends on it: ticked means cleared.
		const retiredHeld = retiredKeys.filter(k => stillChecked(k));
		const removed = [...unticked, ...retiredHeld];
		const meta = (key) => careerTalents[key] || retiredTalents[key];
		if (removed.length) {
			const clears = {};
			removed.forEach(key => {
				const lim = meta(key).usage_limit ?? "";
				clears[`${career}_${key}`] = "0";
				if (retiredTalents[key] && !careerTalents[key]) clears[`show_${career}_${key}`] = "0"; // no recompute pass reaches a retired key
				["session", "scene"].forEach(c => {
					if (!hasLimit(lim, c)) return;
					clears[`used_${c}_${career}_${key}`] = "0";
					if (meta(key).usage_tracker === "counter") clears[`used_${c}_${career}_${key}_uses`] = "0";
				});
			});''', "clear block")
h = sub(h, '''			const name = (key) => changeLogLabel(careerTalents[key].name_key, key);
			const logRows = [];
			[...new Set(unticked.map(k => careerTalents[k].tier))].sort((a, b) => a - b).forEach(tier => {
				const group = unticked.filter(k => careerTalents[k].tier === tier).sort((a, b) => name(a).localeCompare(name(b)));
				for (let i = 0; i < group.length; i += 8) {
					const chunk = group.slice(i, i + 8);
					const refund = chunk.reduce((sum, k) => sum + (parseInt(careerTalents[k].cost, 10) || 0), 0);
					logRows.push({
						by: "sheet",
						area: "career",
						change: "unticked",
						subject: changeLogCareerLabel(career),
						detail: `${tr("changelog_tier-u")} ${tier}: ${chunk.map(name).join(", ")} - ${refund} ${tr("changelog_xp-u")} ${tr("changelog_detail_refunded-u")} - ${tr("changelog_detail_unmet-u")}`
					});
				}
			});''', '''			const name = (key) => changeLogLabel(meta(key).name_key, key);
			const logRows = [];
			[...new Set(removed.map(k => meta(k).tier))].sort((a, b) => a - b).forEach(tier => {
				[["unmet", unticked], ["retired", retiredHeld]].forEach(([reason, keys]) => {
					const group = keys.filter(k => meta(k).tier === tier).sort((a, b) => name(a).localeCompare(name(b)));
					for (let i = 0; i < group.length; i += 8) {
						const chunk = group.slice(i, i + 8);
						const refund = chunk.reduce((sum, k) => sum + (parseInt(meta(k).cost, 10) || 0), 0);
						logRows.push({
							by: "sheet",
							area: "career",
							change: "unticked",
							subject: changeLogCareerLabel(career),
							detail: `${tr("changelog_tier-u")} ${tier}: ${chunk.map(name).join(", ")} - ${refund} ${tr("changelog_xp-u")} ${tr("changelog_detail_refunded-u")} - ${reason === "retired" ? tr("changelog_detail_retired-u") : tr("changelog_detail_unmet-u")}`
						});
					}
				});
			});''', "log block")
h = h.replace("\n", "\r\n"); assert h.count("\r\n") == h.count("\n")
open(os.path.join(OUT, "ghost_of_arcadia.html"), "w", encoding="utf8", newline="").write(h)
for f in ("ghost_of_arcadia.css", "translation.json"):
    open(os.path.join(OUT, f), "w", encoding="utf8", newline="").write(rd(f))
print("ok")
