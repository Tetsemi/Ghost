# Spell migration diff report: Ghost Guide to the Arcane 26.11.01 against the sheet

Compares `Source/GoA_Spells.json` (built from the Guide, Chapter 5 school sections) with `spellDataMap` in the uploaded `ghost_of_arcadia.html` (spells stamped 1.260327, Universal 1.260427).

## 1. Summary by school

| School | Sheet | Guide | Carried over | New | Retired | Proposed rename |
|---|---|---|---|---|---|---|
| Alteration | 28 | 28 | 28 | 0 | 0 | 0 |
| Elemental | 37 | 27 | 18 | 9 | 19 | 0 |
| Enchantment | 37 | 23 | 1 | 20 | 34 | 2 |
| Illusion | 26 | 22 | 8 | 12 | 16 | 2 |
| Necromancy | 27 | 25 | 6 | 16 | 18 | 3 |
| Restoration | 27 | 27 | 27 | 0 | 0 | 0 |
| Summoning | 35 | 27 | 7 | 20 | 28 | 0 |
| Technomancy | 32 | 25 | 3 | 15 | 22 | 7 |
| Warding | 27 | 20 | 4 | 15 | 22 | 1 |
| Universal | 25 | 24 | 16 | 7 | 8 | 1 |
| **Total** | **301** | **248** | **118** | **114** | **167** | **16** |

Check: 118 carried over + 167 retired + 16 proposed renames = 301 (sheet 301); 118 + 114 + 16 = 248 (Guide 248).

Alteration and Restoration are unchanged in spell list and still use the old stat-line format. The other eight schools use the rewritten format (new Tags, Targets and Area fields). Appendices A, B and C of the PDF still list the old spell lists (Appendix A shows 37 Enchantment spells; the Enchantment chapter has 23), so they were not used.

## 2. Proposed renames and moves (unconfirmed)

A converter cannot confirm a rename. These pairs are matched on rules-text similarity and name overlap, within a school, above a fixed threshold. Each needs a yes or no from the rules author before it becomes a `retiredSpellKeyMap` entry. Treat the weaker ones (similarity under about 0.35) with suspicion.

| Old key | Old name | New key | New name | School | Sim. | Old AC/XP | New AC/XP |
|---|---|---|---|---|---|---|---|
| `seal_of_binding` | Seal of Binding | `binding_seal` | Binding Seal | universal | 0.523 | 7/10 | 7/10 |
| `smartshot_assist` | Smartshot Assist | `smartshot` | Smartshot | technomancy | 0.429 | 7/9 | 7/10 |
| `hardlight_panel` | Hardlight Panel | `hardlight_barrier` | Hardlight Barrier | technomancy | 0.42 | 7/8 | 7/10 |
| `mimicry` | Mimicry | `voice_mimicry` | Voice Mimicry | illusion | 0.415 | 4/5 | 4/6 |
| `memory_ghost` | Memory Ghost | `false_memory` | False Memory | enchantment | 0.371 | 9/12 | 9/14 |
| `hardlight_interface` | Hardlight Interface | `control_interface` | Control Interface | technomancy | 0.363 | 4/6 | 4/6 |
| `network_map` | Network Map | `network_scan` | Network Scan | technomancy | 0.359 | 7/9 | 7/10 |
| `death_sense` | Death Sense | `sense_life_and_death` | Sense Life and Death | necromancy | 0.358 | 5/6 | 5/8 |
| `life_drain` | Life Drain | `life_siphon` | Life Siphon | necromancy | 0.355 | 7/9 | 8/10 |
| `corpse_read` | Corpse Read | `read_remains` | Read Remains | necromancy | 0.349 | 5/6 | 4/6 |
| `compiled_machine_spirit` | Compiled Machine Spirit | `machine_familiar` | Machine Familiar | technomancy | 0.347 | 10/14 | 10/16 |
| `link_thread` | Link Thread | `mind_link` | Mind Link | enchantment | 0.341 | 5/6 | 5/8 |
| `veil_cloak` | Veil Cloak | `shimmer_cloak` | Shimmer Cloak | illusion | 0.323 | 8/10 | 8/12 |
| `mirror_veil` | Mirror Veil | `mirror_seal` | Mirror Seal | warding | 0.32 | 10/12 | 11/16 |
| `deepfake_feed` | Deepfake Feed | `false_feed` | False Feed | technomancy | 0.312 | 8/10 | 8/12 |
| `firewall_unravel` | Firewall Unravel | `quiet_entry` | Quiet Entry | technomancy | 0.306 | 11/16 | 10/16 |

## 3. New spells (no sheet match)

