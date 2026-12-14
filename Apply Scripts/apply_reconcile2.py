#!/usr/bin/env python3
"""Pin-checked CRLF-safe patch: updateCareerTalentEnables reconciles unmet ticked talents itself. Usage: <in_dir> <out_dir>"""
import sys, os, re, json
src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
def rd(n): return open(os.path.join(src, n), encoding="utf-8", newline="").read()
def wr(n, s): open(os.path.join(dst, n), "w", encoding="utf-8", newline="").write(s)
def once(s, old, new, label):
    assert s.count(old) == 1, f"{label}: count {s.count(old)}"
    return s.replace(old, new)
html, css, tj = rd("ghost_of_arcadia.html"), rd("ghost_of_arcadia.css"), rd("translation.json")
assert not re.search(r"(?<!\r)\n", html)
H = lambda t: t.replace("\n", "\r\n")

# 1. the single rule: prereqMet, shared by the reconcile step and the enable flags
anchor = "\t\tconst stillChecked = (k) => values[`${career}_${k}`] === \"1\";\r\n"
block = H('''
		// The talents a prerequisiteAny rule counts: the tier's other ticked talents, never the ones the entry names.
		const tierPoolOf = (d) => {
			const named = new Set([...orListOf(d), ...allListOf(d)]);
			return allTalentKeys.filter(k => careerTalents[k].tier === d.prerequisiteAny.tier && !named.has(k) && stillChecked(k));
		};

		// The one prerequisite rule: EVERY field a talent carries must hold. The reconcile step and the enable flags both use it.
		const prereqMet = (key) => {
			const data = careerTalents[key];
			const orList = orListOf(data);
			if (orList.length && !orList.some(pr => stillChecked(pr))) return false;
			if (!allListOf(data).every(pr => stillChecked(pr))) return false;
			if (hasTierRule(data) && tierPoolOf(data).length < data.prerequisiteAny.count) return false;
			return true;
		};

		// === Reconcile: a ticked talent whose prerequisites are not met is unticked and refunded.
		// A rules or data change can leave one (Golden Hour Doctrine now needs Triage Commander). The enable flag
		// below only ever LOCKS a box, so such a talent could never be cleared by the player. Repeat until nothing
		// ticked depends on a talent just removed. The rule only gets easier to meet as more talents are ticked, so
		// the result does not depend on the order the talents are visited.
		const unticked = [];
		for (let again = true; again; ) {
			again = false;
			allTalentKeys.forEach(key => {
				if (stillChecked(key) && !prereqMet(key)) {
					values[`${career}_${key}`] = "0";
					unticked.push(key);
					again = true;
				}
			});
		}
		if (unticked.length) {
			const clears = {};
			unticked.forEach(key => {
				const lim = careerTalents[key].usage_limit ?? "";
				clears[`${career}_${key}`] = "0";
				["session", "scene"].forEach(c => {
					if (!hasLimit(lim, c)) return;
					clears[`used_${c}_${career}_${key}`] = "0";
					if (careerTalents[key].usage_tracker === "counter") clears[`used_${c}_${career}_${key}_uses`] = "0";
				});
			});
			// One Change Log row per tier and eight talents, By Sheet; opts.always because this is not a player action.
			const name = (key) => changeLogLabel(careerTalents[key].name_key, key);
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
			});
			logChange(logRows, { always: true });
			// Silent batch, like Clear Inactive Careers: no player-action logging and no Strain restore from the usage boxes.
			// The recalculation tick makes the XP watchers refund; the second pass then finds nothing left to untick.
			setAttrs(clears, { silent: true }, () => {
				mirrorSkillCheckboxes();
				setAttrs({ xpledger_recalc_tick: String(Date.now()) });
				updateCareerTalentEnables(career);
			});
			return;
		}
''')
html = once(html, anchor, anchor + block, "insert reconcile")

# 2. enable flags use the shared rule
i0 = html.index("\t\t\tconst orMet = orList.length === 0 || orList.some(pr => selected.has(pr));")
i1 = html.index("\t\t\tconst unlocked = orMet && allMet && tierMet;\r\n") + len("\t\t\tconst unlocked = orMet && allMet && tierMet;\r\n")
assert html.count("const orMet = orList.length === 0 || orList.some(pr => selected.has(pr));") == 1
new_flags = H('''			let tierSources = [];
			let tierTight = false; // true when un-ticking any source would drop below the required count
			if (tierRule) {
				const pool = tierPoolOf(data);
				tierSources = pool.slice(0, data.prerequisiteAny.count);
				tierTight = pool.length <= data.prerequisiteAny.count;
			}
			const unlocked = prereqMet(key);
''')
html = html[:i0] + new_flags + html[i1:]

# 3. 'selected' is no longer read
sel = re.search(r"        const selected = new Set\(\r\n.*?\r\n        \);\r\n\r\n", html[html.index("const updateCareerTalentEnables"):], re.S)
assert sel, "selected decl"
start = html.index("const updateCareerTalentEnables") + sel.start()
html = html[:start] + html[start + sel.end() - sel.start():]
body = html[html.index("const updateCareerTalentEnables"):html.index("const applyExclusiveToSkillList")]
assert "selected." not in body and "selected)" not in body.replace("capstoneSelected", ""), "selected still read"

def splice(t, k, line):
    m = re.search(r'^\t"' + re.escape(k) + r'": .*\r\n', t, re.M); assert m, k
    return t[:m.end()] + line + "\r\n" + t[m.end():]
tj = splice(tj, "changelog_change_removed-u", '\t"changelog_change_unticked-u": "Unticked",')
tj = splice(tj, "changelog_detail-u", '\t"changelog_detail_refunded-u": "refunded",')
tj = splice(tj, "changelog_detail_talents-u", '\t"changelog_detail_unmet-u": "prerequisite no longer met",')
json.loads(tj)
wr("ghost_of_arcadia.html", html); wr("ghost_of_arcadia.css", css); wr("translation.json", tj)
print("ok")
