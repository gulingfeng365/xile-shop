import assert from 'node:assert/strict';
import test from 'node:test';

// Isolated contract example, not live permission or a schedule. All values
// must be loaded by an authorized server from the same formal-world snapshot.
function admit({now,bay,policy,driver,grant}={}){
 if(!Number.isSafeInteger(now)||!bay||!policy||!driver||bay.epoch!==policy.epoch||driver.epoch!==bay.epoch||
    policy.bayId!==bay.id||policy.venueId!==bay.venueId||bay.kind!==policy.kind||
    !Number.isSafeInteger(policy.from)||!Number.isSafeInteger(policy.until)||policy.from>=policy.until||
    policy.source!=='verified-parking-policy-v1')return 'unknown';
 if(now<policy.from||now>=policy.until)return 'outside-authorized-window';
 if(bay.kind==='residential'){
  if(!grant||grant.epoch!==bay.epoch||grant.bayId!==bay.id||grant.venueId!==bay.venueId||
     grant.householdId!==driver.householdId||typeof driver.householdId!=='string'||!driver.householdId||
     !Number.isSafeInteger(grant.until)||now>=grant.until)return 'not-authorized';
  return 'allowed'
 }
 if(bay.kind==='mall'&&policy.publicVisitors===true)return 'allowed';
 return 'not-authorized'
}

const data=()=>({
 now:200,bay:{id:'fixture-bay',epoch:'fixture-world',venueId:'rental-door:1',kind:'residential'},
 policy:{source:'verified-parking-policy-v1',epoch:'fixture-world',bayId:'fixture-bay',venueId:'rental-door:1',kind:'residential',from:100,until:300},
 driver:{epoch:'fixture-world',householdId:'fixture-household',actorKind:'player'},
 grant:{epoch:'fixture-world',bayId:'fixture-bay',venueId:'rental-door:1',householdId:'fixture-household',until:250}
});
test('a painted bay or nearby doorway cannot imply garage opening hours or usable title',()=>{
 const d=data();delete d.policy;assert.equal(admit(d),'unknown');
 const local=data();local.policy.source='mapped-street-marking';assert.equal(admit(local),'unknown');
 const mismatched=data();mismatched.policy.venueId='neighbor-door:1';assert.equal(admit(mismatched),'unknown')
});
test('NPC and player need the same exact residential permit; close boundary does not clear existing occupancy',()=>{
 for(const actorKind of ['npc','player']){
  const d=data();d.driver.actorKind=actorKind;
  assert.equal(admit(d),'allowed');assert.equal(admit({...d,grant:null}),'not-authorized');
  assert.equal(admit({...d,now:250}),'not-authorized');
  const occupancy={occupied:true};
  assert.equal(admit({...d,now:300,occupancy}),'outside-authorized-window');assert.equal(occupancy.occupied,true)
 }
});
test('verified public mall rule grants only its own bay and window; public access cannot be copied to a rental door',()=>{
 const d=data();
 d.bay={...d.bay,kind:'mall',venueId:'shop-door:1'};
 d.policy={...d.policy,kind:'mall',venueId:'shop-door:1',publicVisitors:true};
 d.grant=null;
 assert.equal(admit(d),'allowed');
 assert.equal(admit({...d,now:300}),'outside-authorized-window');
 assert.equal(admit({...d,bay:{...d.bay,venueId:'rental-door:1',kind:'residential'}}),'unknown')
});