**Elemental** (9): Arc Feedback (`arc_feedback`, AC 8, XP 12, R), Firebreak (`firebreak`, AC 9, XP 14, R), Flashstep (`flashstep`, AC 6, XP 8, C), Flowing Form (`flowing_form`, AC 7, XP 10, C), Iceguard (`iceguard`, AC 8, XP 12, R), Rimefield (`rimefield`, AC 10, XP 15, R), Shape Water (`shape_water`, AC 3, XP 4, C), Stone Interception (`stone_interception`, AC 9, XP 14, R), Stormbreak (`stormbreak`, AC 11, XP 16, R)

**Enchantment** (20): Brief Command (`brief_command`, AC 7, XP 10, C), Calm Mind (`calm_mind`, AC 5, XP 8, C), Compel Answer (`compel_answer`, AC 8, XP 12, R), Distract (`distract`, AC 5, XP 8, C), Focused Mind (`focused_mind`, AC 6, XP 8, C), Incite Anger (`incite_anger`, AC 7, XP 10, C), Indecision (`indecision`, AC 8, XP 12, R), Induce Panic (`induce_panic`, AC 9, XP 14, R), Mental Drain (`mental_drain`, AC 6, XP 8, C), Mental Static (`mental_static`, AC 9, XP 12, R), Mind Shield (`mind_shield`, AC 6, XP 8, C), Plant Suggestion (`plant_suggestion`, AC 10, XP 14, R), Psychic Shock (`psychic_shock`, AC 7, XP 10, C), Psychic Wave (`psychic_wave`, AC 10, XP 14, R), Read Emotion (`read_emotion`, AC 4, XP 6, C), Read Thoughts (`read_thoughts`, AC 9, XP 14, R), Soften Hostility (`soften_hostility`, AC 7, XP 10, C), Suppress Impulse (`suppress_impulse`, AC 7, XP 10, C), Suppress Memory (`suppress_memory`, AC 9, XP 14, R), Temporary Trust (`temporary_trust`, AC 10, XP 15, R)

**Illusion** (12): Conceal Object (`conceal_object`, AC 4, XP 6, C), Group Disguise (`group_disguise`, AC 11, XP 16, R), Mirage (`mirage`, AC 6, XP 8, C), Mirage Burst (`mirage_burst`, AC 8, XP 12, R), Mirror Decoy (`mirror_decoy`, AC 7, XP 10, C), Phantom Pain (`phantom_pain`, AC 10, XP 15, R), Phantom Threat (`phantom_threat`, AC 7, XP 10, C), Projected Double (`projected_double`, AC 10, XP 15, R), Scene Mirage (`scene_mirage`, AC 12, XP 18, R), Silence (`silence`, AC 9, XP 14, R), Terror Vision (`terror_vision`, AC 9, XP 14, R), Veiled Casting (`veiled_casting`, AC 10, XP 16, R)

**Necromancy** (16): Borrowed Life (`borrowed_life`, AC 9, XP 14, R), Corpse Armor (`corpse_armor`, AC 6, XP 8, C), Corpse Detonation (`corpse_detonation`, AC 10, XP 15, R), Corpse Senses (`corpse_senses`, AC 6, XP 8, C), Death Echoes (`death_echoes`, AC 6, XP 8, C), Deathly Resilience (`deathly_resilience`, AC 6, XP 8, C), Decay Chain (`decay_chain`, AC 10, XP 15, R), Delay Death (`delay_death`, AC 8, XP 12, R), Final Impressions (`final_impressions`, AC 6, XP 8, C), Mend Corpse (`mend_corpse`, AC 6, XP 8, C), Preserve Remains (`preserve_remains`, AC 4, XP 6, C), Question the Dead (`question_the_dead`, AC 10, XP 15, R), Rend Flesh (`rend_flesh`, AC 11, XP 16, R), Still the Dead (`still_the_dead`, AC 9, XP 14, R), Suppress Recovery (`suppress_recovery`, AC 7, XP 10, C), Withering Affliction (`withering_affliction`, AC 9, XP 14, R)

**Summoning** (20): Banish Spirit (`banish_spirit`, AC 8, XP 10, C), Bind Spirit (`bind_spirit`, AC 7, XP 10, C), Break Influence (`break_influence`, AC 8, XP 12, R), Call Attendant (`call_attendant`, AC 4, XP 6, C), Device Attendant (`device_attendant`, AC 8, XP 12, R), Guard the Mind (`guard_the_mind`, AC 7, XP 8, C), Open the Ward (`open_the_ward`, AC 10, XP 16, R), Spirit Injunction (`spirit_injunction`, AC 9, XP 14, R), Spirit Intercession (`spirit_intercession`, AC 9, XP 14, R), Spirit Lash (`spirit_lash`, AC 6, XP 8, C), Spirit Passage (`spirit_passage`, AC 9, XP 12, R), Spirit Refuge (`spirit_refuge`, AC 8, XP 12, R), Spirit Rend (`spirit_rend`, AC 10, XP 16, R), Spirit Sight (`spirit_sight`, AC 6, XP 6, C), Spirit Speech (`spirit_speech`, AC 5, XP 6, C), Spirit Trace (`spirit_trace`, AC 5, XP 6, C), Steady Spirit (`steady_spirit`, AC 6, XP 8, C), Summon Combat Spirit (`summon_combat_spirit`, AC 7, XP 8, C), Summon Major Spirit (`summon_major_spirit`, AC 10, XP 16, R), Veil Rebuff (`veil_rebuff`, AC 9, XP 12, R)

