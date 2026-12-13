#!/usr/bin/env python3
"""apply_spell_cast_css.py <in.css> <out.css> — the spell cast buttons are action buttons (2026-12-13), which Roll20 does
not give the new-roll class the old overlay rule keyed on. Same overlay for them: above the Val input, no button chrome."""
import sys
src, out = sys.argv[1:]
t = open(src, "rb").read().decode()
assert "\r\n" not in t, "css is LF"
anchor = ".sheet-roll-contested {\n\tdisplay: inline-block;\n\tposition: absolute;\n\ttop: 0;\n\tleft: 0;\n\twidth: 100%;\n\theight: 100%;\n\topacity: 0;\n\tcursor: pointer;\n\tz-index: 1;\n\tpointer-events: auto;\n}\n"
assert t.count(anchor) == 1
add = anchor + """
/* The cast buttons are action buttons (no new-roll class), so they carry the overlay rule themselves. */
.ui-dialog .tab-content .charsheet .sheet-spellblock-row.sheet-val-roll-wrapper button[type="action"].sheet-roll-uncontested,
.ui-dialog .tab-content .charsheet .sheet-spellblock-row.sheet-val-roll-wrapper button[type="action"].sheet-roll-targeted,
.ui-dialog .tab-content .charsheet .sheet-spellblock-row.sheet-val-roll-wrapper button[type="action"].sheet-roll-contested {
	background: transparent;
	border: 0;
	margin: 0;
	padding: 0;
	z-index: 2;
}
"""
open(out, "wb").write(t.replace(anchor, add).encode())
print("ok")
