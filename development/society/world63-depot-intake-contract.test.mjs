import assert from 'node:assert/strict';
import test from 'node:test';

// Isolation-only reference for an authenticated intake service that does not
// exist in R117. Operator/physics evidence must come from that trusted
// internal service; client JSON is not an implementation of readIntake.
function planIntake(cmd, identity, state, readIntake){
 const no=(why)=>({mode:'deny',why});
 const {eventId}=cmd??{};
 if(!eventId||Object.keys(cmd).some(k=>k!=='eventId'))return no('request-is-not-evidence');
 if(!identity?.scope||!identity?.epoch||identity.epoch!==state.epoch)return no('identity');
 const event=readIntake(eventId);
 if(!event||event.id!==eventId||event.epoch!==state.epoch||event.scope!==identity.scope||
    event.kind!=='depot.intake.confirmed'||!event.vehicleId||!event.bayId||
    !Number.isSafeInteger(event.vehicleRevision)||!Number.isSafeInteger(event.bayRevision))
  return no('unconfirmed-or-mismatched-intake');
 const {vehicleId,bayId,vehicleRevision,bayRevision}=event;
 const vehicle=state.vehicles.get(vehicleId),bay=state.bays.get(bayId);
 if(!vehicle||!bay||vehicle.scope!==identity.scope||bay.depot!==event.depot)return no('not-entitled');
 const previous=state.receipts.get(eventId);
 if(previous)return previous.scope===identity.scope&&previous.vehicleId===vehicleId&&previous.bayId===bayId
  ?{mode:'receipt',receipt:previous}:no('intake-id-conflict');
 if(vehicle.state!=='released-to-driver'||vehicle.bay!==null||vehicle.revision!==vehicleRevision||
    bay.occupant!==null||bay.revision!==bayRevision)return no('changed-intake-snapshot');
 // Only a bound conditional batch may consume this plan. Equality alone at
 // read time must never authorize the subsequent write.
 return {mode:'conditional-write',where:{epoch:state.epoch,unusedEventId:eventId,
  vehicle:{id:vehicleId,scope:identity.scope,state:'released-to-driver',bay:null,revision:vehicleRevision},
  bay:{id:bayId,depot:event.depot,occupant:null,revision:bayRevision}},
  next:{vehicle:{state:'depot-custody',bay:bayId,revision:vehicleRevision+1},
   bay:{occupant:vehicleId,revision:bayRevision+1},receipt:{scope:identity.scope,vehicleId,bayId}}}
}
test('only trusted confirmed intake binds both independently changing resources',()=>{
 const identity={epoch:'world',scope:'player-CID'};
 const event={id:'sealed-intake',kind:'depot.intake.confirmed',...identity,
  vehicleId:'vehicle',bayId:'bay',vehicleRevision:7,bayRevision:5,depot:'xile-freight'};
 const cmd={eventId:event.id};
 const state={epoch:'world',vehicles:new Map([['vehicle',{scope:identity.scope,state:'released-to-driver',bay:null,revision:7}]]),
  bays:new Map([['bay',{depot:event.depot,occupant:null,revision:5}]]),receipts:new Map()};
 const lookup=id=>id===event.id?event:null;
 assert.equal(planIntake({...cmd,pose:[1,2]},identity,state,lookup).mode,'deny');
 assert.equal(planIntake(cmd,identity,state,()=>null).why,'unconfirmed-or-mismatched-intake');
 assert.equal(planIntake(cmd,{...identity,scope:'other'},state,lookup).mode,'deny');
 const expected=planIntake(cmd,identity,state,lookup);
 assert.equal(expected.mode,'conditional-write');
 assert.deepEqual([expected.where.vehicle.revision,expected.where.bay.revision],[7,5]);
 state.bays.get('bay').revision++;
 assert.equal(planIntake(cmd,identity,state,lookup).why,'changed-intake-snapshot');
 state.bays.get('bay').revision--;
 state.vehicles.get('vehicle').revision++;
 assert.equal(planIntake(cmd,identity,state,lookup).why,'changed-intake-snapshot');
 assert.equal(state.bays.get('bay').occupant,null);
});