**Technomancy** (15): Circuit Burn (`circuit_burn`, AC 9, XP 14, R), Clear Fault (`clear_fault`, AC 4, XP 6, C), Device Override (`device_override`, AC 6, XP 8, C), Device Scan (`device_scan`, AC 5, XP 8, C), Forced Restart (`forced_restart`, AC 8, XP 12, C), Hardlight Link (`hardlight_link`, AC 6, XP 8, C), Machine Command (`machine_command`, AC 12, XP 18, R), Machine Echo (`machine_echo`, AC 6, XP 8, C), Machine Repair (`machine_repair`, AC 8, XP 12, R), Machine Ward (`machine_ward`, AC 7, XP 10, C), Shutdown Pulse (`shutdown_pulse`, AC 12, XP 18, R), Signal Cloak (`signal_cloak`, AC 10, XP 16, R), Signal Jam (`signal_jam`, AC 8, XP 12, C), Signal Trace (`signal_trace`, AC 8, XP 12, R), System Counter (`system_counter`, AC 12, XP 18, R)

**Warding** (15): Barrier Shatter (`barrier_shatter`, AC 10, XP 14, R), Breach Glyph (`breach_glyph`, AC 8, XP 11, C), Dimensional Seal (`dimensional_seal`, AC 11, XP 16, R), Filtered Shelter (`filtered_shelter`, AC 7, XP 10, C), Guardian Shield (`guardian_shield`, AC 8, XP 11, C), Quiet Ward (`quiet_ward`, AC 6, XP 8, C), Razor Ward (`razor_ward`, AC 10, XP 14, R), Resonance Veil (`resonance_veil`, AC 7, XP 10, C), Shared Suffering (`shared_suffering`, AC 9, XP 14, R), Spell Screen (`spell_screen`, AC 10, XP 14, R), Spirit Screen (`spirit_screen`, AC 8, XP 11, C), Unravel Ward (`unravel_ward`, AC 8, XP 11, C), Veil Mantle (`veil_mantle`, AC 7, XP 10, C), Ward Sight (`ward_sight`, AC 5, XP 7, C), Wardstrike (`wardstrike`, AC 6, XP 8, C)

**Universal** (7): Dazzling Burst (`dazzling_burst`, AC 7, XP 12, C), False Enchantment (`false_enchantment`, AC 4, XP 8, C), Memory Glimpse (`memory_glimpse`, AC 8, XP 14, R), Spectral Hand (`spectral_hand`, AC 3, XP 6, C), Trace Mark (`trace_mark`, AC 4, XP 6, C), Veilburst (`veilburst`, AC 10, XP 15, R), Veilguard (`veilguard`, AC 6, XP 10, C)

## 4. Retired spells (absent from the Guide)

Old XP is listed because the migration refunds it to anyone who owns the spell.

**Elemental** (19): Arc Spark (`arc_spark`, XP 6), Ashstorm Mantle (`ashstorm_mantle`, XP 14), Crackle Step (`crackle_step`, XP 10), Dustwhirl (`dustwhirl`, XP 6), Earth Spike (`earth_spike`, XP 7), Emberwell Surge (`emberwell_surge`, XP 15), Flashfreeze Prison (`flashfreeze_prison`, XP 14), Gust Wave (`gust_wave`, XP 7), Ice Shards (`ice_shards`, XP 6), Kindle Spark (`kindle_spark`, XP 4), Lava Coil (`lava_coil`, XP 16), Obsidian Bloom (`obsidian_bloom`, XP 16), Quake Step (`quake_step`, XP 7), Sandglass Veil (`sandglass_veil`, XP 12), Scoria Wave (`scoria_wave`, XP 18), Shattered Current (`shattered_current`, XP 16), Shock Pulse (`shock_pulse`, XP 6), Stormcall Ward (`stormcall_ward`, XP 14), Tremor Blast (`tremor_blast`, XP 7)

