import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {stageActiveRentalPickupStatus,activeSpans,priorPrepaymentSpans} from './stage-r1278-active-rental-pickup-status.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8'),m=[...entry.matchAll(/"\/([^"]+?\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].find(x=>x[1]==='city2d-society.js'),raw=zlib.gunzipSync(Buffer.from(m[2],'base64')).toString();
const active=stageActiveRentalPickupStatus(raw),joint=stageActiveRentalPickupStatus(raw,'joint');
const source=activeSpans[0][1].replaceAll('export function ','function ');
const label=Function(source+'return activeRentalPickupNotice')();
const scope='a'.repeat(64);
function inputs({parking=null,absent=false}={}){
 const title={plate:'fixture-only',purchased:100,model:1,city:0,rentedUntil:100000,...(absent?{}:{vehicleParking:parking})};
 const snapshot={me:{cid:'fixture-role',caravan:title},preview:false,readOnly:true,worldVersion:9,visualReturnScope:scope};
 const context={owner:true,readOnly:false,ready:true,scope,cid:'fixture-role',generation:1,scene:2,traffic:3,city:0,crew:'0,0',now:5000,worldMs:200};
 const previous={snapshot,scope,cid:'fixture-role',generation:1,scene:2,traffic:3,city:0,crew:'0,0',at:4000};
 return {snapshot,title,previous,context}
}
const call=x=>label(x.snapshot,x.title,x.previous,x.context),pending=/^正式提车位置待同步/,verified=/^最近一次已核实本人租约：正式停车位置记录为空/,missing=/^最近一次已核实本人租约未提供正式停车位置/;
let testCount=0;
function check(fn,expect,opts){let x=inputs(opts);fn?.(x);let q=call(x);if(expect instanceof RegExp)assert.match(q,expect);else assert.equal(q,expect);testCount++}
check(null,verified);check(null,missing,{absent:true});
check(x=>x.context.ready=false,pending);check(x=>x.previous=null,pending);
check(x=>x.context.now=x.previous.at+30000,verified);
check(x=>x.context.now=x.previous.at+30001,pending);check(x=>x.context.now=x.previous.at-1,pending);
check(x=>x.previous.at=-1,pending);check(x=>x.previous.at=NaN,pending);
check(x=>x.previous.snapshot={...x.snapshot},pending);check(x=>x.previous.scope='b'.repeat(64),pending);
check(x=>x.previous.generation++,pending);check(x=>x.previous.scene++,pending);check(x=>x.previous.traffic++,pending);
check(x=>x.previous.city++,pending);check(x=>x.previous.crew='1,0',pending);check(x=>x.previous.cid='previous',pending);
check(x=>x.snapshot.preview=true,pending);check(x=>x.snapshot.readOnly=false,pending);check(x=>x.snapshot.worldVersion=0,pending);
check(x=>x.snapshot.visualReturnScope='b'.repeat(64),pending);check(x=>x.context.worldMs=undefined,pending);
check(x=>x.context.worldMs=99,pending);check(x=>x.context.worldMs=x.title.rentedUntil,null);
check(x=>x.context.owner=false,null);check(x=>x.context.readOnly=true,null);
check(x=>x.snapshot.me.caravan={...x.title},null);check(x=>x.title.rentedUntil=0,null);
check(x=>x.title.waterIncident={stage:'stalled'},null);check(x=>x.title.waterIncident={recoveryDeparturePending:true},null);
check(null,null,{parking:{status:'parked',pose:{x:2,y:3,angle:0}}});check(null,null,{parking:{status:'driving'}});
check(null,null,{parking:{status:'stopped'}});check(null,null,{parking:{status:'unknown'}});
// Execute only the exact mounted original/candidate display fragment, not UI
// runtime or a game environment. This guards the original rental/owned if/else.
function fragmentRows(fragment,{rental=true,owner=true,readOnly=false,parking=null,paid=false,absent=false}={}){
 const x=inputs({parking,absent}),car=x.title;car.invoice={total:999};car.insuredUntil=999999;if(paid)car.paid=888;
 const render=Function('x','label',`
  const rows=[],car=x.title,data=x.snapshot,intro={},dialog={open:true},tab=9,
   world63OwnerPlay=x.owner,world63ReadOnly=x.readOnly,rental=x.rental,insurance=false,
   navigator={onLine:true},lastVerifiedOverview=x.previous,visualReturnScope=x.context.scope,sceneWakeEpoch=x.context.scene,
   trafficFocusEpoch=x.context.traffic,city=x.context.city,mapScopeReadState='confirmed',sessionRejected=false,overviewRecovery=false,
   overviewAuthRejected=false,busy=false,pending=null,commandQueue=[],visualReturnPending=false,sceneWakePending=false,sceneAsleep=false,
   document={hidden:false},performance={now:()=>x.context.now},roleGeneration=()=>x.context.generation,
   overviewCrew=()=>x.context.crew,readPublicClock=()=>({worldMs:x.context.worldMs}),rentalTimeText=()=> 'ORIGINAL RENTAL DURATION',
   yuan=x=>String(x),activeRentalPickupNotice=label;
  let rentalPickupStatusTick=null;
  const el=(parent,tag,text)=>{const row={textContent:text,hidden:false,isConnected:true,setAttribute(){}};rows.push(row);return row};
  ${fragment}
  return rows.filter(r=>!r.hidden).map(r=>r.textContent);
 `);
 x.owner=owner;x.readOnly=readOnly;x.rental=rental;x.context.owner=owner;x.context.readOnly=readOnly;
 x.snapshot.now=200;return render(x,label)
}
for(const opt of [{parking:{status:'parked'}},{owner:false},{readOnly:true},{rental:false},{rental:false,paid:true}]){
 const before=fragmentRows(activeSpans[3][0],opt),after=fragmentRows(activeSpans[3][1],opt);
 assert.deepEqual(after,before);testCount++;
}
const beforeOwn=fragmentRows(activeSpans[3][0],{}),afterOwn=fragmentRows(activeSpans[3][1],{});
assert.deepEqual(beforeOwn,['ORIGINAL RENTAL DURATION']);assert.equal(afterOwn.length,2);assert.equal(afterOwn[0],beforeOwn[0]);assert.match(afterOwn[1],verified);testCount++;
const absentRows=fragmentRows(activeSpans[3][1],{absent:true});assert.equal(absentRows.length,2);assert.match(absentRows[1],missing);testCount++;

for(const a of [active,joint]){
 const p=spawnSync(process.execPath,['--input-type=module','--check'],{input:a});assert.equal(p.status,0,p.stderr.toString());
 assert.ok(a.includes("button(intro,world63OwnerPlay?'导航去提车':'驾驶营运车',()=>{dialog.close();dispatchCar(car.model)},expired||insurance);"));
 assert.ok(a.includes("if(rental)action(intro,'还车，不退当日租金','returnCar',{plate:car.plate},!!releaseReason);"));
 assert.ok(a.includes("action(row,'确认支付 '+yuan(price),type,{model,price,city},cannotPay(price));"));
 assert.ok(a.includes('data?.me?.caravan!==car'));assert.ok(a.includes("navigator.onLine!==false"));
 assert.ok(a.includes('catch{rentalStatus.hidden=true}}'));
}
for(const [before,after] of priorPrepaymentSpans){assert.ok(active.includes(before));assert.ok(joint.includes(after))}
assert.throws(()=>stageActiveRentalPickupStatus(raw+' '));assert.throws(()=>stageActiveRentalPickupStatus(raw,'invalid'));
console.log('PASS',testCount,'pure rental status cases, exact 7+3 spans both orders/inverse and 2 complete module syntax; original actions unchanged');
