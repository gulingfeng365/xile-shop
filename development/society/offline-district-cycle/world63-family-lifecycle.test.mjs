import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {familyLifecycleAuthority as owner,isolatedFamilyLifecycle as open} from './world63-family-lifecycle.mjs';

const birthday=Date.UTC(2026,11,27,16), start=birthday-1;
const world={epochId:'synthetic.family',epochAt:1,worldVersion:100,processedWorldMs:start};
const ref=cid=>({cid,generation:1});
const job={assignmentId:'shift-A',employerId:'shop',sector:3,roleKey:'clerk'};
function seed() {
  const members=[
    ['A',1961,'west','flat-1','D1'],['B',1998,'west','flat-1','D1'],
    ['C',2008,'east','flat-2','D2'],['D',1980,'east','flat-2','D2']
  ].map(([cid,year,household,homeId,district],i)=>({
    ...world,ordinal:i+1,materialized:true,registeredCid:cid,registeredGeneration:1,
    sourceKind:'generated-npc',overlayRevision:3,spouseCid:null,retired:false,
    sourceBirthMs:Date.UTC(year,11,27,16),current:{lifeState:'active',household,homeId,district,
      occupation:i===0?job:null,attendance:i===0?{assignmentId:'shift-A',duty:'off-duty'}:null}}));
  const housingLinks=members.filter((_,i)=>!(i%2)).map(({current:c})=>({
    ...world,ok:true,contract:'initialized-household-existing-housing-link-v1',readOnly:true,writes:0,
    authorizesHousingRights:false,actorStatus:[],originDistrict:c.district,
    households:[{reference:c.household,actualHouseholdId:c.household,actualHouseholdVerified:true,
      basis:'canonical-current-registered-household',actualHouseholdOccupancyVerified:true,
      currentTenure:'public-occupancy',actualBeds:2,memberCount:2,actualLifeMembers:2,
      actualHome:c.homeId,matchCandidate:null}]}));
  return {...world,formal:false,synthetic:true,rosterVerified:true,retirementAge:65,members,housingLinks};
}
function event(type,revision,ms=birthday,who=[]) {
  const eventId=type+'.'+revision;
  return {...world,type,worldVersion:101+revision,processedWorldMs:ms,expectedRevision:revision,
    synthetic:true,formal:false,verified:true,eventId,sourceRef:'owner.'+eventId,
    consents:who.map(cid=>({...ref(cid),eventId,worldMs:ms,expectedRevision:revision,consented:true}))};
}
function married(rev=0,ms=birthday) {
  return {...event('marry',rev,ms,['B','C']),partners:['B','C'].map(ref),marriageEligibleVerified:true};
}
function destination(e,id,ids,home,district,beds) {
  return {...e,householdId:id,members:ids.map(ref),departureVerified:true,
    housing:{eventId:e.eventId,epochId:e.epochId,worldVersion:e.worldVersion,
      processedWorldMs:e.processedWorldMs,actualHouseholdOccupancyVerified:true,actualHouseholdId:id,
      members:ids.map(ref),actualHome:home,district,actualBeds:beds,currentTenure:'public-occupancy'}};
}
function child(rev=0,id='west',ms=birthday) {
  return {...event('birth',rev,ms),householdId:id,birthRegistrationVerified:true,
    parents:[ref('B')],child:{cid:'E',ordinal:5,generation:1,sourceBirthMs:ms}};
}
const memory=(s=seed())=>open(new DatabaseSync(':memory:'),s,owner);
function refuse(store,e,reason) {
  const prior=store.read();
  const result=store.apply(e,owner);
  assert.equal(result.code,reason,JSON.stringify(result));
  assert.deepEqual(store.read(),prior);
}
function accept(store,e) {
  const result=store.apply(e,owner);
  assert.equal(result.ok,true,JSON.stringify(result));
  assert.equal(result.replay,false);
  return result.receipt;
}

