import sys
p = sys.argv[1]
s = open(p, newline="").read()
def rep(old, new):
    global s
    old = old.replace("\n", "\r\n"); new = new.replace("\n", "\r\n")
    assert s.count(old) == 1, (s.count(old), old[:60])
    s = s.replace(old, new)

rep("""const logChange = (entries, opts = {}) => {
	if (!entries || !entries.length) return;""",
"""/* Roll20's generateRowID counts up from a random start within each millisecond and then replaces "_" with "Z". "_" follows "Z" in the id
	alphabet, so a run of ids that crosses Y, Z, _ repeats one. Rows written in one setAttrs under a repeated id overwrite each other and
	the earlier row silently never exists, and two logChange calls in the same millisecond can repeat an id the same way. Ids from the same
	millisecond share their first eight characters, so only that bucket is remembered; it resets when the millisecond moves on. */
const rowIdState = { bucket: "", seen: new Set() };
const uniqueRowId = () => {
	let id = generateRowID();
	for (let tries = 0; tries < 16; tries++) {
		const bucket = id.slice(0, 8);
		if (bucket !== rowIdState.bucket) { rowIdState.bucket = bucket; rowIdState.seen.clear(); }
		if (!rowIdState.seen.has(id)) break;
		if (debug_on_trace) console.log("[uniqueRowId] repeated id replaced:", id);
		id = generateRowID();
	}
	rowIdState.seen.add(id);
	return id;
};

const logChange = (entries, opts = {}) => {
	if (!entries || !entries.length) return;""")

rep("""			// Roll20 builds an id by counting up from a random start and then replaces "_" with "Z", so a run of ids that crosses Y, Z, _ repeats one.
			// All the rows go out in one setAttrs, so the later row would overwrite the earlier and the earlier would silently never exist.
			let rowId = generateRowID();
			for (let tries = 0; rowIds.includes(rowId) && tries < 16; tries++) rowId = generateRowID();
			rowIds.push(rowId);""",
"""			const rowId = uniqueRowId();
			rowIds.push(rowId);""")

rep("""		setAttrs(attrs, { silent: true }, () => pruneChangeLog());
	});
};

/* Resolve a ticked attr""",
"""		// Diagnostic: what is about to be written, whether any generated row id repeats, and whether each written row's own attrs are stored once the write has committed.
		if (debug_on_trace) console.log("[logChange] writing", rowIds.length, "rows, unique ids:", new Set(rowIds).size, entries.map((e, i) => `${i}:${rowIds[i]}:${(e.detail || "").slice(0, 28)}`));
		setAttrs(attrs, { silent: true }, () => {
			if (debug_on_trace) {
				// getSectionIDs does not yet list the rows just written inside this callback, so read the rows' own attrs back instead.
				getAttrs(rowIds.map((id) => `repeating_changelog_${id}_log_time`), (stored) => {
					const missing = rowIds.map((id, i) => [id, i]).filter(([id]) => !stored[`repeating_changelog_${id}_log_time`]).map(([id, i]) => `${i}:${id}`);
					console.log("[logChange] committed; written rows with no stored log_time:", missing.length ? missing : "none");
				});
			}
			pruneChangeLog();
		});
	});
};

/* Resolve a ticked attr""")
open(p, "w", newline="").write(s)
