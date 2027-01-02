#!/usr/bin/env node
/* measure_card_columns.js — where do the label and value columns of each chat card land?
 *
 * Renders every live roll template from ghost_of_arcadia.html in headless Chrome with realistic rolls (its Handlebars blocks and the rollTotal(), rollBetween(),
 * rollGreater() and rollLess() helpers are evaluated, so the page shows the one card a roll would produce, not every branch at once) inside a box of the chat width,
 * and prints for each card the table width, the left edge and width of the value column, and the width of the Result cell. With MAXSPREAD set it exits 1 when the
 * value column's left edge differs between cards by more than that many pixels (Todo 36).
 *
 * Usage: node measure_card_columns.js ghost_of_arcadia.html [ghost_of_arcadia.css]   (translation.json is read from the html's folder)
 *        WIDTH=290 sets the box width in pixels (default 290, the width of a card in a default Roll20 chat).
 *        SHOT=out.png writes a picture of every scenario stacked on a dark background.
 *        EXTRA_CSS=file.css appends a candidate stylesheet to the sheet's CSS.
 *        MAXSPREAD=2 fails when the left edge of the value column varies by more than 2px across the scenarios.
 *        Text takes Roll20's chat size and font from roll20_base.js (13.65px in a roll message; Todo 118).
 *        NODE_PATH must resolve puppeteer. Not in the gate: needs Google Chrome.
 */
const fs=require("fs"),puppeteer=require("puppeteer");
const {CHAT_BASE_CSS}=require("./roll20_base.js"); // Roll20's chat text size and font, measured in the sandbox (Todo 118)
const htmlP=process.argv[2],cssP=process.argv[3]||htmlP.replace(/ghost_of_arcadia\.html$/,"ghost_of_arcadia.css");
const WIDTH=+(process.env.WIDTH||290);
const html=fs.readFileSync(htmlP,"utf8").replace(/\r/g,"");
const css=fs.readFileSync(cssP,"utf8").replace(/\r/g,"")+(process.env.EXTRA_CSS?"\n"+fs.readFileSync(process.env.EXTRA_CSS,"utf8"):"");
const TR=JSON.parse(fs.readFileSync(htmlP.replace(/[^\/]*$/,"translation.json"),"utf8"));
const tpl={};for(const m of html.matchAll(/<rolltemplate class="sheet-rolltemplate-([\w-]+)">([\s\S]*?)<\/rolltemplate>/g))tpl[m[1]]=m[2].replace(/<!--[\s\S]*?-->/g,"");

