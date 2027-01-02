#!/usr/bin/env node
/* test_cyberware_update.js — the Volume II cyberware catalog and the cyberware update log (Todo 62, ruled by Kameron 2026-12-31).
 *
 * The gear update log of item 57 extends to the six cyberware sections: a changed entry carries `revisions`, a dropped one is retired and
 * disabled in its picker, a moved one is retired with `moved_to`, and owners get Change Log lines on open, once. Executes the worker.
 *
 *   A  catalog   every Volume II Chapter 12 item is on the sheet with the book's name, price, rarity, Vitality, Capacity, Capacity
 *                Required, Neuralware slots and HP bonus (101 items, 20 of them new), each stamped field_reference-u 3.261221
 *   K  kept      the 17 sheet-only entries wait on the author (Q33): unchanged, not retired, old source stamp
 *   V  revisions every revision is dated 2026-12-31, names only fields the entry has, and each old value differs from the new one
 *   R  retired   Veil Sight is retired (its last revision says so); Kinetic Reflex Suite (Internal) and Voice Modulator (Neuralware) are
 *                retired with moved_to naming an entry that exists in the other section
 *   P  pickers   each cyberware select lists every key of its map once: current entries enabled and in label order, retired ones disabled
 *                after the retired separator; the eight slots of each enhancement select are identical; each holds its hidden rev input
 *   L  log       on open a row with a changed preset and no stored date gets one Updated line naming each field old to new, under
 *                Cyberware; a retired preset one Retired line; the next open logs nothing; a fresh pick stores the newest date;
 *                static optics and audio, their enhancement slots and limb enhancement slots alike
 *   M  moves     an Internal Kinetic Reflex Suite row becomes a Neuralware row (Moved line, then its Vitality change), and a Neuralware
 *                Voice Modulator an Internal row; the old rows are removed
 *   S  slots     Neuralware slots count a preset row's own slots (Neural Link 0, CortexNode Mk3 2); above 5 the overflow flag is set
 *   C  capacity  the Etheric Vision eyes at Capacity 6 with 8 used set the Capacity overflow flag; the eyes' Capacity is written before
 *                the recount
 *   O  OmniDeck  the CortexNodes carry Stability, Programs and Mods (Mk1 4/3/1, Mk2 6/5/1, Mk3 7/6/2)
 *
 * Usage: node test_cyberware_update.js ghost_of_arcadia.html
 */
const fs = require("fs");
const nodePath = require("path");
const say = console.log.bind(console);
console.log = () => {};
const htmlPath = process.argv[2] || "ghost_of_arcadia.html";
const html = fs.readFileSync(htmlPath, "utf8").replace(/\r/g, "").replace(/<option value="sep" disabled/g, '<option value="" disabled');	/* a separator reads as an empty disabled option below; its real value is test_weapon_rows_kept.js S1 */
const TRANS = JSON.parse(fs.readFileSync(nodePath.join(nodePath.dirname(htmlPath), "translation.json"), "utf8"));
const worker = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const markup = html.slice(0, html.indexOf('<script type="text/worker">')).replace(/<!--[\s\S]*?-->/g, "");
const fails = [];
const check = (name, ok, detail) => { if (!ok) fails.push(`${name}${detail ? ` — ${detail}` : ""}`); };
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);

/* ── stubs ────────────────────────────────────────────────────────────── */
let STORE = {}, NEXT = 0;
const sectionIds = (s) => [ ...new Set(Object.keys(STORE).filter((k) => k.startsWith(`${s}_`)).map((k) => k.slice(s.length + 1).split("_")[0])) ];
Object.assign(globalThis, {
	on() {}, startRoll() {}, finishRoll() {},
	getAttrs: (keys, cb) => { const out = {}; keys.forEach((k) => { out[k] = STORE[k] !== undefined ? STORE[k] : ""; }); cb(out); },
	setAttrs: (obj, opt, cb) => { Object.keys(obj).forEach((k) => { STORE[k] = String(obj[k]); }); const done = typeof opt === "function" ? opt : cb; if (typeof done === "function") done(); },
	getSectionIDs: (s, cb) => cb(sectionIds(s)),
	removeRepeatingRow: (row) => { Object.keys(STORE).filter((k) => k.startsWith(row + "_")).forEach((k) => delete STORE[k]); },
	generateRowID: () => `-n${String(++NEXT).padStart(4, "0")}`,
	getTranslationByKey: (k) => TRANS[k],
});
let W;
try {
	W = new Function(worker + "\nreturn { cosmeticwareDataMap, neuralwareDataMap, cyberOpticsDataMap, cyberOpticsModDataMap, cyberAudioDataMap, cyberAudioModDataMap, internalCyberDataMap, cyberlimbDataMap, cyberlimbModDataMap, initCosmeticwarePresets, initNeuralwarePresets, initInternalPresets, initCyberlimbPresets, initCyberOpticsPresets, initCyberAudioPresets, applyNeuralwarePreset, recalcCtVitalityTotal };")();
} catch (e) { say(`FAIL — worker threw at load: ${e.message}`); process.exit(1); }
const MAPS = { cosmeticwareDataMap: W.cosmeticwareDataMap, neuralwareDataMap: W.neuralwareDataMap, cyberOpticsDataMap: W.cyberOpticsDataMap, cyberOpticsModDataMap: W.cyberOpticsModDataMap,
	cyberAudioDataMap: W.cyberAudioDataMap, cyberAudioModDataMap: W.cyberAudioModDataMap, internalCyberDataMap: W.internalCyberDataMap, cyberlimbDataMap: W.cyberlimbDataMap, cyberlimbModDataMap: W.cyberlimbModDataMap };
