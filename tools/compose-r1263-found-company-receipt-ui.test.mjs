// Pure extracted actual source checkout + local static syntax, no game or real request.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {composeFoundCompanyReceiptUI,replacements} from "./compose-r1263-found-company-receipt-ui.mjs";
const file=process.argv[2];if(!file)throw Error("usage: node test <exact immutable R1264 society leaf>");
const raw=await readFile(file,"utf8"),candidate=composeFoundCompanyReceiptUI(raw);
assert.throws(()=>composeFoundCompanyReceiptUI(raw+"\n"));assert.throws(()=>composeFoundCompanyReceiptUI(candidate));
for(const s of [raw,candidate]){const q=spawnSync(process.execPath,["--input-type=module","--check"],{input:s,encoding:"utf8"});assert.equal(q.status,0,q.stderr)}
let inv=candidate;for(const[a,b]of replacements.slice().reverse())inv=inv.replace(b,a);assert.equal(inv,raw);
const i=candidate.indexOf("function foundCompanyRole("),j=candidate.indexOf("export function currentStreetStallAction(",i);
const k=candidate.indexOf("export function createCityShopCheckout("),l=candidate.indexOf("// Automatic national-map UI refresh",k);
const m=candidate.indexOf(" const foundCompanyReadback=Symbol("),n=candidate.indexOf(" const stallOtherModal=",m);
assert(i>=0&&j>i&&k>=0&&l>k&&m>=0&&n>m);
const helpers=candidate.slice(i,j).replace(/^export /gm,""),checkoutSource=candidate.slice(k,l).replace(/^export /gm,""),companySource=candidate.slice(m,n);
const helper=new Function(helpers+"\nreturn {acceptedFoundCompanyPostIndex,acceptedFoundCompanyReadbackIndex,acceptedFoundCompanyView}")();
const scope="a".repeat(64),me={cid:"fixture-life",generation:3};
const copy=x=>JSON.parse(JSON.stringify(x));
const before={preview:false,readOnly:true,paused:false,visualReturnScope:scope,me,account:{deposit:500,frozen:false},worldVersion:5,firms:[{name:"existing",mine:false,city:0,sector:6}]};
const firm={name:"fixture new",mine:true,city:0,sector:6,sites:[27]};
 // Real original POST projection has replay, me, firms; no visualReturnScope/worldVersion.
