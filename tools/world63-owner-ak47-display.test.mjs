import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gzipSync} from 'node:zlib';
import {guest,sandbox} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {ownerAk47DisplayPath} from '../development/society/world63-auth-entry.mjs';
import {ak47FootlightSurface} from '../development/society/world63-owner-ak47-display.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {coreX,coreY} from '../site/city2d-grid.js';

test('bound AK-47 equip and local dry-ground cue survive reload, consume once, and never touch players or money',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const h=await fixture();
 const replayKey=crypto.randomUUID();
 try{
  assert.equal((await h.send(h.other)).status,404);
  assert.equal((await h.send(null)).status,401);
  assert.equal((await h.send(h.owner,null,{mode:'wrong'})).status,404);
  assert.equal((await h.send(h.owner,null,{env:{...h.env,WORLD63_OWNER_AK47_SCOPE:undefined}})).status,404);
  const start=await h.read();
  assert.deepEqual([start.remaining,start.equipped,start.replay,start.cue],[24,false,false,false]);
  assert.equal(h.count(),0);
  assert.equal((await h.post('cue')).status,409,'must equip before viewing a pulse');
  assert.equal((await h.post('equip',crypto.randomUUID(),{scope:'f'.repeat(64)})).status,409);
  assert.equal((await h.post('equip',crypto.randomUUID(),{target:'not-a-field'})).status,400);
  assert.equal(h.count(),0);
  assert.equal((await h.post('equip')).status,200);
  assert.equal((await h.read()).equipped,true);
  h.position('building-0:1',h.dry.x,h.dry.y,0);
  assert.equal((await h.post('cue')).status,409,'not outdoors');
  h.position('street',h.dry.x,h.dry.y,1);
  assert.equal((await h.post('cue')).status,409,'not a passenger/driver effect');
  h.position('street',h.dry.x,h.dry.y,0,Date.now()-3200);
  assert.equal((await h.post('cue')).status,409,'old presence cannot consume');
  h.position('street',h.dry.x,h.dry.y,0);
  h.setPaused(true);
  assert.equal((await h.post('cue')).status,409,'paused world cannot consume');
  h.setPaused(false);
  assert.equal(h.count(),1);
  const used=await h.post('cue',replayKey);
  assert.equal(used.status,200,JSON.stringify(used.data));
  assert.deepEqual([used.data.remaining,used.data.replay,used.data.cue],[23,false,true]);
  const duplicate=await h.post('cue',replayKey);
  assert.deepEqual([duplicate.data.remaining,duplicate.data.replay,duplicate.data.cue],[23,true,false]);
  assert.equal((await h.post('stow',replayKey)).status,409,'one receipt is bound to its operation');
  assert.equal((await h.read(world63OwnerEntry({}))).remaining,23);
  assert.equal((await h.post('stow')).status,200);
  assert.equal((await h.read()).equipped,false);
  assert.equal((await h.post('cue')).status,409);
  assert.equal(h.count(),3);
  assert.deepEqual(h.balances(),h.before.balances);
  assert.deepEqual(h.entities(),h.before.entities);
  assert.deepEqual(h.sharedExceptItem(),h.before.shared);
 }finally{h.db.close()}
});

test('credit exhausts after 24 effects and replay/free reentry cannot refill it; CSP is owner-only exact path',async()=>{
 const h=await fixture(true);
 try{
  const csp=(await h.page(h.owner)).headers.get('content-security-policy');
  const other=(await h.page(h.other)).headers.get('content-security-policy');
  assert.ok(csp.split('connect-src ')[1].split(';')[0].split(' ').includes(h.origin+ownerAk47DisplayPath));
  assert.ok(!other.includes(ownerAk47DisplayPath));
  assert.equal((await h.send(h.owner,null,{env:{...h.env,WORLD63_OWNER_AK47_CID:'wrong'}})).status,404);
  assert.equal((await h.post('equip')).status,200);
  for(let i=0;i<24;i++){
   h.position('street',h.dry.x,h.dry.y,0);
   const r=await h.post('cue');
   assert.deepEqual([r.status,r.data.remaining,r.data.cue],[200,23-i,true]);
  }
  assert.equal((await h.post('cue')).status,409);
  assert.equal((await h.read(world63OwnerEntry({}))).remaining,0);
  assert.equal(h.count(),25);
  assert.equal((await h.send(h.owner,null,{env:{...h.env,WORLD63_OWNER_AK47_SCOPE:'b'.repeat(64)}})).status,404);
  assert.equal((await h.read()).remaining,0,'restoring authority never fills credit');
  assert.deepEqual(h.balances(),h.before.balances);
  assert.deepEqual(h.entities(),h.before.entities);
  assert.deepEqual(h.sharedExceptItem(),h.before.shared);
 }finally{h.db.close()}
});


