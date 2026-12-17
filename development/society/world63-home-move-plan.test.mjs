import assert from 'node:assert/strict';
import {test} from 'node:test';
import {apartment} from '../../site/city2d-atlas.js';
import {generate} from '../../site/city2d-build-model.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {create,act} from './model.mjs';
import {planHomeMoveStow,readHomeMoveLeaseReceipt} from './world63-home-move-plan.mjs';

import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';

const actor='fixture-tenant', other='fixture-existing-renter', fromUnit=0, toUnit=18;
const room=i=>apartment(i).id+':1';
const scope1='a'.repeat(64),scope2='b'.repeat(64),scope3='c'.repeat(64);
const movable='00000000-0000-4000-8000-000000000000', packed='00000000-0000-4000-8000-000000000001',
 sold='00000000-0000-4000-8000-000000000002', later='00000000-0000-4000-8000-000000000003';
const rows=()=>[{
 id:movable,owner:actor,kind:'chair',sku:'fixture-chair',acquisition:'world63-furniture:fixture-receipt-1',status:'owned',version:8,
 placement:{leaseScope:scope1,unit:room(fromUnit),x:510,y:360,r:0}
},{
 id:packed,owner:actor,kind:'chair',sku:'fixture-chair',acquisition:'world63-furniture:fixture-receipt-2',status:'owned',version:2,placement:null
},{
 id:sold,owner:actor,kind:'lamp',sku:'fixture-lamp',acquisition:'world63-furniture:fixture-receipt-3',status:'sold',version:3,placement:null
},{
 id:later,owner:actor,kind:'plant',sku:'fixture-plant',acquisition:'world63-furniture:fixture-receipt-4',status:'owned',version:7,
 placement:{leaseScope:scope3,unit:'another-room',x:480,y:380,r:0}
}];

function rental(){
 const state=create(120*shiftMs);
 assert.equal(act(state,actor,{type:'lease',unit:fromUnit}),-60);
 assert.equal(act(state,other,{type:'lease',unit:toUnit}),-60);
 return {state,from:{lease:structuredClone(state.people[actor].lease),scope:scope1}};
}
function laterRental(){
 const {state,from}=rental();
 state.tick=from.lease.until;
 state.now=state.tick*shiftMs;
 assert.equal(act(state,actor,{type:'lease',unit:toUnit}),-60);
 return {state,actor,from,to:{lease:structuredClone(state.people[actor].lease),scope:scope2}}
}

test('real lease command forbids early move, overlap, and occupying an already rented unit',()=>{
 const {state,from}=rental();
 const before=structuredClone(state.people);
 assert.throws(()=>act(state,actor,{type:'lease',unit:toUnit}),/请先等当前租期结束/);
 assert.throws(()=>act(state,'fixture-no-lease',{type:'lease',unit:toUnit}),/已经?被租用/);
 const unexpired=planHomeMoveStow({state,actor,from:{lease:{...from.lease,until:from.lease.until-1},scope:scope1},
  to:{lease:state.people[actor].lease,scope:scope2},assets:rows()});
 assert.deepEqual(unexpired,{ok:false,code:'source-lease-still-active'});
 assert.deepEqual(state.people[actor].lease,before[actor].lease);
 assert.deepEqual(state.people[other].lease,before[other].lease)
});

test('only a single proven loose instance is stowed; paid receipt, existing stock and room fixtures remain untouched',()=>{
 const fixture=laterRental(),assets=rows();
 assert.equal(fixture.from.lease.unit,fromUnit);assert.equal(fixture.to.lease.unit,toUnit);
 assert.match(apartment(fromUnit).name,/杏花旧坊/);
 const prior=generate(room(fromUnit)),newTemplate=generate(room(toUnit));
 fixture.state.people[actor].leasedHomeBuild={leaseKey:scope1,revision:4,diff:{v:1,floor:2,paper:2}};
 const pristine=structuredClone(fixture);
 const before=structuredClone(assets);
 const plan=planHomeMoveStow({...fixture,assets});
 assert.deepEqual(plan,{ok:true,source:room(fromUnit),target:room(toUnit),stow:[
  {id:movable,version:8,acquisition:before[0].acquisition,expected:before[0].placement,placement:null}
 ]});
 assert.deepEqual(assets,before);assert.deepEqual(fixture,pristine);
 assert.deepEqual(generate(room(fromUnit)),prior);
 assert.deepEqual(generate(room(toUnit)),newTemplate);
 assert.notEqual(newTemplate.floor,fixture.state.people[actor].leasedHomeBuild.diff.floor);
 assert.ok(!newTemplate.items.some(i=>i.id===movable));
 // An adapter must update the same revisioned row, not insert another item.
 // Model replay after that mutation plans no transfer or duplicate.
 assets[0]={...assets[0],version:9,placement:plan.stow[0].placement};
 assert.deepEqual(planHomeMoveStow({...fixture,assets}).stow,[]);
 assert.equal(assets[0].acquisition,before[0].acquisition);
 assert.equal(assets.length,before.length);
 assert.equal(assets[2].status,'sold')
});