test('UTC+8 adulthood, voluntary marriage, independent household, birth, move, retirement',()=>{
  const x=memory();
  assert.equal(x.read().national.adults,3);
  assert.equal(x.read().national.schoolAge,1);
  assert.equal(x.read().national.retirementEligible,0);
  const age=accept(x,event('advance',0));
  assert.deepEqual(age.adulthood,['C']);
  assert.equal(age.delta.D2.schoolAge,-1);
  assert.equal(age.delta.D2.adults,1);
  assert.equal(age.counts.retirementEligible,1);
  assert.equal(age.counts.employed,1);
  accept(x,married(1));
  const at=id=>x.read().households.find(h=>h.householdId===id);
  assert.equal(at('west').members[1].spouseCid,'C');
  assert.equal(at('east').members[0].spouseCid,'B');
  assert.equal(x.read().national.households,2);
  const form=destination(event('form',2,birthday,['B','C']),'pair',['B','C'],'flat-3','D2',2);
  refuse(x,form,'remaining-coverage-required');
  form.retainedHousing=[destination(form,'west',['A'],'flat-1','D1',2).housing,
    destination(form,'east',['D'],'flat-2','D2',2).housing];
  const formed=accept(x,form);
  assert.equal(formed.counts.households,3);
  assert.equal(formed.counts.people,4);
  assert.deepEqual([formed.delta.D1.people,formed.delta.D2.people],[-1,1]);
  assert.equal(at('pair').equivalenceScale,1.5);
  const born=accept(x,child(3,'pair',birthday+1));
  assert.equal(born.counts.people,5);
  assert.equal(born.counts.underSix,1);
  assert.equal(born.counts.bedShortfall,1);
  assert.equal(at('pair').members[2].homeId,null);
  assert.equal(at('pair').equivalenceScale,1.8);
  assert.deepEqual(at('pair').basket.needs,{housing:1,education:0,transport:0,food:3});
  const move=destination(event('move',4,birthday+2,['B','C']),'pair',['B','C','E'],'flat-4','D3',3);
  move.dependentTransferVerified=true;
  const moved=accept(x,move);
  assert.deepEqual([moved.delta.D2.people,moved.delta.D3.people],[-3,3]);
  assert.equal(moved.counts.pendingHousing,0);
  assert.equal(moved.counts.people,5);
  assert.equal(at('pair').members[2].homeId,'flat-4');
  assert.equal(at('west').basket.needs.transport,1);
  const retired=accept(x,{...event('retire',5,birthday+3),member:ref('A'),
    retirementConfirmed:true,releasedAssignmentId:job.assignmentId});
  assert.deepEqual([retired.delta.D1.employed,retired.delta.D1.retired],[-1,1]);
  assert.equal(at('west').basket.needs.transport,0);
  assert.equal(at('west').members[0].attendance,null);
  assert.equal(at('west').basket.wallet,null);
  assert.equal(retired.counts.people,5);
  assert.equal(x.read().authorizesPayment,false);
  assert.equal(x.read().authorizesHousingRights,false);
});

test('minor, unknown age, self, consent mismatch, duplicate spouse and stale clock rejected',()=>{
  const x=memory(), e=married();
  refuse(x,married(0,start),'adult-required');
  refuse(x,{...e,partners:[ref('B'),ref('B')]},'marriage-unverified');
  refuse(x,{...e,consents:e.consents.slice(1)},'voluntary-consent-required');
  refuse(x,{...e,consents:e.consents.map(r=>({...r,generation:2}))},'voluntary-consent-required');
  refuse(x,{...e,consents:e.consents.map(r=>({...r,consented:false}))},'voluntary-consent-required');
  accept(x,e);
  refuse(x,married(1),'marriage-unverified');
  refuse(x,event('advance',1,start),'stale-world');
  const s=seed();
  s.members[2].sourceBirthMs=null;
  const y=memory(s);
  refuse(y,e,'adult-required');
  assert.equal(y.read().national.unknownAge,1);
  assert.equal(y.read().households[1].equivalenceScale,null);
});

test('whole-household rights, real bed limit, no duplicate home, voluntary split and child safety',()=>{
  const x=memory();
  const move=destination(event('move',0,birthday,['A','B']),'west',['A','B'],'flat-3','D2',2);
  refuse(x,{...move,members:[ref('A')]},'exact-moving-party-required');
  for(const defect of [{actualBeds:1},{actualHouseholdOccupancyVerified:false},{members:[ref('B')]},
    {matchCandidate:{homeId:'flat-3'}},{worldVersion:999}]) {
    refuse(x,{...move,housing:{...move.housing,...defect}},'full-housing-approval-required');
  }
  refuse(x,{...move,housing:{...move.housing,actualHome:'flat-2'}},'invalid-occupancy');
  refuse(x,destination(event('form',0,start,['D']),'new',['D'],'flat-3','D1',1),'dependent-left-alone');
  const solo=destination(event('form',0,start,['B']),'solo',['B'],'flat-3','D1',1);
  solo.retainedHousing=[destination(solo,'west',['A'],'flat-1','D1',2).housing];
  refuse(x,{...solo,retainedHousing:[{...solo.retainedHousing[0],actualHome:'flat-9'}]},
    'renewal-cannot-relocate');
  accept(x,solo);
  assert.equal(x.read().national.households,3);
  assert.equal(x.read().national.equivalentTenths,35);
  assert.equal(x.read().national.people,4);
});