const rows = () => Object.keys(STORE).filter((k) => /^repeating_changelog_.*_log_subject$/.test(k)).map((k) => { const p = k.replace(/log_subject$/, ""); return { area: STORE[p + "log_area"], change: STORE[p + "log_change"], subject: STORE[p + "log_subject"], detail: STORE[p + "log_detail"] }; });

/* ── A. the Volume II catalog: Chapter 12's catalog tables and item entries ── */
const BOOK = {
	"cosmeticwareDataMap.chromastrand": {"cost": "750 Cr", "rarity": "common", "name": "Chromastrand™"},
	"cosmeticwareDataMap.chromatic_iris_mesh": {"cost": "250 Cr", "rarity": "common", "name": "Chromatic Iris Mesh"},
	"cosmeticwareDataMap.neolocks": {"cost": "900 Cr", "rarity": "common", "name": "NeoLocks™"},
	"cosmeticwareDataMap.pulseline_nails": {"cost": "150 Cr", "rarity": "common", "name": "PulseLine Nails"},
	"cosmeticwareDataMap.reactive_ink_lattice": {"cost": "400 Cr", "rarity": "common", "name": "Reactive Ink Lattice"},
	"cosmeticwareDataMap.realskinn_signature_weave": {"cost": "1,000 Cr", "rarity": "common", "name": "Realskinn™ Signature Weave"},
	"cosmeticwareDataMap.staticweave_hair_grid": {"cost": "500 Cr", "rarity": "common", "name": "StaticWeave™ Hair Grid"},
	"cosmeticwareDataMap.subdermal_veinlights": {"cost": "500 Cr", "rarity": "common", "name": "Subdermal Veinlights"},
	"neuralwareDataMap.neural_link": {"cost": "500 Cr", "rarity": "common", "vitality": 1, "neuralware_slots": 0, "name": "Neural Link"},
	"neuralwareDataMap.chip_socket_level_1": {"cost": "1,000 Cr", "rarity": "common", "vitality": 1, "neuralware_slots": 1, "name": "Chip Socket Level 1"},
	"neuralwareDataMap.chip_socket_level_2": {"cost": "2,000 Cr", "rarity": "common", "vitality": 2, "neuralware_slots": 1, "name": "Chip Socket Level 2"},
	"neuralwareDataMap.chip_socket_level_3": {"cost": "3,500 Cr", "rarity": "common", "vitality": 3, "neuralware_slots": 1, "name": "Chip Socket Level 3"},
	"neuralwareDataMap.cortex_buffer": {"cost": "25,000 Cr", "rarity": "restricted", "vitality": 8, "neuralware_slots": 1, "name": "Cortex Buffer"},
	"neuralwareDataMap.cortexnode_mk1": {"cost": "50,000 Cr", "rarity": "restricted", "vitality": 8, "neuralware_slots": 1, "name": "CortexNode Mk1: GhostWire Neural Node"},
	"neuralwareDataMap.cortexnode_mk2": {"cost": "110,000 Cr", "rarity": "restricted", "vitality": 12, "neuralware_slots": 1, "name": "CortexNode Mk2: Phantom Cortex Array"},
	"neuralwareDataMap.cortexnode_mk3": {"cost": "180,000 Cr", "rarity": "illegal", "vitality": 18, "neuralware_slots": 2, "name": "CortexNode Mk3: Void Weave Neural Array"},
	"neuralwareDataMap.dreamfeed_interface_port": {"cost": "1,500 Cr", "rarity": "common", "vitality": 1, "neuralware_slots": 1, "name": "DreamFeed Neural Interface"},
	"neuralwareDataMap.dreamfeed_recorder": {"cost": "3,000 Cr", "rarity": "common", "vitality": 1, "neuralware_slots": 1, "name": "DreamFeed Recorder"},
	"neuralwareDataMap.integrated_commlink_suite": {"cost": "1,500 Cr", "rarity": "common", "vitality": 1, "neuralware_slots": 1, "name": "Integrated Commlink Suite"},
	"neuralwareDataMap.kinetic_reflex_suite_level_1": {"cost": "30,000 Cr", "rarity": "permit", "vitality": 10, "neuralware_slots": 1, "name": "Kinetic Reflex Suite Level 1"},
	"neuralwareDataMap.kinetic_reflex_suite_level_2": {"cost": "75,000 Cr", "rarity": "restricted", "vitality": 20, "neuralware_slots": 1, "name": "Kinetic Reflex Suite Level 2"},
	"neuralwareDataMap.mnemonic_enhancer": {"cost": "12,000 Cr", "rarity": "permit", "vitality": 3, "neuralware_slots": 1, "name": "Mnemonic Enhancer"},
	"neuralwareDataMap.neural_firewall": {"cost": "18,000 Cr", "rarity": "permit", "vitality": 5, "neuralware_slots": 1, "name": "Neural Firewall"},
	"neuralwareDataMap.paincut": {"cost": "15,000 Cr", "rarity": "permit", "vitality": 5, "neuralware_slots": 1, "name": "PainCut"},
	"neuralwareDataMap.reactive_threat_system_level_1": {"cost": "20,000 Cr", "rarity": "permit", "vitality": 6, "neuralware_slots": 1, "name": "Reactive Threat System Level 1"},
	"neuralwareDataMap.reactive_threat_system_level_2": {"cost": "50,000 Cr", "rarity": "restricted", "vitality": 16, "neuralware_slots": 1, "name": "Reactive Threat System Level 2"},
	"neuralwareDataMap.sata_combat_system": {"cost": "15,000 Cr", "rarity": "permit", "vitality": 8, "neuralware_slots": 1, "name": "SATA Combat System"},
	"neuralwareDataMap.skill_rig_level_1": {"cost": "7,500 Cr", "rarity": "permit", "vitality": 5, "neuralware_slots": 1, "name": "Skill Rig Level 1"},
	"neuralwareDataMap.skill_rig_level_2": {"cost": "20,000 Cr", "rarity": "permit", "vitality": 10, "neuralware_slots": 1, "name": "Skill Rig Level 2"},
	"neuralwareDataMap.vehicle_neural_interface": {"cost": "20,000 Cr", "rarity": "permit", "vitality": 4, "neuralware_slots": 1, "name": "Vehicle Neural Interface"},
	"cyberOpticsDataMap.cybereyes_level_1": {"cost": "2,500 Cr", "rarity": "common", "vitality": 1, "capacity": 2, "name": "CyberEyes Level 1"},
	"cyberOpticsDataMap.cybereyes_level_2": {"cost": "6,000 Cr", "rarity": "common", "vitality": 2, "capacity": 4, "name": "CyberEyes Level 2"},
	"cyberOpticsDataMap.cybereyes_level_3": {"cost": "12,000 Cr", "rarity": "permit", "vitality": 3, "capacity": 6, "name": "CyberEyes Level 3"},
	"cyberOpticsDataMap.cybereyes_level_4": {"cost": "25,000 Cr", "rarity": "permit", "vitality": 5, "capacity": 8, "name": "CyberEyes Level 4"},
	"cyberOpticsDataMap.hyperion_etheric_vision": {"cost": "55,000 Cr", "rarity": "restricted", "vitality": 6, "capacity": 6, "name": "Etheric Vision Arcanotech Eyes"},
	"cyberOpticsModDataMap.chameleon_mode": {"cost": "10,000 Cr", "rarity": "permit", "capacity_req": 2, "name": "Chameleon Mode"},
	"cyberOpticsModDataMap.flash_compensation": {"cost": "1,500 Cr", "rarity": "common", "capacity_req": 1, "name": "Flash Compensation"},
	"cyberOpticsModDataMap.identity_recognition_suite": {"cost": "3,500 Cr", "rarity": "permit", "capacity_req": 1, "name": "Identity Recognition Suite"},
	"cyberOpticsModDataMap.low_light_vision": {"cost": "1,500 Cr", "rarity": "common", "capacity_req": 1, "name": "Low-Light Vision"},
	"cyberOpticsModDataMap.multi_spectrum_optics": {"cost": "9,000 Cr", "rarity": "permit", "capacity_req": 2, "name": "Multispectrum Suite"},
	"cyberOpticsModDataMap.sata_interface": {"cost": "3,000 Cr", "rarity": "permit", "capacity_req": 1, "name": "SATA Interface"},
	"cyberOpticsModDataMap.thermal_vision": {"cost": "4,000 Cr", "rarity": "common", "capacity_req": 1, "name": "Thermal Vision"},
	"cyberOpticsModDataMap.variable_focus_optics": {"cost": "1,500 Cr", "rarity": "common", "capacity_req": 1, "name": "Variable Focus Optics"},
	"cyberAudioDataMap.echotech_basic_suite": {"cost": "2,000 Cr", "rarity": "common", "vitality": 1, "capacity": 2, "name": "Cyber Audio Level 1"},
	"cyberAudioDataMap.clarity_systems_enhanced_suite": {"cost": "5,000 Cr", "rarity": "common", "vitality": 2, "capacity": 4, "name": "Cyber Audio Level 2"},
	"cyberAudioDataMap.voxcore_tactical_suite": {"cost": "10,000 Cr", "rarity": "permit", "vitality": 4, "capacity": 6, "name": "Cyber Audio Level 3"},
	"cyberAudioModDataMap.acoustic_dampener": {"cost": "1,500 Cr", "rarity": "common", "capacity_req": 1, "name": "Acoustic Dampener"},
	"cyberAudioModDataMap.directional_audio_pickup": {"cost": "2,500 Cr", "rarity": "permit", "capacity_req": 1, "name": "Directional Audio Pickup"},
	"cyberAudioModDataMap.enhanced_balance_module": {"cost": "3,000 Cr", "rarity": "common", "capacity_req": 1, "name": "Enhanced Balance Module"},
	"cyberAudioModDataMap.enhanced_hearing_1": {"cost": "1,500 Cr", "rarity": "common", "capacity_req": 1, "name": "Enhanced Hearing Level 1"},
	"cyberAudioModDataMap.enhanced_hearing_2": {"cost": "4,500 Cr", "rarity": "permit", "capacity_req": 2, "name": "Enhanced Hearing Level 2"},
	"cyberAudioModDataMap.extended_frequency_hearing": {"cost": "2,000 Cr", "rarity": "common", "capacity_req": 1, "name": "Extended Frequency Hearing"},
	"cyberAudioModDataMap.selective_filter": {"cost": "1,500 Cr", "rarity": "common", "capacity_req": 1, "name": "Selective Filter"},
	"cyberAudioModDataMap.ultrasonic_echolocation": {"cost": "5,000 Cr", "rarity": "permit", "capacity_req": 2, "name": "Ultrasonic Echolocation"},
	"cyberAudioModDataMap.voice_stress_analyzer": {"cost": "3,000 Cr", "rarity": "permit", "capacity_req": 1, "name": "Voice Stress Analyzer"},
	"internalCyberDataMap.anti_scan_shielding": {"cost": "28,000 Cr", "rarity": "restricted", "vitality": 6, "hp_bonus": 0, "name": "Anti-Scan Shielding"},
	"internalCyberDataMap.auto_injector_rig": {"cost": "8,000 Cr", "rarity": "permit", "vitality": 4, "hp_bonus": 0, "name": "Auto-Injector Rig"},
	"internalCyberDataMap.bio_monitor": {"cost": "2,500 Cr", "rarity": "common", "vitality": 1, "hp_bonus": 0, "name": "Bio-Monitor"},
	"internalCyberDataMap.bone_lacing_arcanotech": {"cost": "120,000 Cr", "rarity": "illegal", "vitality": 25, "hp_bonus": 10, "name": "Bone Lacing: Arc-Metal"},
	"internalCyberDataMap.bone_lacing_duracore": {"cost": "18,000 Cr", "rarity": "permit", "vitality": 6, "hp_bonus": 4, "name": "Bone Lacing: Duracore"},
	"internalCyberDataMap.bone_lacing_titanium": {"cost": "40,000 Cr", "rarity": "restricted", "vitality": 14, "hp_bonus": 8, "name": "Bone Lacing: Titanium"},
	"internalCyberDataMap.cybernetic_heart": {"cost": "20,000 Cr", "rarity": "common", "vitality": 2, "hp_bonus": 0, "name": "Cybernetic Heart"},
	"internalCyberDataMap.cybernetic_liver": {"cost": "6,000 Cr", "rarity": "common", "vitality": 1, "hp_bonus": 0, "name": "Cybernetic Liver"},
	"internalCyberDataMap.cybernetic_lung_single": {"cost": "8,000 Cr", "rarity": "common", "vitality": 1, "hp_bonus": 0, "name": "Cybernetic Lung, Single"},
	"internalCyberDataMap.other_internal_organ": {"cost": "5,000 Cr", "rarity": "common", "vitality": 1, "hp_bonus": 0, "name": "Other Internal Organ"},
	"internalCyberDataMap.dermal_plating_level_1": {"cost": "20,000 Cr", "rarity": "permit", "vitality": 6, "hp_bonus": 0, "name": "Dermal Plating Level 1"},
	"internalCyberDataMap.dermal_plating_level_2": {"cost": "45,000 Cr", "rarity": "restricted", "vitality": 14, "hp_bonus": 0, "name": "Dermal Plating Level 2"},
	"internalCyberDataMap.filtration_lung": {"cost": "10,000 Cr", "rarity": "common", "vitality": 4, "hp_bonus": 0, "name": "Filtration Lung"},
	"internalCyberDataMap.muscle_enhancement_level_1": {"cost": "25,000 Cr", "rarity": "permit", "vitality": 10, "hp_bonus": 0, "name": "Muscle Enhancement Level 1"},
	"internalCyberDataMap.muscle_enhancement_level_2": {"cost": "60,000 Cr", "rarity": "restricted", "vitality": 20, "hp_bonus": 0, "name": "Muscle Enhancement Level 2"},
	"internalCyberDataMap.myostim_accelerators": {"cost": "15,000 Cr", "rarity": "restricted", "vitality": 5, "hp_bonus": 0, "name": "Myostim Accelerators"},
	"internalCyberDataMap.nanosurgeons": {"cost": "35,000 Cr", "rarity": "restricted", "vitality": 6, "hp_bonus": 0, "name": "Nanosurgeons"},
	"internalCyberDataMap.neural_recovery_dampener": {"cost": "5,000 Cr", "rarity": "common", "vitality": 2, "hp_bonus": 0, "name": "Neural Recovery Dampener"},
	"internalCyberDataMap.olfactory_suite": {"cost": "8,000 Cr", "rarity": "common", "vitality": 3, "hp_bonus": 0, "name": "Olfactory Suite"},
	"internalCyberDataMap.platelet_factories": {"cost": "16,000 Cr", "rarity": "permit", "vitality": 4, "hp_bonus": 0, "name": "Platelet Factories"},
	"internalCyberDataMap.sleep_regulator": {"cost": "8,000 Cr", "rarity": "common", "vitality": 2, "hp_bonus": 0, "name": "Sleep Regulator"},
	"internalCyberDataMap.tailored_pheromones": {"cost": "12,000 Cr", "rarity": "permit", "vitality": 3, "hp_bonus": 0, "name": "Tailored Pheromones"},
	"internalCyberDataMap.toxin_extractor": {"cost": "18,000 Cr", "rarity": "permit", "vitality": 6, "hp_bonus": 0, "name": "Toxin Extractor"},
	"internalCyberDataMap.trauma_damper": {"cost": "30,000 Cr", "rarity": "restricted", "vitality": 8, "hp_bonus": 0, "name": "Trauma Damper"},
	"internalCyberDataMap.voice_modulator_level_1": {"cost": "3,000 Cr", "rarity": "common", "vitality": 2, "hp_bonus": 0, "name": "Voice Modulator Level 1"},
	"internalCyberDataMap.voice_modulator_level_2": {"cost": "8,000 Cr", "rarity": "permit", "vitality": 4, "hp_bonus": 0, "name": "Voice Modulator Level 2"},
	"cyberlimbDataMap.full_cyberarm": {"cost": "15,000 Cr", "rarity": "common", "vitality": 14, "capacity": 4, "name": "Full Cyberarm"},
	"cyberlimbDataMap.full_cyberleg": {"cost": "15,000 Cr", "rarity": "common", "vitality": 14, "capacity": 4, "name": "Full Cyberleg"},
	"cyberlimbDataMap.partial_cyberarm": {"cost": "8,000 Cr", "rarity": "common", "vitality": 6, "capacity": 2, "name": "Partial Cyberarm"},
	"cyberlimbDataMap.partial_cyberleg": {"cost": "8,000 Cr", "rarity": "common", "vitality": 6, "capacity": 2, "name": "Partial Cyberleg"},
	"cyberlimbModDataMap.concealed_storage_compartment": {"cost": "2,500 Cr", "rarity": "common", "capacity_req": 1, "name": "Concealed Storage Compartment"},
	"cyberlimbModDataMap.concealed_weapon_compartment": {"cost": "5,000 Cr", "rarity": "restricted", "capacity_req": 1, "name": "Concealed Weapon Compartment"},
	"cyberlimbModDataMap.grip_clamp": {"cost": "4,000 Cr", "rarity": "common", "capacity_req": 1, "name": "Grip Clamp"},
	"cyberlimbModDataMap.precision_actuator_suite": {"cost": "5,000 Cr", "rarity": "common", "capacity_req": 1, "name": "Precision Actuator Suite"},
	"cyberlimbModDataMap.recoil_stabilizer_mount": {"cost": "6,000 Cr", "rarity": "permit", "capacity_req": 1, "name": "Recoil Stabilizer Mount"},
	"cyberlimbModDataMap.strength_enhancer_1": {"cost": "6,000 Cr", "rarity": "permit", "capacity_req": 1, "name": "Strength Enhancer Level 1"},
	"cyberlimbModDataMap.strength_enhancer_2": {"cost": "10,000 Cr", "rarity": "restricted", "capacity_req": 1, "name": "Strength Enhancer Level 2"},
	"cyberlimbModDataMap.strength_enhancer_3": {"cost": "20,000 Cr", "rarity": "restricted", "capacity_req": 2, "name": "Strength Enhancer Level 3"},
	"cyberlimbModDataMap.strength_enhancer_4": {"cost": "40,000 Cr", "rarity": "restricted", "capacity_req": 2, "name": "Strength Enhancer Level 4"},
	"cyberlimbModDataMap.veil_renders": {"cost": "25,000 Cr", "rarity": "restricted", "capacity_req": 2, "name": "Veil Renders"},
	"cyberlimbModDataMap.wraith_claws": {"cost": "12,000 Cr", "rarity": "restricted", "capacity_req": 1, "name": "Wraith Claws"},
	"cyberlimbModDataMap.jump_servos": {"cost": "6,000 Cr", "rarity": "permit", "capacity_req": 1, "name": "Jump Servos"},
	"cyberlimbModDataMap.servo_boosters": {"cost": "8,000 Cr", "rarity": "permit", "capacity_req": 1, "name": "Servo-Boosters"},
	"cyberlimbModDataMap.shock_dampeners": {"cost": "5,000 Cr", "rarity": "common", "capacity_req": 1, "name": "Shock Dampeners"},
	"cyberlimbModDataMap.silent_step_system": {"cost": "3,000 Cr", "rarity": "common", "capacity_req": 1, "name": "Silent Step System"},
	"cyberlimbModDataMap.traction_system": {"cost": "4,000 Cr", "rarity": "common", "capacity_req": 1, "name": "Traction System"},
};
const FIELDS = ["cost", "rarity", "vitality", "capacity", "capacity_req", "neuralware_slots", "hp_bonus"];
const NEW = ["neuralwareDataMap.neural_firewall", "cyberOpticsModDataMap.identity_recognition_suite", "cyberOpticsModDataMap.low_light_vision", "cyberOpticsModDataMap.variable_focus_optics",
	"cyberAudioModDataMap.acoustic_dampener", "cyberAudioModDataMap.directional_audio_pickup", "cyberAudioModDataMap.extended_frequency_hearing", "cyberAudioModDataMap.ultrasonic_echolocation",
	"internalCyberDataMap.cybernetic_heart", "internalCyberDataMap.cybernetic_liver", "internalCyberDataMap.cybernetic_lung_single", "internalCyberDataMap.other_internal_organ",
	"cyberlimbModDataMap.concealed_storage_compartment", "cyberlimbModDataMap.concealed_weapon_compartment", "cyberlimbModDataMap.grip_clamp", "cyberlimbModDataMap.precision_actuator_suite",
	"cyberlimbModDataMap.jump_servos", "cyberlimbModDataMap.shock_dampeners", "cyberlimbModDataMap.silent_step_system", "cyberlimbModDataMap.traction_system"];
