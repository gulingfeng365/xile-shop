// CITY_NATIONAL=1 node development/society/world63-swim-optional-invite.test.mjs /path/to/c9125fd-worktree
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createIsolatedShoreSwimInvite,isolatedShoreSwimInvitePolicy} from './world63-swim-optional-invite.mjs';
import {serveIsolatedShorePractice,isolatedShorePracticePolicy} from './world63-lake-shore-practice.mjs';

const local={};
const source=Object.freeze({available:true,source:'isolated-world63-shallow-shore-v1',shore:'shallow',maySettle:false,
 uid:'practice-account-A',cid:'practice-CID-A',generation:1,worldEpoch:'practice-epoch-A',epochWorldMs:1000,
 lakeVenue:'mapped-lake:qa',topologyVersion:'isolated-map',frameRef:'isolated:move:12',frameRevision:12,blockerRevision:2,
 clock:{worldMs:1030,motionMs:1010,revision:1}});
const click=offer=>({action:'open',offerId:offer.offerId});

export function registerWorld63InviteTests({mobility,html,practiceHtml}){
 test('actual mapped lake optional offer opens existing exercise once, without beginning it',async()=>{
  let clock=0;
  const server=await serveIsolatedShorePractice({policy:isolatedShorePracticePolicy,mobility,html,practiceHtml,
   invitationPolicy:isolatedShoreSwimInvitePolicy,inviteClock:()=>clock});
  try{
   const origin=new URL(server.url).origin,entry=await fetch(server.url),cookie=entry.headers.get('set-cookie').split(';')[0];
   assert.equal(entry.status,200);
   const get=async(suffix)=>fetch(origin+suffix,{headers:{cookie}});
   const post=(data,site=origin,session=cookie)=>fetch(server.url+'/action',{method:'POST',
    headers:{cookie:session,origin:site,'content-type':'application/json'},body:JSON.stringify(data)});
   const read=async()=>(await (await get('/practice/lake/state')).json());
   let info=await read();assert.deepEqual([info.mode,info.open,info.practiceOffer],['observed-dry',false,null]);
   const toward=info.toward;
   for(let i=0;i<19&&!info.practiceOffer;i++){const r=await post({action:toward});assert.equal(r.status,200);info=(await r.json()).state}
   assert.equal(info.mode,'observed-shallows');assert.equal(info.open,false);
   assert.deepEqual(Object.keys(info.practiceOffer).sort(),['expiresInMs','offerId']);
   const offer=info.practiceOffer;
   assert.equal((await read()).practiceOffer.offerId,offer.offerId);
   assert.equal((await get('/practice')).status,403,'passive invite never opens');
   assert.equal((await post({action:'open'})).status,400);
   assert.equal((await post({...click(offer),visualReturnScope:'client-guess'})).status,400);
   assert.equal((await post(click(offer),origin,'practice_role=not-present')).status,401);
   assert.equal((await post(click(offer),'https://untrusted.invalid')).status,403);
   const valid=await post(click(offer));assert.equal(valid.status,200);
   const opened=(await valid.json()).state;
   assert.equal(opened.open,true);assert.equal(opened.practiceOffer,null);
   const page=await get('/practice');assert.equal(page.status,200);assert.match(await page.text(),/data-isolated-swim-practice/);
   const exercise=await (await get('/practice/state')).json();
   assert.equal(exercise.phase,'ready');assert.equal(exercise.receiptCount,0);assert.equal(exercise.qualification,'unknown');
   assert.equal((await post({action:'close'})).status,200);
   assert.equal((await post(click(offer))).status,409);
   assert.equal((await read()).open,false);
   const expired=(await read()).practiceOffer;
   clock+=10001;
   assert.equal((await post(click(expired))).status,409);
   const preMove=(await read()).practiceOffer;
   const walk=await post({action:toward});assert.equal(walk.status,200);
   const again=(await walk.json()).state;
   assert.equal(again.mode,'observed-shallows','movement within the same mapped lake still changes the offer frame');
   assert.notEqual(again.practiceOffer.offerId,preMove.offerId);
   assert.equal((await post(click(preMove))).status,409);
   const ended=await read();
   assert.equal(ended.open,false);assert.deepEqual([ended.health,ended.shield],[info.health,info.shield]);
  }finally{await server.close()}
 });
 test('private owner keeps sole use; concurrent clicks consume before async recheck, no implicit intention',async()=>{
  let opened=0,delay=null,at=0,observation=source,reads=0;
  const config={verifyShore:async()=>{reads++;if(delay)await delay;return observation},
   openExistingExercise:async()=>{opened++;return true},now:()=>at};
  const closed=createIsolatedShoreSwimInvite({...config,policy:isolatedShoreSwimInvitePolicy,enabled:'true'});
  assert.equal(await closed.offer(local),null);assert.equal(reads,0);
  const bridge=createIsolatedShoreSwimInvite({...config,policy:isolatedShoreSwimInvitePolicy,enabled:true});
  const offer=await bridge.offer(local);
  assert.equal(opened,0);
  assert.deepEqual(await bridge.accept({},click(offer)),{ok:false});
  assert.deepEqual(await bridge.accept(local,{offerId:offer.offerId}),{ok:false});
  let release;delay=new Promise(resolve=>{release=resolve;});
  const p=bridge.accept(local,click(offer));
  assert.equal(await bridge.offer(local),null,'cannot issue a substitute while a click is being checked');
  assert.deepEqual(await bridge.accept(local,click(offer)),{ok:false});
  release();assert.deepEqual(await p,{ok:true});delay=null;assert.equal(opened,1);
  let second=await bridge.offer(local);
  observation={...source,generation:2};
  assert.deepEqual(await bridge.accept(local,click(second)),{ok:false});
  observation=source;second=await bridge.offer(local);
  observation={...source,shore:'deep'};
  assert.deepEqual(await bridge.accept(local,click(second)),{ok:false});
  observation=source;second=await bridge.offer(local);at+=10000;
  assert.deepEqual(await bridge.accept(local,click(second)),{ok:false});assert.equal(opened,1);
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=process.argv[2];if(!dir)throw Error('supply the reviewed c9125fd Mobility worktree');
 const from=m=>import(pathToFileURL(resolve(dir,'development/society',m)).href);
 const mobility={...await from('world63-lake-observation-preview.mjs'),...await from('world63-lake-committed-path-producer.mjs')};
 const html=await readFile(new URL('./world63-lake-shore-practice.html',import.meta.url),'utf8');
 const practiceHtml=await readFile(new URL('./world63-swim-practice.html',import.meta.url),'utf8');
 registerWorld63InviteTests({mobility,html,practiceHtml});
}
