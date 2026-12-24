#!/usr/bin/env python3
"""Change Log: log creation-time changes by default. usage: apply_changelog_default.py <dir> (edits in place; pin-checked)"""
import hashlib, sys
d = sys.argv[1]; p = f"{d}/ghost_of_arcadia.html"
b = open(p, "rb").read()
assert hashlib.sha256(b).hexdigest().startswith("c5c30b8da226799d"), "html pin"
def rep(b, old, new):
    old = old.replace("\n", "\r\n").encode(); new = new.replace("\n", "\r\n").encode()
    assert b.count(old) == 1, (b.count(old), old[:70]); return b.replace(old, new)
b = rep(b, '<input type="checkbox" name="attr_changelog_log_creation" value="1"/>', '<input type="checkbox" name="attr_changelog_log_creation" value="1" checked/>')
b = rep(b, 'v.char_creation_lock === "1" || v.changelog_log_creation === "1";', 'v.char_creation_lock === "1" || v.changelog_log_creation !== "0";')
b = rep(b, "\tLogged once Character Creation is locked, or always when the player ticks\n\tchangelog_log_creation; opts.always bypasses both (migrations and reconcilers).",
           "\tLogged once Character Creation is locked, or during creation unless the player has unticked\n\tchangelog_log_creation (checked by default, so an unset value counts as on and only an explicit\n\t\"0\" turns it off); opts.always bypasses both (migrations and reconcilers).")
open(p, "wb").write(b)
