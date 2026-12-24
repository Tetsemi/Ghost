#!/usr/bin/env node
/* Emptying a stat restores it to the ancestry base; a typed value below base or above the
   ceiling is left alone and flagged. Mirrors the skill pattern, not the on-open clamp. */
const fs=require("fs");
const p=process.argv[2]||"ghost_of_arcadia.html";
const raw=fs.readFileSync(p,"utf8");
const css=fs.readFileSync(process.argv[3]||p.replace(/\.html$/,".css"),"utf8");
const js=raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const STATS=["str","dex","pow","con","app","edu","siz","int"];
const fails=[],bad=m=>fails.push(m);

let STORE={},WRITES={};const H={};
Object.assign(globalThis,{on:(e,f)=>String(e).split(/\s+/).forEach(k=>(H[k]=H[k]||[]).push(f)),
 getAttrs:(ks,cb)=>{const o={};ks.forEach(k=>o[k]=STORE[k]!==undefined?STORE[k]:"");cb(o);},
 setAttrs:(o,a,b)=>{Object.assign(STORE,o);Object.assign(WRITES,o);const d=typeof a==="function"?a:b;if(d)d();},
 getSectionIDs:(s,cb)=>cb([]),getTranslationByKey:k=>k,generateRowID:()=>"-n",removeRepeatingRow:()=>{}});
let mod; try{ mod=new Function(js+"\nregisterStatHandler();\nreturn {ancestryDataMap,refreshStatLimits,applyRacialBaseStats};")(); }
catch(e){ console.log("FAIL — worker threw:\n  "+e.message); process.exit(1); }

const ev=Object.keys(H).find(k=>k==="change:con");
if(!ev) bad("registerStatHandler is not watching change:con");
if(!H["change:showracials"]) bad("registerStatHandler is not watching change:showracials — it cannot resolve the base");

