import test from 'node:test';
import assert from 'node:assert/strict';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {hash} from './worker.mjs';
import {writeState} from './storage.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {metro2SampleAtMotion,metro2Gate,metro2Stops} from '../../site/city2d-corridors.js';
import {placeBlock,blockKey,national,coreX,coreY} from '../../site/city2d-grid.js';
import {railMotionProtocol} from '../../site/city2d-rail-resume.js';
import {readFile} from 'node:fs/promises';
import {openMapSnapshot} from '../../site/city2d-map-reader.js';
import {nativeProjection} from '../../site/city2d-rebuild-native.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {createOwnerScene} from '../map-versioning/rebuild/owner-scene.mjs';
import {liveActor} from '../map-versioning/rebuild/official/actor.mjs';

test('formal Metro 2 original API preserves actual bound boarding/arrival history, rejects cross-life replay', {skip:!national},async t=>{
 const {db,XILE_DB}=sandbox();t.after(()=>db.close());
 const rider=await guest(db,123),refresh=crypto.randomUUID();
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(refresh),rider.id);
 const worldMs=1700000000000;let motionMs=33000000000,unit;
 for(let i=0;i<4400;i++,motionMs+=100){unit=metro2SampleAtMotion(motionMs);if(unit?.docked&&unit.doors>=.8&&unit.from===metro2Stops[0])break}
 assert.ok(unit?.docked&&unit.doors>=.8&&unit.from===metro2Stops[0]);
 const state=create(worldMs);act(state,rider.id,{type:'shop',firm:6,price:18});
 Object.assign(state.people[rider.id],{cid:'metro-fixture-role',generation:2});
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,worldMs-100000);
 db.prepare('UPDATE society_world SET version=7 WHERE singleton=1').run();
 const clock={protocol:railMotionProtocol,revision:3,motionMs,worldMs,paused:false,rate:1.5};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const app=world63OwnerEntry({}),url='https://metro-proof-fixture.invalid/api/world/world63/society';
 const request=(body=null,token=rider.token)=>app.fetch(new Request(url,{method:body?'POST':'GET',headers:{
  Origin:'https://metro-proof-fixture.invalid','Content-Type':'application/json','X-Xile-Map-Mode':'national-63',
  Cookie:'__Host-xile_session='+token},body:body?JSON.stringify(body):undefined}),env);
 const raw=()=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(rider.id).body);
 const [i,j]=placeBlock(0,60,4),station=unit.from===metro2Stops[0]?'metro-0:1':'metro-'+blockKey(i,j)+':1';
 db.prepare('INSERT INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)').run(rider.id,station,metro2Gate.x,metro2Gate.y,0,Date.now(),'fixture');
 // The same real original D1-shaped isolated database also owns a signed
 // national map record. Place the disposable role only at its actual
 // original Silver Road entrance, before the original board transaction.
 for(const file of ['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql',
   'world63-c38-formal-allocation-candidate.sql','world63-formal-motion-encounter-candidate.sql'])
  db.exec(await readFile(new URL(file,import.meta.url),'utf8'));
 const mapRoot=new URL('../map-versioning/rebuild/',import.meta.url);
 db.exec(await readFile(new URL('official/journeys.sql',mapRoot),'utf8'));
 await XILE_DB.batch(writeState(XILE_DB,state,8));
 assert.equal((await request()).status,200);
 const read=p=>readFile(new URL('rail-map/'+p,mapRoot)),pin=JSON.parse(await read('pin.json')),
  view=await openMapSnapshot({pin,read,acceptCandidate:true}),original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
 const initial=[coreX+565,coreY+204],destination=[7894042,8350032],district=view.districtAt(...initial);
 const anchor=(await view.district(district)).blocks().next().value.lots[0],releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64);
 const base=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,
   redirects:new Map([[district,[null,null,null,anchor.id,null,[]]]])});
 const mapScope=await world63VisualReturnScope(XILE_DB,rider.id,raw());
 const mapEnv={...env,XILE_DB:{prepare(sql){const numbers=[],q=sql.replace(/\?(\d+)/g,(_,n)=>{numbers.push(Number(n)-1);return '?'}) ,st=db.prepare(q);return {bind(...args){const v=numbers.length?numbers.map(i=>args[i]):args;return {first:()=>st.get(...v)??null,all:()=>({results:st.all(...v)}),run:()=>st.run(...v)}}}}}};
 async function mapCall(action='pose',body=null,override=null){
  const openActor=async(e,c)=>{
   const a=await base(e,c);
   if(!a.record)return {...a,initialDoor:anchor.id,migration:{ok:true,pose:{mode:'national-63',version:2,
    mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:initial[0],y:initial[1]}}};
   return override?override(a):a;
  };
  const handle=createOwnerScene({view,original,openActor});
  const origin='https://metro-proof-fixture.invalid',response=await handle(new Request(origin+'/scene/'+action,{
   method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json','If-Match':'"'+pin.manifestDigest+'"','X-Map-Actor':mapScope},
   ...(body?{body:JSON.stringify(body)}:{})}),mapEnv,{user:rider.id,pin,action,bundleDigest,releaseDigest});
  return {status:response.status,...await response.json()};
 }
 const initialMap=await mapCall();assert.equal(initialMap.ok,true);assert.deepEqual(initialMap.pose.point,initial);
 const board={type:'metro2',op:'board',service:unit.id,from:unit.from,to:unit.to,request:'metro-auth-board'};
 const accepted=await request(board);assert.equal(accepted.status,200,await accepted.clone().text());
 const journey=raw().metro2Journey,scope=await world63VisualReturnScope(XILE_DB,rider.id,raw());
 assert.equal(journey.cid,'metro-fixture-role');assert.equal(journey.generation,2);assert.equal(journey.worldScope,scope);
 assert.equal(journey.boardRequest,board.request);assert.equal(journey.boardedMotionMs,motionMs);
 assert.equal(journey.boardedWorldMs,worldMs);
 const arrive={type:'metro2',op:'arrive',service:unit.id,request:'metro-auth-arrive'};
 clock.motionMs=unit.until/50-1;clock.worldMs=worldMs+100;
 assert.equal((await request(arrive,refresh)).status,409);
 clock.motionMs=unit.until/50;clock.worldMs=worldMs+102;
 assert.equal((await request(arrive,refresh)).status,200);
 const h=raw().metro2History;assert.equal(raw().metro2Journey,undefined);
 for(const k of ['cid','generation','worldScope','boardRequest','boardedMotionMs','boardedWorldMs','from','to','depart','until'])assert.equal(h[k],journey[k]);
 assert.equal(h.arrivalRequest,arrive.request);assert.equal(h.confirmedMotion,clock.motionMs);
 assert.equal(db.prepare("SELECT count(*) n FROM society_receipts WHERE actor=? AND request_id IN (?,?) AND delta=0").get(rider.id,board.request,arrive.request).n,2);
 // Native original arrival has really committed, but the map never
 // observed or captured its in-flight journey before this fresh GET.
 const prior=await mapCall();assert.deepEqual(prior.pose.point,initial);
 assert.equal(prior.link.actions[0].id,'resume');assert.equal(prior.link.pose.stage,'legacy');
 const resume={id:'resume',seq:prior.link.seq};
 db.exec('SAVEPOINT original_arrival_race');
 try{
   const raced=await mapCall('link',resume,a=>({...a,async finish(change){
    const w=db.prepare('SELECT version,body FROM society_world WHERE singleton=1').get();
    db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(rider.id,'later-isolated-command',
      '{"type":"stride","request":"later-isolated-command"}',0,w.version+1,JSON.parse(w.body).now);
    return a.finish(change);
   }}));assert.equal(raced.status,409);
 }finally{db.exec('ROLLBACK TO original_arrival_race; RELEASE original_arrival_race')}
 const resumed=await mapCall('link',resume);assert.equal(resumed.ok,true);assert.equal(resumed.pose.stage,'platform');
 assert.deepEqual((await mapCall()).pose.point,initial);
 assert.equal((await mapCall('link',{id:'ack',seq:resumed.seq})).ok,false);
 const exit=await mapCall('link',{id:'exit',seq:resumed.seq});assert.equal(exit.pose.stage,'exit');
 clock.worldMs+=Math.floor((exit.pose.stageEndsMs-clock.motionMs)*1.5);
 clock.motionMs=exit.pose.stageEndsMs;
 const landed=await mapCall('link',{id:'ack',seq:exit.seq});assert.equal(landed.settled,true);
 const cold=await mapCall();assert.deepEqual(cold.pose.point,destination);assert.equal(cold.link.pose,null);
 assert.equal(cold.pose.seq,initialMap.pose.seq+1);assert.equal((await mapCall('link',{id:'ack',seq:exit.seq})).ok,false);
 assert.deepEqual((await mapCall()).pose.point,destination);
 assert.equal(db.prepare("SELECT count(*) n FROM society_receipts WHERE actor=? AND request_id IN (?,?) AND delta=0").get(rider.id,board.request,arrive.request).n,2);
 assert.equal((await request(arrive)).status,200);
 assert.equal((await request(board)).status,200);
 db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','different-role') WHERE kind='people' AND entity_id=?").run(rider.id);
 assert.equal((await request(arrive)).status,409);assert.equal((await request(board)).status,409);
});
