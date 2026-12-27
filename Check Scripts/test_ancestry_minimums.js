#!/usr/bin/env node
/* SIZ/INT/EDU ancestry minimums must match the Core Rules, and stats[x].base
   must remain the value applyRacialBaseStats fills an empty score with. */
const fs=require("fs");
const p=process.argv[2]||"ghost_of_arcadia.html";
const js=fs.readFileSync(p,"utf8").match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
Object.assign(globalThis,{on:()=>{},getAttrs:(k,c)=>c({}),setAttrs:()=>{},getSectionIDs:(s,c)=>c([]),
 generateRowID:()=>"-n",removeRepeatingRow:()=>{},getTranslationByKey:k=>k});
let mod; try{ mod=new Function(js+"\nreturn {ancestryDataMap,attributeCeilings};")(); }
catch(e){ console.log("FAIL — worker threw:\n  "+e.message); process.exit(1); }
const fails=[];
/* Core Rules Step 2 / Step 6: SIZ 35 default, Veyra 25, Khadra 45. */
const SIZ={alteri:35,draevi:35,feran:35,human:35,khadra:45,kitsu:35,lyranni:35,veyra:25};
const A=mod.ancestryDataMap;
const names=Object.keys(A);
if(names.length!==8) fails.push(`expected 8 ancestries, found ${names.length}`);
for(const [n,want] of Object.entries(SIZ)){
  const got=A[n]&&A[n].stats&&A[n].stats.siz&&A[n].stats.siz.base;
  if(got!==want) fails.push(`${n}: siz.base is ${got}, Core Rules minimum is ${want}`);
}
/* base is the floor an empty score is filled with; a stored score is never raised to it (ruled 2026-12-15). */
if (!/racialBase !== undefined && isNaN\(parseInt\(values\[stat\], 10\)\)/.test(js))
  fails.push("applyRacialBaseStats no longer fills an empty score from stats[x].base — `base` may have stopped meaning `minimum`");
/* Core Rules Step 6 also states hard minimums of EDU 40 and INT 40. */
for(const n of names){
  const i=A[n].stats&&A[n].stats.int&&A[n].stats.int.base;
  if(i!==40) fails.push(`${n}: int.base is ${i}, Core Rules minimum is 40`);
  const e=A[n].stats&&A[n].stats.edu&&A[n].stats.edu.base;
  if(e!==40) fails.push(`${n}: edu.base is ${e}, Core Rules minimum is 40`);
}
/* Ruled 2026-12-13: one ceiling for every ancestry, 80 at creation and 90 by advancement. No per-ancestry maxima. */
const C=mod.attributeCeilings||{};
if(C.creation!==80||C.advancement!==90) fails.push(`attributeCeilings is ${JSON.stringify(C)}, ruled 80 at creation and 90 by advancement`);
for(const n of names){
  for(const [st,v] of Object.entries(A[n].stats||{})) if("max" in v) fails.push(`${n}.${st}: per-ancestry max is back`);
  const src=A[n].source||{};
  /* 3.261226: the paths list (Todo 101, 2026-12-26) is the last nested edit; the stats and talents are the 2026-12-13 chapter's */
  if(src.version!=="3.261226"||src.date!=="2026-12-26") fails.push(`${n}: source stamp is ${src.version} ${src.date}, expected 3.261226 2026-12-26`);
}
if(fails.length){console.log(`FAIL — ${fails.length}:`);fails.forEach(f=>console.log("   "+f));process.exit(1);}
console.log(`ancestries: ${names.length}   SIZ/EDU/INT minimums verified against the Core Rules; ceilings 80/90`);
console.log("\nPASS — ancestry attribute minimums match the document.");
