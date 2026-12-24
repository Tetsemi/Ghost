#!/usr/bin/env node
/* Core Rules Step 9: two Perks/Flaws combined; Flaws grant max +10 XP; a Flaw
   taken after character creation grants no XP and removing one never refunds. */
const fs=require("fs");
const p=process.argv[2]||"ghost_of_arcadia.html";
const raw=fs.readFileSync(p,"utf8");
const css=fs.readFileSync(process.argv[3]||p.replace(/\.html$/,".css"),"utf8");
const js=raw.match(/<script type="text\/worker">([\s\S]*?)<\/script>/)[1];
const fails=[],bad=m=>fails.push(m);
let STORE={},WRITES={};const H={};
Object.assign(globalThis,{on:(e,f)=>String(e).split(/\s+/).forEach(k=>(H[k]=H[k]||[]).push(f)),
 getAttrs:(ks,cb)=>{const o={};ks.forEach(k=>o[k]=STORE[k]!==undefined?STORE[k]:"");cb(o);},
 setAttrs:(o,a,b)=>{Object.assign(STORE,o);Object.assign(WRITES,o);const d=typeof a==="function"?a:b;if(d)d();},
 getSectionIDs:(s,cb)=>cb([]),getTranslationByKey:k=>k,generateRowID:()=>"-n",removeRepeatingRow:()=>{}});
let mod; try{ mod=new Function(js+"\nregisterPerkSummaryWatcher();registerFlawSummaryWatcher();\nreturn {flawDataMap,perkDataMap,recalcFlawSummary};")(); }
catch(e){ console.log("FAIL — worker threw:\n  "+e.message); process.exit(1); }
const F=mod.flawDataMap,P=mod.perkDataMap;
const five=Object.keys(F).filter(k=>F[k].cost===5), ten=Object.keys(F).filter(k=>F[k].cost===10);
const flawEv=Object.keys(H).find(k=>/^change:flaw_/.test(k));
if(!flawEv) bad("no flaw watcher registered");
const fire=(ev,store)=>{STORE={awakened:"1",...store};WRITES={};(H[ev]||[]).forEach(f=>f({}));return WRITES;};

/* Sections 1 to 5 test the caps, so they run as an Awakened character; section 7 covers the Awakened-only rule. */
const fireAs=(awakened,ev,store)=>{STORE={awakened,...store};WRITES={};(H[ev]||[]).forEach(f=>f({}));return WRITES;};
/* 1. flaw XP caps at 10 */
{
  let w=fire(flawEv,{[`flaw_${ten[0]}`]:"1"});
  if(w.xpledger_flaws_gain!=="10") bad(`one 10-XP flaw should give 10, got ${w.xpledger_flaws_gain}`);
  if(w[`flaw_${five[0]}_lockflag`]!=="1") bad("with 10 XP taken, a 5-XP flaw must lock out (would exceed +10)");
  w=fire(flawEv,{[`flaw_${five[0]}`]:"1"});
  if(w.xpledger_flaws_gain!=="5") bad(`one 5-XP flaw should give 5, got ${w.xpledger_flaws_gain}`);
  if(five.length>1 && w[`flaw_${five[1]}_lockflag`]!=="0") bad("a second 5-XP flaw should still be available (5+5=10)");
  if(w[`flaw_${ten[0]}_lockflag`]!=="1") bad("with 5 XP taken, a 10-XP flaw must lock out (would be 15)");
}
/* 2. a chosen flaw is never locked, or it could not be un-chosen */
{
  const w=fire(flawEv,{[`flaw_${ten[0]}`]:"1"});
  if(w[`flaw_${ten[0]}_lockflag`]!=="0") bad("a selected flaw must never be locked");
}
/* 3. two selections combined, counting perks */
{
  const w=fire(flawEv,{[`flaw_${five[0]}`]:"1",perk_selected_count:"1"});
  if(w.flaw_slots_full!=="1") bad("1 perk + 1 flaw should fill the two-selection limit");
  if(five.length>1 && w[`flaw_${five[1]}_lockflag`]!=="1") bad("with 2 selections taken, further flaws must lock");
}
/* 4. XP freezes at the character creation lock */
{
  let w=fire(flawEv,{[`flaw_${ten[0]}`]:"1",char_creation_lock:"1",xpledger_flaws_gain:"10"});
  if(w.xpledger_flaws_gain!==undefined) bad("flaw XP must not be rewritten once creation is locked");
  w=fire(flawEv,{char_creation_lock:"1",xpledger_flaws_gain:"10"});
  if(w.xpledger_flaws_gain!==undefined) bad("removing a flaw after the lock must not refund XP");
  w=fire(flawEv,{[`flaw_${ten[0]}`]:"1",char_creation_lock:"0"});
  if(w.xpledger_flaws_gain!=="10") bad("before the lock the total must track selections live");
}
/* 4b. after the creation lock, NEITHER cap gates a new flaw */
{
  /* one 5-XP flaw already taken in play, creation locked: everything stays open */
  let w=fire(flawEv,{[`flaw_${five[0]}`]:"1",char_creation_lock:"1",xpledger_flaws_gain:"10"});
  for(const k of Object.keys(F))
    if(w[`flaw_${k}_lockflag`]!=="0")
      { bad(`after the creation lock, flaw ${k} must not be locked (caps are creation-only)`); break; }
  /* two selections already made and locked: still open */
  w=fire(flawEv,{[`flaw_${five[0]}`]:"1",perk_selected_count:"1",char_creation_lock:"1"});
  if(w.flaw_slots_full!=="0") bad("the two-selection limit must not apply after the creation lock");
  if(w[`flaw_${ten[0]}_lockflag`]!=="0") bad("a 10-XP flaw must be selectable in play regardless of prior XP");
  /* and the caps DO still apply before the lock */
  w=fire(flawEv,{[`flaw_${five[0]}`]:"1",char_creation_lock:"0"});
  if(w[`flaw_${ten[0]}_lockflag`]!=="1") bad("before the lock, a 10-XP flaw must still lock out at 5 XP taken");
}
/* 4c. the lock itself must retrigger the watcher */
if(!/change:char_creation_lock/.test(js)) bad("watchers do not fire on char_creation_lock — flags would stay stale");

