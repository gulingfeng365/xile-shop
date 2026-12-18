import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {stageWorld63SessionLakeExposure} from './world63-session-lake-candidate.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {blocker,lakeFooting,lakePace,lakeReturnPoint} from '../../site/city2d-geometry.js';

// No server or external network. The owner entry is called in-process with
// isolated ordinary sessions and SQLite memory state. The map source is read
// only and is never allowed to constitute a server motion witness.
const map=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
function exact(start,end){
 assert.equal(map.split(start).length,2,start);
 const a=map.indexOf(start),b=map.indexOf(end,a+start.length);
 assert.ok(b>a,end);
 return map.slice(a,b);
}
const mapControls=exact('function manualLakeFooting(){','let walkingMarch=0;');
const manualStep=exact('    shoreAssist=null;\n    if(watching)autoWalk=false;','  }else if(path.length){');
const waterTransition=exact('  const waterHere=manualLakeFooting();','  canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y)\n}');
const waterFrame=exact('  updateSceneCondition(society?.tradeSnapshot()?.me?.sceneCondition);',"  const meter=$('breath');");
const mapLake=new Function('ge', 'world','start','view',
 'const {blocker,lakeFooting,lakePace,lakeReturnPoint}=ge;\n'+
 'const canvas={dataset:{}},document={hidden:false},down=new Set(),roadBodies=[],path=[];\n'+
 'const car=false,cycleRide=false,cab=false,passage=false,bridgeRide=false,trainRide=false,silverRide=false,coastRide=false;\n'+
 'const world63OwnerPlay=true,world63ScopedPlay=true,perspective=null,coastService=false;\n'+
 'const indoor=()=>false,inDetention=()=>false,paused=()=>false,angle=()=>0;\n'+
 'const rotate=(a,b)=>[a,b],walkable=(u,v)=>!blocker("street",u,v,world,true);\n'+
 'let [x,y]=start,dir=0,reading=null;const notices=[],sent=[],updateSceneCondition=v=>{reading=v};\n'+
 'const reject=(...a)=>{sent.push(a);throw Error("Unexpected client write");};\n'+
 'const fetch=reject,society={tradeSnapshot:()=>view,roadClockPaused:()=>false,post:reject,send:reject};\n'+
 'const panel={},status={},control={addEventListener(){}};\n'+
 'const $=id=>({world63Lake:panel,world63LakeStatus:status,world63LakeAssist:control})[id];\n'+
 'const stop=()=>{path.length=0},clearInput=()=>down.clear(),tell=s=>notices.push(s);\n'+
 mapControls+
 'function step(a,b,dt){const waterBefore=manualLakeFooting(),fast={active:false};\n'+
 ' const waterPace=110*lakePace(waterBefore,swimTraining());let watching=false,autoWalk=false;\n'+
 manualStep+waterTransition+waterFrame+
 ' return canvas.dataset.water??"dry";}\n'+
 'return {step,coords:()=>[x,y],hpd:()=>reading,notices,sent,panel};'
);

const base=1700000000000,at=base+5*60_000,revision=17;
const epochId='national-initial-world.formal.v2',eventId='fixture-lake-single-receipt';
const origin='https://world63-isolated-water.invalid',api='/api/world/world63/society';
const world=expand(region(simulate(12)),12,()=>{});
const lx=(coreI+1)*width,ly=streetTop(coreJ+1),center=[lx+420,ly+343],left=[lx+316,ly+343];
const geom={blocker,lakeFooting,lakePace,lakeReturnPoint};

async function fixture(){
 const env=sandbox(),app=world63OwnerEntry({});
 try{
  Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
   WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,rate:50,paused:false,revision})}});
  const {db,XILE_DB}=env;
  const player=await guest(db,2200),neighbor=await guest(db,3300);
  const state=create(at);
  for(const u of [player,neighbor])act(state,u.id,{type:'stride',run:false});
  const cid='fixture-ordinary-lake-character';
  Object.assign(state.people[player.id],{cid,generation:3,health:95,fitness:40,
   vitals:{natural:4,protection:{key:'fixture-protection',max:12,durability:12}}});
  const head=()=>readState(XILE_DB);
  const receipt=(actor,requestId,command,delta,version,time)=>
   XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(actor,requestId,command,delta,version,time);
  await XILE_DB.batch(writeState(XILE_DB,state,1));
  await XILE_DB.batch([receipt('',epochId,'initial-national-world',0,2,base),
   ...writeState(XILE_DB,state,2,(await head()).previous)]);
  const signed=(suffix='',body)=>new Request(origin+api+suffix,{
   method:body===undefined?'GET':'POST',headers:{Origin:origin,
    Cookie:'__Host-xile_session='+player.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
   ...(body===undefined?{}:{body:JSON.stringify(body)})
  });
  const view=async()=>{const got=await app.fetch(signed(),env);assert.equal(got.status,200);return got.json()};
  const onlyLakeReceipt=()=>db.prepare("SELECT * FROM society_receipts WHERE request_id=?").all('sys:verified-lake-exposure:'+eventId);
  // Fixture-only transaction host. The trigger and writeState are real. There
  // is no registered route or new production commit protocol underneath it.
  const persist=(p,previous)=>XILE_DB.batch([
   receipt(p.receipt.actor,p.receipt.requestId,p.receipt.command,p.receipt.delta,p.expectedVersion+1,p.at),
   ...writeState(XILE_DB,p.state,p.expectedVersion+1,previous)]);
  return {db,env,app,player,neighbor,cid,signed,view,head,onlyLakeReceipt,persist};
 }catch(e){env.db.close();throw e}
}

