#!/usr/bin/env node
/* test_vehicle_impact.js — vehicle Ram and Crash (Todo 68, 2026-12-29).
 *
 * Executes the whole worker under stub Roll20 globals and drives the real click handlers. startRoll evaluates every inline roll
 * of the string the sheet built (each die shows a fixed face), so the occupant damage and the Crash tier the worker gives the
 * card come from the dice the card rolled.
 *
 *   R  data       vehicleImpactDataMap holds the Volume II Chapter 15 numbers: ram cases, occupant divisor, exposed kinds,
 *                 crash die, Speed modifiers and the four Crash tiers; both entries carry a source
 *   B  buttons    act_vehicle-ram and act_vehicle-crash sit once in each vehicle row (preset and manual), with no underscore
 *                 after act_; four handlers are registered once each; the old Impact Attack roll and its HP-based formula
 *                 are gone; no container around the buttons is positioned
 *   M  ram        the card rolls the row's skill (preset row's value, manual row's Drive (Auto)), every case's dice from the
 *                 data, and occupants get half the rammer's damage rounded down (enclosed), all of it (Arcbike), half on a
 *                 manual row with the manual note
 *   C  crash      the Speed modifier comes from the row (preset key; manual key or label, any case); each tier is read from
 *                 the modified roll with its vehicle, occupant, HP ceiling and fire values; a row with no Speed refuses
 *   K  kind       a manual row's Kind select (Todo 172) offers every preset category, Ground by default; it picks the skill
 *                 the row rolls and whether its riders are exposed; the rows' skill and Gunnery values are written on open,
 *                 on a Kind or name change and on a skill change
 *   V  condition  vehicleConditionDataMap: the Condition tier by HP, current Speed and penalty dice on each row (and the
 *                 preset Speed column), refreshed on HP or Speed change, on preset apply and on open; the Ram card's
 *                 Condition and Unmaintained rows, the Crash at current Speed, the System Damage card, and Monthly Upkeep
 *                 summed into the Lifestyle Monthly Budget (Todo 74)
 *   T  template   coc-vehicleattack prints the skill rows only when roll1 is sent, the Ram rows in the data's case order,
 *                 the Crash rows from computed values, and a Fumble note on a Ram; every data-i18n key exists
 *
 * Usage: node test_vehicle_impact.js ghost_of_arcadia.html [ghost_of_arcadia.css]
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const cssPath = process.argv[3] || nodePath.join(nodePath.dirname(htmlPath), "ghost_of_arcadia.css");
const html = fs.readFileSync(htmlPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

/* ── stubs ────────────────────────────────────────────────────────────── */
let SECTIONS = {}, STORE = {}, CAPTURE = null, FACE = 3, STARTED = [], FINISHED = [];
const HANDLERS = [];
const on = (ev, fn) => { if (CAPTURE) CAPTURE.push({ events: String(ev).split(/\s+/), fn }); };
const getAttrs = (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); };
const setAttrs = (obj, opt, cb) => { Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); }); const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done(); };
const fire = (token, info) => HANDLERS.filter((h) => h.events.includes(token)).forEach((h) => h.fn(info));
const evalInline = (expr) => {
	let e = expr.replace(/@\{([^}]*)\}/g, (m, a) => (STORE[a] !== undefined && STORE[a] !== "" ? `(${STORE[a]})` : "0"));
	e = e.replace(/\{0,\s*([^{}]*)\}kh1/g, "Math.max(0, $1)").replace(/floor/g, "Math.floor");
	e = e.replace(/(\d+)d(\d+)/gi, (m, n, s) => String(Number(n) * Math.min(FACE, Number(s))));
	try { return Function(`return (${e || 0})`)(); } catch (x) { return NaN; }
};
let ROLLID = 0;
const startRoll = (str, cb) => {
	const rollId = `r${++ROLLID}`;
	STARTED.push({ rollId, str });
	const results = {};
	for (const m of str.matchAll(/\{\{([a-z0-9_]+)=\[\[([\s\S]*?)\]\]\}\}/g)) results[m[1]] = { result: evalInline(m[2]) };
	if (typeof cb === "function") cb({ rollId, results });
	return rollId;
};
const finishRoll = (rollId, computed) => { FINISHED.push({ rollId, computed: computed || null }); };
Object.assign(globalThis, { on, getAttrs, setAttrs, getSectionIDs: (s, cb) => cb(SECTIONS[s] || []), removeRepeatingRow() {}, generateRowID: () => "-gen", getTranslationByKey: (k) => TRANS[k], startRoll, finishRoll });

