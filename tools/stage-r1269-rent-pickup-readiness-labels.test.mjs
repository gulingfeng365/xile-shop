import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {stageRentPickupReadinessLabels} from "./stage-r1269-rent-pickup-readiness-labels.mjs";
const raw=await readFile(process.argv[2],"utf8"),candidate=stageRentPickupReadinessLabels(raw);
assert.throws(()=>stageRentPickupReadinessLabels(raw+"\n"));
for(const s of [raw,candidate]){const q=spawnSync(process.execPath,["--input-type=module","--check"],{input:s,encoding:"utf8"});assert.equal(q.status,0,q.stderr)}
function readiness(source,fixture){
 const a=source.indexOf("const dealerMoney="),b=source.indexOf("// #1333.",a);assert(a>=0&&b>a);
 const msgs=[],actions=[],node=()=>({setAttribute(){},addEventListener(){}}),api=new Function(source.slice(a,b)+"return {mountOriginalDealerReadiness,dealerTransactionReadiness}")();
 const result=api.mountOriginalDealerReadiness({data:fixture,city:0,card:(...x)=>(msgs.push(x),node()),el:(_h,k,...x)=>(msgs.push([k,...x]),node()),button:(_h,label,fn)=>(actions.push({label,fn}),node()),
 visitDelivery(){throw Error("not automatic")},refresh(){throw Error("not automatic")},active:()=>true,current:()=>true});
 return {msgs,actions:actions.map(x=>x.label),readiness:result.view,canPay:[110,111,0].map(n=>result.canPay(n))}
}
const offerSource=s=>{const a=s.indexOf("for(const [type,label,price] of [['registerCar','全款购车',q.total],['rentCar','日租',q.daily]])"),b=s.indexOf("\n    });return",a);assert(a>=0&&b>a);return s.slice(a,b)};
function offers(s,{formal=true,active="rentCar",blocked=false}={}){
 const trace=[],q={total:67422,daily:110},city=0,model=1,price=active==="rentCar"?110:67422;
 const api=new Function("city","model","q","offer","el","row","towns","name","label","yuan","funds","world63OwnerPlay","address","action","cannotPay","button","data","render","body",offerSource(s));
 const offer=[city,model,active,price].join("/");
 api(city,model,q,offer,(_r,k,msg)=>trace.push(["display",k,msg]),{},["喜乐城"],"云雀小车","",n=>String(n),1000,formal,()=>({name:"原货运业务"}),(_r,label,type,args,disabled)=>trace.push(["action",label,type,args,disabled]),()=>blocked,(_r,label,fn,disabled)=>trace.push(["button",label,disabled]),{paused:false},()=>{throw Error("not automatic")},{querySelector(){throw Error("not automatic")}});
 return trace
}
function fixture(){const firms=Array.from({length:12},()=>null);firms[8]={city:0,sector:8,open:true,sealed:false};return {me:{},paused:false,account:{deposit:110,frozen:false},firms}}
for(const modify of [x=>x,x=>(x.account=null,x),x=>(x.account.frozen=true,x),x=>(x.account.deposit=109,x),x=>(x.paused=true,x),x=>(x.me.caravan={},x),x=>(x.firms[8].open=false,x)]){
 const x=modify(fixture()),a=readiness(raw,x),b=readiness(candidate,x);assert.deepEqual(a.readiness,b.readiness);assert.deepEqual(a.canPay,b.canPay);assert.deepEqual(a.actions,b.actions);
 assert(b.msgs.flat().some(x=>typeof x==="string"&&x.includes("本页未核实正式提车位或车辆位置")));
 assert(b.msgs.flat().some(x=>typeof x==="string"&&x.includes("支付成功不代表已有可提车的正式车位")));
}
for(const formal of [true,false])for(const active of ["rentCar","registerCar"])for(const blocked of [true,false]){
 const opt={formal,active,blocked},a=offers(raw,opt),b=offers(candidate,opt);assert.deepEqual(a.filter(x=>x[0]!=="display"),b.filter(x=>x[0]!=="display"));
 if(formal&&active==="rentCar"){const i=b.findIndex(x=>x[0]==="display"&&x[2].includes("本页未核实正式提车位或车辆实际位置")),j=b.findIndex(x=>x[0]==="action"&&x[2]==="rentCar");
  assert(i>=0&&j>i&&b[i][2].includes("公共入口，也不保证立即可提车"));assert.deepEqual(b[j],["action","确认支付 110","rentCar",{model:1,price:110,city:0},blocked]);
 }else assert.deepEqual(a,b);
}
console.log(JSON.stringify({wholeSyntax:2,readinessCases:7,actualOfferCases:8,originalPaymentGuardAndCommandUnchanged:true,warningBeforePayment:true,gameRun:false}));
