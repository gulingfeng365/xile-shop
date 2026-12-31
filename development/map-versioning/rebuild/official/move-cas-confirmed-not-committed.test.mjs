import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {createOwnerScene} from '../owner-scene.mjs';
import {liveActor} from './actor.mjs';
import {database} from './isolated.mjs';
import {nativeProjection} from '../../../../site/city2d-rebuild-native.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {openRebuildSession,moveNotCommittedReply} from '../../../../site/city2d-rebuild-session.js';
const root=process.env.XILE_REAL_WINDOW_MAP,folder=new URL('../rail-map/',import.meta.url),read=k=>readFileSync(root?join(root,k):new URL(k,folder)),pin=JSON.parse(read('pin.json'));
const view=await openMapSnapshot({pin,read,acceptCandidate:true});
const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
console.log('PIN',pin.revision,pin.manifestDigest,!!view.manifest.stationReview);
const user='isolated-ordinary-cas',releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated.invalid';
const basePath='/world63-map/'+pin.revision+'/';
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
const offsets=[[8,0],[-8,0],[0,8],[0,-8],[8,8],[-8,-8],[16,0],[-16,0]];
async function setup(t,mode){
 const {db,d1,set}=database(t);set(user);
 const door=await view.locate('shop',pin);assert(door);
 const area=await view.district(door.district,pin),ground=streetGround(area,original),p=door.point;
 const candidates=at=>offsets.map(([dx,dy])=>[at[0]+dx,at[1]+dy]).filter(v=>view.districtAt(...v)===door.district&&ground.clear(at,v,8));
 const q=candidates(p)[0];assert(q);
 db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(user,'street',...p,0,1);
 let injected=0,armed=0,compete=null;
 const d1Race={prepare(sql){const st=d1.prepare(sql);return {bind(...a){const b=st.bind(...a);return {async first(){
   if(armed&&/^UPDATE world63_map_journeys_v1 SET seq=seq\+1/.test(sql)){const kind=armed;armed=typeof armed==='number'?armed-1:0;injected++;if(kind==='throw')throw Error('isolated storage failure');if(kind==='head'){assert(compete);await compete();}else db.prepare("UPDATE society_entities SET revision=revision+1,body=json_set(body,'$.isolatedBenignUpdate',?) WHERE entity_id=?").run(injected,user)}
   return b.first();
 }}}}}};
 const tick={motionMs:80000,worldMs:5000000,rate:50,paused:false,protocol:'world63-dual-phase-v1',revision:1};
 const redirects=new Map([[door.district,[null,null,null,'shop']]]);
 const env={XILE_DB:d1Race};
 const open=()=>liveActor({view,original,redirects,activeRelease:()=>releaseDigest,readClock:()=>({...tick})});
 const send=async(action,body,headers={})=>{const handler=createOwnerScene({view,original,openActor:open()});
 const h=new Headers({Origin:origin,'Content-Type':'application/json','If-Match':'"'+pin.manifestDigest+'"'});for(const [k,v]of Object.entries(headers))h.set(k,v);return handler(new Request(origin+'/'+action,{headers:h,...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest})};
 const actual=async()=>{const r=await send('pose');assert.equal(r.status,200);return r.json()};
 const initial=await actual();assert.deepEqual(initial.pose.point,p);
 let posts=0,reads=0,marker=null,failedRead=false,afterMove=false;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(basePath));const part=path.slice(basePath.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,headers=Object.fromEntries(new Headers(options.headers));
  if(action==='pose'&&!body&&afterMove){reads++;
   if(mode==='read-fails'&&!failedRead){failedRead=true;return new Response(null,{status:503})}
   if(mode==='read-park'){const r=await send(action,body,headers),v=await r.json();return Response.json({...v,parkArrivalPending:true},{status:r.status})}
   if(mode==='read-wrong-scope'){const r=await send(action,body,headers),v=await r.json();return Response.json({...v,scope:'c'.repeat(64)},{status:r.status})}
  }
  if(mode==='cid-after-get'&&action==='pose'&&body?.action==='move'&&posts===1){
    assert.equal(headers['x-map-local-life'],initial.ordinaryLocalLife);
    db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','new-cid-race') WHERE kind='people' AND entity_id=?").run(user);
    const changed=await actual();assert.equal(changed.scope,initial.scope);assert.notEqual(changed.ordinaryLocalLife,initial.ordinaryLocalLife);
  }
  const r=await send(action,body,headers);
  if(action==='pose'&&body?.action==='move'){
    posts++;afterMove=true;
    if(posts===1&&r.status===409){
      marker=await r.clone().json();
      if(mode==='wrong-scope')return Response.json({...marker,scope:'c'.repeat(64)},{status:409});
      if(mode==='wrong-seq')return Response.json({...marker,seq:marker.seq+1},{status:409});
      if(mode==='wrong-pin')return Response.json({...marker,pin:{...marker.pin,revision:'bad-rev'}},{status:409});
      if(mode==='html')return new Response('<h1>409</h1>',{status:409,headers:{'Content-Type':'text/html'}});
      if(mode==='unknown-504')return new Response(null,{status:504});
    }
  }
  return r;
 });
 const session=await openRebuildSession(binding);assert.deepEqual(session.street(),p);
 const rows=()=>db.prepare('SELECT revision,seq,state_json FROM world63_map_journeys_v1').all();
 const tickMore=()=>{tick.motionMs+=1000;tick.worldMs+=50000;};
 return {db,session,p,q,initial,actual,rows,tickMore,candidates,arm:n=>armed=n,marker:()=>marker,counts:()=>({posts,reads,injected}),compete:f=>compete=f,send}
}
test('one real ordinary CAS loser automatically succeeds once by original bounded server reread; one client post',async t=>{
 const h=await setup(t,'normal'),{session,p,q,actual,initial,tickMore,arm,counts}=h;tickMore();arm(1);session.mark(q);assert(await session.flush());const after=await actual();assert.deepEqual(after.pose.point,q);assert.equal(after.pose.seq,initial.pose.seq+1);assert.equal(counts().posts,1);assert.equal(counts().injected,1);assert.equal(session.fault(),null);console.log('one conflict',counts());
});
test('two real CAS losers retain actual local foot, a verified live refusal permits one exact retry',async t=>{
 const h=await setup(t,'normal'),{session,p,q,actual,initial,tickMore,arm,counts,rows}=h;const before=rows();
 tickMore();arm(2);session.mark(q);assert.equal(await session.flush(),false);
 assert(session.fault());assert(session.canRecoverMovement());assert.deepEqual(session.street(),q);
 assert.deepEqual(rows(),before);assert.deepEqual((await actual()).pose,initial.pose);assert.equal(counts().posts,1);assert.equal(counts().reads,1);
 tickMore();assert(await session.recoverMovementFault());const after=await actual();
 assert.deepEqual(after.pose.point,q);assert.equal(after.pose.seq,initial.pose.seq+1);assert.equal(counts().posts,2);
 assert.equal(session.fault(),null);console.log('two conflicts, exact reattempt',counts());
});
for(const mode of ['wrong-scope','wrong-pin','wrong-seq','html','unknown-504','read-park','read-wrong-scope'])test('do not unlock on '+mode,async t=>{
 const h=await setup(t,mode),{session,p,q,actual,initial,tickMore,arm,counts,rows}=h;const before=rows();tickMore();arm(2);session.mark(q);assert.equal(await session.flush(),false);assert(session.fault());
 if(session.canRecoverMovement())assert.equal(await session.recoverMovementFault(),false);
 assert.deepEqual(rows(),before);assert.deepEqual((await actual()).pose,initial.pose);assert.equal(counts().posts,1);assert(session.fault());console.log('negative '+mode,counts());
});
test('valid marker with temporary read outage retains actual foot; fresh same head permits exact retry',async t=>{
 const h=await setup(t,'read-fails'),{session,p,q,actual,initial,tickMore,arm,counts,rows}=h;const before=rows();tickMore();arm(2);session.mark(q);
 assert.equal(await session.flush(),false);assert(session.fault());assert(session.canRecoverMovement());assert.deepEqual(session.street(),q);
 assert.deepEqual(rows(),before);tickMore();assert(await session.recoverMovementFault());assert.equal(session.fault(),null);
 assert.deepEqual((await actual()).pose.point,q);assert.equal((await actual()).pose.seq,initial.pose.seq+1);assert.equal(counts().posts,2);
});
test('marker on hidden keepalive sends no read; later fresh head permits one exact retry',async t=>{
 const h=await setup(t,'normal'),{session,p,q,initial,actual,tickMore,arm,counts,rows}=h;const before=rows();tickMore();arm(2);session.mark(q);
 assert.equal(await session.flush(true),false);assert(session.fault());assert(session.canRecoverMovement());assert.deepEqual(session.street(),q);
 assert.equal(counts().reads,0);assert.deepEqual(rows(),before);tickMore();assert(await session.recoverMovementFault());
 assert.equal(session.fault(),null);assert.deepEqual((await actual()).pose.point,q);assert.equal(counts().posts,2);console.log('keepalive',counts());
});
test('another actual page commits another point; explicit marker cannot overwrite other head',async t=>{
 const h=await setup(t,'normal'),{session,p,q,initial,tickMore,arm,counts,candidates,send,actual,compete}=h;const target=candidates(p).find(v=>v[0]!==q[0]||v[1]!==q[1]);
 compete(async()=>{const other=await send('pose',{pin,action:'move',seq:initial.pose.seq,points:[p,target],acceptPrefix:true});assert.equal(other.status,200)});
 tickMore();arm('head');session.mark(q);assert.equal(await session.flush(),false);assert(session.fault());assert.equal(session.canRecoverMovement(),false);assert.deepEqual((await actual()).pose.point,target);assert.equal(counts().posts,1);console.log('actual other head',counts());
});

