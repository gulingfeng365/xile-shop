import{readFileSync}from'node:fs';import{gunzipSync}from'node:zlib';import{spawnSync}from'node:child_process';import{createHash}from'node:crypto';import assert from'node:assert/strict';
import{stageR1263OrdinaryVisualPublicBrakePlan}from'./compose-r1263-ordinary-visual-public-brake-full.mjs';import{prepareR1263MallCommonEntry,combineR1263MallClockEntry}from'./compose-r1263-mall-common-model.mjs';import{stageR1263RetailModelClockFloorEntry}from'./compose-r1263-retail-model-clock-floor.mjs';import{visitorEdits}from'./compose-r1260-retail-model-visual-clock-floor.mjs';import{combineOrdinaryIndoorEntries}from'./compose-r1263-ordinary-indoor-full.mjs';import{stageR1263FreightPublicDoor,freightPublicDoorEdits}from'./stage-r1263-freight-public-door.mjs';import{combineFreightCity,expectedR1263OrdinaryIndoorFreight}from'./compose-r1263-ordinary-indoor-freight-full.mjs';
const [planPath,entryPath,workerPath,workforcePath,statsPath]=process.argv.slice(2),read=x=>readFileSync(x,'utf8'),H=x=>createHash('sha256').update(x).digest('hex'),entry=read(entryPath),worker=read(workerPath),main='world63-map296-entry.mjs',planRaw=read(planPath),p0=expectedR1263OrdinaryIndoorFreight;
const orig=new Map([[main,entry],['worker.js',worker],['pop-formal-workforce-capacity-runtime.mjs',read(workforcePath)],['world63-statistics-runtime.mjs',read(statsPath)]]);
const ordinary=await stageR1263OrdinaryVisualPublicBrakePlan({originalModules:orig,planRaw}),mall=await prepareR1263MallCommonEntry(entry,worker),clock=await stageR1263RetailModelClockFloorEntry(entry),indoor=await combineR1263MallClockEntry(entry,mall.entry,clock.entry,visitorEdits),wide=await combineOrdinaryIndoorEntries(entry,ordinary.get(main),indoor.entry),q=await combineFreightCity(entry,wide.entry,freightPublicDoorEdits),city=q.city;
const asset=(s,n)=>{const k=JSON.stringify('/'+n)+':"',i=s.indexOf(k)+k.length;return gunzipSync(Buffer.from(s.slice(i,s.indexOf('"',i)),'base64')).toString()};
const prior=stageR1263FreightPublicDoor(asset(entry,'city2d.js'));assert.equal(prior.city,asset(q.freightEntry,'city2d.js'));assert.deepEqual(q.proof,p0.cityProof);assert.equal(H(q.entry),p0.candidate.changed.find(x=>x.name===main).sha);
assert.ok(q.proof.spans.every(x=>x.original===x.ordinaryIndoor&&x.freight===x.combined));
for(const s of [q.entry,city])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:s}).status,0);
await assert.rejects(()=>combineFreightCity(entry,wide.entry+' ',freightPublicDoorEdits));await assert.rejects(()=>combineFreightCity(entry+' ',wide.entry,freightPublicDoorEdits));
// Reuse actual previously reviewed native public-door control contract on
// the final composed city; local fixtures only, no player or website.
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

console.log(JSON.stringify({actualEntry:H(q.entry),actualCity:H(city),fourExactSemanticSpans:true,syntaxNewlyAffected:2,tamperedParentsDenied:2,fullParentInverse:true,oldFreightContractsOnCombinedCity:true,mayAuthorizePickup:false,sourceOnly:true,officialAcceptance:false}));