**Enchantment** (34): Anchor Thought (`anchor_thought`, XP 7), Borrowed Presence (`borrowed_presence`, XP 6), Cognitive Loop (`cognitive_loop`, XP 12), Cognitive Spike (`cognitive_spike`, XP 14), Command Tone (`command_tone`, XP 7), Dominion Pulse (`dominion_pulse`, XP 18), Dread Echo (`dread_echo`, XP 14), Emotion Spike (`emotion_spike`, XP 16), Erase Moment (`erase_moment`, XP 13), Eye of Compliance (`eye_of_compliance`, XP 8), Final Word (`final_word`, XP 15), Focus Thread (`focus_thread`, XP 7), Fractured Will (`fractured_will`, XP 15), Inspire Confidence (`inspire_confidence`, XP 6), Lingering Word (`lingering_word`, XP 7), Loyalty Loop (`loyalty_loop`, XP 14), Mind Lash (`mind_lash`, XP 6), Mindfire Burst (`mindfire_burst`, XP 8), Mirror Mood (`mirror_mood`, XP 7), Misdirect (`misdirect`, XP 9), Neural Dissonance (`neural_dissonance`, XP 7), Obsession Thread (`obsession_thread`, XP 7), Passive Field (`passive_field`, XP 8), Persona Fracture (`persona_fracture`, XP 15), Psychic Undertow (`psychic_undertow`, XP 14), Slip of the Tongue (`slip_of_the_tongue`, XP 8), Social Mask (`social_mask`, XP 8), Soothe Mind (`soothe_mind`, XP 5), Subtle Echo (`subtle_echo`, XP 7), Suggestion Virus (`suggestion_virus`, XP 14), Synaptic Lash (`synaptic_lash`, XP 16), Thought Leak (`thought_leak`, XP 12), Turn the Crowd (`turn_the_crowd`, XP 8), Veil of Rapport (`veil_of_rapport`, XP 6)

**Illusion** (16): Glamour Field (`glamour_field`, XP 14), Identity Anchor (`identity_anchor`, XP 15), Light Bend (`light_bend`, XP 6), Mirror Walk (`mirror_walk`, XP 13), Obscure (`obscure`, XP 9), Phantom Decoy (`phantom_decoy`, XP 9), Phantom Flank (`phantom_flank`, XP 9), Phantom Space (`phantom_space`, XP 14), Psychosomatic Strike (`psychosomatic_strike`, XP 15), Sensory Ghost (`sensory_ghost`, XP 9), Shatter Mirage (`shatter_mirage`, XP 9), Shimmer Veil (`shimmer_veil`, XP 10), Terror Image (`terror_image`, XP 13), Unreal Terrain (`unreal_terrain`, XP 14), Veil Silence (`veil_silence`, XP 12), Ward Bleed (`ward_bleed`, XP 9)

**Necromancy** (18): Death Knell Strike (`death_knell_strike`, XP 16), Death Ward (`death_ward`, XP 10), Death's Embrace (`deaths_embrace`, XP 14), Death's Intercession (`deaths_intercession`, XP 9), Deathmark Sight (`deathmark_sight`, XP 9), Entropic Curse (`entropic_curse`, XP 9), Entropic Field (`entropic_field`, XP 10), Entropy Cascade (`entropy_cascade`, XP 15), Grave Voice (`grave_voice`, XP 8), Necrotic Shroud (`necrotic_shroud`, XP 9), Pale Communion (`pale_communion`, XP 15), Pale Fortitude (`pale_fortitude`, XP 9), Pale Vigor (`pale_vigor`, XP 8), Plague Touch (`plague_touch`, XP 13), Soul Echo (`soul_echo`, XP 8), Soul Shackle (`soul_shackle`, XP 13), Vitality Leech (`vitality_leech`, XP 14), Wither Spirit (`wither_spirit`, XP 10)

**Summoning** (28): Anchor Shunt (`anchor_shunt`, XP 12), Arc-Lamp Guardian (`arc_lamp_guardian`, XP 12), Banisher's Rebuke (`banishers_rebuke`, XP 10), Binding Accord (`binding_accord`, XP 8), Co-Signal (`co_signal`, XP 5), Conscript of Ash (`conscript_of_ash`, XP 16), Contract Seal (`contract_seal`, XP 12), Counter-Possession Stance (`counter_possession_stance`, XP 8), Fetchling Courier (`fetchling_courier`, XP 6), Gentle Reversal (`gentle_reversal`, XP 8), Glyphwright's Delegate (`glyphwrights_delegate`, XP 14), Guardian's Intercession (`guardians_intercession`, XP 14), Hostile Invitation (`hostile_invitation`, XP 16), Lattice of Hands (`lattice_of_hands`, XP 10), Name-Chain (`name_chain`, XP 18), Quiet the Line (`quiet_the_line`, XP 8), Resonant Lash (`resonant_lash`, XP 8), Rite of Returning (`rite_of_returning`, XP 10), Shard-Bound Volley (`shard_bound_volley`, XP 16), Spirit Touch (`spirit_touch`, XP 8), Suture the Echo (`suture_the_echo`, XP 8), Tether Sigil (`tether_sigil`, XP 8), Token Trace (`token_trace`, XP 6), Veil Evacuation (`veil_evacuation`, XP 12), Veil Footprint (`veil_footprint`, XP 6), Veil Handshake (`veil_handshake`, XP 6), Whisper Recall (`whisper_recall`, XP 6), Wisp Blade Attendant (`wisp_blade_attendant`, XP 8)