for(const mode of ['normal','read-fails'])test('another actual page chooses exact same endpoint, negative receipt cannot be called successful '+mode,async t=>{
 const h=await setup(t,mode),{session,p,q,initial,tickMore,arm,counts,send,actual,compete}=h;
 compete(async()=>{const other=await send('pose',{pin,action:'move',seq:initial.pose.seq,points:[p,q],acceptPrefix:true});assert.equal(other.status,200)});
 tickMore();arm('head');session.mark(q);assert.equal(await session.flush(),false);assert(session.fault());
 if(mode==='read-fails'){assert(session.canRecoverMovement());assert.equal(await session.recoverMovementFault(),false)}
 assert.equal(session.canRecoverMovement(),false);assert.deepEqual(session.saved().point,p);
 const head=await actual();assert.deepEqual(head.pose.point,q);assert.equal(head.pose.seq,initial.pose.seq+1);assert.equal(counts().posts,1);
 console.log('same target other actual page',mode,counts());
});
test('another page lands at actual legal prefix; definitive marker cannot inherit its accepted prefix',async t=>{
 const h=await setup(t,'normal'),{session,p,q,initial,tickMore,arm,counts,candidates,send,actual,compete}=h;
 const target=candidates(q).find(v=>v[0]!==p[0]&&v[1]!==p[1]);assert(target);compete(async()=>{const other=await send('pose',{pin,action:'move',seq:initial.pose.seq,points:[p,q],acceptPrefix:true});assert.equal(other.status,200)});
 tickMore();arm('head');session.mark(q);session.mark(target);assert.equal(await session.flush(),false);assert(session.fault());assert.equal(session.canRecoverMovement(),false);
 assert.deepEqual(session.saved().point,p);const head=await actual();assert.deepEqual(head.pose.point,q);assert.equal(head.pose.seq,initial.pose.seq+1);assert.equal(counts().posts,1);console.log('prefix actual other page',counts());
});