test('no asset provider, mismatched inventory evidence, duplicate instance, and spoofed rental all fail closed',()=>{
 const fixture=laterRental(),assets=rows(),expect=(patch,code)=>
  assert.deepEqual(planHomeMoveStow({...fixture,assets,...patch}),{ok:false,code});
 expect({assets:undefined},'furniture-register-unavailable');
 expect({assets:[...assets,assets[0]]},'furniture-register-invalid');
 expect({assets:[{...assets[0],id:'chair'}]},'furniture-register-invalid'); // builtin, not purchased
 expect({assets:[{...assets[0],acquisition:undefined}]},'furniture-register-invalid');
 expect({assets:[{...assets[0],owner:other}]},'furniture-register-invalid');
 expect({assets:[{...assets[0],status:'sold'}]},'furniture-register-invalid');
 expect({assets:[{...assets[0],placement:{...assets[0].placement,unit:room(toUnit)}}]},'source-room-mismatch');
 expect({actor:other},'rental-not-verifiable');
 expect({to:{...fixture.to,lease:{...fixture.to.lease,until:fixture.to.lease.until+1}}},'rental-not-verifiable');
 assert.deepEqual(planHomeMoveStow({...fixture,assets:[]}).stow,[])
});


test('read-only old-lease provenance comes from the actual official-shaped lease Worker receipt',async t=>{
 const local=sandbox();
 t.after(()=>local.db.close());
 const user=await guest(local.db,600),another=await guest(local.db,600);
 const now=120*shiftMs, s=create(now), route='https://home-move-receipt.invalid/api/world/world63/society';
 for(const u of [user,another])act(s,u.id,{type:'shop',firm:6,price:18});
 local.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
 local.XILE_DB.batch([local.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('','national-initial-world.formal.v2','initial-national-world',0,2,now),...writeState(local.XILE_DB,s,2)]);
 const app=world63OwnerEntry({});
 const request='proof-actual-lease-receipt';
 const out=await app.fetch(new Request(route,{method:'POST',headers:{
  Cookie:'__Host-xile_session='+user.token,Origin:new URL(route).origin,
  'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'
 },body:JSON.stringify({type:'lease',unit:fromUnit,request})}),{
  ...local,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:10,revision:11,rate:1.5,paused:false,protocol:'world63-dual-phase-v1'})}
 });
 assert.equal(out.status,200,await out.text());
 const {state,version}=await readState(local.XILE_DB);
 const deposit=local.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?');
 assert.equal(deposit.get(user.id).deposit,540);assert.equal(deposit.get(another.id).deposit,600);
 const before=local.db.prepare('SELECT * FROM society_receipts ORDER BY version').all();
 const evidence={actor:user.id,receiptId:request,version,processedMs:now};
 assert.deepEqual(await readHomeMoveLeaseReceipt(local.XILE_DB,evidence),state.people[user.id].lease);
 assert.equal(await readHomeMoveLeaseReceipt(local.XILE_DB,{...evidence,actor:another.id}),null);
 assert.equal(await readHomeMoveLeaseReceipt(local.XILE_DB,{...evidence,processedMs:now-1}),null);
 assert.equal(await readHomeMoveLeaseReceipt(local.XILE_DB,{...evidence,version:version-1}),null);
 assert.deepEqual(local.db.prepare('SELECT * FROM society_receipts ORDER BY version').all(),before);
 assert.equal(deposit.get(user.id).deposit,540)
});
