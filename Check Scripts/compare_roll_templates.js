#!/usr/bin/env node
/* compare_roll_templates.js — does a stylesheet change leave every chat card looking exactly the same?
 *
 * Renders every roll template in ghost_of_arcadia.html (all Handlebars branches shown, plus an extra block holding each inline roll result variant,
 * each result cell and the bonus/penalty links) in headless Chrome once with stylesheet A and once with stylesheet B, and compares the computed
 * color, background, border, font, text alignment, display and spacing of every element. Used to prove that moving colors into --rt_ variables changed no
 * pixel (Todo 28). Roll20's own inline roll CSS is added to both pages so those spans are styled as in chat. Not in the gate: needs puppeteer and Google Chrome.
 *
 * Usage: node compare_roll_templates.js ghost_of_arcadia.html before.css after.css   (translation.json is read from the html's folder)
 *        ONLY=coc-1,coc-dice-roll limits the run to those cards (used when other cards were removed from the stylesheet).
 *        Both pages take Roll20's chat size and font from roll20_base.js (Todo 118).
 *        NODE_PATH must resolve puppeteer. Exit 1 on any difference.
 */
const fs=require("fs"),puppeteer=require("puppeteer");
const {CHAT_BASE_CSS}=require("./roll20_base.js"); // Roll20's chat text size and font, so printed sizes match chat (Todo 118)
const [,, htmlP, cssA, cssB]=process.argv;
const html=fs.readFileSync(htmlP,"utf8").replace(/\r/g,"");
const TR=JSON.parse(fs.readFileSync(htmlP.replace(/[^\/]*$/,"translation.json"),"utf8"));
const all=[...html.matchAll(/<rolltemplate class="sheet-rolltemplate-([\w-]+)">([\s\S]*?)<\/rolltemplate>/g)];
const only=process.env.ONLY?process.env.ONLY.split(","):null;
const names0=[...new Set([...all.map(m=>m[1]), ...[...fs.readFileSync(cssA,"utf8").matchAll(/\.sheet-rolltemplate-([\w-]+)/g)].map(m=>m[1])])];
const names=only?names0.filter(n=>only.includes(n)):names0;
const render=(b)=>b.replace(/\{\{[#^\/][^}]*\}\}/g,"").replace(/\{\{[^}]*\}\}/g,"12").replace(/class="([^"]+)"/g,(m,c)=>'class="'+c.split(/\s+/).map(x=>"sheet-"+x).join(" ")+'"');
const extra=`<table><caption>x</caption><tr class="sheet-template_row_background"><td class="sheet-template_label">l</td><td class="sheet-template_value">`+
 ["","fullcrit","fullfail","importantroll","fullcrit importantroll"].map(c=>`<span class="inlinerollresult ${c}">12</span>`).join("")+`</td></tr>`+
 ["critical","extreme","hard","success","fail","fumble"].map(k=>`<tr><td class="sheet-template_value_${k}">${k}</td><td class="sheet-template_value">v</td></tr>`).join("")+
 `<tr><td class="sheet-template_bonus_button"><a href="~x">b</a><a href="!x">c</a></td></tr></table>`;
const R20=`.inlinerollresult{background-color:#FEF68E;border:1px solid #F1E24D;padding:0 3px;cursor:help}.inlinerollresult.fullcrit{border:2px solid #3FB315}.inlinerollresult.fullfail{border:2px solid #B31515}.inlinerollresult.importantroll{border:2px solid #4A57ED}`;
const props=["color","backgroundColor","backgroundImage","borderTopColor","borderRightColor","borderBottomColor","borderLeftColor","borderTopWidth","borderBottomWidth","borderTopStyle","borderBottomStyle","fontWeight","fontSize","fontFamily","textAlign","display","opacity","paddingTop","lineHeight","textDecorationLine","boxShadow"];
(async()=>{
 const br=await puppeteer.launch({executablePath:process.env.CHROME||"/usr/bin/google-chrome",args:["--no-sandbox"]});const p=await br.newPage();
 const snap=async(cssFile)=>{const css=fs.readFileSync(cssFile,"utf8").replace(/\r/g,"");const out={};
  for(const n of names){const m=all.find(a=>a[1]===n);const body=(m?render(m[2]):"")+extra;
   await p.setContent(`<!doctype html><style>${CHAT_BASE_CSS}${R20}</style><style>${css}</style><body><div class="message"><div class="sheet-rolltemplate-${n}">${body}</div></div></body>`);
   await p.evaluate((TR)=>{document.querySelectorAll("[data-i18n]").forEach(e=>{const v=TR[e.getAttribute("data-i18n")];if(v!==undefined)e.textContent=v;});},TR);
   out[n]=await p.evaluate((props)=>[...document.querySelectorAll(".message, .message *")].map(e=>{const cs=getComputedStyle(e);return e.tagName+"."+e.className+"|"+props.map(k=>cs[k]).join("|");}),props);}
  return out;};
 const A=await snap(cssA),B=await snap(cssB);let diff=0,cmp=0;
 for(const n of names){ if(A[n].length!==B[n].length){console.log("LEN",n);diff++;continue;} A[n].forEach((x,i)=>{cmp++;if(x!==B[n][i]){diff++;if(process.env.ALLDIFF||diff<8)console.log("DIFF",n,x,"\n    ",B[n][i]);}});}
 console.log(names.length,"templates,",cmp,"elements compared,",diff,"differences");await br.close();process.exit(diff?1:0);})();