test('same public scope and sequence after real CID replacement cannot receive an old-life exact retry',async t=>{
 const h=await setup(t,'normal'),{session,p,q,actual,initial,tickMore,arm,counts,db}=h;
 tickMore();arm(2);session.mark(q);assert.equal(await session.flush(),false);
 assert(session.canRecoverMovement());assert.equal(counts().posts,1);
 db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','new-independent-cid') WHERE kind='people' AND entity_id=?").run(user);
 const born=await actual();assert.equal(born.scope,initial.scope);assert.notEqual(born.ordinaryLocalLife,initial.ordinaryLocalLife);
 assert.deepEqual(born.pose.point,p);assert.equal(born.pose.seq,initial.pose.seq);
 tickMore();assert.equal(await session.recoverMovementFault(),false);
 assert.equal(counts().posts,1);assert.deepEqual((await actual()).pose,born.pose);
});
test('CID change after independent fresh GET but before exact retry POST cannot move new character',async t=>{
 const h=await setup(t,'cid-after-get'),{session,p,q,actual,initial,tickMore,arm,counts}=h;
 tickMore();arm(2);session.mark(q);assert.equal(await session.flush(),false);
 assert(session.canRecoverMovement());assert.equal(counts().posts,1);
 tickMore();assert.equal(await session.recoverMovementFault(),false);
 const born=await actual();assert.equal(counts().posts,2,'the attempted exact retry reached original owner only once');
 assert.equal(born.scope,initial.scope);assert.notEqual(born.ordinaryLocalLife,initial.ordinaryLocalLife);
 assert.deepEqual(born.pose.point,p);assert.equal(born.pose.seq,initial.pose.seq,'header fence rejects prior CID before writes');
});