test('actual manual water input and optional normal presence do not create a hazard transaction',async()=>{
 const f=await fixture();
 try{
  const before=await f.head(),first=await f.view();
  // Enter the actual lake through ordinary manual map input, not a synthetic
  // browser position upload. This observation is NOT reused as proof below.
  const scene=mapLake(geom,world,[lx+420,ly+215],first);
  const levels=new Set();
  for(let i=0;i<130&&!levels.has('deep');i++)levels.add(scene.step(0,1,.04));
  assert.deepEqual([...levels],['dry','shore','deep']);
  assert.equal(scene.panel.hidden,false);
  assert.deepEqual(scene.hpd(),first.me.sceneCondition);
  assert.equal(scene.sent.length,0);
  const [x,y]=scene.coords().map(Math.round); // Actual presence uses integer visual samples.
  assert.equal((await f.app.fetch(f.signed('/presence',{room:'street',x,y}),f.env)).status,200);
  assert.equal(f.db.prepare('SELECT count(*) AS n FROM society_presence WHERE actor=?').get(f.player.id).n,1);
  assert.deepEqual((await f.view()).me.sceneCondition,first.me.sceneCondition);
  assert.deepEqual(await f.head(),before);
  assert.equal(f.onlyLakeReceipt().length,0);
 }finally{f.db.close()}
});

test('two overlapping private requests bound to the same water event can commit one and only one state change',async()=>{
 const f=await fixture();
 try{
  const before=await f.head(),first=await f.view();
  assert.deepEqual(first.me.sceneCondition.health,{value:95,max:100});
  assert.deepEqual(first.me.sceneCondition.shield,{value:16,max:40});
  // This separate owned fixture's witness does not read the browser, request,
  // presence, or routing hints. Both requests must get into stage concurrently.
  const recorded={
   eventId,op:'lake-exposure',epoch:{id:epochId,at:base},clockRevision:revision,expectedVersion:before.version,
   actor:{uid:f.player.id,cid:f.cid,generation:3},
   motion:{kind:'continuous-foot-immersion',room:'street',from:base,at,sequence:1,segments:[
    {from:base,to:base+60_000,motion:'linear',start:left,end:center},
    {from:base+60_000,to:at,motion:'held',start:center,end:center}]}
  };
  let calls=0,release;
  const arrived=new Promise(r=>{release=r});
  const authority={officialWorld:world,async lookup(expected){
   assert.deepEqual(expected,{eventId,op:'lake-exposure',epoch:recorded.epoch,clockRevision:revision,
    expectedVersion:before.version,actor:recorded.actor});
   calls++;if(calls===2)release();await arrived;return structuredClone(recorded)
  }};
  const a=f.signed(),b=f.signed();
  assert.notEqual(a,b);
  const staged=await Promise.race([Promise.all([a,b].map(req=>
   stageWorld63SessionLakeExposure(req,f.env,eventId,authority))),
   new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('two staged requests did not meet')),2000);t.unref()})
  ]);
  assert.equal(calls,2);
  assert.equal(staged.filter(s=>s.applied).length,2,'both saw the old version before any commit');
  assert.ok(staged.every(s=>s.expectedVersion===before.version));
  assert.deepEqual(await f.head(),before);
  const attempt=await Promise.allSettled(staged.map(async proposal=>f.persist(proposal,before.previous)));
  assert.equal(attempt.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(attempt.filter(r=>r.status==='rejected').length,1);
  assert.match(String(attempt.find(r=>r.status==='rejected').reason),/society_conflict/);
  const after=await f.head(),seen=await f.view();
  assert.equal(after.version,before.version+1);
  assert.equal((await f.head()).version,after.version,'ordinary read adds no second transaction');
  assert.deepEqual(seen.me.sceneCondition.health,{value:87,max:100});
  assert.deepEqual(seen.me.sceneCondition.shield,{value:12,max:40});
  assert.deepEqual(seen.me.sceneCondition.protection,first.me.sceneCondition.protection);
  assert.deepEqual(seen.account,first.account);
  assert.deepEqual(after.state.people[f.neighbor.id],before.state.people[f.neighbor.id]);
  assert.equal(after.state.people[f.player.id].cid,f.cid);
  assert.equal(after.state.people[f.player.id].generation,3);
  assert.equal(seen.me.sceneHazard,undefined,'internal trace not returned to player');
  const receipts=f.onlyLakeReceipt();
  assert.equal(receipts.length,1);
  assert.equal(receipts[0].version,after.version);
  assert.equal(receipts[0].delta,0);
  const proof=JSON.parse(receipts[0].command);
  assert.equal(proof.eventId,eventId);
  assert.ok(!Object.hasOwn(proof,'motion'),'receipt contains no geometry trace');
 }finally{f.db.close()}
});