test('transport and dry-ground rejections give different guidance without consuming any effect',async()=>{
 const journey=await fixture(false,{railJourney:{id:'existing-rail-journey-fixture'}});
 try{
  assert.equal((await journey.post('equip')).status,200);
  journey.position('street',journey.dry.x,journey.dry.y,0);
  const denied=await journey.post('cue');
  assert.deepEqual(denied,{status:409,data:{error:'请先结束当前交通行程，再到干燥地面显示光效。'}});
  assert.equal((await journey.read()).remaining,24);
  assert.equal(journey.count(),1);
  assert.deepEqual(journey.entities(),journey.before.entities);
  assert.deepEqual(journey.balances(),journey.before.balances);
 }finally{journey.db.close()}

 const stationary=await fixture();
 try{
  assert.equal((await stationary.post('equip')).status,200);
  stationary.position('street',stationary.dry.x,stationary.dry.y,1);
  const seated=await stationary.post('cue');
  assert.deepEqual(seated,{status:409,data:{error:'请先结束当前交通行程，再到干燥地面显示光效。'}});
  stationary.position('building-0:1',stationary.dry.x,stationary.dry.y,0);
  const indoors=await stationary.post('cue');
  assert.deepEqual(indoors,{status:409,data:{error:'请到已同步的干燥地面再试。'}});
  stationary.position('street',stationary.dry.x,stationary.dry.y,1,Date.now()-3200);
  assert.deepEqual(await stationary.post('cue'),indoors,'stale presence cannot establish current transport');
  assert.equal((await stationary.read()).remaining,24);
  assert.equal(stationary.count(),1);
  assert.deepEqual(stationary.entities(),stationary.before.entities);
  assert.deepEqual(stationary.balances(),stationary.before.balances);
 }finally{stationary.db.close()}
});

async function fixture(native=false,profile={}){
 const {db,XILE_DB}=sandbox(),base=1700000000000,state=create(base);
 const owner=await guest(db,123),other=await guest(db,87);
 const gearActor={...newBlankPlayer(),...(native?{cid:'role-'+owner.id,generation:1}:{}),...profile};
 state.people[owner.id]=gearActor;
 state.people[other.id]={...newBlankPlayer(),cid:'role-'+other.id,generation:1};
 const firmSample=state.firms;
 assert.equal(firmSample.length,756);
 const epoch={request_id:'national-initial-world.formal.v1',command:'initial-national-world',world_ms:base};
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch.request_id,epoch.command,0,1,base);
 for(const s of writeState(XILE_DB,state,1))s.run();
 const scope=await world63VisualReturnScope(XILE_DB,owner.id,gearActor,epoch);
 let clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:500,worldMs:base,paused:false,rate:1.5};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  XILE_DB,XILE_OWNER_UID:owner.id,WORLD63_OWNER_AK47_SCOPE:scope,
  ...(native?{WORLD63_OWNER_AK47_CID:gearActor.cid}:{}),WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const assets={'/open-world.html':gzipSync('<!doctype html><body></body>').toString('base64')};
 const app=world63OwnerEntry(assets),origin='https://ak47-display-fixture.invalid';
 const send=async(account,data=null,{env:options=env,instance=app,mode='national-63'}={})=>{
  const response=await instance.fetch(new Request(origin+ownerAk47DisplayPath,{
   method:data?'POST':'GET',headers:{...(account?{Cookie:'__Host-xile_session='+account.token}:{}),
    Origin:origin,'X-Xile-Map-Mode':mode,'Content-Type':'application/json'},
   ...(data?{body:JSON.stringify(data)}:{})}),options);
  const body=await response.json();
  return {status:response.status,data:body};
 };
 const dry=[160,65,315,640,783].flatMap(x=>[200,90,320,550,580].map(y=>({room:'street',x:coreX+x,y:coreY+y})))
  .find(at=>ak47FootlightSurface(state,at));
 assert.ok(dry,'real formal map has a fixture dry point');
 const position=(room,x,y,vehicle,stamp=Date.now())=>db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)')
  .run(owner.id,'fixture-visual-presence',room,x,y,vehicle,stamp);
 const balances=()=>db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all();
 const entities=()=>db.prepare('SELECT kind,entity_id,revision,body FROM society_entities ORDER BY kind,entity_id').all();
 const sharedExceptItem=()=>{
  const head=JSON.parse(db.prepare('SELECT body FROM society_world WHERE singleton=1').get().body);
  delete head.ownerAk47Display;return head
 };
 const before={balances:balances(),entities:entities(),shared:sharedExceptItem()};
 return {db,env,owner,other,origin,dry,before,position,send,balances,entities,sharedExceptItem,
  page:account=>app.fetch(new Request(origin+'/open-world',{headers:{Cookie:'__Host-xile_session='+account.token}}),env),
  setPaused:paused=>clock={...clock,paused,rate:paused?0:1.5},
  count:()=>db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor<>'' AND delta=0").get().n,
  async read(instance=app){const r=await send(owner,null,{instance});assert.equal(r.status,200,JSON.stringify(r.data));return r.data},
  post:(op,requestId=crypto.randomUUID(),extra={})=>send(owner,{op,scope,requestId,...extra})};
}