eq("A0 101 Volume II items, 20 of them new", [Object.keys(BOOK).length, NEW.length, NEW.every((k) => BOOK[k])], [101, 20, true]);
Object.entries(BOOK).forEach(([id, want]) => {
	const [m, k] = id.split(".");
	const e = MAPS[m][k];
	if (!e) { check(`A1 ${id} is on the sheet`, false); return; }
	check(`A2 ${id} is current`, !e.retired);
	eq(`A3 ${id} reads as the book names it`, TRANS[e.name_key], want.name);
	FIELDS.filter((f) => f in want).forEach((f) => eq(`A4 ${id} ${f}`, e[f], want[f]));
	check(`A5 ${id} cites Volume II`, e.source && e.source.doc === "field_reference-u" && e.source.version === "3.261221", JSON.stringify(e.source));
	[e.effect_key, e.effect_short_key, e.stat_bonus_key, e.prerequisites_key, e.requirements_key].filter(Boolean).forEach((t) => check(`A6 ${id} text ${t}`, typeof TRANS[t] === "string" && TRANS[t].length > 0));
	check(`A7 ${id} writes Arcanotech and Guide`, ![e.effect_key, e.effect_short_key, e.stat_bonus_key, e.name_key].filter(Boolean).some((t) => /Archanotech|\bGM\b/.test(TRANS[t] || "")));
});

