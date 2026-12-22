#!/usr/bin/env python3
"""Pin-checked CRLF-safe patch: the toggle watcher skips sheet-originated career unticks. Usage: <in_dir> <out_dir>"""
import sys, os, shutil
src, dst = sys.argv[1], sys.argv[2]
shutil.rmtree(dst, ignore_errors=True); shutil.copytree(src, dst)
p = os.path.join(dst, "ghost_of_arcadia.html")
s = open(p, encoding="utf-8", newline="").read()
old = "\t\tif (!d) return;\r\n\t\tlogChange([{ by: byOf(eventInfo), area: d.area, change, subject: d.subject, detail: d.detail }]);\r\n"
new = ("\t\tif (!d) return;\r\n"
 "\t\t/* A career talent unticked by the sheet itself is always written by a routine that logs its own summary row\r\n"
 "\t\t   (Clear Inactive Careers, the prerequisite reconcile in updateCareerTalentEnables). Roll20 still delivers a\r\n"
 "\t\t   change event for those writes even when they are silent, so logging it here would duplicate the summary. */\r\n"
 "\t\tif (change === \"removed\" && d.area === \"career\" && eventInfo.sourceType !== \"player\") return;\r\n"
 "\t\tlogChange([{ by: byOf(eventInfo), area: d.area, change, subject: d.subject, detail: d.detail }]);\r\n")
assert s.count(old) == 1, s.count(old)
open(p, "w", encoding="utf-8", newline="").write(s.replace(old, new))
print("ok")
