// Pure source comparator/DOM fixtures. Never a browser, runtime, or trade.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {composeMarketQuoteTrust,replacements} from "./compose-r1264-market-quote-trust.mjs";
const [file,jobsFile]=process.argv.slice(2);if(!file||!jobsFile)throw Error("usage: node test <current R1264 society leaf> <current jobs leaf>");
const raw=await readFile(file,"utf8"),jobs=await readFile(jobsFile,"utf8"),candidate=composeMarketQuoteTrust(raw);
const sha=s=>createHash("sha256").update(s).digest("hex");
assert.equal(sha(jobs),"97fa1508036f113455fe3d441f1b955d66f14a0cbe119106e1d2305134023db1");
assert.throws(()=>composeMarketQuoteTrust(raw+"\n"));assert.throws(()=>composeMarketQuoteTrust(candidate));
let inv=candidate;for(const[a,b]of replacements.slice().reverse())inv=inv.replace(b,a);assert.equal(inv,raw);
for(const s of [raw,candidate]){const q=spawnSync(process.execPath,["--input-type=module","--check"],{input:s,encoding:"utf8"});assert.equal(q.status,0,q.stderr)}
const ji=jobs.indexOf("export const industries="),jj=jobs.indexOf("export const standby=",ji);
const {industries,isMarketStock}=new Function(jobs.slice(ji,jj).replace(/^export /gm,"")+"\nreturn {industries,isMarketStock}")();
assert.deepEqual(industries.map((_,i)=>i).filter(isMarketStock),[6,7,8,10]);
const extract=s=>{
 const i=s.indexOf("export function cityShopOfferGroups("),j=s.indexOf("// The physical counter only opens",i);
 return new Function("towns","industries","isMarketStock",s.slice(i,j).replace(/^export /gm,"")+"\nreturn {cityShopOfferGroups,renderCityShopOffers,currentCityShopPurchase,cityShopComparisonKey:typeof cityShopComparisonKey==='function'?cityShopComparisonKey:null,recentMarketQuoteRead:typeof recentMarketQuoteRead==='function'?recentMarketQuoteRead:null}")(["fixture city","other"],industries,isMarketStock)
};
const old=extract(raw),fresh=extract(candidate);
const firms=[
 {name:"tie1",city:0,sector:6,open:true,stock:3,price:8,sealed:0},
 {name:"out",city:0,sector:6,open:true,stock:0,price:1,sealed:0},
 {name:"tie2",city:0,sector:6,open:true,stock:1,price:8,sealed:0},
 {name:"other-price",city:0,sector:6,open:true,stock:1,price:10,sealed:0},
 {name:"bad-quote",city:0,sector:6,open:true,stock:1,price:NaN,sealed:0},
 {name:"closed",city:0,sector:6,open:false,stock:1,price:1,sealed:0},
 {name:"sealed",city:0,sector:6,open:true,stock:1,price:1,sealed:1},
 {name:"wrong-city",city:1,sector:6,open:true,stock:1,price:1,sealed:0},
 {name:"not-product",city:0,sector:3,open:true,stock:1,price:1,sealed:0},
 {name:"other-product",city:0,sector:7,open:true,stock:1,price:2,sealed:0},
 {name:"other-product2",city:0,sector:7,open:true,stock:1,price:3,sealed:0},
 {name:"unverified-stock",city:0,sector:6,open:true,stock:null,price:1,sealed:0}
];
const expected=fresh.cityShopOfferGroups(firms,0);
assert.deepEqual(expected,old.cityShopOfferGroups(firms,0));
assert.deepEqual(expected.map(g=>[g.product,g.lowest,g.rows.filter(q=>q.lowest).map(q=>q.index)]),[["营养餐",8,[0,2]],["面粉",2,[9]]]);
const checkSource=s=>{const i=s.indexOf("export function currentCityShopPurchase("),j=s.indexOf("// The physical counter only opens",i);return s.slice(i,j)};
assert.equal(checkSource(raw),checkSource(candidate));
for(const args of [{firm:0,price:8},{firm:2,price:8},{firm:1,price:1},{firm:4,price:2},{firm:5,price:1},{firm:6,price:1},{firm:7,price:1},{firm:8,price:1}]){
 const d={preview:false,me:{},paused:false,firms};assert.equal(fresh.currentCityShopPurchase(d,0,args),old.currentCityShopPurchase(d,0,args))
}
class Node {
 constructor(tag,text=""){this.tag=tag;this.textContent=text;this.style={display:""};this.dataset={};this.children=[];this.hidden=false;this.disabled=false;this.isConnected=true;this.value="";this.checked=false}
 setAttribute(k,v){this[k]=v}
 contains(n){return this===n||this.children.some(c=>c.contains(n))}
 querySelector(tag){for(const c of this.children){if(c.tag===tag)return c;const q=c.querySelector(tag);if(q)return q}return null}
 walk(){return [this,...this.children.flatMap(c=>c.walk())]}
}
function render(impl,comparison,quoteCurrent){
 const body=new Node("body"),actions=[],nav=[];
 const el=(host,tag,text="")=>{const n=new Node(tag,text);host.children.push(n);return n};
 const card=(name,detail)=>{const box=el(body,"article");el(box,"b",name);el(box,"p",detail);return box};
 const result=impl.renderCityShopOffers(firms,0,{body,card,el,action:(box,label,type,args)=>actions.push({box,label,type,args}),navigate:(box,index)=>nav.push(index),comparison,quoteCurrent});
 const cardBy=i=>body.walk().find(n=>n.dataset.cityShopFirm===String(i));
 const shown=()=>body.walk().filter(n=>n.tag==="article"&&!n.hidden).map(n=>Number(n.dataset.cityShopFirm)).sort((a,b)=>a-b);
 return {body,actions:()=>actions.map(({label,type,args})=>({label,type,args})),nav,cardBy,shown,refresh:result,lowest:body.walk().find(n=>n.tag==="input"),select:body.walk().find(n=>n.tag==="select"),status:body.walk().find(n=>n.role==="status")};
}
let verified=true;const compare={sector:6,lowestOnly:true},r=render(fresh,compare,()=>verified),legacy=render(old,{sector:6,lowestOnly:true},undefined);
assert.deepEqual(r.shown(),[0,2]);assert.deepEqual(r.actions(),legacy.actions());assert.deepEqual(r.nav,legacy.nav);
assert(r.cardBy(0).querySelector("p").textContent.includes("并列最低价（最近一次核验）"));assert.equal(r.lowest.disabled,false);
verified=false;r.refresh();
assert.deepEqual(r.shown(),[0,1,2,3,4,11]);assert.equal(r.lowest.disabled,true);assert.equal(compare.lowestOnly,true);assert.equal(r.lowest.checked,true);
assert(r.status.textContent.includes("待正式只读同步")&&r.status.textContent.includes("原筛选偏好保留"));
for(const x of [0,1,2,3,4,11]){const t=r.cardBy(x).querySelector("p").textContent;assert(t.includes("原报价待同步"));assert(!t.includes("已核实最低价")&&!t.includes("并列最低价"))}
assert.deepEqual(r.actions(),legacy.actions());
r.select.value="7";r.select.onchange();assert.deepEqual(r.shown(),[9,10]);assert.equal(compare.sector,7);
verified=true;r.refresh();assert.deepEqual(r.shown(),[9]);assert.equal(r.lowest.disabled,false);assert.equal(compare.lowestOnly,true);
r.lowest.checked=false;r.lowest.onchange();assert.deepEqual(r.shown(),[9,10]);assert.equal(compare.lowestOnly,false);
const bad=render(fresh,{sector:6,lowestOnly:true},()=>{throw Error("fixture invalid")});
assert.equal(bad.lowest.disabled,true);assert.equal(bad.shown().length,6);
const originalNoCompare=render(old,null),currentNoCompare=render(fresh,null);
assert.deepEqual(currentNoCompare.shown(),originalNoCompare.shown());assert.deepEqual(currentNoCompare.actions(),originalNoCompare.actions());
const mk=candidate.indexOf("const marketQuoteCurrent=()=>"),end=candidate.indexOf("let marketComparisonRefresh=null;",mk);
assert(mk>=0&&end>mk);
const predicate=new Function("ticket","lastVerifiedOverview","sameMarket","cityShopViewCurrent","navFree","overviewRecovery","overviewAuthRejected","recentMarketQuoteRead","performance",candidate.slice(mk,end)+"\nreturn marketQuoteCurrent()");
const ticket={snapshot:{preview:false,readOnly:true},scope:"fixture-scope",cid:"fixture-life",generation:2,scene:3,traffic:4,city:0};
const source={schema:"official-firm-food-offer-v1",scope:ticket.scope,cid:ticket.cid,generation:ticket.generation,city:ticket.city,firm:0,door:"fixture-door",price:8};
const stable=fresh.cityShopComparisonKey(ticket,source);
assert.equal(fresh.cityShopComparisonKey(ticket,{...source,price:17}),stable);
assert.equal(fresh.cityShopComparisonKey(ticket,source),stable);
assert.notEqual(fresh.cityShopComparisonKey(ticket,null),stable);
assert.notEqual(fresh.cityShopComparisonKey(ticket,{...source,door:"other-door"}),stable);
assert.notEqual(fresh.cityShopComparisonKey({...ticket,cid:"other"},source),stable);
assert.notEqual(fresh.cityShopComparisonKey({...ticket,city:1},source),stable);
const accepted={snapshot:ticket.snapshot,scope:ticket.scope,cid:ticket.cid,generation:2,scene:3,traffic:4,city:0,at:100};
const pred=(t,o,a,b,c,d,e,now=105)=>predicate(t,o,()=>a,()=>b,()=>c,d,e,fresh.recentMarketQuoteRead,{now:()=>now});
assert.equal(pred(ticket,accepted,true,true,true,false,false),true);
for(const [t,o,a,b,c,d,e] of [
 [ticket,null,true,true,true,false,false],[ticket,{...accepted,snapshot:{}},true,true,true,false,false],
 [ticket,{...accepted,scope:"other"},true,true,true,false,false],[ticket,{...accepted,cid:"other"},true,true,true,false,false],
 [ticket,{...accepted,generation:3},true,true,true,false,false],[ticket,{...accepted,scene:8},true,true,true,false,false],
 [ticket,{...accepted,traffic:8},true,true,true,false,false],[ticket,{...accepted,city:1},true,true,true,false,false],
 [ticket,accepted,false,true,true,false,false],[ticket,accepted,true,false,true,false,false],[ticket,accepted,true,true,false,false,false],
 [ticket,accepted,true,true,true,true,false],[ticket,accepted,true,true,true,false,true]
])assert.equal(pred(t,o,a,b,c,d,e),false);
// The actual existing bakery overview used the 30s recent-basis bound.
// A late focus-only tick downgrades a mounted old snapshot without a GET.
for(const [at,now,ok] of [[100,100,true],[100,30100,true],[100,30101,false],[100,99,false],[100,NaN,false],[100,Infinity,false],[NaN,100,false],[-1,100,false],[undefined,100,false],[100,undefined,false]])assert.equal(fresh.recentMarketQuoteRead(at,now),ok);
assert.equal(pred(ticket,accepted,true,true,true,false,false,30100),true);
assert.equal(pred(ticket,accepted,true,true,true,false,false,30101),false);
assert.equal(pred(ticket,accepted,true,true,true,false,false,99),false);
assert.equal(pred(ticket,{...accepted,at:undefined},true,true,true,false,false),false);
let tickNow=105,stamp=100;
const held=render(fresh,{sector:6,lowestOnly:true},()=>fresh.recentMarketQuoteRead(stamp,tickNow));
assert.deepEqual(held.shown(),[0,2]);
const ti=candidate.indexOf("export function automaticSocietyRefresh("),tj=candidate.indexOf("const pendingCommandWarning=",ti);
const tickFactory=new Function("shiftMs",candidate.slice(ti,tj).replace(/^export /gm,"")+"\nreturn createSocietyAutomaticRefreshTick")(14400000);
let requests=0,presentations=0;
const tick=tickFactory({readInputs:()=>({data:{me:{},paused:false},busy:false,officialNational:true,readOnly:false,hidden:false,dialogOpen:true,tab:5,focusInside:true}),sync:()=>{requests++},clearSyncAfterError:()=>{},refreshPresentation:()=>{presentations++;held.refresh()}});
tickNow=30101;tick();assert.equal(requests,0);assert.equal(presentations,1);assert.deepEqual(held.shown(),[0,1,2,3,4,11]);assert.equal(held.lowest.disabled,true);assert.equal(held.lowest.checked,true);
stamp=tickNow;tick();assert.equal(requests,0);assert.equal(presentations,2);assert.deepEqual(held.shown(),[0,2]);assert.equal(held.lowest.disabled,false);
assert.equal((raw.match(/setInterval\(/g)||[]).length,(candidate.match(/setInterval\(/g)||[]).length);
assert(candidate.includes("refreshPresentation:()=>marketComparisonTick?.()"));
assert(candidate.includes("updateIndustryControls=null;marketComparisonTick=null;"));
const oi=candidate.indexOf("export function renderRetailShopOrigin("),oj=candidate.indexOf("// Only read-only navigation to a catalogue school.",oi);
const origin=new Function("currentRetailShopTarget",candidate.slice(oi,oj).replace(/^export /gm,"")+"\nreturn renderRetailShopOrigin")(()=>({name:"fixture",stock:3,price:8,open:true,sealed:0}));
const originBody=new Node("body"),oe=(host,tag,text="")=>{const x=new Node(tag,text);host.children.push(x);return x};
assert.equal(origin({}, {firm:0},{body:originBody,el:oe,button:(host,text)=>oe(host,"button",text),current:()=>true}),0);
const originText=originBody.querySelector("p").textContent;
assert(originText.includes("原读取报价 8")&&originText.includes("快照")&&originText.includes("最近一次核验")&&!originText.includes("现行报价")&&!originText.includes("当前报价"));
assert.equal(candidate.split("()=>{if(reloadReady())void sync()}").length,raw.split("()=>{if(reloadReady())void sync()}").length);
console.log("actual R1264 comparator + original purchase logic unchanged; legitimate ties, stale suppression/restored preference, original manual choice, 13 scope proof negatives + age/future/reset/expired cases, focused existing tick no GET, consistent origin and 6 intent checks; full syntax/inverse");