function fire(race,over){
  STORE={showracials:race};
  STATS.forEach(s=>STORE[s]=String((mod.ancestryDataMap[race].stats[s]||{}).base??40));
  Object.assign(STORE,over); WRITES={};
  (H["change:con"]||[]).forEach(f=>f({sourceAttribute:"con"}));
  return WRITES;
}
/* 1. emptied stat restores to base */
for(const race of ["lyranni","khadra","veyra"]){
  for(const s of ["con","siz","edu"]){
    const base=mod.ancestryDataMap[race].stats[s].base;
    const w=fire(race,{[s]:""});
    if(String(w[s])!==String(base)) bad(`${race}/${s}: emptied field restored to ${w[s]}, expected base ${base}`);
    if(w[`${s}_below_min_css`]!=="0") bad(`${race}/${s}: restored field should not be flagged`);
  }
}
/* 2. below-base value is NOT clamped, but IS flagged */
{
  const base=mod.ancestryDataMap.khadra.stats.siz.base;      // 45
  const w=fire("khadra",{siz:String(base-10)});
  if(w.siz!==undefined) bad(`below-base SIZ was overwritten to ${w.siz} — should be left alone and flagged`);
  if(w.siz_below_min_css!=="1") bad("below-base SIZ was not flagged");
}
/* 3. at or above base clears the flag */
{
  const base=mod.ancestryDataMap.khadra.stats.siz.base;
  let w=fire("khadra",{siz:String(base)});
  if(w.siz_below_min_css!=="0") bad("SIZ exactly at base must not be flagged");
  w=fire("khadra",{siz:String(base+20)});
  if(w.siz_below_min_css!=="0") bad("SIZ above base must not be flagged");
}
/* 3b. ceilings: 80 until the creation lock, 90 after it, the same for every ancestry, flagged and never clamped */
for(const [lock,cap] of [["",80],["0",80],["1",90]]){
  for(const race of ["alteri","veyra","lyranni"]){
    for(const s of STATS){
      const over=fire(race,{[s]:String(cap+1),char_creation_lock:lock});
      if(over[s]!==undefined) bad(`${race}/${s}: over-limit value overwritten to ${over[s]}`);
      if(over[`${s}_over_max_css`]!=="1") bad(`${race}/${s}: ${cap+1} not flagged with lock="${lock}"`);
      if(over[`${s}_below_min_css`]!=="0") bad(`${race}/${s}: over-limit value also reads as below minimum`);
      const at=fire(race,{[s]:String(cap),char_creation_lock:lock});
      if(at[`${s}_over_max_css`]!=="0") bad(`${race}/${s}: ${cap} flagged with lock="${lock}"`);
    }
  }
}
/* 3c. the ceiling is on the natural score: cyberware STR does not count against it, and only STR has a bonus */
{
  if(fire("human",{str:"90",ct_str_bonus_total:"10"}).str_over_max_css!=="0") bad("augmented STR 90 (natural 80) was flagged at creation");
  if(fire("human",{str:"91",ct_str_bonus_total:"10"}).str_over_max_css!=="1") bad("augmented STR 91 (natural 81) was not flagged at creation");
  if(fire("human",{dex:"81",ct_str_bonus_total:"10"}).dex_over_max_css!=="1") bad("the STR bonus was applied to DEX");
}
/* 3d. an emptied field clears both flags */
{
  const w=fire("lyranni",{str:""});
  if(w.str_over_max_css!=="0") bad("restored field must clear the over-max flag");
}
/* 3e. the ceiling needs no ancestry */
{
  STORE={con:"81"}; WRITES={}; (H["change:con"]||[]).forEach(f=>f({sourceAttribute:"con"}));
  if(WRITES.con_over_max_css!=="1") bad("no ancestry: CON 81 not flagged");
  if(WRITES.con_below_min_css!=="0") bad("no ancestry: there is no floor to flag against");
}
/* 3f. on open: stale flags are rewritten, no score is written, and afterAllSets calls it */
{
  STORE={showracials:"alteri",str:"78",pow:"85",str_over_max_css:"1",pow_over_max_css:"0",con:""}; WRITES={};
  mod.refreshStatLimits();
  if(WRITES.str_over_max_css!=="0"||WRITES.pow_over_max_css!=="1") bad("on-open refresh did not correct stale flags");
  const scores=Object.keys(WRITES).filter(k=>STATS.includes(k));
  if(scores.length) bad("on-open refresh wrote scores: "+scores.join(","));
  const code=js.replace(/\/\*[\s\S]*?\*\//g,"").replace(/^\s*\/\/.*$/gm,"");
  if(!/const afterAllSets[\s\S]{0,4000}?\brefreshStatLimits\(\);/.test(code)) bad("afterAllSets does not call refreshStatLimits");
}

/* 3g. sheet open and ancestry change run applyRacialBaseStats: it fills empty scores only (ruled 2026-12-15) */
for(const race of ["lyranni","khadra","veyra"]){
  for(const s of STATS){
    const base=mod.ancestryDataMap[race].stats[s].base;
    for(const typed of ["0",String(base-10),String(base),"95"]){
      STORE={}; STATS.forEach(k=>STORE[k]="50"); STORE[s]=typed; WRITES={};
      mod.applyRacialBaseStats(race);
      if(Object.keys(WRITES).length) bad(`${race}/${s}: typed ${typed} was rewritten on open: ${JSON.stringify(WRITES)}`);
    }
    STORE={}; STATS.forEach(k=>STORE[k]="50"); STORE[s]=""; WRITES={};
    mod.applyRacialBaseStats(race);
    if(JSON.stringify(WRITES)!==JSON.stringify({[s]:base})) bad(`${race}/${s}: empty score on open wrote ${JSON.stringify(WRITES)}, expected only base ${base}`);
  }
}

/* 4. all eight stats participate */
{
  const w=fire("human",{});
  for(const s of STATS){ if(w[`${s}_below_min_css`]===undefined) bad(`${s} has no below_min flag written`);
                         if(w[`${s}_over_max_css`]===undefined) bad(`${s} has no over_max flag written`); }
}
/* 5. markup + CSS, per stat */
for(const s of STATS){
  if((raw.match(new RegExp(`name="attr_${s}_below_min_css"`,"g"))||[]).length!==1)
    bad(`attr_${s}_below_min_css must have exactly one element`);
  /* Controller must be a DIRECT sibling of the input it colours, mirroring
     attr_bloodied_css ~ .sheet-hp-input. Reaching through the wrapper with
     `~ .sheet-x-wrapper input` did not render in Roll20. */
    /* The below-minimum rule must OUTRANK the per-stat edit-mode rules. Each of the
     eight attributes has its own edit-mode rule at (0,8,1) setting background-color
     in both edit modes, so any rule below that specificity silently loses no matter
     where it sits. Assert the relationship, not just that a rule exists. */
  const esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const spec=sel=>{const t=sel.replace(/\[[^\]]*\]/g,"\u0000");
    return [ (t.match(/\.[\w-]+/g)||[]).length + (t.match(/\u0000/g)||[]).length,
             (t.match(/(?:^|[\s>+~])(input|div|button|span)\b/g)||[]).length ];};
  for(const kind of ["below_min","over_max"]){
  if((raw.match(new RegExp(`name="attr_${s}_${kind}_css"`,"g"))||[]).length!==1)
    bad(`attr_${s}_${kind}_css must have exactly one element`);
  const ours=(css.match(new RegExp(`[^,{}]*attr_${s}_${kind}_css[^,{}]*`,"g"))||[]);
  if(!ours.length){ bad(`no CSS rule colouring ${s} when ${kind}`); continue; }
  /* Exclude our own selectors: they now end in the same
     input.sheet-edit-toggle-field[name="attr_x"] the edit-mode rules use, so an
     unfiltered match compares the rule against itself and always ties. */
  const theirs=(css.match(new RegExp(`[^,{}]*sheet-edit-toggle-field\\[name="attr_${s}"\\]`,"g"))||[])
                 .filter(x=>!x.includes("below_min_css")&&!x.includes("over_max_css"));
  if(theirs.length){
    const o=spec(ours[0]), t=theirs.map(spec).sort((a,b)=>b[0]-a[0]||b[1]-a[1])[0];
    if(!(o[0]>t[0]||(o[0]===t[0]&&o[1]>t[1])))
      bad(`${s}: ${kind} rule (0,${o[0]},${o[1]}) does not outrank the edit-mode rule (0,${t[0]},${t[1]})`);
  }
  }
}
if(!/--cs_state_bloodied_bg/.test(css)) bad("bloodied colour variables missing");
/* 6. unknown race must not throw or write junk */
try{ const w=fire("human",{}); STORE.showracials="unknown"; WRITES={};
  (H["change:con"]||[]).forEach(f=>f({sourceAttribute:"con"}));
}catch(e){ bad("threw on an unknown race: "+e.message); }