/* ── K. the 17 sheet-only entries wait on Q33 ── */
const KEPT = { cyberOpticsModDataMap: ["adaptive_aesthetics", "motion_tracker_overlay", "night_vision", "retinal_zoom", "tactical_feed", "target_recognition_system"],
	cyberAudioModDataMap: ["bug_detector", "level_dampener", "targeted_eavesdropper", "ultrasonic_detection"], internalCyberDataMap: ["blood_infuser", "subdermal_holster"],
	cyberlimbModDataMap: ["grapple_clamp", "climbing_clamps", "jump_boosters", "skate_rig"] };
const kept = Object.entries(KEPT).flatMap(([m, ks]) => ks.map((k) => [m, k]));
eq("K0 16 kept plus Veil Sight make the 17 sheet-only entries", kept.length, 16);
kept.forEach(([m, k]) => { const e = MAPS[m][k]; check(`K1 ${m}.${k} kept as it was`, e && !e.retired && !e.revisions && e.source.doc === "gear_loadout-u"); });
Object.entries(MAPS).forEach(([m, map]) => Object.keys(map).forEach((k) => {
	const id = `${m}.${k}`;
	check(`K2 ${id} is a book item, a kept one or retired`, BOOK[id] || (KEPT[m] || []).includes(k) || map[k].retired);
}));

