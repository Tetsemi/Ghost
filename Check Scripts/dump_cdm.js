const fs=require("fs");
const src=fs.readFileSync(process.argv[2],"utf8").replace(/\r/g,"");
const i=src.indexOf("const careerDataMap = {");
let d=0,j=src.indexOf("{",i);
for(let k=j;k<src.length;k++){const c=src[k]; if(c=="{")d++; else if(c=="}"){d--; if(d==0){j=k+1;break;}}}
const body=src.slice(src.indexOf("{",i),j);
const m=new Function("return "+body)();
fs.writeFileSync(process.argv[3],JSON.stringify(m,null,1));
console.log(Object.keys(m).length, "careers; line", src.slice(0,i).split("\n").length);