**Technomancy** (22): Arcane Pingjam (`arcane_pingjam`, XP 10), Blackout Surge (`blackout_surge`, XP 16), Clean Circuit (`clean_circuit`, XP 6), Codebind Spirit (`codebind_spirit`, XP 14), Data Spike (`data_spike`, XP 16), Drone Seize (`drone_seize`, XP 18), Echo Trace (`echo_trace`, XP 6), Firewall Flicker (`firewall_flicker`, XP 10), Glyph Rewrite (`glyph_rewrite`, XP 10), Hard Reset (`hard_reset`, XP 14), Interference Cloak (`interference_cloak`, XP 8), Magelock Circuit (`magelock_circuit`, XP 8), Null-Thread (`null_thread`, XP 18), Relay Handshake (`relay_handshake`, XP 10), Reroute Node (`reroute_node`, XP 12), Restore Substrate (`restore_substrate`, XP 10), Safeguard Sigil (`safeguard_sigil`, XP 10), Sensor Ghost (`sensor_ghost`, XP 10), Signal Ping (`signal_ping`, XP 6), Signal Veil (`signal_veil`, XP 20), Traceback Mark (`traceback_mark`, XP 15), Veil Thread Pulse (`veil_thread_pulse`, XP 12)

**Warding** (22): Bastion of Glass (`bastion_of_glass`, XP 10), Counterpulse (`counterpulse`, XP 12), Cursebreak Sigil (`cursebreak_sigil`, XP 10), Mirror Prison (`mirror_prison`, XP 18), Mute Halo (`mute_halo`, XP 8), Null Bubble (`null_bubble`, XP 10), Null Lattice (`null_lattice`, XP 18), Prism Screen (`prism_screen`, XP 9), Prismatic Reversal (`prismatic_reversal`, XP 18), Redirective Nexus (`redirective_nexus`, XP 16), Ricochet Seal (`ricochet_seal`, XP 9), Sanctum Halo (`sanctum_halo`, XP 16), Sanctum Trace (`sanctum_trace`, XP 7), Seal of Denial (`seal_of_denial`, XP 16), Shatter Hex Matrix (`shatter_hex_matrix`, XP 18), Shelter Sigil (`shelter_sigil`, XP 10), Suppression Dome (`suppression_dome`, XP 16), Tether Ward (`tether_ward`, XP 10), Traveling Ward (`traveling_ward`, XP 14), Tripwire Glyph (`tripwire_glyph`, XP 9), Warding Circle (`warding_circle`, XP 16), Wardstorm Cascade (`wardstorm_cascade`, XP 18)

**Universal** (8): Arcane Attunement (`arcane_attunement`, XP 8), Arcane Shroud (`arcane_shroud`, XP 12), Arcane Signature (`arcane_signature`, XP 6), Flashbind (`flashbind`, XP 12), Imbue Object (`imbue_object`, XP 10), Manifest Tool (`manifest_tool`, XP 6), Memory Trace (`memory_trace`, XP 14), Spellshock Surge (`spellshock_surge`, XP 15)

## 5. Field changes on carried-over spells

Only spells present in both versions (matched by English name within the school). "Unmapped" means the Guide wording has no clean value in the sheet's existing vocabulary, so the JSON holds `null`; that needs an author ruling, not a data change.

| Field | Changed | Unmapped |
|---|---|---|
| `xp` | 14 | 0 |
| `ac` | 11 | 0 |
| `strain` | 13 | 0 |
| `rarity` | 0 | 0 |
| `cast` | 4 | 0 |
| `type` | 7 | 0 |
| `range` | 24 | 1 |
| `duration` | 7 | 7 |
| `resistance` | 3 | 12 |
| `close_cast` | 7 | 0 |
| `damage` | 9 | 0 |
| `damage_type` | 5 | 0 |
| `soak_ignore_amount` | 0 | 0 |
| `soak_ignore_type` | 0 | 0 |

### `xp` changes (14)

Net XP change across affected spells: +10.

