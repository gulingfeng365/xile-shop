import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {createOwnerScene} from '../owner-scene.mjs';
import {liveActor} from './actor.mjs';
import {database} from './isolated.mjs';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
const root=fileURLToPath(new URL('../rail-map/',import.meta.url)),read=k=>readFileSync(join(root,k)),pin=JSON.parse(read('pin.json'));
const view=await openMapSnapshot({pin,read,acceptCandidate:true});
const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const user='isolated-ordinary-cas',releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated.invalid';
test('ordinary CAS retry commits once; repeated conflict, concurrent head, rights, life, and non-move remain fenced',async t=>{
 const {db,d1,set}=database(t);set(user);db.exec('UPDATE society_world SET version=100 WHERE singleton=1');
 const door=await view.locate('shop',pin);
 assert(door,'signed shop exists');
 const area=await view.district(door.district,pin),ground=streetGround(area,original);
 const p=door.point, offsets=[[8,0],[-8,0],[0,8],[0,-8],[8,8],[-8,-8],[16,0],[-16,0]];
 const q=offsets.map(([dx,dy])=>[p[0]+dx,p[1]+dy]).find(v=>view.districtAt(...v)===door.district&&ground.clear(p,v,8)); assert(q,'actual signed legal walk');
 db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(user,'street',...p,0,1);
 let injected=0,armed=0,compete=null;
 // The same isolated SQLite adapter, with a competing benign update immediately
 // before the original conditional checkpoint statement; not a mocked result.
 const d1Race={prepare(sql){const st=d1.prepare(sql);return {bind(...a){const b=st.bind(...a);return {async first(){
   if(armed&&/^UPDATE world63_map_journeys_v1 SET seq=seq\+1/.test(sql)){const kind=armed;armed=typeof armed==='number'?armed-1:0;injected++;if(kind==='throw')throw Error('isolated storage failure');if(kind==='head'){assert(compete);await compete();}else if(kind==='rights')db.prepare("UPDATE society_entities SET revision=revision+1,body=json_set(body,'$.assignment',1) WHERE entity_id=?").run(user);else if(kind==='life')db.prepare("UPDATE society_entities SET revision=revision+1,body=json_set(body,'$.generation',2) WHERE entity_id=?").run(user);else db.prepare("UPDATE society_entities SET revision=revision+1,body=json_set(body,'$.isolatedBenignUpdate',1) WHERE entity_id=?").run(user)}
   return b.first();
 }}}}}};
 const tick={motionMs:80000,worldMs:5000000,rate:50,paused:false,protocol:'world63-dual-phase-v1',revision:1};
 const redirects=new Map([[door.district,[null,null,null,'shop']]]);
 const env={XILE_DB:d1Race};
 const open=()=>liveActor({view,original,redirects,activeRelease:()=>releaseDigest,readClock:()=>({...tick}),onJourneyHold:reason=>assert.fail(reason)});
 const send=async (body,loader=open(),life=null)=>{const handler=createOwnerScene({view,original,openActor:loader});
 const r=await handler(new Request(origin+'/pose',{headers:{...(life?{'X-Map-Local-Life':life}:{}),Origin:origin,'Content-Type':'application/json','If-Match':'"'+pin.manifestDigest+'"'},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{user,action:'pose',pin,bundleDigest,releaseDigest});
 return {status:r.status,body:await r.json()};};
 const initial=await send();assert.equal(initial.status,200,JSON.stringify(initial));assert.deepEqual(initial.body.pose.point,p);
 const rows=()=>db.prepare('SELECT revision,seq,state_json FROM world63_map_journeys_v1').all();
 const before=rows();assert.equal(before.length,1);
 const tickMore=()=>{tick.motionMs+=1000;tick.worldMs+=50000;};
 const candidates=at=>offsets.map(([dx,dy])=>[at[0]+dx,at[1]+dy]).filter(v=>view.districtAt(...v)===door.district&&ground.clear(at,v,8));
 tickMore();
 const request={pin,action:'move',seq:initial.body.pose.seq,points:[p,q],acceptPrefix:true};
 {
 const life=initial.body.ordinaryLocalLife;
 let reads=0,writes=0;
 const loader=open();
 const rejectRead=async()=>{reads++;throw Error('read failed')};
 assert.equal((await send(request,rejectRead,life)).status,503);
 assert.equal(reads,2);
 reads=0;
 assert.equal((await send(request,rejectRead)).status,503);
 assert.equal(reads,1);
 const failedPrepare=async(...args)=>{
   const owner=await loader(...args);
   const record=structuredClone(owner.record);
   // Force restore to fail after canonical role, pin and seq verification.
   record.ground.pose.point=null;
   return {...owner,record,async finish(){writes++;throw Error('must not be called')}};
 };
 const preflight=await send(request,failedPrepare,life);
 assert.equal(preflight.status,409);assert.equal(preflight.body.reason,'move-not-committed');
 assert.equal(preflight.body.scope,initial.body.scope);assert.equal(preflight.body.seq,request.seq);
 assert.equal((await send(request,failedPrepare)).status,503);
 assert.equal(writes,0);
 for(const ambiguous of [async()=>undefined,async()=>{throw Error('lost response')}]){
   const result=await send(request,async(...args)=>({...await loader(...args),async finish(){writes++;return ambiguous()}}),life);
   assert.equal(result.status,503);assert.deepEqual(result.body,{ok:false});
 }
 assert.equal(writes,2);assert.deepEqual(rows(),before);
 let samples=0;
 const staleClock=async(...args)=>{
   const owner=await loader(...args);
   return ++samples===1?{...owner,clock:{...owner.clock,motionMs:initial.body.pose.motionMs-1}}:owner;
 };
 assert.equal((await send(null,staleClock)).status,200);assert.equal(samples,2);
 assert.deepEqual(rows(),before);
 }
 armed=1;const once=await send(request);assert.equal(injected,1);assert.equal(once.status,200,JSON.stringify(once));assert(once.body.ok);assert.deepEqual(once.body.pose.point,q);assert.equal(once.body.pose.seq,initial.body.pose.seq+1);assert.equal(rows()[0].seq,before[0].seq+1);
 const confirmed=rows();const current=once.body.pose;
 const [target,other]=candidates(q);assert(target&&other);
 tickMore();const second={pin,action:'move',seq:current.seq,points:[q,target],acceptPrefix:true};
 armed=2;const twice=await send(second);assert.equal(injected,3);assert.equal(twice.status,409,JSON.stringify(twice));assert.deepEqual(twice.body,{ok:false,reason:'move-not-committed',scope:once.body.scope,pin,seq:current.seq});assert.deepEqual(rows(),confirmed);
 const same=await send();assert.equal(same.status,200);assert.deepEqual(same.body.pose,current);assert.deepEqual(rows(),confirmed);
 tickMore();armed='throw';const unknown=await send(second);assert.equal(unknown.status,503,JSON.stringify(unknown));assert.deepEqual(unknown.body,{ok:false});assert.deepEqual(rows(),confirmed);assert.equal(injected,4);
 // Concurrent legitimate second page successfully writes a different point
 // on the exact original sequence between the first page's read and CAS.
 let otherReply;compete=async()=>{otherReply=await send({...second,points:[q,other]});assert.equal(otherReply.status,200);assert(otherReply.body.ok)};
 tickMore();armed='head';const lost=await send(second);assert.equal(lost.status,409,JSON.stringify(lost));assert.equal(lost.body.reason,'move-not-committed');assert.equal(lost.body.seq,current.seq);
 assert.equal(injected,5);assert.equal(rows()[0].seq,confirmed[0].seq+1);const after=await send();assert.deepEqual(after.body.pose,otherReply.body.pose);assert.deepEqual(after.body.pose.point,other);assert.notDeepEqual(after.body.pose.point,target);
 // Non-move has no retry marker, even though a competing benign revision
 // causes its original conditional write to reject at an actual door.
 const last=rows();tickMore();armed=1;const enter=await send({pin,action:'enter',seq:after.body.pose.seq,points:[p],door:'shop'});assert.equal(enter.status,409,JSON.stringify(enter));assert.deepEqual(enter.body,{ok:false});assert.deepEqual(rows(),last);assert.equal(injected,6);
 // New user input from the current head succeeds independently.
 tickMore();const freshPoint=candidates(other)[0];const fresh=await send({pin,action:'move',seq:after.body.pose.seq,points:[other,freshPoint],acceptPrefix:true});assert.equal(fresh.status,200);assert(fresh.body.ok);assert.deepEqual(fresh.body.pose.point,freshPoint);assert.equal(rows()[0].seq,last[0].seq+1);
 const reload=await send();assert.deepEqual(reload.body.pose,fresh.body.pose);
 const stable=rows(),freshSeq=fresh.body.pose.seq,nextPoint=candidates(freshPoint)[0];
 const later={pin,action:'move',seq:freshSeq,points:[freshPoint,nextPoint],acceptPrefix:true};
 tickMore();armed='rights';const rights=await send(later);assert.equal(rights.status,409,JSON.stringify(rights));assert.equal(rights.body.reason,'move-not-committed');assert.deepEqual(rows(),stable);assert.equal(injected,7);
 const scopeStill=await send();assert.deepEqual(scopeStill.body.pose,fresh.body.pose);
 tickMore();armed='life';const life=await send(later);assert.equal(life.status,409,JSON.stringify(life));assert.equal(life.body.reason,'move-not-committed');assert.equal(life.body.scope,fresh.body.scope);assert.deepEqual(rows(),stable);assert.equal(injected,8);
});