test('birth consumes one registered identity, can keep approved address, never forces tenure',()=>{
  const s=seed();
  s.housingLinks[0].households[0].actualBeds=3;
  const x=memory(s), e=child();
  refuse(x,{...e,child:{...e.child,cid:'A'}},'birth-registration-required');
  refuse(x,{...e,birthRegistrationVerified:false},'birth-registration-required');
  refuse(x,{...e,parents:[ref('C')]},'parent-membership-required');
  refuse(x,{...e,parents:[ref('A'),ref('A')]},'parent-membership-required');
  const grant=destination(e,'west',['A','B','E'],'flat-1','D1',3).housing;
  const receipt=accept(x,{...e,housing:grant});
  assert.equal(receipt.counts.pendingHousing,0);
  assert.equal(receipt.counts.people,5);
  refuse(x,child(1),'birth-registration-required');
  refuse(x,event('death',1),'unknown-event');
  refuse(x,event('inherit',1),'unknown-event');
  refuse(x,event('replace',1),'unknown-event');
});

test('a late birth occupancy approval covers the same household without reassigning rights',()=>{
  const x=memory();
  assert.equal(accept(x,child()).counts.pendingHousing,1);
  const e=destination(event('confirmHousing',1),'west',['A','B','E'],'flat-1','D1',3);
  refuse(x,{...e,housing:{...e.housing,actualHome:'flat-3'}},'renewal-cannot-relocate');
  refuse(x,{...e,housing:{...e.housing,actualBeds:2}},'full-housing-approval-required');
  const accepted=accept(x,e);
  assert.equal(accepted.counts.pendingHousing,0);
  assert.equal(accepted.counts.people,5);
  assert.equal(accepted.delta.D1.bedShortfall,-1);
});

test('retirement requires the exact existing appointment release and verified age',()=>{
  const x=memory(), e={...event('retire',0),member:ref('A'),retirementConfirmed:true,
    releasedAssignmentId:job.assignmentId};
  refuse(x,{...e,processedWorldMs:start},'retirement-unverified');
  refuse(x,{...e,retirementConfirmed:false},'retirement-unverified');
  refuse(x,{...e,releasedAssignmentId:'another-job'},'retirement-unverified');
  assert.equal(x.read().national.employed,1);
  accept(x,e);
  assert.equal(x.read().national.employed,0);
  assert.equal(x.read().national.retired,1);
});

test('stable two-handle CAS, durable replay after close, rollback on receipt failure',t=>{
  const path=mkdtempSync(join(tmpdir(),'xl-family-'));
  t.after(()=>rmSync(path,{recursive:true,force:true}));
  const file=join(path,'trial.sqlite'), a=new DatabaseSync(file), b=new DatabaseSync(file);
  const x=open(a,seed(),owner), y=open(b,seed(),owner), e=child();
  const receipt=accept(x,e);
  refuse(y,married(),'stale-world');
  refuse(y,{...e,child:{...e.child,cid:'Z'}},'event-id-conflict');
  refuse(y,{...child(1),sourceRef:e.sourceRef},'source-already-used');
  b.exec("CREATE TEMP TRIGGER fail_event BEFORE INSERT ON family_events BEGIN SELECT RAISE(ABORT,'test'); END");
  refuse(y,married(1),'invalid-owner-event');
  assert.equal(x.read().revision,1);
  const prior=x.read();
  a.close(); b.close();
  const c=new DatabaseSync(file), z=open(c,seed(),owner);
  assert.deepEqual(z.read(),prior);
  assert.deepEqual(z.apply(e,owner),{ok:true,replay:true,receipt});
  assert.equal(c.prepare('SELECT count(*) n FROM family_events').get().n,1);
  assert.throws(()=>open(c,{...seed(),retirementAge:66},owner),/seed-changed/);
  c.close();
});

test('closed owner, dedicated DB, exact household coverage, identities and epoch',()=>{
  const db=new DatabaseSync(':memory:');
  assert.throws(()=>open(db,seed(),Symbol()),/authority/);
  db.exec('CREATE TABLE society_world(body TEXT)');
  assert.throws(()=>open(db,seed(),owner),/dedicated-store/);
  assert.equal(db.prepare('SELECT count(*) n FROM sqlite_master').get().n,1);
  for(const defect of [s=>s.members[0].registeredCid='B',s=>s.members[0].ordinal=2,
    s=>s.members[0].epochId='other',s=>s.members[0].sourceKind='player',
    s=>s.housingLinks[0].worldVersion++,s=>s.housingLinks[0].households[0].actualBeds=1,
    s=>s.housingLinks[0].households[0].actualHouseholdVerified=false,s=>s.members.pop()]) {
    const s=seed(); defect(s);
    assert.throws(()=>memory(s));
  }
  const x=memory();
  assert.equal(x.apply(married(),Symbol()).ok,false);
  refuse(x,{...married(),epochId:'synthetic.other'},'stale-world');
  refuse(x,{...married(),formal:true},'stale-world');
});