/* 5. the perk watcher publishes its count and honours the combined limit */
{
  const perkEv=Object.keys(H).find(k=>/^change:perk_/.test(k));
  if(!perkEv) bad("no perk watcher registered");
  else{
    const pk=Object.keys(P);
    let w=fire(perkEv,{[`perk_${pk[0]}`]:"1"});
    if(w.perk_selected_count!=="1") bad(`perk_selected_count should be 1, got ${w.perk_selected_count}`);
    w=fire(perkEv,{[`perk_${pk[0]}`]:"1",flaw_selected_count:"1"});
    if(w.perk_slots_full!=="1") bad("1 perk + 1 flaw should fill the two-selection limit on the perk side");
    if(w[`perk_${pk[1]}_lockflag`]!=="1") bad("with 2 selections taken, further perks must lock");
  }
}
/* 5b. the flags must self-heal on sheet open, not only on a click */
{
  if(!/afterAllSets[\s\S]{0,6000}?recalcFlawSummary\s*\(\s*\)\s*;/.test(js))
    bad("recalcFlawSummary is not called from afterAllSets — stored flags never self-heal");
  if(!/afterAllSets[\s\S]{0,6000}?recalcPerkSummary\s*\(\s*\)\s*;/.test(js))
    bad("recalcPerkSummary is not called from afterAllSets — stored flags never self-heal");
  /* and the named form must still be wired to the events */
  if(!/on\(flawEvents,\s*recalcFlawSummary\)/.test(js)) bad("flaw watcher no longer registered");
  if(!/on\(perkEvents,\s*recalcPerkSummary\)/.test(js)) bad("perk watcher no longer registered");
  /* The bodies live inside the registrars, so the bindings must be declared at
     module level or afterAllSets throws ReferenceError on every sheet open —
     which node --check cannot see, because it parses without evaluating. */
  for(const fn of ["recalcPerkSummary","recalcFlawSummary"]){
    if(!new RegExp(`^let ${fn}`,"m").test(js))
      bad(`${fn} is not declared at module level — afterAllSets cannot reach it`);
    if(new RegExp(`  const ${fn} =`).test(js))
      bad(`${fn} is re-declared inside its registrar, shadowing the module binding`);
  }
  /* prove it by executing: a stale flag must clear on an on-open recompute */
  {
    const t=Object.keys(F).filter(k=>F[k].cost===10);
    STORE={awakened:"1",char_creation_lock:"1",[`flaw_${t[0]}`]:"1",[`flaw_${t[1]}_lockflag`]:"1",xpledger_flaws_gain:"10"};
    WRITES={};
    try{ mod.recalcFlawSummary(); }catch(e){ bad("recalcFlawSummary threw when called directly: "+e.message); }
    if(STORE[`flaw_${t[1]}_lockflag`]!=="0") bad("a stale lockflag did not heal on an on-open recompute");
    if(STORE.xpledger_flaws_gain!=="10") bad("the on-open recompute must not rewrite frozen flaw XP");
  }
}