const post={preview:false,replay:false,paused:false,me:{...me},firms:[...before.firms,firm]};
const overview={preview:false,readOnly:true,paused:false,visualReturnScope:scope,me:{...me},worldVersion:6,firms:[...before.firms,copy(firm)]};
const ticket={snapshot:before,beforeVerified:true,scope,cid:me.cid,generation:3,scene:10,traffic:20,city:0,sector:6,firm:0,choiceEpoch:7};
assert(!Object.hasOwn(post,"worldVersion")&&!Object.hasOwn(post,"visualReturnScope"));
assert.equal(helper.acceptedFoundCompanyPostIndex(before,post,ticket," fixture new "),1);
assert.equal(helper.acceptedFoundCompanyReadbackIndex(before,post,overview,ticket,"fixture new"),1);
assert.equal(helper.acceptedFoundCompanyReadbackIndex(before,post,post,ticket,"fixture new"),null);
const cases=[
 // POST shape and current baseline
 (a,b,g,t)=>{a.firms[0].name="fixture new"},
 (a,b,g,t)=>{b.firms.push(copy(b.firms[1]))},
 (a,b,g,t)=>{b.firms[1].mine=false},
 (a,b,g,t)=>{b.firms[1].city=1},(a,b,g,t)=>{b.firms[1].sector=7},
 (a,b,g,t)=>{b.firms[1].sites=[]},(a,b,g,t)=>{b.firms[1].sites=[648]},
 (a,b,g,t)=>{b.replay=true},(a,b,g,t)=>{delete b.replay},(a,b,g,t)=>{b.error="refusal"},
 (a,b,g,t)=>{b.me.cid="other"},(a,b,g,t)=>{b.me.generation++},(a,b,g,t)=>{b.preview=true},
 (a,b,g,t)=>{b.visualReturnScope="b".repeat(64)},(a,b,g,t)=>{t.beforeVerified=false},
 (a,b,g,t)=>{a.worldVersion=undefined},(a,b,g,t)=>{t.snapshot={...a}},
 // Separate actual GET shape (no synthesized fields).
 (a,b,g,t)=>{g.worldVersion=a.worldVersion},(a,b,g,t)=>{delete g.worldVersion},(a,b,g,t)=>{delete g.visualReturnScope},
 (a,b,g,t)=>{g.visualReturnScope="b".repeat(64)},(a,b,g,t)=>{g.me.cid="other"},
 (a,b,g,t)=>{g.me.generation++},(a,b,g,t)=>{g.readOnly=false},(a,b,g,t)=>{g.firms[1].mine=false},
 (a,b,g,t)=>{g.firms[1].sites[0]++},(a,b,g,t)=>{g.firms=[g.firms[1],g.firms[0]]},(a,b,g,t)=>{g.firms.push(copy(g.firms[1]))}
];
for(const mutate of cases){
 const a=copy(before),b=copy(post),g=copy(overview),t={...ticket,snapshot:a};mutate(a,b,g,t);
 assert.equal(helper.acceptedFoundCompanyReadbackIndex(a,b,g,t,"fixture new"),null,mutate.toString())
}
// Extract the actual company checkout config and generic checkout implementation.
// The injected sync returns actual-shaped *synthetic* objects only and never calls a URL.
const make=new Function("before","post","overview","scenario","scope",helpers+"\n"+checkoutSource+`
 const towns=Array(63).fill('fixture'),industries=[],shiftRefusal=Symbol('fixture');
 let companyChoiceEpoch=7,mapScopeReadState='confirmed',world63ReadOnly=false,busy=false,commandQueue=[],visualReturnPending=false,sceneWakePending=false,sceneAsleep=false,overviewRecovery=false,overviewAuthRejected=false;
 let data=before,tab=2,city=0,sector=6,firm=0,currentScene=10,currentTraffic=20,posts=0,gets=0,renderCount=0;
 let lastVerifiedOverview={snapshot:before,scope,cid:before.me.cid,generation:before.me.generation,scene:10,traffic:20};
 const notice={textContent:''},roleGeneration=s=>s?.me?.generation??s?.life?.generation;
 const volunteerCurrent=t=>data?.me?.cid===t.cid&&roleGeneration(data)===t.generation&&t.scope===scope&&currentScene===t.scene&&currentTraffic===t.traffic;
 const cityShopRoleCurrent=t=>mapScopeReadState==='confirmed'&&volunteerCurrent(t)&&data?.visualReturnScope===t.scope;
 const companyViewCurrent=t=>cityShopRoleCurrent(t)&&data===t.snapshot&&tab===2&&city===t.city&&sector===t.sector&&firm===t.firm;
 const render=()=>{renderCount++};
 async function sync(command){
  if(command){posts++; if(command.type!=='found')throw Error('unexpected second action');data=post;lastVerifiedOverview=null;
   if(scenario==='post-choice')companyChoiceEpoch++;
   if(scenario==='post-role')currentScene++;
   if(scenario==='post-busy')busy=true;
   return post;
  }
  gets++; if(scenario==='get-error')throw Error('fixture read unavailable');
  data=overview;
  if(scenario==='get-choice')companyChoiceEpoch++;
  if(scenario==='get-role')currentTraffic++;
  if(scenario==='get-tab')tab=3;
  if(scenario==='get-busy')busy=true;
  lastVerifiedOverview=scenario==='get-no-proof'?null:{snapshot:overview,scope,cid:overview.me.cid,generation:overview.me.generation,scene:currentScene,traffic:currentTraffic};
  return overview;
 }
 `+companySource+`
 return {companyCheckout,foundCompanyReadback,counts:()=>({posts,gets,renderCount}),getData:()=>data};
`);
async function run(scenario,mutate){
 const a=copy(before),b=copy(post),g=copy(overview),t={...ticket,snapshot:a};mutate?.(a,b,g,t);
 const x=make(a,b,g,scenario,scope);
 const reply=await x.companyCheckout.purchase(t,{type:'found',name:'fixture new',sector:6,city:0,viewSector:6,viewFirm:0});
 return {reply,phase:x.companyCheckout.phase(t),counts:x.counts(),symbol:x.foundCompanyReadback,post:b,overview:g};
}
const good=await run("good");
assert.equal(good.counts.posts,1);assert.equal(good.counts.gets,1);assert.equal(good.phase,"ready");
assert.equal(good.reply[good.symbol],true);assert.equal(good.reply.postReceipt,good.post);assert.equal(good.reply.overview,good.overview);
assert(!Object.hasOwn(good.post,"worldVersion")&&!Object.hasOwn(good.post,"visualReturnScope"));
for(const scenario of ["post-choice","post-role","post-busy","get-error","get-choice","get-role","get-tab","get-busy","get-no-proof"]){
 const r=await run(scenario);
 assert.equal(r.counts.posts,1,scenario);
 assert.equal(r.counts.gets,scenario.startsWith("post-")?0:1,scenario);
 assert.equal(r.phase,"verify",scenario);assert.equal(r.reply,r.post,scenario);
}
for(const mutate of [(a,b,g)=>{b.replay=true},(a,b,g)=>{b.firms[1].mine=false},(a,b,g)=>{g.worldVersion=5},(a,b,g)=>{g.visualReturnScope="b".repeat(64)},(a,b,g)=>{g.firms[1].sites[0]++}]){
 const r=await run("shape",mutate);assert.equal(r.counts.posts,1);assert(r.counts.gets<=1);assert.equal(r.phase,"verify");assert.equal(r.reply,r.post)
}
const generic=new Function(checkoutSource+"\nreturn createCityShopCheckout")();
let sends=0,reads=0;
const rawReply={actual:true},other=generic({current:()=>true,isBusy:()=>false,send:async()=>{sends++;return rawReply},refresh:async()=>{reads++;return {}},confirmed:()=>true,validate:()=>true,readAcceptedFound:()=>{throw Error("must not call for non-found")}});
assert.equal(await other.purchase(ticket,{type:"loan"}),rawReply);assert.equal(sends,1);assert.equal(reads,0);
assert(candidate.includes("const reply=await companyCheckout.purchase(companyTicket,companyArgs('found'"));
assert(candidate.includes("if(command.type==='apply'||command.type==='found'&&!(world63OwnerPlay&&!world63ReadOnly&&data.preview===false))tab=3;"));
const block=candidate.slice(candidate.indexOf("const register=button(box,formalCompany?'登记新企业'"),candidate.indexOf("}else el(body,'p','切换至金融"));
assert.equal((block.match(/companyCheckout\.purchase\(/g)||[]).length,1);
assert(!/travel\(|openDestinationFinder|preparePickup/.test(block));
console.log("actual R1264 full source inverse/syntax 2; 28 separate POST/GET negative shapes, 14 actual checkout late/refusal cases; one POST+one GET success, non-found original behavior");
