import fs from 'node:fs';import zlib from 'node:zlib';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {stageR1263FreightPublicDoor,freightPublicDoorEdits} from './stage-r1263-freight-public-door.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');assert.equal(sha(entry),'966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d');const s=[...entry.matchAll(/"([^"]+\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].find(r=>r[1]==='/city2d.js');const original=zlib.gunzipSync(Buffer.from(s[2],'base64')).toString('utf8'),staged=stageR1263FreightPublicDoor(original),city=staged.city;
assert.equal(staged.candidateSHA,'6ea0170c36cea0665c862b50d56ea4772f9018a21a233cc66c282a3bd3d5b1ce');assert.equal(staged.candidateBytes,964379);for(const v of [original,city])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:v}).status,0);assert.throws(()=>stageR1263FreightPublicDoor(original+'\n'));assert.throws(()=>stageR1263FreightPublicDoor(city));
const section=(start,end)=>{const i=city.indexOf(start),j=city.indexOf(end,i+start.length);assert(i>=0&&j>i);return city.slice(i,j)};
const helpers=section('function resolveVehicleDeliveryCounter(','// Only Finder display/search'),mark=section('function markRegisteredPickup(','function guideParkedCar('),filter=freightPublicDoorEdits[3].after;
const create=new Function('o',`const calls=o.calls,scope="a".repeat(64),record={city:0,model:1,plate:"测·99999",key:"formal-title"},target={id:"district-0-8",i:9399,j:11597,name:"喜乐城货运站"};
 const address=(city,sector)=>city===0&&sector===8?target:null,world={},world63OwnerPlay=true,document={hidden:o.hidden},inDetention=()=>!!o.detained,drivingRegistered=o.driving,travelling=()=>!!o.travelling,indoor=()=>false,car=false,cab=false,bridgeRide=false,passage=false,cycleRide=false;
 const title={city:0,model:1,plate:"测·99999",vehicleParking:null,...o.title},society={visualReturnScope:()=>o.scopeBad?"no":scope,live:()=>o.live!==false,sessionRejected:()=>!!o.rejected,tradeSnapshot:()=>({me:{caravan:title}})};
 const rebuilt=o.old?null:{measuredKey:k=>k==="door:district-0-8"&&o.indexed!==false,world:{door:id=>o.signedDoor??null}};
 const intro={textContent:""},$=id=>id==="society"?{close:()=>calls.push(["close"])}:intro;
 const freightPickupCounter=(w,id)=>{calls.push(["counter",id]);return o.counter??null;},resolveMapAccess=(name,point)=>({name,point,approximate:false});
 const registeredTitle=()=>o.invalid?null:record,projectRegisteredParking=()=>o.parked??null,currentWetVehicle=()=>o.wet??null,guideWalkingDestination=(...x)=>calls.push(["wet",...x]),tell=t=>calls.push(["tell",t]),guideParkedCar=(p,model,key)=>{calls.push(["actual",p,model,key]);return true},openDestinationFinder=(...x)=>calls.push(["finder",...x]);
 ${helpers}\n${mark}
 const alias=()=>{const native=[{key:"pickup:district-0-8"},{key:"ordinary"}],known=new Set();${filter};return legacy.map(q=>q.key)};
 return{target,record,intro,open:openIndexedFreightPublicDoor,mark:markRegisteredPickup,delivery:openVehicleDeliveryRoute,counter:currentFreightPickupCounter,alias};
`);
const fixture=o=>{const calls=[],x=create({...o,calls});return{x,calls}};
let p=fixture({});assert.equal(p.x.mark(1),false);assert.deepEqual(p.calls,[["close"],["finder",null,"district-0-8",false]]);assert.match(p.x.intro.textContent,/正式提车车位尚未核实/);
for(const o of [{title:{vehicleParking:{status:"parked"}}},{title:{waterIncident:{recoveryDeparturePending:true}}},{title:{plate:"other"}},{title:{model:0}},{title:{city:1}},{driving:"active"},{travelling:true},{invalid:true},{indexed:false},{old:true},{scopeBad:true},{live:false},{hidden:true},{rejected:true},{detained:true}]){let z=fixture(o);z.x.mark(1);assert(!z.calls.some(c=>c[0]==="finder"||c[0]==="actual"))}
let good=fixture({parked:{spot:{x:1,y:2}}});assert.equal(good.x.mark(1),true);assert.deepEqual(good.calls,[["actual",{x:1,y:2},1,"formal-title"]]);
let wet=fixture({wet:{entry:{x:1,y:2},pose:{x:3,y:4}}});wet.x.mark(1);assert(wet.calls.some(x=>x[0]==="wet"));assert(!wet.calls.some(x=>x[0]==="finder"));
let direct=fixture({});assert.equal(direct.x.delivery(direct.x.target),true);assert.deepEqual(direct.calls,[["close"],["finder",null,"district-0-8",false]]);
for(const target of [{id:"district-0-7",i:9399,j:11597,name:"other"},{...direct.x.target,i:1},{...direct.x.target,j:1},{...direct.x.target,name:"other"},{id:"district-63-8",i:1,j:1,name:"other"}]){let z=fixture({});assert.equal(z.x.delivery(target),false);assert.deepEqual(z.calls,[])}
const counter={id:"district-0-8",city:0,name:"喜乐城货运站 · 提车办事点",point:[10,20],apron:{id:"freight-apron"}},sameDoor={id:counter.id,point:[10,20]};
let verified=fixture({counter,signedDoor:sameDoor});assert.equal(verified.x.delivery(verified.x.target),true);assert(verified.calls.some(c=>c[0]==="finder"&&c[1]?.selected?.id==="district-0-8"));assert.deepEqual(verified.x.alias(),["pickup:district-0-8","ordinary"]);
let mismatch=fixture({counter,signedDoor:{...sameDoor,point:[20,30]}});assert.deepEqual(mismatch.x.alias(),["ordinary"]);assert.equal(mismatch.x.counter({},counter.id),null);
let unknown=fixture({counter});assert.deepEqual(unknown.x.alias(),["ordinary"]);assert.deepEqual(unknown.calls,[]);
let unindexed=fixture({indexed:false,counter});assert.deepEqual(unindexed.x.alias(),["pickup:district-0-8","ordinary"]);assert.deepEqual(unindexed.calls,[]);
let deferred=fixture({counter,signedDoor:sameDoor,hidden:true});assert.equal(deferred.x.delivery(deferred.x.target),false);assert.deepEqual(deferred.calls,[]);
const {city:unused,...proof}=staged;console.log(JSON.stringify({...proof,syntax:2,negativeSource:2,staticEventContracts:"initial title/no formal pose, valid positive, stale/wet/active/no index, exact target, matched/unmatched/unresident counter and duplicate aliases"}));