/* ---- a small evaluator for the Roll20 template syntax this sheet uses ---- */
const HELP={
	"rollTotal()":(a,b)=>a===b,
	"rollBetween()":(a,lo,hi)=>a>=lo&&a<=hi,
	"rollGreater()":(a,b)=>a>b,
	"rollLess()":(a,b)=>a<b
};
const num=(s,v)=>/^-?\d+(\.\d+)?$/.test(s)?+s:(typeof v[s]==="number"?v[s]:(v[s]==null?NaN:+v[s]));
const cond=(core,v)=>{
	const p=core.split(/\s+/);
	if(HELP[p[0]])return HELP[p[0]](...p.slice(1).map(x=>num(x,v)));
	return v[core]!==undefined&&v[core]!=="";
};
const parse=(src)=>{
	const re=/\{\{([#^\/])([^}]*)\}\}/g;const root={kids:[]};const stack=[root];let last=0,m;
	while((m=re.exec(src))){
		if(m.index>last)stack[stack.length-1].kids.push(src.slice(last,m.index));
		last=re.lastIndex;const kind=m[1],c=m[2].trim(),core=c.replace(/^\^/,"");
		if(kind==="/"){stack.pop();}
		else{const n={inv:kind==="^"||c.startsWith("^"),core,kids:[]};stack[stack.length-1].kids.push(n);stack.push(n);}
	}
	root.kids.push(src.slice(last));return root;
};
const show=(n,v)=>n.kids.map(k=>typeof k==="string"?k:(cond(k.core,v)!==k.inv?show(k,v):"")).join("");
const fill=(s,v)=>s.replace(/\{\{(?:computed::)?([\w]+)\}\}/g,(m,k)=>{
	const x=v[k];if(x===undefined)return"";
	return typeof x==="number"?`<span class="inlinerollresult">${x}</span>`:String(x);
});
const R20=`.inlinerollresult{background-color:#FEF68E;border:1px solid #F1E24D;padding:0 3px;cursor:help}.inlinerollresult.fullcrit{border:2px solid #3FB315}.inlinerollresult.fullfail{border:2px solid #B31515}.inlinerollresult.importantroll{border:2px solid #4A57ED}`;
const BTN=`<a href="~x">Bonus/Penalty</a>`;
const card=(name,v)=>{
	const body=fill(show(parse(tpl[name].replace(/class="([^"]+)"/g,(m,c)=>'class="'+c.split(/\s+/).map(x=>"sheet-"+x).join(" ")+'"')),v),v).replace(/class="sheet-inlinerollresult"/g,'class="inlinerollresult"');
	return `<div class="message" style="width:${WIDTH}px"><div class="sheet-rolltemplate-${name}">${body}</div></div>`;
};

/* ---- scenarios: the cards of the 2026-12-19 chat screenshot, plus the rest of the live set ---- */
const S=(label,name,v)=>({label,name,v:Object.assign({modifier:0,strain:0},v)});
const SCEN=[
	S("skill check (fail)","coc-1",{name:"Spirit Lore Roll",success:51,hard:25,extreme:10,roll1:84,bonusbtn:BTN}),
	S("skill check (success)","coc-1",{name:"Fred vs.",success:75,hard:37,extreme:15,roll1:12,bonusbtn:BTN}),
	S("vehicle ram","coc-vehicleattack",{name:"Cargo Van - Ram",success:20,hard:10,extreme:4,rating:20,roll1:44,ram:1,ramequalself:11,ramequaltarget:9,ramequalocc:5,ramlargerself:4,ramlargertarget:27,ramlargerocc:2,ramsmallerself:18,ramsmallertarget:3,ramsmallerocc:9,ramnote:"DR applies to each vehicle. Occupants take half the damage rolled against the rammer, before its DR; their Physical Soak applies."}),
	S("vehicle ram damaged","coc-vehicleattack",{name:"Cargo Van - Ram",success:20,hard:10,extreme:4,rating:20,roll1:44,ram:1,ramcond:"Heavily Damaged: 1 Penalty Die",ramunmaint:"1 Penalty Die on the first Drive or Pilot roll each Scene",ramequalself:11,ramequaltarget:9,ramequalocc:5,ramlargerself:4,ramlargertarget:27,ramlargerocc:2,ramsmallerself:18,ramsmallertarget:3,ramsmallerocc:9,ramnote:"DR applies to each vehicle."}),
	S("vehicle system damage","coc-vehicleattack",{name:"Cargo Van - System Damage",sysdmg:1,sysroll:5,systier:"Power Leak",systext:"The vehicle loses 1d10 HP at the beginning of each later Round until repaired or Wrecked; the first loss comes next Round. Stopping the leak takes an Action and a successful Hard Mechanics roll."}),
	S("vehicle crash","coc-vehicleattack",{name:"Cargo Van - Crash",crash:1,crashroll:8,crashspeed:"Standard (+2)",crashtier:"Severe",crashvehicle:17,crashocc:11,crashceiling:"Down to 10 (25% of max) if above",crashfire:"Breaks out: 1d10 damage at the start of each Round until put out"}),
	S("attack, no impale","coc-attack-1-noimpale",{name:"Unarmed Combat Roll",success:25,hard:12,extreme:5,roll1:35,damage:7,bonusbtn:BTN}),
	S("attack, malf row","coc-attack-1-impale",{name:"Corvus 'Flatline'",success:60,hard:30,extreme:12,malf:"96-100",roll1:75,damage:7,bonusbtn:BTN}),
	S("attack, extreme + max dam","coc-attack-1-noimpale",{name:"Fred vs.",success:75,hard:37,extreme:15,roll1:12,damage:3,extremedamage:6,damage2:1,damage2label:"(Veil)",extremedamage2:0,bonusbtn:BTN}),
	S("attack, ammo + tranq rows","coc-attack-1-noimpale",{name:"Tranq Rifle",ammo:"Sleep Dart",success:95,hard:47,extreme:19,roll1:88,ammonote:"Target saves or is knocked out for 1d4 rounds",tranq:3,damage:2,bonusbtn:BTN}),
	S("Veilcore: note + damage against objects, critical","coc-attack-1-noimpale",{name:"Veilcore Breach Cannon",success:55,hard:27,extreme:11,malf:"00",roll1:8,damage:17,extremedamage:30,damage2:28,damage2label:TR["weapon_versus_stationary-u"],extremedamage2:50,weaponnote:TR["weapon_veilcore_card_note-u"],bonusbtn:BTN}),
	S("the same on the impale card","coc-attack-1-impale",{name:"Veilcore Breach Cannon",success:55,hard:27,extreme:11,malf:"00",roll1:8,damage:17,basedamage:17,extremedamage:30,damage2:28,damage2label:TR["weapon_versus_stationary-u"],extremedamage2:50,weaponnote:TR["weapon_tempest_card_note-u"],bonusbtn:BTN}),
	S("Hollow Point: effect + extra damage, critical","coc-attack-1-impale",{name:"Talon S13 Recon",ammo:TR["ammo_hollow_point-u"],ammonote:TR["ammo_hollow_point_effect-u"],success:55,hard:27,extreme:11,malf:"00",roll1:8,damage:7,basedamage:7,extremedamage:8,ammodamage:5,ammodamagelabel:TR["ammo_extra_low_soak-u"],bonusbtn:BTN}),
	S("Veil-Charged Rounds: the longest effect","coc-attack-1-impale",{name:"Talon S13 Recon",ammo:TR["ammo_veil_charged_rounds-u"],ammonote:TR["ammo_veil_charged_rounds_effect-u"],success:55,hard:27,extreme:11,malf:"00",roll1:44,damage:7,bonusbtn:BTN}),
	S("Breacher Slugs on the other card","coc-attack-1-noimpale",{name:"Ironbrand Riot-870",ammo:TR["ammo_breacher_slugs-u"],ammonote:TR["ammo_breacher_slugs_effect-u"],success:55,hard:27,extreme:11,malf:"00",roll1:44,damage:9,ammodamage:6,ammodamagelabel:TR["ammo_extra_object-u"],bonusbtn:BTN}),
	S("spell attack (strain rows)","coc-attack-1-noimpale",{name:"Mystic Disruption",success:75,hard:37,extreme:15,roll1:66,damage:3,damage2:3,damage2label:"(Veil)",strain:2,spellstrain_left:13,spellstrain_max:23,bonusbtn:BTN}),
	S("strain only","coc-dice-roll",{name:"Reactive Mend - Strain",diceroll:2,remaining_strain:17,remaining_strain_max:23}),
	S("strain + damage","coc-dice-roll",{name:"Smartshot - Strain",diceroll:2,damage:4,spellstrain_left:15,spellstrain_max:23}),
	S("uncontested + resisted by","coc-dice-roll",{name:"Spirit Trace - Strain",diceroll:2,resistedby:"POW if directly targeting an unwilling spirit / concealment as applicable",spellstrain_left:15,spellstrain_max:23}),
	S("targeted + resisted by","coc-attack-1-noimpale",{name:"Wardstrike",success:75,hard:37,extreme:15,roll1:40,damage:5,resistedby:"Normal defense",strain:2,spellstrain_left:13,spellstrain_max:23,bonusbtn:BTN}),
	S("targeted + note + resisted by","coc-attack-1-noimpale",{name:"Pressure Vault",success:0,hard:0,extreme:0,roll1:27,damage:0,strain:5,spellstrain_left:0,spellstrain_max:22,spellnotelabel:"Contested:",spellnote:"Contested if hostile.",resistedby:"STR (offensive use only)",bonusbtn:BTN}),
	S("minion defence","coc-miniondef",{name:"Minion",defence:30}),
	S("bonus/penalty dice","coc-bp-dice-roll",{name:"Bonus Die",diceroll:5}),
	S("body hit location","coc-body-hit-loc",{roll1:12}),
	S("skill check (critical, Fortune)","coc-1",{name:"Archery",success:45,hard:22,extreme:9,roll1:1,bonusbtn:BTN}),
	S("attack critical (Fortune)","coc-attack-1-noimpale",{name:"Unarmed Combat Roll",success:25,hard:12,extreme:5,roll1:1,damage:7,extremedamage:10,bonusbtn:BTN}),
	S("vehicle ram critical (Fortune)","coc-vehicleattack",{name:"Cargo Van - Ram",success:20,hard:10,extreme:4,rating:20,roll1:1,ram:1,ramequalself:11,ramequaltarget:9,ramequalocc:5}),
	S("session luck recovery","coc-dice-roll",{name:"Session Luck Recovery - Prism",diceroll:63,luckwas:40,luckgain:"+6",lucknow:46})
];

(async()=>{
	const br=await puppeteer.launch({executablePath:process.env.CHROME||"/usr/bin/google-chrome",args:["--no-sandbox"]});const p=await br.newPage();
	const rows=[];
	for(const s of SCEN){
		await p.setContent(`<!doctype html><style>${CHAT_BASE_CSS}body{margin:0}table{border-spacing:0}${R20}</style><style>${css}</style><body>${card(s.name,s.v)}</body>`);
		await p.evaluate((TR)=>{document.querySelectorAll("[data-i18n]").forEach(e=>{const v=TR[e.getAttribute("data-i18n")];if(v!==undefined)e.textContent=v;});},TR);
		const r=await p.evaluate(()=>{
			const t=document.querySelector("table");if(!t)return null;const tb=t.getBoundingClientRect();
			const two=[...t.querySelectorAll("tr")].filter(tr=>tr.children.length===2);
			const first=two[0];const lab=first&&first.children[0].getBoundingClientRect(),val=first&&first.children[1].getBoundingClientRect();
			const res=t.querySelector("tr.sheet-template_row_background td:nth-child(2)");const rr=res&&res.getBoundingClientRect();
			const lefts=two.map(tr=>Math.round(tr.children[1].getBoundingClientRect().left-tb.left));
			return{table:Math.round(tb.width),rows:two.length,valueLeft:lefts[0],valueLeftMin:Math.min(...lefts),valueLeftMax:Math.max(...lefts),valueW:val&&Math.round(val.width),resultW:rr?Math.round(rr.width):null,labelW:lab&&Math.round(lab.width),
				height:Math.round(tb.height),overflow:Math.round(Math.max(0,t.scrollWidth-t.clientWidth)),
				clipped:[...t.querySelectorAll("td")].filter(td=>td.scrollWidth>td.clientWidth+1).map(td=>td.textContent.trim().slice(0,14))};
		});
		rows.push({label:s.label,card:s.name,r});
	}
	const pad=(x,n)=>String(x==null?"-":x).padEnd(n);
	console.log(`box ${WIDTH}px`);
	console.log(pad("scenario",30)+pad("card",24)+pad("table",7)+pad("label",7)+pad("valueLeft",10)+pad("valueW",8)+pad("resultW",9)+pad("height",8)+"overflow");
	for(const {label,card,r} of rows){
		if(!r){console.log(pad(label,30)+pad(card,24)+"no table");continue;}
		console.log(pad(label,30)+pad(card,24)+pad(r.table,7)+pad(r.labelW,7)+pad(r.valueLeft,10)+pad(r.valueW,8)+pad(r.resultW,9)+pad(r.height,8)+r.overflow+(r.clipped.length?"  CLIPPED: "+r.clipped.join(" | "):"")+(r.valueLeftMin!==r.valueLeftMax?"  (rows differ: "+r.valueLeftMin+".."+r.valueLeftMax+")":""));
	}
	const lefts=rows.filter(x=>x.r&&x.r.rows>0&&x.card!=="coc-body-hit-loc").map(x=>x.r.valueLeft);
	const spread=Math.max(...lefts)-Math.min(...lefts);
	console.log("value column left edge spread across the cards:",spread,"px");
	if(process.env.SHOT){
		await p.setContent(`<!doctype html><style>${CHAT_BASE_CSS}body{margin:0;padding:6px;background:#2e2e2e;width:${WIDTH}px}table{border-spacing:0}.message{margin-bottom:8px}${R20}</style><style>${css}</style><body>${SCEN.map(s=>card(s.name,s.v)).join("")}</body>`);
		await p.evaluate((TR)=>{document.querySelectorAll("[data-i18n]").forEach(e=>{const v=TR[e.getAttribute("data-i18n")];if(v!==undefined)e.textContent=v;});},TR);
		await p.setViewport({width:WIDTH+12,height:900});await p.screenshot({path:process.env.SHOT,fullPage:true});
	}
	await br.close();
	const max=process.env.MAXSPREAD;if(max!=null&&spread>+max){console.log("FAIL: spread",spread,"> MAXSPREAD",max);process.exit(1);}
})();