| Spell | School | Old | New |
|---|---|---|---|
| False Familiarity (`false_familiarity`) | enchantment | 7 | 8 |
| Echo Chamber (`echo_chamber`) | illusion | 14 | 12 |
| False Face (`false_face`) | illusion | 9 | 10 |
| Flicker Step (`flicker_step`) | illusion | 8 | 10 |
| Ghost Sound (`ghost_sound`) | illusion | 8 | 6 |
| Mass Invisibility (`mass_invisibility`) | illusion | 18 | 20 |
| Mass Wither (`mass_wither`) | necromancy | 13 | 15 |
| Necrotic Pulse (`necrotic_pulse`) | necromancy | 9 | 10 |
| Unhallowed Ground (`unhallowed_ground`) | necromancy | 14 | 16 |
| Veil Shroud (`veil_shroud`) | summoning | 6 | 8 |
| Overclock (`overclock`) | technomancy | 9 | 12 |
| Detect Magic (`detect_magic`) | universal | 10 | 8 |
| Interdict Sigil (`interdict_sigil`) | warding | 8 | 10 |
| Seal of Shuttering (`seal_of_shuttering`) | warding | 10 | 8 |

### `ac` changes (11)

| Spell | School | Old | New |
|---|---|---|---|
| Echo Chamber (`echo_chamber`) | illusion | 10 | 9 |
| Ghost Sound (`ghost_sound`) | illusion | 6 | 4 |
| Mass Invisibility (`mass_invisibility`) | illusion | 12 | 14 |
| Mass Wither (`mass_wither`) | necromancy | 9 | 10 |
| Necrotic Pulse (`necrotic_pulse`) | necromancy | 7 | 8 |
| Unhallowed Ground (`unhallowed_ground`) | necromancy | 10 | 11 |
| Hardlight Tool (`hardlight_tool`) | technomancy | 6 | 4 |
| Overclock (`overclock`) | technomancy | 7 | 8 |
| Prism Barricade (`prism_barricade`) | warding | 11 | 10 |
| Seal of Shuttering (`seal_of_shuttering`) | warding | 8 | 6 |
| Watchful Glyph (`watchful_glyph`) | warding | 6 | 4 |

### `strain` changes (13)

| Spell | School | Old | New |
|---|---|---|---|
| Blazing Orbit (`blazing_orbit`) | elemental | 1d4 | 1d6 |
| Flame Jet (`flame_jet`) | elemental | 1d4 | 1d6 |
| Ghost Sound (`ghost_sound`) | illusion | 1d4 | 1 |
| Mass Invisibility (`mass_invisibility`) | illusion | 1d8 | 2d6 |
| Mass Wither (`mass_wither`) | necromancy | 1d8 | 1d6 |
| Necrotic Pulse (`necrotic_pulse`) | necromancy | 1d4 | 1d6 |
| Spirit Mend (`spirit_mend`) | summoning | 1d4 | 1d6 |
| Voice of the Domain (`voice_of_the_domain`) | summoning | 1d12 | 1d8 |
| Dispel Magic (`dispel_magic`) | universal | 1d8 | 1d6 |
| Feedback Lash (`feedback_lash`) | universal | 1d6 | 1d4 |
| Mystic Disruption (`mystic_disruption`) | universal | 1d4 | 1d6 |
| Veil Snare (`veil_snare`) | universal | 1d6 | 1d4 |
| Watchful Glyph (`watchful_glyph`) | warding | 1d4 | 1 |

### `rarity` changes (0)

| Spell | School | Old | New |
|---|---|---|---|

### `cast` changes (4)

| Spell | School | Old | New |
|---|---|---|---|
| Blur (`blur`) | illusion | 'action' | 'reaction' |
| Clear the Echoes (`clear_the_echoes`) | summoning | 'action' | 'full_scene' |
| Purifying Lattice (`purifying_lattice`) | summoning | 'action' | 'full_scene' |
| Voice of the Domain (`voice_of_the_domain`) | summoning | 'action' | 'full_scene' |

### `type` changes (7)

| Spell | School | Old | New |
|---|---|---|---|
| Blazing Orbit (`blazing_orbit`) | elemental | 'uncontested' | 'contested' |
| False Familiarity (`false_familiarity`) | enchantment | 'uncontested' | 'contested' |
| Ghost Sound (`ghost_sound`) | illusion | 'contested' | 'uncontested' |
| Unhallowed Ground (`unhallowed_ground`) | necromancy | 'uncontested' | 'contested' |
| Reactive Mend (`reactive_mend`) | restoration | 'uncontested' | 'reaction' |
| Voice of the Domain (`voice_of_the_domain`) | summoning | 'uncontested' | 'petition' |
| Counterspell (`counterspell`) | universal | 'reaction' | 'contested' |

### `range` changes (24)