/* ── V. revisions ── */
Object.entries(MAPS).forEach(([m, map]) => Object.entries(map).forEach(([k, e]) => (e.revisions || []).forEach((r, i) => {
	check(`V1 ${m}.${k} revision ${i} is dated 2026-12-31`, r.date === "2026-12-31");
	Object.keys(r.from || {}).forEach((f) => {
		check(`V2 ${m}.${k} revision names ${f}, a field it has`, f in e);
		check(`V3 ${m}.${k} ${f} changed`, JSON.stringify(r.from[f]) !== JSON.stringify(e[f]));
	});
})));
eq("V4 Dermal Plating Level 1 gives Soak, not HP (5 before)", [W.internalCyberDataMap.dermal_plating_level_1.hp_bonus, W.internalCyberDataMap.dermal_plating_level_1.revisions[0].from.hp_bonus], [0, 5]);

/* ── R. retired and moved ── */
const VS = W.cyberOpticsModDataMap.veil_sight;
check("R1 Veil Sight is retired, its last revision the retirement", VS.retired === true && VS.revisions[VS.revisions.length - 1].retired === true);
[["internalCyberDataMap", "kinetic_reflex_suite_level_1", "neuralware", "neuralwareDataMap"], ["internalCyberDataMap", "kinetic_reflex_suite_level_2", "neuralware", "neuralwareDataMap"],
	["neuralwareDataMap", "voice_modulator_level_1", "internal", "internalCyberDataMap"], ["neuralwareDataMap", "voice_modulator_level_2", "internal", "internalCyberDataMap"]].forEach(([m, k, sec, tm]) => {
	const e = MAPS[m][k];
	check(`R2 ${m}.${k} retired and moved to ${sec}`, e.retired === true && e.moved_to && e.moved_to.section === sec && MAPS[tm][e.moved_to.key] && !MAPS[tm][e.moved_to.key].retired);
});
eq("R3 the Etheric Vision eyes: Capacity 6 plus integrated Veil Sight", [W.cyberOpticsDataMap.hyperion_etheric_vision.capacity, /Veil Sight/.test(TRANS[W.cyberOpticsDataMap.hyperion_etheric_vision.effect_short_key])], [6, true]);

