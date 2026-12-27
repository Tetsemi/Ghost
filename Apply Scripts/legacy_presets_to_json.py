"""Convert the legacy equipment preset Sheet (Todo 83) to JSON for the repository.

Usage: python3 "Apply Scripts/legacy_presets_to_json.py" <export.xlsx> <out.json>

<export.xlsx> is the Claude Sheet "GoA legacy equipment presets" downloaded as
.xlsx. Run it again after the author fills in his dispositions, so the JSON in
the repository holds his answers. Every column of every tab is kept: the shared
columns by name, the columns a tab has of its own under "stats". Blank stats are
left out; the author's two columns are kept, as null until he answers.
"""
import json
import re
import sys

from openpyxl import load_workbook

SHARED = {
	"Name": "name",
	"Author's disposition": "author_disposition",
	"Author's notes": "author_notes",
	"Possible Volume II counterpart": "volume_ii_counterpart",
	"Match basis": "match_basis",
	"Volume II type stats": "volume_ii_type_stats",
	"Volume II text": "volume_ii_text",
	"Type": "type",
	"Cost": "cost",
	"Rarity": "rarity",
	"Effect": "effect",
	"Rules text": "rules_text",
	"Sheet note": "sheet_note",
	"Sheet key": "key",
	"DataMap": "datamap",
	"Source on the sheet": "source",
}
ORDER = ["key", "datamap", "name", "type", "cost", "rarity", "stats", "effect", "rules_text",
		"volume_ii_counterpart", "match_basis", "volume_ii_type_stats", "volume_ii_text", "sheet_note", "source",
		"author_disposition", "author_notes"]


def cell(v):
	if isinstance(v, float) and v.is_integer():
		return int(v)
	if isinstance(v, str):
		v = v.strip()
		return v or None
	return v


def summary(ws):
	rows = [[cell(c) for c in r] for r in ws.iter_rows(values_only=True)]
	out = {"title": rows[0][0], "about": [], "dispositions": {}, "notes": []}
	section = "about"
	for r in rows[1:]:
		text = r[0]
		if text is None:
			continue
		if text in ("How to answer", "Count by tab", "Notes"):
			section = text
			continue
		if section == "about":
			out["about"].append(text)
		elif section == "How to answer":
			m = re.match(r"^([^:]+): (.+)$", text)
			if m and m.group(1)[0].isupper() and "column" not in text.split(":")[0]:
				out["dispositions"][m.group(1)] = m.group(2)
			else:
				out["about"].append(text)
		elif section == "Notes":
			out["notes"].append(text)
	return out


def main(src, dst):
	wb = load_workbook(src, data_only=True)
	data = summary(wb.worksheets[0])
	data["counts"] = {}
	data["presets"] = {}
	for ws in wb.worksheets[1:]:
		# The Sheet's download adds a hidden sheet of dropdown options: not a tab
		if ws.sheet_state != "visible":
			continue
		rows =[[cell(c) for c in r] for r in ws.iter_rows(values_only=True)]
		head = rows[0]
		items = []
		for r in rows[1:]:
			if all(v is None for v in r):
				continue
			item = {"stats": {}}
			for h, v in zip(head, r):
				if h is None:
					continue
				if h in SHARED:
					item[SHARED[h]] = v
				elif v is not None:
					item["stats"][h] = v
			# The two Volume II columns are on the Vehicles tab only: leave them out elsewhere rather than writing null
			items.append({k: item.get(k) for k in ORDER if k in item or k not in ("volume_ii_type_stats", "volume_ii_text")})
		data["presets"][ws.title] = items
		data["counts"][ws.title] = len(items)
	data["total"] = sum(data["counts"].values())
	text = json.dumps(data, ensure_ascii=False, indent="\t")
	with open(dst, "w", encoding="utf-8", newline="\n") as f:
		f.write(text + "\n")
	print(f"{data['total']} presets on {len(data['counts'])} tabs written to {dst}")


if __name__ == "__main__":
	if len(sys.argv) != 3:
		sys.exit(__doc__)
	main(sys.argv[1], sys.argv[2])
