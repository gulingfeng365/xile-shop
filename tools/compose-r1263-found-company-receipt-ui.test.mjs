// Actual immutable source syntax+inverse and pure extracted helper fixtures. No game runtime.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {composeFoundCompanyReceiptUI,replacements} from "./compose-r1263-found-company-receipt-ui.mjs";
const file=process.argv[2];if(!file)throw Error("usage: node test <exact immutable modern R1263 city2d-society.js>");
const raw=await readFile(file,"utf8"),candidate=composeFoundCompanyReceiptUI(raw);
assert.throws(()=>composeFoundCompanyReceiptUI(raw+"\n"));assert.throws(()=>composeFoundCompanyReceiptUI(candidate));
for(const s of [raw,candidate]){let q=spawnSync(process.execPath,["--input-type=module","--check"],{input:s,encoding:"utf8"});assert.equal(q.status,0,q.stderr)}
let inv=candidate;for(const[a,b]of replacements.slice().reverse())inv=inv.replace(b,a);assert.equal(inv,raw);
const begin=candidate.indexOf("export function acceptedFoundCompanyIndex("),end=candidate.indexOf("export function currentCompanyManagement(",begin);
assert(begin>=0&&end>begin);
const {acceptedFoundCompanyIndex,acceptedFoundCompanyView}=new Function(candidate.slice(begin,end).replace(/^export /gm,"")+"\nreturn {acceptedFoundCompanyIndex,acceptedFoundCompanyView}")();
const scope="a".repeat(64),me={cid:"fixture-life",generation:3};
const before={preview:false,visualReturnScope:scope,me,worldVersion:5,firms:[{name:"existing",mine:false,city:0,sector:6}]};
const reply={preview:false,visualReturnScope:scope,me:{...me},worldVersion:6,replay:false,firms:[...before.firms,{name:"fixture new",mine:true,city:0,sector:6}]};
const ticket={snapshot:before,scope,cid:me.cid,generation:3,city:0,sector:6,firm:0,choiceEpoch:7};
assert.equal(acceptedFoundCompanyIndex(before,reply,ticket," fixture new "),1);
const state={snapshot:reply,roleCurrent:true,ready:true,tab:2,city:0,sector:6,firm:0,choiceEpoch:7};
assert.equal(acceptedFoundCompanyView(ticket,reply,state),true);
const copy=x=>JSON.parse(JSON.stringify(x));
for(const mutate of [
 (a,b,t)=>{a.firms[0].name="fixture new"},
 (a,b,t)=>{b.firms.push({...b.firms[1]})},
 (a,b,t)=>{b.firms[1].mine=false},
 (a,b,t)=>{b.firms[1].city=1},
 (a,b,t)=>{b.firms[1].sector=7},
 (a,b,t)=>{b.firms[1].name="other"},
 (a,b,t)=>{b.firms=[{...b.firms[1]},{name:"other",mine:false}]},
 (a,b,t)=>{b.replay=true},
 (a,b,t)=>{delete b.replay},
 (a,b,t)=>{b.error="refusal"},
 (a,b,t)=>{b.worldVersion=a.worldVersion},
 (a,b,t)=>{b.preview=true},
 (a,b,t)=>{b.visualReturnScope="b".repeat(64)},
 (a,b,t)=>{b.me.cid="other"},
 (a,b,t)=>{b.me.generation++},
 (a,b,t)=>{a.worldVersion=undefined},
 (a,b,t)=>{t.scope="wrong"},
 (a,b,t)=>{t.snapshot={...a}},
 (a,b,t)=>{b.firms=[]}
]){
 const a=copy(before),b=copy(reply),t={...ticket,snapshot:a};mutate(a,b,t);assert.equal(acceptedFoundCompanyIndex(a,b,t,"fixture new"),null,mutate.toString())
}
for(const change of [{choiceEpoch:8},{roleCurrent:false},{ready:false},{snapshot:before},{tab:3},{city:1},{sector:8},{firm:1}]){
 assert.equal(acceptedFoundCompanyView(ticket,reply,{...state,...change}),false)
}
assert.equal(acceptedFoundCompanyView(null,reply,state),false);
assert.equal(acceptedFoundCompanyIndex(before,reply,ticket,""),null);
const block=candidate.slice(candidate.indexOf("const register=button(box,formalCompany?'登记新企业'"),candidate.indexOf("}else el(body,'p','切换至金融"));
assert(block.includes("const reply=await companyCheckout.purchase(companyTicket")&&block.includes("acceptedFoundCompanyView")&&block.includes("acceptedFoundCompanyIndex")&&block.includes("at(reply.firms[index]);show(2)"));
assert.equal((block.match(/companyCheckout\.purchase\(/g)||[]).length,1);
assert(!/travel\(|openDestinationFinder|preparePickup|租赁合同.*sync/.test(block));
assert(candidate.includes("if(command.type==='apply'||command.type==='found'&&!(world63OwnerPlay&&!world63ReadOnly&&data.preview===false))tab=3;"));
assert(candidate.includes("!world63ReadOnly&&data?.preview===false&&!data.me?.suspended&&!data.me?.incident"));
assert(candidate.includes("原经营费用提示 12/日（非已核商铺租约报价）"));
console.log("actual full source inverse/syntax 2, wrong parents 2, 29 pure no-selection cases; no transaction or navigation");