| Spell | School | Old | New |
|---|---|---|---|
| Pressure Vault (`pressure_vault`) | alteration | 'self_or_touch' | 'self_or_engaged' |
| Cinder Lance (`cinder_lance`) | elemental | 'short_medium' | 'medium' |
| Flickerflame (`flickerflame`) | elemental | 'touch' | 'short' |
| Frost Bind (`frost_bind`) | elemental | 'short' | 'medium' |
| Seismic Rift (`seismic_rift`) | elemental | 'medium_aoe' | 'medium' |
| Steam Veil (`steam_veil`) | elemental | 'short_burst' | 'short' |
| Thunderstep (`thunderstep`) | elemental | 'short' | 'self' |
| Echo Chamber (`echo_chamber`) | illusion | 'medium_zone' | 'medium' |
| Invisibility (`invisibility`) | illusion | 'self' | 'engaged' |
| Bone Grasp (`bone_grasp`) | necromancy | 'short' | 'medium' |
| Mass Wither (`mass_wither`) | necromancy | 'short_burst' | 'medium' |
| Necrotic Pulse (`necrotic_pulse`) | necromancy | 'short_burst' | 'engaged' |
| Unhallowed Ground (`unhallowed_ground`) | necromancy | 'short' | 'medium' |
| Wither Flesh (`wither_flesh`) | necromancy | 'short' | 'medium' |
| Clear the Echoes (`clear_the_echoes`) | summoning | 'short_zone' | 'short' |
| Shadow Scout (`shadow_scout`) | summoning | 'long_scout' | 'short' |
| Spirit Mend (`spirit_mend`) | summoning | 'engaged_or_short' | 'short' |
| Anchor Field (`anchor_field`) | universal | 'self_medium_area' | 'self' |
| Detect Magic (`detect_magic`) | universal | 'short' | 'self' |
| Mage Light (`mage_light`) | universal | 'self_or_object' | 'short' |
| Quiet the Veil (`quiet_the_veil`) | universal | 'short' | 'self' |
| Resonant Echo (`resonant_echo`) | universal | 'short' | 'self' |
| Veilmark (`veilmark`) | universal | 'touch' | 'engaged' |
| Prism Barricade (`prism_barricade`) | warding | 'short' | 'medium' |

### `duration` changes (7)

| Spell | School | Old | New |
|---|---|---|---|
| Frost Bind (`frost_bind`) | elemental | 'until_broken' | 'scene' |
| Ghost Sound (`ghost_sound`) | illusion | 'instant' | '1_round' |
| Clear the Echoes (`clear_the_echoes`) | summoning | 'instant_with_scene_rider' | 'instant' |
| Anchor Field (`anchor_field`) | universal | '5_minutes' | 'scene_conc' |
| Arcane Shield (`arcane_shield`) | universal | 'until_broken' | 'scene_conc' |
| Quiet the Veil (`quiet_the_veil`) | universal | '10_minutes' | 'scene_conc' |
| Veil Flicker (`veil_flicker`) | universal | 'until_broken' | 'scene_conc' |

### `resistance` changes (3)

| Spell | School | Old | New |
|---|---|---|---|
| Blazing Orbit (`blazing_orbit`) | elemental | '' | 'CON' |
| False Familiarity (`false_familiarity`) | enchantment | '' | 'POW' |
| Unhallowed Ground (`unhallowed_ground`) | necromancy | '' | 'CON' |

### `close_cast` changes (7)

| Spell | School | Old | New |
|---|---|---|---|
| Pressure Vault (`pressure_vault`) | alteration | False | True |
| Storm's Heart Reversal (`storms_heart_reversal`) | alteration | False | True |
| Thousand Hands of Stillness (`thousand_hands_of_stillness`) | alteration | False | True |
| Arcane Shield (`arcane_shield`) | universal | False | True |
| Counterspell (`counterspell`) | universal | False | True |
| Force Step (`force_step`) | universal | False | True |
| Interdict Sigil (`interdict_sigil`) | warding | False | True |

### `damage` changes (9)

| Spell | School | Old | New |
|---|---|---|---|
| Lightning Lash (`lightning_lash`) | elemental | '1d10' | '1d8' |
| Thunderstep (`thunderstep`) | elemental | '' | '1d6' |
| Water Whip (`water_whip`) | elemental | '' | '1d6' |
| Necrotic Pulse (`necrotic_pulse`) | necromancy | '1d6' | '2d6' |
| Necrotic Touch (`necrotic_touch`) | necromancy | '1d10' | '2d6' |
| Unhallowed Ground (`unhallowed_ground`) | necromancy | '1d4' | '1d6' |
| Arcane Pulse (`arcane_pulse`) | universal | '1d12' | '2d6' |
| Feedback Lash (`feedback_lash`) | universal | '1d4' | '1d6' |
| Mystic Disruption (`mystic_disruption`) | universal | '1d8' | '1d8+2' |

### `damage_type` changes (5)

