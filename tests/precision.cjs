const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");
const html=fs.readFileSync(process.argv[2]||"index.html","utf8"),src=html.split("<script>")[1].split("</script>")[0];
new vm.Script(src);
const f=name=>{const start=src.indexOf("function "+name+"(");assert(start>=0,name);const line=src.slice(start,src.indexOf("\n",start));return line.trim().endsWith("}") && !line.includes("{ //") ? line : src.slice(start,src.indexOf("\n}",start)+2)};
const api="compareBriefSize solidPlan solidSTL validateMesh buildAdj triNormal triBBox rayTri stlBinary parseSTL parseDescription readSolidReply unwrapRecipe rxValidate aiList parseReplyJson".split(" ");
const ctx={};vm.runInNewContext("class UserError extends Error {}\n"+api.map(f).join("\n"),ctx);
let count=0;
for(const [desc,dims] of [
["Tray 120 x 80 x 20 mm, 2 mm walls, 3 mm floor",[120,80,20]],
["Plate 80 x 50 x 4 mm with a 6 mm center hole",[80,50,4]],
["Washer 25 x 3 mm, 8 mm bore",[25,25,3]],
["Cylinder 30 mm diameter 50 mm tall",[30,30,50]],
["Block 3 x 2 x 0.25 in",[76.2,50.8,6.35]],
["make a block 2 cm by 3 in by 4 mm",[20,76.2,4]],
["Tube OD 45 mm ID 40 mm height 80 mm",[45,45,80]],
["Open box 4 × 3 × 1 inches wall 2 mm floor 2 mm",[101.6,76.2,25.4]],
...Array.from({length:100},(_,i)=>["Plate "+(10+i)+"x"+(110-i)+"x3 mm with 6 mm hole",[10+i,110-i,3]])]){
const p=ctx.solidPlan(desc),s=ctx.solidSTL(p);
assert(Object.values(s.nat).every((d,i)=>Math.abs(d-dims[i])<.001),desc);
count++;
}
for (const t of ["tray 30x40x2 wall 2 floor 3","washer 10x2 bore 11","plate 9x8x3 fillet 4","block -2x3x4","tray 5x5x5","tube 5x5","plate 5x4x2 2 holes","block 3x4x5 height 8","block 3x4x5 with lid"]) assert.throws(()=>ctx.solidPlan(t),t);
const {tris}=ctx.solidSTL(ctx.solidPlan("block 20x40x4"));
for(const bad of [[],[1],tris.slice(9),[...tris,...tris.slice(0,9)],[NaN,...tris.slice(1)],[.00001,...tris.slice(1)],Array(9).fill(0)]) assert.throws(()=>ctx.stlBinary(bad));
const p=ctx.parseDescription("rectangle 2 in x 3 cm x 4 mm no hole no nfc"); assert.equal(p.x,50.8);assert.equal(p.y,30);assert.equal(p.z,4);assert(!p.nfc&&!p.ring);
const recipe={params:[],features:[{id:"body",shape:{type:"box",size:[2,3,4]}}],requirements:["x","y","z"].map((axis,i)=>({axis,value:i+2,check:"size"}))};
ctx.readSolidReply("Here is JSON: "+JSON.stringify({recipe}));ctx.readSolidReply(JSON.stringify(recipe));
for(const d of [{recipe,conflicts:["bad fit"]},{...recipe,units:"inch"},{...recipe,requirements:[]},{}])assert.throws(()=>ctx.readSolidReply(JSON.stringify(d)));
ctx.compareBriefSize("overall 4 x 2 x 1 inches",[101.6,50.8,25.4],false);
assert.throws(()=>ctx.compareBriefSize("overall 4 x 2 x 1 inches",[4,2,1],false));
console.log("Passed",count,"solid builds, 9 invalid prompts, 7 corrupt meshes, mixed-unit description and AI reply validation");
const elements={};
function $(id){
  assert(html.includes('id="'+id+'"'),id);
  return elements[id]??={value:"",classList:{toggle(k,on){this[k]=on},add(){},remove(){}},addEventListener(){},dispatchEvent(){}};
}
$("stlSource").value="local";
$("printer").value="x1";
let copied="";
Object.assign(ctx,{$,S:{refs:[]},PRINTERS:{x1:[256,256,256,"X1"]},navigator:{clipboard:{writeText:t=>{copied=t}}},modeText:()=>"Strict",DESIGN_RULES:"Design",RECIPE_SPEC:"Recipe"});
vm.runInNewContext(f("recipePrompt")+"\n"+src.slice(src.indexOf("const sourceChoice="),src.indexOf("// capabilities\nif (window.claude")),ctx);
(async()=>{
for(const [name,url] of [["ChatGPT","https://chatgpt.com/"],["Claude","https://claude.ai/new"]]){
  $("stlSource").value=name;
  $("stlSource").onchange();
  assert.equal($("openProvider").href,url);
  assert.equal($("providerPanel").classList.hidden,false);
  $("descText").value="A tray with 2 mm walls";
  await $("copyBrief").onclick();
  assert(copied.includes($("descText").value)&&copied.includes("numeric size checks"));
}
console.log("Provider controls passed");
const choose=(t,d,m=false)=>ctx.routePart(t,d,m,ctx.PRINTERS.x1);
assert(choose("Tray with 2 mm walls and a 3 mm floor",[120,80,20]).local);
assert(choose("Washer with 5 mm bore",[20,20,4]).local);
assert.throws(()=>choose("block 10 x 20 x 5 mm",[12,20,5]));
assert.throws(()=>choose("plate",[300,20,5]));
assert.throws(()=>choose("tray wall 4 floor 2",[5,5,8]));
assert.equal(choose("phone holder with a slot").model,"claude-sonnet-4-6");
assert.equal(choose("flower shaped backing").model,"gpt-5.5");
assert(choose("box",null,true).multi);
assert.throws(()=>ctx.autoResult({message:{content:'{"question":"What diameter?"}'}}),/diameter/);
let built=0, calls=0, signed=false, blocked=false;
const sdk={auth:{isSignedIn:()=>signed,signIn:async()=>{if(!blocked)signed=true}},ai:{chat:async(prompt,opts)=>{
  calls++;assert(prompt.includes($("autoX").value+" x 50 x 4 mm"));assert.equal(opts.model,"gpt-5.5");
  return {message:{content:JSON.stringify({recipe:{...recipe,requirements:recipe.requirements.map((r,i)=>({...r,value:[80,50,4][i]}))}})}};
}}};
Object.assign(ctx,{window:{puter:sdk},clearTimeout,setTimeout,buildRecipe:async()=>({tris:ctx.solidSTL(ctx.solidPlan("block 80x50x4")).tris}),startRecipe:async()=>{built++;return true},designMode:()=>"strict",showRecipeExtras:()=>{}});
ctx.S.step="model";ctx.S.spec={};
$("stlSource").value="auto";$("descText").value="flower shaped backing";
$("cloudOK").checked=true;$("autoUnits").value="mm";
for(const [id,v] of Object.entries({autoX:80,autoY:50,autoZ:4}))$(id).value=String(v);
$("stlSource").onchange();
blocked=true;
await $("autoBuild").onclick();assert.equal(calls,0);assert.equal(built,0);
blocked=false;
await $("autoBuild").onclick();assert.equal(calls,1);assert.equal(built,1,$("autoStatus").textContent);
$("autoX").value="81";
await $("autoBuild").onclick();assert.equal(built,1);assert.match($("autoStatus").textContent,/Requested 81/);
$("autoX").value="80";
const pending=$("autoBuild").onclick();$("autoCancel").onclick();await pending;assert.equal(built,1);
const late=$("autoBuild").onclick();$("autoZ").value="6";await late;assert.equal(built,1);
$("cloudOK").checked=false;await $("autoBuild").onclick();assert.equal(calls,4);
console.log("Auto routing, simulated sign-in, build, stale results, cancellation and cloud opt-in passed");
})().catch(e=>{console.error(e);process.exitCode=1});