let W;
try {
	CAPTURE = HANDLERS;
	W = new Function(worker + `
return { vehicleImpactDataMap, VEHICLE_IMPACT_SCOPES, VEHICLE_IMPACT_KINDS, vehicleSpeedKey, vehicleCrashTier, vehicleKindSkill, recalcVehicleManualSkills, vehiclesDataMap, skillDataMap, registerVehicleManualWatchers, vehicleConditionDataMap, vehicleConditionTier, vehicleCurrentSpeed, refreshVehicleCondition, recalcVehicleConditions, recalcVehicleUpkeepTotal, applyVehiclePreset, lsFmtCr };`)();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
W.registerVehicleManualWatchers();	/* registered from the on-open init in the sheet */
CAPTURE = null;
const DM = W.vehicleImpactDataMap;

/* ── R. data ──────────────────────────────────────────────────────────── */
eq("R1 ram cases (key, self, target) as Volume II prints them", DM.ram.cases.map((c) => [c.key, c.self, c.target]), [["equal", "2d10", "2d10"], ["larger", "1d6", "3d10+10"], ["smaller", "3d10", "1d6"]]);
eq("R2 occupants of an enclosed vehicle take half, and Arcbikes are exposed", [DM.ram.occupant_divisor, DM.ram.exposed_categories], [2, ["arcbike"]]);
eq("R3 the crash die and Speed modifiers", [DM.crash.crash_die, DM.crash.speed_mod], ["1d10", { slow: 0, standard: 2, fast: 4, rapid: 6 }]);
eq("R4 the Crash table", DM.crash.tiers.map((t) => [t.key, t.min, t.vehicle, t.occupants, t.hp_ceiling, t.wrecked, t.fire, t.fire_on || null]),
	[["minor", 1, "1d10", "1d6", 0, false, "none", null], ["moderate", 4, "2d10", "1d10", 50, false, "none", null], ["severe", 7, "3d10", "2d10", 25, false, "roll", 3], ["catastrophic", 10, null, "3d10", 0, true, "auto", null]]);
["crash", "ram"].forEach((k) => check(`R5 ${k} carries a Volume II source`, DM[k].source && DM[k].source.doc === "field_reference-u" && /^\d\.\d{6}$/.test(DM[k].source.version)));
DM.crash.tiers.concat(DM.ram.cases).forEach((x) => check(`R6 ${x.key} name key exists`, !!TRANS[x.name_key], x.name_key));

/* ── B. buttons ───────────────────────────────────────────────────────── */
const section = (name) => { const m = html.match(new RegExp(`<fieldset class="${name}">([\\s\\S]*?)</fieldset>`)); return m ? m[1] : ""; };
["repeating_vehiclegear", "repeating_vehiclemanual"].forEach((s) => {
	const body = section(s);
	["ram", "crash", "sysdmg"].forEach((k) => eq(`B1 ${s} has one act_vehicle-${k} action button`, (body.match(new RegExp(`<button type="action" name="act_vehicle-${k}"`, "g")) || []).length, 1));
	check(`B2 ${s} rows carry the expand checkbox before the stat panel`, /<input type="checkbox" class="sheet-vehicle-expand"[\s\S]*class="sheet-vehicle-statpanel"/.test(body));
});
check("B3 no action button name has an underscore after act_", !/name="act_vehicle[^"]*_/.test(html));
eq("B4 one handler per scope and kind (Ram, Crash, System Damage)", [W.VEHICLE_IMPACT_KINDS, Object.keys(W.VEHICLE_IMPACT_SCOPES).flatMap((s) => W.VEHICLE_IMPACT_KINDS.map((k) => HANDLERS.filter((h) => h.events.includes(`clicked:${W.VEHICLE_IMPACT_SCOPES[s].section}:vehicle-${k}`)).length))], [["ram", "crash", "sysdmg"], [1, 1, 1, 1, 1, 1]]);
check("B5 the Impact Attack roll and its HP-based formula are gone", !/roll_vehicle_impact_attack|builddam|vehicle_impact_attack-u/.test(html) && !("vehicle_impact_attack-u" in TRANS));
/* Roll20 does not recognise an action button inside a positioned container (roll20-buttons). */
const positioned = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /(^|[;\s])position\s*:\s*(relative|absolute|fixed|sticky)/.test(m[2])).flatMap((m) => m[1].split(",").map((x) => x.trim()));
const around = ["sheet-vehicle-row", "sheet-vehicle-statpanel", "sheet-vehicle-stat-group", "flex-row"];
positioned.forEach((sel) => {
	const last = sel.split(/\s+/).pop();
	if (/vehicle/.test(sel) && around.some((c) => new RegExp(`\\.${c}(?![\\w-])`).test(last))) fails.push(`B6 a container around the Ram and Crash buttons is positioned: ${sel}`);
});
check("B7 the expand checkbox overlays the arrow with a negative margin, not absolute position", positioned.some((s) => /vehiclemanual"\] input\[type="checkbox"\]\.sheet-vehicle-expand$/.test(s)) && !/sheet-vehicle-expand\s*\{[^}]*position:\s*absolute/.test(css));

/* ── M. ram ───────────────────────────────────────────────────────────── */
const P = (s) => `${W.VEHICLE_IMPACT_SCOPES[s].section}_-r1_`;
const click = (s, k) => fire(`clicked:${W.VEHICLE_IMPACT_SCOPES[s].section}:vehicle-${k}`, { sourceAttribute: `${P(s)}vehicle-${k}` });
const seed = (over) => { STORE = Object.assign({ dice_modifier_checkbox: "0", drive_auto_mdr: "40" }, over || {}); STARTED = []; FINISHED = []; };
const last = () => ({ str: STARTED.length ? STARTED[STARTED.length - 1].str : "", comp: FINISHED.length ? FINISHED[FINISHED.length - 1].computed : null, n: STARTED.length, f: FINISHED.length });
{
	FACE = 5;
	seed({ [P("preset") + "vehicle_name_display_mdr"]: "Cargo Van", [P("preset") + "vehicle_skill_val_mdr"]: "55", [P("preset") + "vehicle_category_mdr"]: "ground" });
	click("preset", "ram");
	let r = last();
	check("M1 a preset Ram rolls the row's skill value", /\{\{rating=\[\[55\]\]\}\}/.test(r.str) && /\{\{success=\[\[\{0, 55\+@\{dice_modifier_checkbox\}\}kh1\]\]\}\}/.test(r.str), r.str);
	check("M2 the card title is the vehicle and Ram", /\{\{name=Cargo Van - Ram\}\}/.test(r.str));
	DM.ram.cases.forEach((c) => check(`M3 ${c.key} rolls ${c.self} and ${c.target}`, r.str.includes(`{{ram${c.key}self=[[${c.self}]]}}`) && r.str.includes(`{{ram${c.key}target=[[${c.target}]]}}`)));
	eq("M4 enclosed occupants take half the rammer's damage, rounded down", r.comp, { ramequalocc: 5, ramlargerocc: 2, ramsmallerocc: 7 });
	check("M5 the enclosed note", r.str.includes(`{{ramnote=${TRANS["vehicle_ram_note_enclosed-u"]}}}`));
	eq("M6 every Ram roll is finished", [r.n, r.f], [1, 1]);
	seed({ [P("preset") + "vehicle_name_display_mdr"]: "Streetjack", [P("preset") + "vehicle_skill_val_mdr"]: "30", [P("preset") + "vehicle_category_mdr"]: "arcbike" });
	click("preset", "ram");
	r = last();
	eq("M7 Arcbike riders take all the rammer's damage", r.comp, { ramequalocc: 10, ramlargerocc: 5, ramsmallerocc: 15 });
	check("M8 the exposed note", r.str.includes(`{{ramnote=${TRANS["vehicle_ram_note_exposed-u"]}}}`));
	seed({ [P("manual") + "vehicle_name_mdr"]: "", [P("manual") + "vehicle_skill_val_manual_mdr"]: "45" });
	click("manual", "ram");
	r = last();
	check("M9 a manual Ram rolls the row's own skill value and titles a blank name Vehicle", /\{\{rating=\[\[45\]\]\}\}/.test(r.str) && r.str.includes(`{{name=${TRANS["vehicle_unnamed-u"]} - ${TRANS["vehicle_ram-u"]}}}`), r.str);
	eq("M10 a manual row with no Kind is Ground: enclosed occupants, the enclosed note", [r.comp, r.str.includes(`{{ramnote=${TRANS["vehicle_ram_note_enclosed-u"]}}}`)], [{ ramequalocc: 5, ramlargerocc: 2, ramsmallerocc: 7 }, true]);
	seed({ [P("manual") + "vehicle_name_mdr"]: "Bike", [P("manual") + "vehicle_category_manual"]: "arcbike" });
	click("manual", "ram");
	r = last();
	eq("M10b a manual Arcbike's riders take all of it, with the exposed note", [r.comp, r.str.includes(`{{ramnote=${TRANS["vehicle_ram_note_exposed-u"]}}}`)], [{ ramequalocc: 10, ramlargerocc: 5, ramsmallerocc: 15 }, true]);
	seed({ [P("manual") + "vehicle_name_mdr"]: "Hot {{Rod}} | [[1]]" });
	click("manual", "ram");
	check("M11 roll syntax typed into the name never reaches the roll string", !/Hot \{\{|\[\[1\]\]/.test(last().str));
}

/* ── C. crash ─────────────────────────────────────────────────────────── */
{
	eq("C1 Speed keys from a preset key and a manual label in any case", ["fast", "Rapid", " STANDARD ", TRANS["vehicle_speed_slow-u"], "warp", ""].map(W.vehicleSpeedKey), ["fast", "rapid", "standard", "slow", "", ""]);
	const tierAt = (n) => W.vehicleCrashTier(n).key;
	eq("C2 tiers by modified roll", [1, 3, 4, 6, 7, 9, 10, 16].map(tierAt), ["minor", "minor", "moderate", "moderate", "severe", "severe", "catastrophic", "catastrophic"]);
	const crash = (speed, face, hp) => {
		FACE = face;
		seed({ [P("preset") + "vehicle_name_display_mdr"]: "Cargo Van", [P("preset") + "vehicle_speed_mdr"]: speed, [P("preset") + "vehicle_hp_current"]: String(hp), [P("preset") + "vehicle_hp_max_mdr"]: String(hp) });
		click("preset", "crash");
		return last();
	};
	let r = crash("slow", 2, 40);
	check("C3 a Slow crash adds +0 and shows the Speed", r.str.includes("{{crashroll=[[1d10 + 0]]}}") && r.str.includes(`{{crashspeed=${TRANS["vehicle_speed_slow-u"]} (+0)}}`), r.str);
	check("C4 a Crash rolls no skill", !/\{\{roll1=/.test(r.str));
	eq("C5 Minor: 1d10 to the vehicle, 1d6 to occupants, no ceiling, no fire", r.comp, { crashtier: TRANS["vehicle_crash_minor-u"], crashvehicle: 2, crashocc: 2, crashceiling: TRANS["vehicle_crash_none-u"], crashfire: TRANS["vehicle_crash_none-u"] });
	r = crash("standard", 3, 41);
	eq("C6 Moderate: 2d10, 1d10, ceiling 50% rounded down", r.comp, { crashtier: TRANS["vehicle_crash_moderate-u"], crashvehicle: 6, crashocc: 3, crashceiling: TRANS["vehicle_crash_hp_ceiling_value-u"].replace("{hp}", "20").replace("{pct}", "50"), crashfire: TRANS["vehicle_crash_none-u"] });
	r = crash("fast", 3, 41);
	eq("C7 Severe with the fire die at 3: 3d10, 2d10, ceiling 25%, fire breaks out", r.comp, { crashtier: TRANS["vehicle_crash_severe-u"], crashvehicle: 9, crashocc: 6, crashceiling: TRANS["vehicle_crash_hp_ceiling_value-u"].replace("{hp}", "10").replace("{pct}", "25"), crashfire: TRANS["vehicle_crash_fire_out-u"] });
	r = crash("standard", 5, 41);
	eq("C8 Severe with the fire die at 5: no fire", [r.comp.crashtier, r.comp.crashfire], [TRANS["vehicle_crash_severe-u"], TRANS["vehicle_crash_none-u"]]);
	r = crash("rapid", 4, 41);
	eq("C9 Catastrophic: Wrecked, 3d10 to occupants, fire starts", r.comp, { crashtier: TRANS["vehicle_crash_catastrophic-u"], crashvehicle: TRANS["vehicle_crash_wrecked-u"], crashocc: 12, crashceiling: TRANS["vehicle_crash_none-u"], crashfire: TRANS["vehicle_crash_fire_auto-u"] });
	FACE = 3;
	seed({ [P("manual") + "vehicle_name_mdr"]: "Skiff", [P("manual") + "vehicle_speed_manual"]: "Fast", [P("manual") + "vehicle_hp_current_manual"]: "30", [P("manual") + "vehicle_hp_max_manual"]: "30" });
	click("manual", "crash");
	r = last();
	check("C10 a manual row's typed Speed sets the modifier", r.str.includes("{{crashroll=[[1d10 + 4]]}}"), r.str);
	seed({ [P("manual") + "vehicle_name_mdr"]: "Skiff", [P("manual") + "vehicle_speed_manual"]: "zippy" });
	click("manual", "crash");
	r = last();
	check("C11 no readable Speed posts a refusal card that rolls nothing", /coc-dice-roll/.test(r.str) && r.str.includes("{{norolled=1}}") && r.str.includes(TRANS["vehicle_crash_no_speed-u"]) && r.f === 1, r.str);
}

/* ── K. manual Kind (Todo 172) ────────────────────────────────────────── */
{
	eq("K1 each kind rolls its preset category's skill; no kind is Ground", ["aerial", "arcbike", "arcrunner", "ground", "sentinel", "water", "", "bogus"].map(W.vehicleKindSkill), ["pilot_aircraft", "drive_auto", "drive_auto", "drive_auto", "pilot_mech_walker", "pilot_watercraft", "drive_auto", "drive_auto"]);
	const cats = [...new Set(Object.values(W.vehiclesDataMap).map((x) => x.category))].sort();
	const cats2 = [...new Set(Object.values(W.vehiclesDataMap).map((x) => x.category))];
	cats2.forEach((c) => eq(`K1b every ${c} preset names the same skill`, [...new Set(Object.values(W.vehiclesDataMap).filter((x) => x.category === c).map((x) => x.skill))].length, 1));
	const man = section("repeating_vehiclemanual");
	const sel = (man.match(/<select name="attr_vehicle_category_manual"[^>]*>([\s\S]*?)<\/select>/) || [])[1] || "";
	eq("K2 the Kind select offers every preset category", [...sel.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]).sort(), cats);
	eq("K3 Ground is the select's default", (sel.match(/<option value="([^"]+)" selected/) || [])[1], "ground");
	check("K4 the manual row holds no row-scoped copy of a character skill attr", !/name="attr_(drive_auto|gunnery)_mdr"/.test(man) && !/@\{(drive_auto|gunnery)_mdr\}/.test(man));
	check("K5 the manual row's rolls use its own skill and Gunnery values", /name="attr_vehicle_skill_val_manual_mdr" readonly/.test(man) && /\{\{rating=\[\[@\{vehicle_skill_val_manual_mdr\}\]\]\}\}/.test(man) && /\{\{rating=\[\[@\{vehicle_gunnery_val_manual_mdr\}\]\]\}\}/.test(man));
	const R = "repeating_vehiclemanual";
	SECTIONS = { [R]: ["-a", "-b"] };
	seed({ drive_auto_mdr: "40", pilot_aircraft_mdr: "55", gunnery_mdr: "30", [`${R}_-a_vehicle_category_manual`]: "aerial" });
	W.recalcVehicleManualSkills();
	eq("K6 recalc writes each row's skill from its Kind, and Gunnery", [STORE[`${R}_-a_vehicle_skill_val_manual_mdr`], STORE[`${R}_-a_vehicle_skill_display_manual_mdr`], STORE[`${R}_-b_vehicle_skill_val_manual_mdr`], STORE[`${R}_-b_vehicle_skill_display_manual_mdr`], STORE[`${R}_-a_vehicle_gunnery_val_manual_mdr`], STORE[`${R}_-b_vehicle_gunnery_val_manual_mdr`]],
		["55", TRANS["pilot_aircraft-u"], "40", TRANS["drive_auto-u"], "30", "30"]);
	STORE[`${R}_-b_vehicle_category_manual`] = "water"; STORE.pilot_watercraft_mdr = "62";
	fire(`change:${R}:vehicle_category_manual`, { sourceAttribute: `${R}_-b_vehicle_category_manual` });
	eq("K7 a Kind change rewrites the rows", STORE[`${R}_-b_vehicle_skill_val_manual_mdr`], "62");
	STORE.pilot_aircraft_mdr = "70";
	fire("change:pilot_aircraft_mdr", { sourceAttribute: "pilot_aircraft_mdr" });
	eq("K8 a skill change refreshes the manual rows", STORE[`${R}_-a_vehicle_skill_val_manual_mdr`], "70");
	STORE[`${R}_-a_vehicle_skill_val_manual_mdr`] = "";
	fire(`change:${R}:vehicle_name_mdr`, { sourceAttribute: `${R}_-a_vehicle_name_mdr` });
	eq("K9 naming a new row seeds its skill", STORE[`${R}_-a_vehicle_skill_val_manual_mdr`], "70");
	const init = (worker.match(/const initializeSheetOnOpen = [\s\S]*?\n};/) || [""])[0].replace(/\/\*[\s\S]*?\*\//g, "");
	check("K10 the on-open init calls recalcVehicleManualSkills", /\brecalcVehicleManualSkills\(\)/.test(init));
	SECTIONS = {};
}

/* ── V. Condition, System Damage and Upkeep (Todo 74) ─────────────────── */
{
	const VC = W.vehicleConditionDataMap;
	eq("V1 the Condition tiers as Volume II prints them", VC.condition.tiers.map((x) => [x.key, x.max_pct, x.penalty_dice, x.speed_drop]), [["wrecked", 0, 0, 0], ["critical", 25, 2, 2], ["heavily_damaged", 50, 1, 1], ["operational", 100, 0, 0]]);
	eq("V1b Speed order, the Unmaintained die and the System Failure table", [VC.condition.speed_order, VC.upkeep.unmaintained_penalty_dice, VC.system_damage.die, VC.system_damage.results.map((x) => [x.roll, x.key])],
		[["slow", "standard", "fast", "rapid"], 1, "1d6", [[1, "control_failure"], [2, "weapons_offline"], [3, "speed_reduction"], [4, "comms_blackout"], [5, "power_leak"], [6, "structural_failure"]]]);
	VC.condition.tiers.forEach((x) => check(`V1c ${x.key} keys exist`, !!TRANS[x.name_key] && !!TRANS[x.card_key]));
	VC.system_damage.results.forEach((x) => check(`V1d ${x.key} keys exist`, !!TRANS[x.name_key] && !!TRANS[x.text_key]));
	["condition", "system_damage", "upkeep"].forEach((k) => check(`V1e ${k} carries a Volume II source`, VC[k].source && VC[k].source.doc === "field_reference-u"));
	const tierAt = (c, m) => { const x = W.vehicleConditionTier(c, m); return x ? x.key : null; };
	eq("V2 Condition by HP: above 50% Operational, 50% Heavily Damaged, 25% Critical, 0 Wrecked, no maximum none",
		[[40, 40], [21, 40], [20, 40], [11, 40], [10, 40], [1, 40], [0, 40], [-3, 40], [5, 0], ["", ""]].map(([c, m]) => tierAt(c, m)),
		["operational", "operational", "heavily_damaged", "heavily_damaged", "critical", "critical", "wrecked", "wrecked", null, null]);
	const T = (k) => VC.condition.tiers.find((x) => x.key === k);
	eq("V3 current Speed drops by Condition, never below Slow", [["fast", "heavily_damaged"], ["standard", "critical"], ["rapid", "critical"], ["slow", "heavily_damaged"], ["fast", "operational"], ["", "critical"]].map(([s, k]) => W.vehicleCurrentSpeed(s, T(k))), ["standard", "slow", "standard", "slow", "fast", ""]);
	const G = P("preset"), Mn = P("manual");
	seed({ [G + "vehicle_hp_current"]: "10", [G + "vehicle_hp_max_mdr"]: "40", [G + "vehicle_speed_mdr"]: "fast" });
	W.refreshVehicleCondition("preset", G);
	eq("V4 a Critical preset row: Condition, current Speed, the Speed column and penalty dice", [STORE[G + "vehicle_condition_mdr"], STORE[G + "vehicle_speed_current_mdr"], STORE[G + "vehicle_speed_shown_mdr"], STORE[G + "vehicle_penalty_dice_mdr"]],
		[TRANS["vehicle_condition_critical-u"], TRANS["vehicle_speed_slow-u"], `${TRANS["vehicle_speed_slow-u"]} (${TRANS["vehicle_speed_fast-u"]})`, "\u22122"]);
	STORE[G + "vehicle_hp_current"] = "40";
	fire("change:repeating_vehiclegear:vehicle_hp_current", { sourceAttribute: G + "vehicle_hp_current" });
	eq("V5 an HP change refreshes it: full HP is Operational, the rated Speed alone, no dice", [STORE[G + "vehicle_condition_mdr"], STORE[G + "vehicle_speed_shown_mdr"], STORE[G + "vehicle_penalty_dice_mdr"]], [TRANS["vehicle_condition_operational-u"], TRANS["vehicle_speed_fast-u"], "0"]);
	seed({ [Mn + "vehicle_hp_current_manual"]: "0", [Mn + "vehicle_hp_max_manual"]: "0", [Mn + "vehicle_speed_manual"]: "Standard" });
	fire("change:repeating_vehiclemanual:vehicle_speed_manual", { sourceAttribute: Mn + "vehicle_speed_manual" });
	eq("V6 a manual row with no maximum HP shows no Condition and no dice, and its Speed", [STORE[Mn + "vehicle_condition_manual_mdr"], STORE[Mn + "vehicle_penalty_dice_mdr"], STORE[Mn + "vehicle_speed_current_mdr"]], [" ", " ", TRANS["vehicle_speed_standard-u"]]);
	STORE[Mn + "vehicle_hp_max_manual"] = "30"; STORE[Mn + "vehicle_hp_current_manual"] = "15";
	fire("change:repeating_vehiclemanual:vehicle_hp_current_manual", { sourceAttribute: Mn + "vehicle_hp_current_manual" });
	eq("V7 a manual HP change: Heavily Damaged, Speed one step down, one die", [STORE[Mn + "vehicle_condition_manual_mdr"], STORE[Mn + "vehicle_speed_current_mdr"], STORE[Mn + "vehicle_penalty_dice_mdr"]], [TRANS["vehicle_condition_heavily_damaged-u"], TRANS["vehicle_speed_slow-u"], "\u22121"]);
	const presetKey = Object.keys(W.vehiclesDataMap).find((k) => W.vehiclesDataMap[k].speed === "fast");
	const pd = W.vehiclesDataMap[presetKey];
	seed({ [G + "vehicle_hp_current"]: String(Math.floor(pd.hp / 4)) });
	W.applyVehiclePreset(G, presetKey, true);
	eq("V8 a preset refresh on open keeps the row's HP and its Condition follows it", STORE[G + "vehicle_condition_mdr"], TRANS["vehicle_condition_critical-u"]);
	seed({});
	W.applyVehiclePreset(G, presetKey, false);
	eq("V9 a new preset starts at full HP, Operational", [STORE[G + "vehicle_hp_current"], STORE[G + "vehicle_condition_mdr"]], [String(pd.hp), TRANS["vehicle_condition_operational-u"]]);
	check("V10 applyVehiclePreset writes no Condition of its own", !/\[prefix \+ "vehicle_condition_mdr"\]/.test(worker));
	SECTIONS = { repeating_vehiclegear: ["-g"], repeating_vehiclemanual: ["-m"] };
	seed({ "repeating_vehiclegear_-g_vehicle_hp_current": "5", "repeating_vehiclegear_-g_vehicle_hp_max_mdr": "40", "repeating_vehiclemanual_-m_vehicle_hp_current_manual": "30", "repeating_vehiclemanual_-m_vehicle_hp_max_manual": "30" });
	W.recalcVehicleConditions();
	eq("V11 the on-open recalc covers both sections", [STORE["repeating_vehiclegear_-g_vehicle_condition_mdr"], STORE["repeating_vehiclemanual_-m_vehicle_condition_manual_mdr"]], [TRANS["vehicle_condition_critical-u"], TRANS["vehicle_condition_operational-u"]]);
	const init = (worker.match(/const initializeSheetOnOpen = [\s\S]*?\n};/) || [""])[0].replace(/\/\*[\s\S]*?\*\//g, "");
	check("V12 the on-open init calls recalcVehicleConditions and recalcVehicleUpkeepTotal", /\brecalcVehicleConditions\(\)/.test(init) && /\brecalcVehicleUpkeepTotal\(\)/.test(init));
	SECTIONS = {};
	/* A Wreck cannot travel or be driven (Volume II; Kameron, 2026-12-30) */
	eq("V12b the Wrecked tier is immobile, and the only one", [T("wrecked").immobile, VC.condition.tiers.filter((x) => x.immobile).map((x) => x.key)], [true, ["wrecked"]]);
	seed({ [G + "vehicle_hp_current"]: "0", [G + "vehicle_hp_max_mdr"]: "40", [G + "vehicle_speed_mdr"]: "fast" });
	W.refreshVehicleCondition("preset", G);
	eq("V12c a Wrecked preset row: Immobile in the panel and the Speed column, no dice", [STORE[G + "vehicle_condition_mdr"], STORE[G + "vehicle_speed_current_mdr"], STORE[G + "vehicle_speed_shown_mdr"], STORE[G + "vehicle_penalty_dice_mdr"]],
		[TRANS["vehicle_condition_wrecked-u"], TRANS["vehicle_speed_immobile-u"], TRANS["vehicle_speed_immobile-u"], "\u2014"]);
	seed({ [Mn + "vehicle_hp_current_manual"]: "0", [Mn + "vehicle_hp_max_manual"]: "30", [Mn + "vehicle_speed_manual"]: "Rapid" });
	W.refreshVehicleCondition("manual", Mn);
	eq("V12d a Wrecked manual row: Immobile, no dice", [STORE[Mn + "vehicle_speed_current_mdr"], STORE[Mn + "vehicle_penalty_dice_mdr"]], [TRANS["vehicle_speed_immobile-u"], "\u2014"]);
	FACE = 3;
	seed({ [G + "vehicle_name_display_mdr"]: "Van", [G + "vehicle_skill_val_mdr"]: "50", [G + "vehicle_hp_current"]: "0", [G + "vehicle_hp_max_mdr"]: "40" });
	click("preset", "ram");
	let w = last();
	check("V12e a Wrecked vehicle's Ram posts a refusal that rolls nothing", /coc-dice-roll/.test(w.str) && w.str.includes("{{norolled=1}}") && w.str.includes(TRANS["vehicle_ram_immobile-u"]) && !/roll1=/.test(w.str) && w.f === 1, w.str);
	seed({ [G + "vehicle_name_display_mdr"]: "Van", [G + "vehicle_speed_mdr"]: "rapid", [G + "vehicle_hp_current"]: "0", [G + "vehicle_hp_max_mdr"]: "40" });
	click("preset", "crash");
	w = last();
	check("V12f a Wrecked vehicle's Crash posts a refusal that rolls nothing (Kameron, 2026-12-30: a Wreck has already stopped)", /coc-dice-roll/.test(w.str) && w.str.includes("{{norolled=1}}") && w.str.includes(TRANS["vehicle_crash_immobile-u"]) && !/crashroll=/.test(w.str) && w.f === 1, w.str);
	/* Ram and Crash read the Condition */
	FACE = 4;
	seed({ [G + "vehicle_name_display_mdr"]: "Van", [G + "vehicle_skill_val_mdr"]: "50", [G + "vehicle_category_mdr"]: "ground", [G + "vehicle_hp_current"]: "10", [G + "vehicle_hp_max_mdr"]: "40", [G + "vehicle_unmaintained"]: "1" });
	click("preset", "ram");
	let r = last();
	check("V13 a Critical Ram card notes its penalty dice", r.str.includes(`{{ramcond=${TRANS["vehicle_condition_critical-u"]}: ${TRANS["vehicle_penalty_dice_many-u"].replace("{n}", "2")}}}`), r.str);
	check("V14 an Unmaintained Ram card notes the first-roll die", r.str.includes(`{{ramunmaint=${TRANS["vehicle_unmaintained_note-u"].replace("{dice}", TRANS["vehicle_penalty_die_one-u"])}}}`), r.str);
	seed({ [G + "vehicle_name_display_mdr"]: "Van", [G + "vehicle_skill_val_mdr"]: "50", [G + "vehicle_hp_current"]: "40", [G + "vehicle_hp_max_mdr"]: "40" });
	click("preset", "ram");
	check("V15 an Operational, maintained Ram card sends neither", !/ramcond=|ramunmaint=/.test(last().str));
	seed({ [G + "vehicle_name_display_mdr"]: "Van", [G + "vehicle_speed_mdr"]: "fast", [G + "vehicle_hp_current"]: "10", [G + "vehicle_hp_max_mdr"]: "40" });
	click("preset", "crash");
	r = last();
	check("V16 a Critical Fast vehicle crashes at Slow, and the card names the rated Speed", r.str.includes("{{crashroll=[[1d10 + 0]]}}") && r.str.includes(`{{crashspeed=${TRANS["vehicle_speed_slow-u"]} (+0), ${TRANS["vehicle_crash_speed_rated-u"].replace("{rated}", TRANS["vehicle_speed_fast-u"])}}}`), r.str);
	[[1, "control_failure"], [6, "structural_failure"], [3, "speed_reduction"]].forEach(([face, key]) => {
		FACE = face;
		seed({ [G + "vehicle_name_display_mdr"]: "Van" });
		click("preset", "sysdmg");
		const s = last();
		const res = VC.system_damage.results.find((x) => x.key === key);
		eq(`V17 System Damage ${face}: ${key}`, [/\{\{sysroll=\[\[1d6\]\]\}\}/.test(s.str), s.str.includes(`{{name=Van - ${TRANS["vehicle_sysdmg-u"]}}}`), s.comp], [true, true, { systier: TRANS[res.name_key], systext: TRANS[res.text_key] }]);
	});
	FACE = 3;
	/* Upkeep */
	SECTIONS = { repeating_vehiclegear: ["-g"], repeating_vehiclemanual: ["-m", "-n"] };
	seed({ "repeating_vehiclegear_-g_vehicle_upkeep": "1,200", "repeating_vehiclemanual_-m_vehicle_upkeep": "300 Cr", "repeating_vehiclemanual_-n_vehicle_upkeep": "" });
	W.recalcVehicleUpkeepTotal();
	eq("V18 every vehicle row's upkeep is summed into the Lifestyle line and the Total", [STORE.vehicle_upkeep_total, STORE.lifestyle_vehicle_upkeep_total_mdr, STORE.lifestyle_monthly_total_mdr], ["1500", W.lsFmtCr(1500), W.lsFmtCr(1500)]);
	STORE["repeating_vehiclemanual_-m_vehicle_upkeep"] = "100";
	fire("change:repeating_vehiclemanual:vehicle_upkeep", { sourceAttribute: "repeating_vehiclemanual_-m_vehicle_upkeep" });
	eq("V19 an upkeep change updates it", STORE.vehicle_upkeep_total, "1300");
	SECTIONS = { repeating_vehiclegear: [], repeating_vehiclemanual: ["-m", "-n"] };
	fire("remove:repeating_vehiclegear", {});
	eq("V20 a deleted vehicle row leaves the total", STORE.vehicle_upkeep_total, "100");
	SECTIONS = {};
	/* Markup and template */
	const gridOf = (s) => { const body = section(s); const pan = body.slice(body.indexOf('class="sheet-vehicle-statpanel"')); const g = (pan.match(/<div class="sheet-vehicle-stat-grid">([\s\S]*?)<\/div>\s*<div class="sheet-vehicle-stat-line">/) || [, ""])[1]; const row = (cls) => { const m = g.split(`<div class="flex-row ${cls}">`)[1] || ""; return [...m.split(/<div class="flex-row /)[0].matchAll(/<div class="flex-cell sheet-vstat-([a-z]+)">/g)].map((x) => x[1]); }; return [row("sheet-vehicle-stat-head"), row("sheet-vehicle-stat-values")]; };
	const CELLS = ["kind", "skill", "vs", "speed", "dice", "upkeep", "unmaint"];
	eq("V21 both stat panels hold a header row of labels over a row of value cells, the same cells in the same order", [gridOf("repeating_vehiclegear"), gridOf("repeating_vehiclemanual")], [[CELLS, CELLS], [CELLS, CELLS]]);
	["repeating_vehiclegear", "repeating_vehiclemanual"].forEach((s) => {
		const body = section(s);
		["attr_vehicle_speed_current_mdr", "attr_vehicle_penalty_dice_mdr", "attr_vehicle_upkeep", "attr_vehicle_unmaintained", "attr_vehicle_notes"].forEach((a) => check(`V21b ${s} stat panel holds ${a}`, new RegExp(`class="sheet-vehicle-statpanel"[\\s\\S]*name="${a}"`).test(body)));
		check(`V21c ${s} panel readouts are readonly inputs in value cells`, ["vehicle_speed_current_mdr", "vehicle_penalty_dice_mdr"].every((a) => new RegExp(`<div class="flex-cell sheet-vstat-[a-z]+"><input type="text" name="attr_${a}" readonly/></div>`).test(body)));
		check(`V21f ${s} Notes has its own header cell`, /<div class="flex-cell sheet-vstat-notes"><span data-i18n="vehicle_notes-u">Notes<\/span><\/div>\s*<\/div>\s*<textarea name="attr_vehicle_notes"/.test(body));
	});
	check("V21c2 the preset's kind, skill and VS are readonly inputs in value cells", ["vehicle_kind_display_mdr", "vehicle_skill_display_mdr", "vehicle_vs_display_mdr"].every((a) => new RegExp(`<div class="flex-cell sheet-vstat-[a-z]+"><input type="text" name="attr_${a}" readonly/></div>`).test(section("repeating_vehiclegear"))));
	check("V21d a preset shows its kind, read from the category, and a manual row types its VS", /\[prefix \+ "vehicle_kind_display_mdr"\]:\s*data \? tr\(`vehicle_kind_\$\{data\.category\}-u`\)/.test(worker) && /name="attr_vehicle_vs_manual" value="0"/.test(section("repeating_vehiclemanual")));
	Object.values(W.vehiclesDataMap).forEach((x) => check(`V21e kind label for ${x.category}`, !!TRANS[`vehicle_kind_${x.category}-u`]));
	check("V22 the preset Speed column shows the current Speed; the row fills its .repitem, the Speed column grows to take the rest, and the expand box sits over the row's last 22px", /<div class="flex-cell vehicle-speed">\s*<span name="attr_vehicle_speed_shown_mdr"><\/span>/.test(section("repeating_vehiclegear")) && /\.vehicle-speed\s*\{ flex: 1 1 80px; min-width: 0;/.test(css) && /repeating_vehiclemanual"\] \.repitem > \.sheet-vehicle-row \{\s*flex: 1 1 auto;/.test(css) && /sheet-vehicle-expand \{[^}]*left: calc\(100% - 22px\);/.test(css));
	check("V23 the Lifestyle Monthly Budget has a Vehicle Upkeep line before its Total", /data-i18n="lifestyle_vehicle_upkeep_total-u">[\s\S]*?name="attr_vehicle_upkeep_total"[\s\S]*?name="attr_lifestyle_vehicle_upkeep_total_mdr"[\s\S]*?data-i18n="lifestyle_monthly_total-u"/.test(html));
	/* The .flex-cell text input rule sets width: 100% at (0,5,1); a preset row's one HP input beside its maximum took the
	   cell's spare room under it (38px) and pushed "/40" right, 2026-12-30 */
	check("V23b the HP inputs are 26px on both row kinds, by a rule that outranks the .flex-cell input width", /\.flex-cell input\[type="text"\]\.sheet-vehicle-hp-input \{[^}]*flex: 0 0 auto;[^}]*width: 26px;/.test(css) && /class="sheet-vehicle-hp-input" name="attr_vehicle_hp_current"/.test(section("repeating_vehiclegear")) && /class="sheet-vehicle-hp-input" name="attr_vehicle_hp_max_manual"/.test(section("repeating_vehiclemanual")));
	check("V23c a preset row's maximum HP is a readonly box of the same class as the manual row's, so the two cells match", /class="sheet-vehicle-hp-input" name="attr_vehicle_hp_current" value="0"\/>\s*<span class="sheet-vehicle-hp-sep">\/<\/span>\s*<input type="text" class="sheet-vehicle-hp-input" name="attr_vehicle_hp_max_display_mdr" readonly\/>/.test(section("repeating_vehiclegear")) && !/<span name="attr_vehicle_hp_max_display_mdr">/.test(html));
	// Todo 176: the Vehicles headers take the house header rules of the Armor and Weapons headers, at the header size
	const ruleSelectors = (anchor) => { const m = css.match(new RegExp("([^{}]*" + anchor + "[^{}]*)\\{([^}]*)\\}")); return m ? [ m[1], m[2] ] : [ "", "" ]; };
	const [ headSel, headBody ] = ruleSelectors("\\.sheet-armor-header,");
	const [ cellSel ] = ruleSelectors("\\.sheet-armor-header \\.flex-cell,");
	const headers = [ "sheet-vehicle-header", "sheet-vweapon-header", "sheet-vmod-header", "sheet-vehicle-stat-head" ];
	check("V24a the Vehicles, Vehicle-Mounted Weapons, Vehicle Modifications and stat panel headers are in the Armor and Weapons header rules (bold, header colours, centred)", /font-weight: bold/.test(headBody) && headers.every(h => headSel.includes("." + h + ",") || headSel.includes("." + h + " ")) && headers.every(h => cellSel.includes("." + h + " .flex-cell")));
	check("V24b no rule sets x-small on a Vehicles header, and the header cells reset the column classes' x-small to the header size", !/sheet-(vehicle|vweapon)-header[^{}]*\{[^}]*font-size: x-small/.test(css) && !/sheet-vehicle-stat-head[^{}]*\{[^}]*font-size: x-small/.test(css) && /\.sheet-vehicle-header \.flex-cell,\s*\n[^{]*\.sheet-vweapon-header \.flex-cell[,\s][^{]*\{\s*font-size: inherit;/.test(css));
	const tpl = (html.match(/<rolltemplate class="sheet-rolltemplate-coc-vehicleattack">([\s\S]*?)<\/rolltemplate>/) || [])[1] || "";
	check("V24 the card prints the Ram Condition and Unmaintained rows", /\{\{#ramcond\}\}[\s\S]*?\{\{ramcond\}\}[\s\S]*?\{\{\/ramcond\}\}/.test(tpl) && /\{\{#ramunmaint\}\}[\s\S]*?\{\{ramunmaint\}\}[\s\S]*?\{\{\/ramunmaint\}\}/.test(tpl));
	const sd = (tpl.match(/\{\{#sysdmg\}\}[\s\S]*?\{\{\/sysdmg\}\}/) || [""])[0];
	check("V25 the System Damage rows print the roll and the computed result and text", sd.includes("{{sysroll}}") && sd.includes("{{computed::systier}}") && sd.includes("{{computed::systext}}") && !/\{\{#roll1\}\}/.test(sd));
}

/* ── T. template ──────────────────────────────────────────────────────── */
{
	const tpl = (html.match(/<rolltemplate class="sheet-rolltemplate-coc-vehicleattack">([\s\S]*?)<\/rolltemplate>/) || [])[1] || "";
	const r1 = tpl.indexOf("{{#roll1}}"), r1e = tpl.indexOf("{{/roll1}}");
	check("T1 the skill rows sit inside {{#roll1}}", r1 > 0 && tpl.indexOf("Value:") > r1 && tpl.indexOf("Value:") < r1e && tpl.lastIndexOf("template_value_fumble") < r1e);
	const ram = (tpl.match(/\{\{#ram\}\}\s*\{\{#ramcond\}\}[\s\S]*?\{\{\/ram\}\}/) || [""])[0];
	eq("T2 Ram rows follow the data's case order", [...ram.matchAll(/\{\{ram([a-z]+)self\}\}/g)].map((m) => m[1]), DM.ram.cases.map((c) => c.key));
	DM.ram.cases.forEach((c) => check(`T3 ${c.key} prints its target and the computed occupants`, ram.includes(`{{ram${c.key}target}}`) && ram.includes(`{{computed::ram${c.key}occ}}`)));
	check("T4 the Ram note prints", ram.includes("{{ramnote}}"));
	eq("T5 a Ram Fumble notes the Crash, in both Fumble branches", (tpl.match(/\{\{#ram\}\}\s*<tr><td class="template_label" colspan="2" data-i18n="vehicle_ram_fumble-u">/g) || []).length, 2);
	const cr = (tpl.match(/\{\{#crash\}\}[\s\S]*?\{\{\/crash\}\}/) || [""])[0];
	["crashroll", "crashspeed"].forEach((p) => check(`T6 Crash prints {{${p}}}`, cr.includes(`{{${p}}}`)));
	["crashtier", "crashvehicle", "crashocc", "crashceiling", "crashfire"].forEach((p) => check(`T7 Crash prints {{computed::${p}}}`, cr.includes(`{{computed::${p}}}`)));
	[...tpl.matchAll(/data-i18n="([^"]+)"/g)].forEach((m) => check(`T8 key ${m[1]} exists`, m[1] in TRANS || ["critical", "success", "hard", "extreme", "fumble", "fail"].includes(m[1]), m[1]));
	[...tpl.matchAll(/data-i18n="(vehicle_[^"]+)">([^<]*)</g)].forEach((m) => eq(`T9 ${m[1]} fallback matches its translation`, m[2], TRANS[m[1]]));
}

if (fails.length) { say(`FAIL — ${fails.length} check(s):`); fails.forEach((f) => say("  " + f)); process.exit(1); }
say("PASS — vehicle Ram and Crash: data, buttons, Ram occupants, Crash tiers and refusal, and the card");
