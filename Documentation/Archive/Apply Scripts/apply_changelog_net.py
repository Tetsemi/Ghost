#!/usr/bin/env python3
"""Career reconciler: log one By Sheet row with the net change in the career's talent XP.
usage: apply_changelog_net.py <dir> (edits html + translation.json in place; pin-checked)"""
import hashlib, sys
d = sys.argv[1]; p = f"{d}/ghost_of_arcadia.html"; t = f"{d}/translation.json"
b = open(p, "rb").read()
assert hashlib.sha256(b).hexdigest().startswith("656ed1b1a6c1a7ae"), "html pin"
def rep(b, old, new):
    old = old.replace("\n", "\r\n").encode(); new = new.replace("\n", "\r\n").encode()
    assert b.count(old) == 1, (b.count(old), old[:70]); return b.replace(old, new)

old_tail = """			logChange(logRows, { always: true });
			// Silent batch, like Clear Inactive Careers: no player-action logging and no Strain restore from the usage boxes.
			// The recalculation tick makes the XP watchers refund; the second pass then finds nothing left to untick.
			setAttrs(clears, { silent: true }, () => {
				mirrorSkillCheckboxes();
				setAttrs({ xpledger_recalc_tick: String(Date.now()) });
				updateCareerTalentEnables(career);
			});
			return;
"""
new_tail = """			// The per-tier refunds above are valued at each talent's CURRENT cost. The sheet records ticks, not what a tick
			// cost when it was bought, so after a cost change the refunds need not sum to the real change. One closing row
			// states the real one: the career's stored talent XP before this pass against what the XP watchers will compute
			// from the ticks that remain (the same arithmetic: the primary career starts at -5). No stored total, or no
			// change, and no row.
			const finish = (net) => {
				if (net) logRows.push(net);
				logChange(logRows, { always: true });
				// Silent batch, like Clear Inactive Careers: no player-action logging and no Strain restore from the usage boxes.
				// The recalculation tick makes the XP watchers refund; the second pass then finds nothing left to untick.
				setAttrs(clears, { silent: true }, () => {
					mirrorSkillCheckboxes();
					setAttrs({ xpledger_recalc_tick: String(Date.now()) });
					updateCareerTalentEnables(career);
				});
			};
			getSectionIDs("repeating_secondarycareer", (rowIds) => {
				const rowCareer = (id) => `repeating_secondarycareer_${id}_secondary_career`;
				const rowSpent = (id) => `repeating_secondarycareer_${id}_secondary_career_xp_spent`;
				getAttrs(["primary_career", "primary_career_xp_spent", ...rowIds.map(rowCareer), ...rowIds.map(rowSpent)], (xv) => {
					const isPrimary = (xv.primary_career || "").trim() === career;
					const rowId = rowIds.find(id => (xv[rowCareer(id)] || "").trim() === career);
					const stored = isPrimary ? xv.primary_career_xp_spent : (rowId ? xv[rowSpent(rowId)] : undefined);
					const before = parseInt(stored, 10);
					const kept = allTalentKeys.filter(k => values[`${career}_${k}`] === "1").reduce((sum, k) => sum + (parseInt(careerTalents[k].cost, 10) || 0), 0);
					const after = isPrimary ? kept - 5 : kept;
					if (!isPrimary && !rowId || isNaN(before) || before === after) return finish(null);
					const delta = after - before;
					finish({
						by: "sheet",
						area: "career",
						change: "unticked",
						subject: changeLogCareerLabel(career),
						detail: `${tr("changelog_detail_net_xp-u")}: ${before} -> ${after} (${delta > 0 ? "+" : ""}${delta})`
					});
				});
			});
			return;
"""
b = rep(b, old_tail, new_tail)
open(p, "wb").write(b)

s = open(t, "rb").read()
anchor = b'\t"changelog_detail_refunded-u": "refunded",\r\n'
assert s.count(anchor) == 1
s = s.replace(anchor, b'\t"changelog_detail_net_xp-u": "Career talent XP",\r\n' + anchor)
open(t, "wb").write(s)
