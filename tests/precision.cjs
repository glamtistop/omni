const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");
const html=fs.readFileSync(process.argv[2]||"index.html","utf8"),src=html.split("<script>")[1].split("</script>")[0];
new vm.Script(src);
const f=name=>{const start=src.indexOf("function "+name+"(");assert(start>=0,name);const line=src.slice(start,src.indexOf("\n",start));return line.trim().endsWith("}") && !line.includes("{ //") ? line : src.slice(start,src.indexOf("\n}",start)+2)};
const api="crossingFaces topoStats compareBriefSize solidPlan solidSTL validateMesh buildAdj triNormal triBBox rayTri stlBinary parseSTL parseDescription readSolidReply unwrapRecipe rxValidate aiList parseReplyJson".split(" ");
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
assert.equal(ctx.crossingFaces(s.tris),false,desc); count++;
}
for (const t of ["tray 30x40x2 wall 2 floor 3","washer 10x2 bore 11","plate 9x8x3 fillet 4","block -2x3x4","tray 5x5x5","tube 5x5","plate 5x4x2 2 holes","block 3x4x5 height 8","block 3x4x5 with lid"]) assert.throws(()=>ctx.solidPlan(t),t);
const {tris}=ctx.solidSTL(ctx.solidPlan("block 20x40x4"));
for(const bad of [[],[1],tris.slice(9),[...tris,...tris.slice(0,9)],[NaN,...tris.slice(1)],[.00001,...tris.slice(1)],Array(9).fill(0)]) assert.throws(()=>ctx.stlBinary(bad));
const moved=(x,y,z)=>tris.map((v,i)=>v+[x,y,z][i%3]);
const pair=(...delta)=>new Float32Array([...tris,...moved(...delta)]);
assert.equal(ctx.validateMesh(pair(20,40,4),true).pinched,1);
assert.throws(()=>ctx.stlBinary(pair(20,40,4)));
assert.equal(ctx.crossingFaces(pair(5,4,1)),true);
assert.equal(ctx.crossingFaces(pair(21,0,0)),false);
assert.equal(ctx.topoStats(tris).genus,0);
assert.equal(ctx.topoStats(tris).area,2080);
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
assert.equal(choose("phone holder with a slot").model,"anthropic/claude-haiku-4-5");
assert.equal(choose("flower shaped backing").model,"openai/gpt-5-mini");
assert(choose("box",null,true).multi);
assert.throws(()=>ctx.autoResult({message:{content:'{"question":"What diameter?"}'}}),/diameter/);

for(const [,description] of html.matchAll(/data-example="([^"]+)"/g)){
 const plan=choose(description); assert(plan.local||plan.native||plan.single||plan.pair,description);
}
assert.equal(choose('plate 100 x 70 x 3 mm with four 4 mm mounting holes, 8 mm from each edge').native.features.length,5);
assert.throws(()=>choose('plate 100 x 70 x 3 mm with four 8 mm through holes, 3 mm inset'));
assert.equal(choose('box with lid 5 inches wide, 4 inches deep, 3 inches tall').pair.z,76.2);
assert.equal(choose('a block 3 1/2 x 2 x 1/4 inches').local.includes('3.5'),true);
assert.throws(()=>choose('a flower 80 x 50 x 3 mm',[80,50,4]));
assert.throws(()=>ctx.inspectInstructions("four through holes",ctx.validateMesh(tris,true),false));
assert.throws(()=>ctx.verifyCuts({requirements:[{check:"probe",dir:"bad"}]},tris));
console.log("Example prompts, dimension parsing, point contacts, overlapping shells and mounting hole checks passed");
const k=choose("Round keychain with 4 mm top center hole",[60,60,4]);
assert.deepEqual([...k.native.features[1].shape.at],[30,56,-1]);
assert.equal(choose("Round keychain with no hole",[60,60,4]).native.features.length,1);
const tray=choose("Tray with 3 equal compartments, 2 mm walls and 3 mm floor",[120,80,20]);
assert.equal(tray.native.features.length,4);
assert.equal(tray.native.features[1].shape.at[2],3);
assert.equal(choose("Tray with three equal compartments, 2 mm walls and 3 mm floor",[120,80,20]).native.features.length,4);
const base=choose("Base with centered slot 74.6 x 4.5 mm, 9 mm deep, 12° back",[100,40,14]);
assert.equal(base.native.features[1].shape.depth,74.6);
assert.equal(choose("base 100 x 40 x 14 mm with centered slot 74.6 x 4.5 mm, 9 mm deep").native.features[1].shape.size[1],4.5);
assert.equal(choose("plate 80 x 50 x 4 mm with 5 mm corner radius").native.features[0].shape.r,5);
assert.throws(()=>choose("keychain with no hole and 4 mm hole",[60,60,4]));
assert.throws(()=>choose("Tray with 2 mm walls",[120,80,20]));
assert.throws(()=>choose("Base with centered slot 74.6 x 4.5 mm, 9 mm deep",[60,40,14]));
assert.throws(()=>choose("round keychain no hole",[60,40,14]));
assert(!choose("tray 2 mm walls 3 mm floor plus a lid",[80,50,20]).native);
assert(!choose("keychain no hole with raised letters",[60,40,4]).native);
console.log("Local keychains, slotted bases, corner radii, compartment counts, conflicts and unsupported details passed");

