#!/usr/bin/env python3
"""apply_spell_cast_css.py <in.css> <out.css> — the spell cast buttons are action buttons (2026-12-13).

Roll20's wiki (Button, Action Button) says an action button inside a repeating row is not recognised when a container
around it has a position property. The Val cell used a position: relative wrapper with an absolutely positioned overlay,
which was right for roll buttons and wrong for these. The wrapper loses its position, and the shown button overlays the
Val input with a negative top margin instead, so nothing around it is positioned."""
import sys
src, out = sys.argv[1:]
t = open(src, "rb").read().decode()
assert "\r\n" not in t, "css is LF"
def sub(old, new):
    global t
    assert t.count(old) == 1, (old[:60], t.count(old))
    t = t.replace(old, new)
sub(""".sheet-spellblock-row.sheet-val-roll-wrapper {
	position: relative;
	flex-basis: 30px;""", """.sheet-spellblock-row.sheet-val-roll-wrapper {
	/* No position property here: Roll20 does not recognise an action button inside a positioned container in a repeating row. */
	flex-basis: 30px;""")
sub(""".sheet-roll-contested {
	display: inline-block;
	position: absolute;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	opacity: 0;
	cursor: pointer;
	z-index: 1;
	pointer-events: auto;
}
""", """.sheet-roll-contested {
	/* The cast button covers the Val input with a negative top margin, not position, for the reason above. */
	display: block;
	width: 100%;
	height: var(--cs_row_height);
	margin: calc(-1 * var(--cs_row_height)) 0 0 0;
	padding: 0;
	border: 0;
	background: transparent;
	opacity: 0;
	cursor: pointer;
	pointer-events: auto;
}
""")
open(out, "wb").write(t.encode())
print("ok")
