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
test('normal move gets 409 on original legitimate owner CAS race: original row unchanged and new motion succeeds',async t=>{
 const {db,d1,set}=database(t);set(user);
 const door=await view.locate('shop',pin);
 assert(door,'signed shop exists');
 const area=await view.district(door.district,pin),ground=streetGround(area,original);
 const p=door.point, offsets=[[8,0],[-8,0],[0,8],[0,-8],[8,8],[-8,-8],[16,0],[-16,0]];
 const q=offsets.map(([dx,dy])=>[p[0]+dx,p[1]+dy]).find(v=>view.districtAt(...v)===door.district&&ground.clear(p,v,8)); assert(q,'actual signed legal walk');
 db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(user,'street',...p,0,1);
 let injected=0,armed=false;
 // The same isolated SQLite adapter, with a competing benign update immediately
 // before the original conditional checkpoint statement; not a mocked result.
 const d1Race={prepare(sql){const st=d1.prepare(sql);return {bind(...a){const b=st.bind(...a);return {async first(){
   if(armed&&/^UPDATE world63_map_journeys_v1 SET seq=seq\+1/.test(sql)){const kind=armed;armed=false;injected++;if(kind==='throw')throw Error('isolated storage failure');db.prepare("UPDATE society_entities SET revision=revision+1,body=json_set(body,'$.isolatedBenignUpdate',1) WHERE entity_id=?").run(user)}
   return b.first();
 }}}}}};
 const tick={motionMs:80000,worldMs:5000000,rate:50,paused:false,protocol:'world63-dual-phase-v1',revision:1};
 const redirects=new Map([[door.district,[null,null,null,'shop']]]);
 const env={XILE_DB:d1Race};
 const open=()=>liveActor({view,original,redirects,activeRelease:()=>releaseDigest,readClock:()=>({...tick}),onJourneyHold:reason=>assert.fail(reason)});
 const send=async body=>{const handler=createOwnerScene({view,original,openActor:open()});
 const r=await handler(new Request(origin+'/pose',{headers:{Origin:origin,'Content-Type':'application/json','If-Match':'"'+pin.manifestDigest+'"'},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{user,action:'pose',pin,bundleDigest,releaseDigest});
 return {status:r.status,body:await r.json()};};
 const initial=await send();assert.equal(initial.status,200,JSON.stringify(initial));assert.deepEqual(initial.body.pose.point,p);
 const rows=()=>db.prepare('SELECT revision,seq,state_json FROM world63_map_journeys_v1').all();
 const before=rows();assert.equal(before.length,1);
 tick.motionMs+=1000;tick.worldMs+=50000;
 const request={pin,action:'move',seq:initial.body.pose.seq,points:[p,q],acceptPrefix:true};
 armed=true;const red=await send(request);assert.equal(injected,1);assert.equal(red.status,409,JSON.stringify(red));assert.deepEqual(red.body,{ok:false,reason:'move-not-committed',scope:initial.body.scope,pin,seq:initial.body.pose.seq});assert.deepEqual(rows(),before);
 const reread=await send();assert.equal(reread.status,200);assert.equal(reread.body.scope,initial.body.scope);assert.deepEqual(reread.body.pose,initial.body.pose);assert.deepEqual(rows(),before);
 tick.motionMs+=1000;tick.worldMs+=50000;
 armed=true;const nonmove=await send({pin,action:'enter',seq:initial.body.pose.seq,points:[],door:'shop'});
 assert.equal(nonmove.status,409,JSON.stringify(nonmove));assert.deepEqual(nonmove.body,{ok:false});assert.deepEqual(rows(),before);
 armed='throw';const unknown=await send(request);assert.equal(unknown.status,503,JSON.stringify(unknown));assert.deepEqual(unknown.body,{ok:false});assert.deepEqual(rows(),before);assert.equal(injected,3);
 tick.motionMs+=1000;tick.worldMs+=50000;
 // User chooses a new movement, not an automatic replay of the rejected body.
 const freshQ=offsets.map(([dx,dy])=>[p[0]+dx,p[1]+dy]).filter(v=>view.districtAt(...v)===door.district&&ground.clear(p,v,8)).find(v=>JSON.stringify(v)!==JSON.stringify(q));assert(freshQ);
 const fresh=await send({...request,points:[p,freshQ]});assert.equal(fresh.status,200,JSON.stringify(fresh));assert(fresh.body.ok,JSON.stringify(fresh));assert.deepEqual(fresh.body.pose.point,freshQ);
 assert.equal(rows()[0].seq,before[0].seq+1);
 const after=await send();assert.equal(after.status,200);assert.deepEqual(after.body.pose,fresh.body.pose);
});