/* 7. steps of 5: a score the player types is rounded to the nearest 5; worker writes are left alone; cyberware STR stays on top */
function type(stat,value,over,sourceType){
  STORE={showracials:"human"};
  STATS.forEach(s=>STORE[s]="50");
  Object.assign(STORE,over||{},{[stat]:value}); WRITES={};
  (H[`change:${stat}`]||[]).forEach(f=>f({sourceAttribute:stat,sourceType:sourceType||"player"}));
  return STORE;
}
for(const s of STATS){
  for(const [typed,want] of [["61","60"],["62","60"],["63","65"],["64","65"],["65","65"]]){
    const got=String(type(s,typed)[s]);
    if(got!==want) bad(`${s}: typed ${typed} became ${got}, expected ${want}`);
  }
  if(String(type(s,"63",{},"sheetworker")[s])!=="63") bad(`${s}: a worker-written 63 must not be rounded`);
}
/* Every stat's own change handler writes the corrected score (and its natural score) before the derived values are computed from it */
for(const [s,key,want] of [["con","pulphp_max",22],["siz","pulphp_max",22],["pow","vitality_max",60]]){
  type(s,"62");
  if(WRITES[key]!==undefined && WRITES[key]!==want) bad(`${s}: ${key} was computed from the uncorrected score (${WRITES[key]}, expected ${want})`);
  if(String(STORE[s])!=="60"||String(STORE[s+"_base"])!=="60") bad(`${s}: typed 62 left total ${STORE[s]} and natural ${STORE[s+"_base"]}, expected 60 / 60`);
}
{
  let r=type("str","70",{ct_str_bonus_total:"7"});
  if(String(r.str)!=="72"||String(r.str_base)!=="65") bad(`STR 70 with +7 cyberware: got str ${r.str} base ${r.str_base}, expected 72 / 65`);
  r=type("str","67",{ct_str_bonus_total:"7"});
  if(String(r.str)!=="67"||String(r.str_base)!=="60") bad(`STR 67 with +7 cyberware is natural 60 and must stay: got str ${r.str} base ${r.str_base}`);
  r=type("str","63");
  if(String(r.str)!=="65"||String(r.str_base)!=="65") bad(`STR 63: got str ${r.str} base ${r.str_base}, expected 65 / 65`);
}

if(fails.length){console.log(`FAIL — ${fails.length}:`);fails.forEach(f=>console.log("   "+f));process.exit(1);}
console.log(`stats: ${STATS.length}   restore-on-empty, floors, steps of 5, 80/90 ceilings, on-open refresh, markup and CSS all verified`);
console.log("\nPASS — attribute limits follow the skill pattern and flag in the display.");