/* 6. markup + CSS the locks depend on */
{
  const fl=(raw.match(/name="attr_flaw_\w+_lockflag"/g)||[]).length;
  const pl=(raw.match(/name="attr_perk_\w+_lockflag"/g)||[]).length;
  if(fl!==Object.keys(F).length) bad(`flaw lockflag elements ${fl} != ${Object.keys(F).length} flaws`);
  if(pl!==Object.keys(P).length) bad(`perk lockflag elements ${pl} != ${Object.keys(P).length} perks`);
  if(!/\[name\$="_lockflag"\]\[value="1"\][^{]*sheet-talent-checkbox/.test(css))
    bad("the generic lockflag CSS rule is missing — locks would not render");
  /* Neither tab is hidden by the creation lock (ruled 2026-12-19): Flaws are acquirable in play, and a held Perk must stay removable. */
  const hidesTab=/char-creation-lock-controller\[name="attr_char_creation_lock"\]\[value="1"\]:checked\s*~\s*\.sheet-tab-buttons\s+button\[name="act_(perks|flaws)"\]/.test(css);
  if(hidesTab) bad("the creation lock still hides the Perks or Flaws tab — a held Perk must stay removable and Flaws are acquirable in play");
}
/* 8. after the lock (ruled 2026-12-19): a held Perk stays removable, no other Perk can be bought, and removing one refunds nothing */
{
  const perkEv=Object.keys(H).find(k=>/^change:perk_/.test(k));
  const pk=Object.keys(P);
  const cheap=pk.find(k=>(Number(P[k].cost)||0)>0);
  let w=fire(perkEv,{char_creation_lock:"1",[`perk_${cheap}`]:"1",xpledger_perks_cost:String(P[cheap].cost)});
  if(w[`perk_${cheap}_lockflag`]!=="0") bad("after the lock a held Perk must stay removable (lockflag 0)");
  const other=pk.find(k=>k!==cheap);
  if(w[`perk_${other}_lockflag`]!=="1") bad("after the lock a Perk that is not held must be locked: Perks cannot be bought after creation");
  if("xpledger_perks_cost" in w) bad("after the lock the Perk XP cost must not be rewritten, so removing a Perk refunds nothing");
  w=fire(perkEv,{char_creation_lock:"1",xpledger_perks_cost:String(P[cheap].cost)});
  if("xpledger_perks_cost" in w || STORE.xpledger_perks_cost!==String(P[cheap].cost)) bad("removing the only Perk after the lock must leave the frozen XP cost unchanged");
  w=fire(perkEv,{[`perk_${cheap}`]:"1"});
  if(w.xpledger_perks_cost!==String(P[cheap].cost)) bad("before the lock the Perk XP cost must still track the selection");
  w=fire(perkEv,{});
  if(w.xpledger_perks_cost!=="0") bad("before the lock, removing a Perk must still lower the cost");
}
/* 7. Awakened-only flaws */
{
  const k="soul_flare", a=`flaw_${k}`, L=`${a}_lockflag`;
  if(!F[k].requires_awakened) bad("soul_flare is not marked requires_awakened");
  if(!(H["change:awakened"]||[]).includes(mod.recalcFlawSummary)) bad("the flaw recalc does not fire on change:awakened");
  let w=fireAs("0",flawEv,{});
  if(w[L]!=="1") bad("Soul Flare must be locked for a Mundane character");
  w=fireAs("1",flawEv,{});
  if(w[L]!=="0") bad("Soul Flare must be open for an Awakened character");
  w=fireAs("1",flawEv,{[a]:"1"});
  if(w[a]!==undefined||w.xpledger_flaws_gain!=="10") bad("an Awakened character must keep Soul Flare and its 10 XP");
  w=fireAs("0",flawEv,{[a]:"1"});
  if(w[a]!=="0") bad("switching to Mundane during creation must clear Soul Flare");
  if(w.xpledger_flaws_gain!=="0"||w.flaw_selected_count!=="0"||w[`show_${a}`]!=="0") bad("a cleared Soul Flare must give up its XP, its slot and its Tracker box");
  w=fireAs("0",flawEv,{char_creation_lock:"1"});
  if(w[L]!=="1") bad("Soul Flare must stay locked for a Mundane character after the creation lock");
  w=fireAs("0",flawEv,{[a]:"1",char_creation_lock:"1"});
  if(w[a]!==undefined||w[L]!=="0") bad("a Soul Flare held after the creation lock must not be removed or locked in");
}
if(fails.length){console.log(`FAIL — ${fails.length}:`);fails.forEach(f=>console.log("   "+f));process.exit(1);}
console.log(`flaws: ${Object.keys(F).length}   perks: ${Object.keys(P).length}   5XP: ${five.length}   10XP: ${ten.length}`);
console.log("\nPASS — selection limit, flaw XP cap and creation-lock freeze all hold.");