/* ── P. pickers ── */
const textKey = (l) => l.toLowerCase().replace(/[^a-z0-9 ()]/g, "");
const family = (l) => l.split(/ — | \(| Level |: /)[0];
const SELECTS = [["attr_cos_preset", "cosmeticwareDataMap", 1], ["attr_neu_preset", "neuralwareDataMap", 1], ["attr_cyberoptics_preset", "cyberOpticsDataMap", 1], ["attr_cyberoptics_mod\\d_preset", "cyberOpticsModDataMap", 8],
	["attr_cyberaudio_preset", "cyberAudioDataMap", 1], ["attr_cyberaudio_mod\\d_preset", "cyberAudioModDataMap", 8], ["attr_int_preset", "internalCyberDataMap", 1], ["attr_limb_preset", "cyberlimbDataMap", 1], ["attr_limb_mod\\d_preset", "cyberlimbModDataMap", 8]];
SELECTS.forEach(([pat, m, n]) => {
	const sels = [...markup.matchAll(new RegExp(`<select name="(${pat})"[^>]*>([\\s\\S]*?)</select>\\s*<input type="hidden" name="attr_([a-z0-9_]+)" value=""/>`, "g"))];
	eq(`P1 ${pat}: ${n} select(s), each followed by its hidden rev input`, [sels.length, sels.every((s) => s[3] === s[1].replace(/^attr_/, "").replace(/_preset$/, "_rev"))], [n, true]);
	const opts = sels.map((s) => [...s[2].matchAll(/<option value="([^"]*)"([^>]*)>/g)].map((o) => [o[1], /\bdisabled\b/.test(o[2])]));
	check(`P2 ${pat}: the ${n} copies are identical`, opts.every((o) => JSON.stringify(o) === JSON.stringify(opts[0])));
	const o = (opts[0] || []).filter(([v]) => v !== "");
	const map = MAPS[m];
	eq(`P3 ${pat} lists every key once`, o.map(([v]) => v).sort(), Object.keys(map).sort());
	const lbl = (k) => TRANS[map[k].name_key];
	const ord = (a, b) => (textKey(family(lbl(a))) < textKey(family(lbl(b))) ? -1 : textKey(family(lbl(a))) > textKey(family(lbl(b))) ? 1 : textKey(lbl(a)) < textKey(lbl(b)) ? -1 : 1);
	const cur = Object.keys(map).filter((k) => !map[k].retired).sort(ord), ret = Object.keys(map).filter((k) => map[k].retired).sort(ord);
	eq(`P4 ${pat}: current in label order, enabled, then retired, disabled`, o, [...cur.map((k) => [k, false]), ...ret.map((k) => [k, true])]);
});

/* ── L. the update log ── */
const reset = (s) => { STORE = Object.assign({}, s); NEXT = 0; };
const C = TRANS["changelog_area_cyberware-u"];
reset({ "repeating_cosmeticware_-a_cos_preset": "chromastrand", "repeating_cosmeticware_-b_cos_preset": "chromastrand", "repeating_cosmeticware_-b_cos_rev": "2026-12-31" });
W.initCosmeticwarePresets();
let r = rows();
eq("L1 one Updated line for the row with no date, under Cyberware", r.map((x) => [x.area, x.change, x.subject, x.detail]), [[C, TRANS["changelog_change_updated-u"], "Chromastrand™", `${TRANS["gear_price-u"]} 300 Cr → 750 Cr`]]);
eq("L2 both rows now hold the newest date", [STORE["repeating_cosmeticware_-a_cos_rev"], STORE["repeating_cosmeticware_-b_cos_rev"]], ["2026-12-31", "2026-12-31"]);
W.initCosmeticwarePresets();
eq("L3 the next open logs nothing", rows().length, 1);
reset({ cyberoptics_preset: "hyperion_etheric_vision", cyberoptics_mod1_preset: "veil_sight", cyberoptics_show_mod1: "1", cyberoptics_mod2_preset: "thermal_vision", cyberoptics_show_mod2: "1" });
W.initCyberOpticsPresets();
r = rows();
const vis = TRANS[W.cyberOpticsDataMap.hyperion_etheric_vision.name_key];
check("L4 the eyes log Price and Capacity", r.some((x) => x.subject === vis && x.detail === `${TRANS["gear_price-u"]} 50,000 Cr → 55,000 Cr; ${TRANS["ct_capacity-u"]} 8 → 6`), JSON.stringify(r));
check("L5 Veil Sight logs Retired", r.some((x) => x.subject === TRANS["cw_opt_mod_veil_sight-u"] && x.change === TRANS["changelog_change_retired-u"]), JSON.stringify(r));
check("L6 Thermal Vision logs Price and Rarity", r.some((x) => x.subject === "Thermal Vision" && /7,500 Cr → 4,000 Cr/.test(x.detail) && x.detail.includes(TRANS["gear_rarity-u"])), JSON.stringify(r));
eq("C1 Capacity 6 with 3 used is not over", [STORE.cyberoptics_capacity_mdr, STORE.cyberoptics_capacity_used_mdr, STORE.cyberoptics_capacity_over], ["6", "3", "0"]);
reset({ cyberoptics_preset: "hyperion_etheric_vision", cyberoptics_rev: "2026-12-31", ...Object.fromEntries([1, 2, 3, 4].flatMap((n) => [[`cyberoptics_mod${n}_preset`, "chameleon_mode"], [`cyberoptics_show_mod${n}`, "1"], [`cyberoptics_mod${n}_rev`, "2026-12-31"]])) });
W.initCyberOpticsPresets();
eq("C2 8 used on Capacity 6: over, and nothing logged", [STORE.cyberoptics_capacity_used_mdr, STORE.cyberoptics_capacity_over, rows().length], ["8", "1", 0]);
reset({ cyberaudio_preset: "echotech_basic_suite", cyberaudio_mod1_preset: "enhanced_balance_module", cyberaudio_show_mod1: "1" });
W.initCyberAudioPresets();
r = rows();
check("L7 Cyber Audio Level 1 logs Vitality 2 → 1", r.some((x) => x.subject === "Cyber Audio Level 1" && x.detail.includes(`${TRANS["cw_vitality-u"]} 2 → 1`)), JSON.stringify(r));
check("L8 an audio enhancement slot logs too", r.some((x) => x.subject === "Enhanced Balance Module"), JSON.stringify(r));
reset({ "repeating_cyberlimbs_-l_limb_preset": "full_cyberarm", "repeating_cyberlimbs_-l_limb_mod1_preset": "veil_renders", "repeating_cyberlimbs_-l_limb_show_mod1": "1" });
W.initCyberlimbPresets();
r = rows();
eq("L9 a limb enhancement slot logs; the unchanged limb does not", r.map((x) => [x.subject, x.detail]), [["Veil Renders", `${TRANS["gear_price-u"]} 20,000 Cr → 25,000 Cr`]]);
eq("L10 the slot holds the newest date", STORE["repeating_cyberlimbs_-l_limb_mod1_rev"], "2026-12-31");
reset({ "repeating_neuralware_-x_neu_preset": "" });
W.applyNeuralwarePreset("repeating_neuralware_-x_", "cortexnode_mk1");
eq("L11 a fresh pick stores the newest date", STORE["repeating_neuralware_-x_neu_rev"], "2026-12-31");

/* ── M. moves ── */
reset({ "repeating_internal_-k_int_preset": "kinetic_reflex_suite_level_1", "repeating_neuralware_-v_neu_preset": "voice_modulator_level_2" });
W.initInternalPresets();
W.initNeuralwarePresets();
const neu = sectionIds("repeating_neuralware"), int = sectionIds("repeating_internal");
eq("M1 the rows moved: Kinetic Reflex Suite in Neuralware, Voice Modulator in Internal, the old rows gone",
	[neu.map((id) => STORE[`repeating_neuralware_${id}_neu_preset`]), int.map((id) => STORE[`repeating_internal_${id}_int_preset`])], [["kinetic_reflex_suite_level_1"], ["voice_modulator_level_2"]]);
eq("M2 the moved rows were filled from the new entries", [STORE[`repeating_neuralware_${neu[0]}_neu_vitality`], STORE[`repeating_neuralware_${neu[0]}_neu_neuralware_slots`], STORE[`repeating_internal_${int[0]}_int_cost_mdr`]], ["10", "1", "8,000 Cr"]);
r = rows();
const mv = (from, to) => TRANS["changelog_detail_cyber_moved-u"].replace("{from}", TRANS[from]).replace("{to}", TRANS[to]);
eq("M3 Moved, then the new entry's revision", r.map((x) => [x.change, x.subject, x.detail]), [
	[TRANS["changelog_change_moved-u"], "Kinetic Reflex Suite Level 1", mv("cw_category_internal-u", "cw_category_neuralware-u")],
	[TRANS["changelog_change_updated-u"], "Kinetic Reflex Suite Level 1", `${TRANS["cw_vitality-u"]} 12 → 10`],
	[TRANS["changelog_change_moved-u"], "Voice Modulator Level 2", mv("cw_category_neuralware-u", "cw_category_internal-u")],
	[TRANS["changelog_change_updated-u"], "Voice Modulator Level 2", `${TRANS["gear_price-u"]} 6,000 Cr → 8,000 Cr`]]);
const before = r.length;
W.initInternalPresets(); W.initNeuralwarePresets();
eq("M4 the next open moves and logs nothing", rows().length, before);

/* ── S. Neuralware slots ── */
const neuralRows = (keys) => { reset({ pow: "60", pow_base: "60" }); keys.forEach((k, i) => W.applyNeuralwarePreset(`repeating_neuralware_-s${i}_`, k)); W.recalcCtVitalityTotal(); return [STORE.ct_neuralware_slots_used, STORE.ct_neuralware_slots_over]; };
eq("S1 Neural Link 0, CortexNode Mk3 2, Kinetic Reflex Suite 1: 3 slots", neuralRows(["neural_link", "cortexnode_mk3", "kinetic_reflex_suite_level_1"]), ["3", "0"]);
eq("S2 six slots: over", neuralRows(["neural_link", "cortexnode_mk3", "kinetic_reflex_suite_level_2", "cortex_buffer", "paincut", "mnemonic_enhancer"]), ["6", "1"]);
check("S3 the slot count carries the overflow design", /<input type="hidden" class="sheet-overflow-mirror" name="attr_ct_neuralware_slots_over" value="0"\/>\s*<input type="text" name="attr_ct_neuralware_slots_used" class="[^"]*sheet-overflow-sensitive/.test(markup));
["cyberoptics", "cyberaudio", "limb"].forEach((st) => check(`C3 ${st} Capacity Used carries the overflow cell design`, new RegExp(`<input type="hidden" class="sheet-overflow-mirror" name="attr_${st}_capacity_over" value="0"/>\\s*<div class="flex-cell cw-capacity-used sheet-overflow-sensitive-cell">`).test(markup)));

/* ── O. CortexNode ratings ── */
eq("O1 CortexNode Stability, Programs and Mods", [1, 2, 3].map((n) => W.neuralwareDataMap[`cortexnode_mk${n}`].omnideck), [{ stability: 4, programs: 3, mods: 1 }, { stability: 6, programs: 5, mods: 1 }, { stability: 7, programs: 6, mods: 2 }]);

console.log = say;
if (fails.length) { say(`FAIL — ${fails.length}:`); fails.slice(0, 40).forEach((f) => say(`   ${f}`)); process.exit(1); }
say("PASS — the cyberware follows Volume II Chapter 12, and owners are told of each change once, with the two moved implants rebuilt in their new sections");