| Spell | School | Old | New |
|---|---|---|---|
| One Strike, Seven Shadows (`one_strike_seven_shadows`) | alteration | 'veil' | '' |
| Stolen Thunder (`stolen_thunder`) | alteration | 'physical' | '' |
| Storm's Heart Reversal (`storms_heart_reversal`) | alteration | 'physical' | '' |
| Thunderstep (`thunderstep`) | elemental | '' | 'veil' |
| Water Whip (`water_whip`) | elemental | '' | 'physical' |

## 6. Questions for the rules author

Spells carrying a `review` flag in the JSON: `damage:multiple_candidates` x4, `duration:unmapped` x23, `range:compound` x17, `range:unmapped` x2, `resistance:unmapped` x31, `type:compound` x5.

**duration: Guide wording with no clean sheet value (19 distinct):**

- "8 hours" (3)
- "One attack" (2)
- "Instant; interference until the end of the target’s next turn" (2)
- "Instant; penalty until end of attacker’s next turn" (1)
- "Scene or until broken" (1)
- "One roll" (1)
- "24 hours" (1)
- "Scene, with repeat resistance" (1)
- "Up to three of the target’s turns" (1)
- "Until released or vessel broken" (1)
- "By tier" (1)
- "Scene or until used" (1)
- "Until end of your next turn or one crossing" (1)
- "Scene of communication" (1)
- "Instant; bonus lasts for the Scene" (1)
- "Until dispelled, banished, or released" (1)
- "8 hours or until triggered" (1)
- "Instant; interference until the end of each affected target’s next turn" (1)
- "Until dispelled or replaced" (1)

**resistance: Guide wording with no clean sheet value (19 distinct):**

- "INT when examined" (7)
- "Original casting result" (4)
- "CON for nearby creatures" (2)
- "DEX on trigger" (2)
- "Dodge" (2)
- "DEX (if held)" (1)
- "STR (offensive use only)" (1)
- "Animating effect or POW" (1)
- "Concealment effect, if present" (1)
- "POW if directly targeting an unwilling spirit; concealment as applicable" (1)
- "POW for each target" (1)
- "Existing anchor's magical result" (1)
- "Ongoing effect's original result" (1)
- "Ward's original magical result" (1)
- "The entity chooses whether to respond" (1)
- "Triggering roll" (1)
- "Casting result" (1)
- "Normal defense" (1)
- "Special" (1)

**range: Guide wording with no clean sheet value (15 distinct):**

- "Short; Long operating limit" (4)
- "Medium; line or Engaged-radius area" (2)
- "Self; Engaged aura" (1)
- "Self; one range band" (1)
- "Medium; Engaged-radius area" (1)
- "Short; Engaged-radius area" (1)
- "Self; Short destination" (1)
- "Self; Medium sensing radius" (1)
- "Engaged token or Short spirit; Long tracking limit" (1)
- "Engaged device; Long operating limit" (1)
- "Long origin; Short destination" (1)
- "Engaged vessel" (1)
- "Short area centered on the working" (1)
- "Your present domain" (1)
- "Connected network" (1)

**type: Guide wording with no clean sheet value (5 distinct):**

- "Uncontested placement; resisted damage" (1)
- "Uncontested structural damage; resisted debris" (1)
- "Uncontested movement; resisted damage" (1)
- "Uncontested or Contested" (1)
- "Petition" (1)

Other open points:

- **Version stamp.** The Guide files are dated 2026-11-01. The JSON uses `3.261101`: the major version is 3 for everything going forward (ruled 2026-12-08), where the sheet's current Guide stamp is `1.260327`.
- **Appendices A to C are stale.** They still describe the old spell lists. If the Guide is meant to be the single source, the appendices need regenerating.
- **`close_cast` (was `reflexive`).** Ruled 2026-12-08: the field is now `close_cast`. The Guide no longer says "Reflexive" in most stat lines; it uses the `[Close-Cast]` tag. Among the carried-over spells every sheet `reflexive: true` also has `[Close-Cast]` or "(Reflexive)" in the Guide, so the JSON sets `close_cast` from either. The migration must read the sheet's old `reflexive` value into `close_cast`.
- **Tags.** Tags are stored as snake_case keys, the way the career talent tags are, and resolve through `careerTagMap` and `tag_<key>-u` labels. Eleven of the 14 already exist there. Three are added to the tag map and `translation.json` in the same delivery: `p` (Physical damage, as `v` is Veil), `ritual` and `targeted`. Targets and Area are still kept in the JSON as extra fields with no sheet counterpart.
- **Derived fields.** `damage`, `damage_type` and soak ignore are read from the effect text. On the carried-over spells the reading matches the sheet for 106 of 118 spells on damage and type together, and for all 118 on soak; the differences reviewed were content changes. Spells with more than one dice candidate are flagged `damage:multiple_candidates`.