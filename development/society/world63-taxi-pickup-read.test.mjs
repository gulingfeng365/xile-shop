import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeTaxiPickupRead } from './world63-taxi-pickup-read.mjs';
import { readSyntheticTaxiPickupDirectory } from './world63-taxi-pickup-directory.mjs';

const role={scope:'isolated:scope',world:'world:1',generation:3},foot={x:20,y:24,layer:0},topology='topo:1';
const place={id:'fixture:door',name:'合成上客点（不是正式运营）',public:true,closed:false,layer:0};
const row={id:'fixture:curb',placeId:place.id,foot,topologyRevision:topology,synthetic:true,enabled:true,use:'pickup',validFrom:10,validUntil:10000};
const access={foot,placeId:place.id,topologyRevision:topology,sameLevel:true,publicWalkingConnection:true,
 surface:'roadside-footway',motorLane:false,lawfulVehicleCurb:true,blocked:false};
function testRead(overrides={}){
 const base={source:'isolated',readPrincipal:()=>role,readTopology:()=>topology,readClock:()=>3500,
  readDirectory:filters=>readSyntheticTaxiPickupDirectory([row],{...filters,findPublicPlace:()=>place,inspectAccess:()=>access}),
  captureFrame:({principal,pickupId,foot,topologyRevision})=>({
   source:'isolated',principal,pickupId,foot,topologyRevision,observedAt:3499,
   reachable:true,accessComplete:true,supplyComplete:true,eligibleCount:1}),...overrides};
 return makeTaxiPickupRead(base)(row.id);
}
const sample=overrides=>({source:'isolated',principal:role,pickupId:row.id,foot,topologyRevision:topology,
 observedAt:3499,reachable:true,accessComplete:true,supplyComplete:true,eligibleCount:1,...overrides});

test('Default is explicitly not connected and does not read account, records, or vehicles',async()=>{
 const fail=()=>assert.fail('unexpected read');
 const read=makeTaxiPickupRead({readPrincipal:fail,readDirectory:fail,captureFrame:fail});
 assert.deepEqual(await read(row.id),{state:'not-connected',pickup:null,reachable:null,availability:'unknown'});
});
test('Even with server-role/clock inputs, R137 official directory is empty before capture',async()=>{
 const result=await makeTaxiPickupRead({source:'operator-committed',readPrincipal:()=>role,readTopology:()=>topology,
  readClock:()=>3500,captureFrame:()=>assert.fail('supply must not be read before official curb exists')})(row.id);
 assert.equal(result.state,'not-connected');
 assert.equal(result.availability,'unknown');
});
test('Real formal catalog styles v-sun/v-stream are not registered curb IDs; paint is not supply',async()=>{
 const official=makeTaxiPickupRead({source:'operator-committed',readPrincipal:()=>role,readTopology:()=>topology,
  readClock:()=>3500,captureFrame:()=>assert.fail('unregistered styles may not reach supply')});
 for(const model of ['v-sun','v-stream'])assert.equal((await official(model)).state,'not-connected');
 await unequalRead({source:'isolated',observedAt:3499,shape:'v-sun',eligibleCount:1},'checking');
});
async function unequalRead(frame,expected='checking'){
 const result=await testRead({captureFrame:()=>frame});
 assert.equal(result.state,expected);
 assert.equal(result.availability,'unknown');
 return result;
}
test('Validated same scope and same accessible curb: snapshot one/no eligible car, not an assignment',async()=>{
 const available=await testRead({captureFrame:()=>sample({quote:8,vehicleId:'internal-only',account:'private'})});
 assert.deepEqual(available,{state:'ready',pickup:{id:row.id,name:place.name},reachable:true,availability:'available-now',synthetic:true});
 assert.equal((await testRead({captureFrame:()=>sample({eligibleCount:0})})).availability,'unavailable-now');
});
test('Incomplete, nonauthority, stale or future frame cannot report no cars, or advertise one',async()=>{
 for(const patch of [{supplyComplete:false,eligibleCount:0},{source:'browser-paint'},
  {observedAt:499},{observedAt:3501},{foot:{...foot,x:21}},{pickupId:'fixture:other'},
  {principal:{...role,generation:2}},{topologyRevision:'topo:2'},{eligibleCount:-1}]){
  await unequalRead(sample(patch));
 }
});
test('A current role change during the read drops access and supply',async()=>{
 let calls=0;
 const result=await testRead({readPrincipal:()=>++calls===1?role:{...role,scope:'other:role'}});
 assert.equal(result.state,'not-authorized');
 assert.equal(result.pickup,null);
 assert.equal(result.availability,'unknown');
});
test('A reachable label is not inferred from an objectively blocked curb or stale directory',async()=>{
 const result=await unequalRead(sample({reachable:false}),'not-reachable');
 assert.equal(result.reachable,false);
 const expired=await testRead({readDirectory:f=>readSyntheticTaxiPickupDirectory([{...row,validUntil:3500}],
  {...f,findPublicPlace:()=>place,inspectAccess:()=>access}),captureFrame:()=>assert.fail('expired registration')});
 assert.equal(expired.state,'not-connected');
});
test('A synthetic directory/supply cannot be promoted by changing the handler to formal source',async()=>{
 const result=await testRead({source:'operator-committed',captureFrame:()=>assert.fail('isolated point may not map to formal source')});
 assert.equal(result.state,'not-connected');
 assert.ok(!('synthetic' in result));
});
test('No externally supplied location and no raw quote/assignment fields',async()=>{
 const read=makeTaxiPickupRead({source:'isolated',readPrincipal:()=>assert.fail('shape must be rejected before auth')});
 const result=await read({id:row.id,x:20,y:24});
 // Even disabled/misconfigured implementations do not accept raw position input.
 assert.equal(result.state,'invalid-pickup');
});

test('No pickup metadata escapes before a producer can complete the final identity check',async()=>{
 const result=await testRead({captureFrame:null});
 assert.deepEqual(result,{state:'checking',pickup:null,reachable:null,availability:'unknown',synthetic:true});
});
