import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {stageR1279RentalPrepaymentDisclosure} from './stage-r1279-rental-prepayment-disclosure.mjs';
import {priorPrepaymentSpans,activeSpans} from './stage-r1278-active-rental-pickup-status.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8'),m=[...entry.matchAll(/"\/([^"]+?\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].find(x=>x[1]==='city2d-society.js'),raw=zlib.gunzipSync(Buffer.from(m[2],'base64')).toString();
const next=stageR1279RentalPrepaymentDisclosure(raw);
for(const p of [raw,next])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:p}).status,0);
for(const [a,b] of priorPrepaymentSpans){assert.equal(raw.split(a).length,2);assert.equal(next.split(b).length,2)}
for(const [,b] of activeSpans)assert.equal(next.split(b).length,2);
assert.throws(()=>stageR1279RentalPrepaymentDisclosure(raw+' '));assert.throws(()=>stageR1279RentalPrepaymentDisclosure(next));
const offerStart="if(offer===ref){",offerTail="}else button(row,label+' '+yuan(price),()=>{offer=ref;render();body.querySelector('[data-listing=\"'+model+'\"]').scrollIntoView({block:'nearest'})},data.paused||cannotPay(price))";
function offerBranch(s){const span=s.indexOf(priorPrepaymentSpans[2][s===raw?0:1]),start=s.lastIndexOf(offerStart,span),end=s.indexOf(offerTail,span)+offerTail.length;assert.ok(span>start&&start>=0&&end>span);return s.slice(start,end)}
const before=offerBranch(raw),after=offerBranch(next);
assert.equal(before.replace(priorPrepaymentSpans[2][0],priorPrepaymentSpans[2][1]),after);
function offerRows(fragment,{owner=true,type='rentCar',offerSelected=true,funds=110,price=110,paused=false}={}){
 return Function('owner','type','offerSelected','funds','price','paused',`
 const rows=[],world63OwnerPlay=owner,data={paused},city=0,name='fixture',label=type==='rentCar'?'日租':'购入',model=1,towns=['测试'],row={},ref='test',offer=offerSelected?ref:null,
 el=(row,tag,text)=>rows.push(['text',text]),action=(row,text,type,args,disabled)=>rows.push(['action',text,type,args,disabled]),
 button=(row,text,fn,disabled)=>rows.push(['button',text,!!disabled]),yuan=n=>String(n),address=()=>({name:'测试原登记点'}),
 cannotPay=n=>funds<n,render=()=>{},body={};
 ${fragment}
 return rows;
 `)(owner,type,offerSelected,funds,price,paused)
}
let tests=0;
for(const opts of [{},{funds:0},{type:'buyCar'},{owner:false},{offerSelected:false},{offerSelected:false,paused:true},{offerSelected:false,funds:0}]){
 const a=offerRows(before,opts),b=offerRows(after,opts),isRental=opts.type!=='buyCar'&&opts.owner!==false&&opts.offerSelected!==false;
 assert.deepEqual(b.filter(r=>r[0]!=='text'),a.filter(r=>r[0]!=='text'));
 if(isRental){assert.equal(a.length,b.length);assert.match(b.find(r=>r[0]==='text'&&r[1].includes('日租只取得使用权'))[1],/本页未核实正式提车位或车辆实际位置/)}else assert.deepEqual(a,b);
 tests++;
}
function readiness(source,fixture){
 const a=source.indexOf("const dealerMoney="),b=source.indexOf("// #1333.",a);assert(a>=0&&b>a);
 const msgs=[],actions=[],node=()=>({setAttribute(){},addEventListener(){}}),api=new Function(source.slice(a,b)+"return {mountOriginalDealerReadiness,dealerTransactionReadiness}")();
 const result=api.mountOriginalDealerReadiness({data:fixture,city:0,card:(...x)=>(msgs.push(x),node()),el:(_h,k,...x)=>(msgs.push([k,...x]),node()),button:(_h,label,fn)=>(actions.push({label,fn}),node()),
 visitDelivery(){throw Error("not automatic")},refresh(){throw Error("not automatic")},active:()=>true,current:()=>true});
 return {msgs,actions:actions.map(x=>x.label),readiness:result.view,canPay:[110,111,0].map(n=>result.canPay(n))}
}

function fixture(){const firms=Array.from({length:12},()=>null);firms[8]={city:0,sector:8,open:true,sealed:false};return {me:{},paused:false,account:{deposit:110,frozen:false},firms}}
for(const modify of [x=>x,x=>(x.account=null,x),x=>(x.account.frozen=true,x),x=>(x.account.deposit=109,x),x=>(x.paused=true,x),x=>(x.me.caravan={},x),x=>(x.firms[8].open=false,x)]){
 const x=modify(fixture()),a=readiness(raw,x),b=readiness(next,x);assert.deepEqual(a.readiness,b.readiness);assert.deepEqual(a.canPay,b.canPay);assert.deepEqual(a.actions,b.actions);
 assert(b.msgs.flat().some(x=>typeof x==="string"&&x.includes("本页未核实正式提车位或车辆位置")));
 assert(b.msgs.flat().some(x=>typeof x==="string"&&x.includes("支付成功不代表已有可提车的正式车位")));tests++;
}
assert.ok(next.includes("if(rental)action(intro,'还车，不退当日租金','returnCar',{plate:car.plate},!!releaseReason);"));
assert.ok(next.includes("action(row,'确认支付 '+yuan(price),type,{model,price,city},cannotPay(price));"));
assert.ok(next.includes("return Object.freeze({view,canPay(price){return dealerTransactionReadiness(data,city,price).ready}});"));
console.log('PASS',tests,'mounted offer/readiness pure fixture scenarios; exact three text-only spans/inverse, existing active lease status/return intact, full syntax');