vm.runInNewContext(f("csRay")+"\n"+f("rayTriT")+"\n"+src.split("\n").find(l=>l.startsWith("const CS_DIRS =")),ctx);
const flat=ctx.solidSTL(ctx.solidPlan("tray 120x80x20 wall 2 floor 3"));
assert.throws(()=>ctx.verifyCuts(tray.native,flat.tris));
ctx.verifyCuts({requirements:tray.native.requirements.filter(q=>q.dir==="-z")},flat.tris);
assert.throws(()=>ctx.verifyCuts(tray.native,ctx.solidSTL(ctx.solidPlan("block 120x80x20")).tris));
const perfume=choose("10 × 5 × 4 inches a box to place perfeume that opens and closes");
assert.equal(perfume.pair.x,254);
assert.equal(perfume.pair.y,127);
assert.equal(perfume.pair.z,101.6);
for(const shape of ["rectangle","square","round","oval","hexagon","octagon"]){
  for(const style of ["lid","open","solid"]){
    $("freeShape").value=shape;$("freeStyle").value=style;
    $("autoX").value="100";$("autoY").value=["round","square"].includes(shape)?"100":"65";$("autoZ").value="38";$("autoUnits").value="mm";
    $("descText").value=style==="solid"?"":"2 mm walls";
    const R=ctx.currentPart();
    const pieces=style==="lid"?ctx.boxPieces(R.pair):[ctx.solidSTL(R.single)];
    assert.equal(pieces.length,style==="lid"?2:1);
    if(style!=="lid")assert.equal(R.single.tray,style==="open");
    for(const p of pieces){
      assert.equal(ctx.validateMesh(p.tris,true).shells,1);
      assert.equal(ctx.crossingFaces(p.tris),false);
      assert.equal(p.nat.x,100);
    }
  }
}
$("freeShape").value=$("freeStyle").value="";
assert(choose("Oval box with no lid 120 x 60 x 30 mm").single.tray);
assert(choose("round box with lid 80 mm diameter 35 mm tall").pair.z===35);
assert(choose("round box with lid 4 x 4 x 2 inches").pair);
assert.throws(()=>choose("square box with lid",[80,90,50]));
assert.throws(()=>choose("box without lid with fitted lid",[80,90,50]));
console.log("18 free shape and style combinations passed");
const ask="medium rounded storage that fits bottle of perfume with lid";
const medium=choose(ask);
assert.equal(medium.pair.shape,"rounded");assert.equal(medium.pair.z,160);
assert.equal(choose(ask+" 10 x 5 x 4 inches").pair.x,254);
assert.equal(choose("small storage box with lid").pair.x,80);
assert.equal(choose("large rounded storage without lid").single.z,120);
for(const part of ctx.boxPieces(medium.pair)){
 assert.equal(ctx.validateMesh(part.tris,true).shells,1);assert.equal(ctx.crossingFaces(part.tris),false);
}
assert(choose("rounded box with fitted lid 2.4 mm walls 2.4 mm floor 2.4 mm lid thickness 6 mm lip height 0.35 mm clearance",[120,90,175]).pair);
console.log("Default perfume storage, rounded profiles and explicit sizing passed");
const [body,lid]=ctx.boxPieces(perfume.pair);
assert(Math.abs(body.nat.z-99.2)<.001&&Math.abs(lid.nat.z-8.4)<.001);
assert.equal(ctx.validateMesh(lid.tris,true).shells,1);
assert.equal(ctx.validateMesh(body.tris,true).shells,1);
assert(Math.abs(ctx.csRay(lid.tris,[-1,63.5,5],[1,0,0])-3.75)<.001);
assert(Math.abs(ctx.csRay(body.tris,[127,63.5,105],[0,0,-1])-102.6)<.001);
assert(choose("A perfume box with a lift-off lid and a fitted lip",[254,127,101.6]).pair);
assert(choose("box with removable lid 10x5x4 in").pair);
assert.throws(()=>choose("box with lid 10x5x4 inches",[100,80,60]));
assert(!choose("hinged box with lid",[100,80,60]).pair);
assert(!choose("box with sliding lid",[100,80,60]).pair);
assert.throws(()=>choose("box with lid 14 x 5 x 4 in"));
console.log("Closed box, fitted lip, two individual shells and exact user prompt passed");
let built=0, calls=0, signed=false, blocked=false;
const sdk={auth:{isSignedIn:()=>signed,signIn:async()=>{if(!blocked)signed=true}},ai:{chat:async(prompt,opts)=>{
  calls++;assert(prompt.includes($("autoX").value+" x 50 x 4 mm"));assert.equal(opts.model,"openai/gpt-5-mini");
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
blocked=false;$("cloudOK").checked=true;
await $("autoBuild").onclick();assert.equal(calls,1);assert.equal(built,1,$("autoStatus").textContent);
assert.equal($("cloudOK").checked,false);
await $("autoBuild").onclick(); assert.equal(calls,1); assert.equal(built,2);
$("cloudOK").checked=true;$("autoX").value="81";
await $("autoBuild").onclick();assert.equal(built,2);assert.match($("autoStatus").textContent,/Requested 81/);
$("autoX").value="80";
$("descText").value="a different shape";$("cloudOK").checked=true;
const pending=$("autoBuild").onclick();$("autoCancel").onclick();await pending;assert.equal(built,2);
$("cloudOK").checked=true; const late=$("autoBuild").onclick();$("autoZ").value="6";await late;assert.equal(built,2);
$("cloudOK").checked=false;await $("autoBuild").onclick();assert.equal(calls,4);
// Run the real button handler. The recipe receives metadata while an async build is in flight.
ctx.buildRecipe=async()=>({tris:flat.tris});
$("descText").value="Tray with 1 sections, 2 mm walls, 3 mm floor";
for(const [id,v] of Object.entries({autoX:120,autoY:80,autoZ:20}))$(id).value=String(v);
await $("autoBuild").onclick();
assert.equal(built,3,$("autoStatus").textContent);
assert.equal(calls,4);
vm.runInNewContext(["inside","inscribedScale","wantsSolid","restoreOffsetUnits"].map(f).join("\n"),ctx);
assert.equal(ctx.inscribedScale([[50,0,100,50,50,100,0,50]],50,50,50,50),.5);
assert.equal(ctx.inscribedScale([[0,0,100,0,100,50,0,50]],50,25,50,25),1);
ctx.S.units="mm";ctx.restoreOffsetUnits({offsetUnits:"in",pOx:1,pOy:-.5,pInset:.125});
assert.equal($("pOx").value,25.4);assert.equal($("pOy").value,-12.7);
let rebuilt=0;
const maskCtx={S:{artImg:{}},clearTimeout,setTimeout,$,drawOutline(){},rebuildMask(){rebuilt++}};
vm.runInNewContext(src.slice(src.indexOf("let oeTimer ="),src.indexOf("function openOutline(")),maskCtx);
maskCtx.oeSetting();maskCtx.oeSetting();maskCtx.flushOutline();maskCtx.flushOutline();assert.equal(rebuilt,1);
assert.match(src,/\$\("oDone"\).onclick = \(\) => \{ flushOutline\(\)/);
{ // two-sided printing: an off-center front point must land on the same spot of the turned-over part
  const L=ctx.solidSTL(ctx.solidPlan("block 80x50x4")).tris, c={S:{base:{tris:L},adj:ctx.buildAdj(L)},triNormal:ctx.triNormal,simplifyClosed:x=>x};
  vm.runInNewContext(src.split("\n").filter(l=>/^const (dot|cross|norm) =/.test(l)).join("\n")+"\n"+["surfaceFrom","backSurface","backPlacement"].map(f).join("\n"),c);
  let top=-1; for(let i=0;i<L.length/9;i++) if(ctx.triNormal(L,i)[2]>.99) top=i;
  c.S.surf=c.surfaceFrom(L,c.S.adj,top); const b=c.backSurface();
  assert.equal(b.sf.label,"Bottom face"); assert(Math.abs(b.cx-80)<.001&&Math.abs(b.dy)<.001);
  const x=10, wx=c.S.surf.u0+x; assert(Math.abs((-wx-b.sf.u0)-(b.cx-x))<.001);
  const q=c.backPlacement(b.sf,{width:200,height:100},{fit:"cover",zoom:100,x:0,y:0}); assert.equal(q.h,50); assert.equal(q.w,100);
  c.S.surf={n:[1,0,0]}; assert.match(c.backSurface().err,/top face/);
  console.log("Two-sided alignment tests passed");
}
ctx.S.refs=[{file:{name:"test.png"}}];$("photoMode").value="auto";$("autoMulti").checked=false;
$("descText").value="Outline this image exactly";assert.equal(ctx.photoRequest(),null);
$("descText").value="perfume box with a fitted lid and put my photo on the lid";
const lidPlan=ctx.currentPart();assert(lidPlan.pair && lidPlan.bottom);assert.equal(lidPlan.photoMode,"contain");
$("descText").value="";$("freeStyle").value="open";$("freeShape").value="oval";assert(ctx.currentPart().bottom);
$("photoMode").value="cover";$("freeStyle").value="solid";assert.equal(ctx.currentPart().photoMode,"cover");
$("photoMode").value="trace";assert.throws(()=>ctx.photoRequest(),/flat trace/);
$("freeStyle").value=$("freeShape").value="";$("photoMode").value="auto";
$("descText").value="hinged box with lid";assert.throws(()=>ctx.currentPart(),/supported/);
console.log("Pending outline, photo routing, inscribed fit and offset-unit tests passed");
console.log("Local recipe button with metadata enrichment passed");
console.log("Auto routing, simulated sign-in, build, stale results, cancellation and cloud opt-in passed");
})().catch(e=>{console.error(e);process.exitCode=1});
