import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createFormalPublicNpcView,formalPublicNpcViewAuthority as A} from '../src/formal-public-npcs.mjs';
import {region,simulate,width,originY} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {blocker} from '../../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../../site/city2d-streets.js';
// Seed only an isolated exact-schema fixture. No motion authority, QA
// account, production DB, worker binding or live identity is touched.
const map=expand(region(simulate(0)),0,()=>{});
const legal=([x,y])=>{const t=map.at(x,y);return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&!blocker('street',x,y,map,true)&&pedestrianRoadPlace(t,x,y)!=='road'};
const seed=[width*9403+420,originY(11569)+220];let site;
for(let i=-120;i<=120&&!site;i+=12)for(let j=-120;j<=120&&!site;j+=12){const a=[seed[0]+i,seed[1]+j],b=[seed[0]+i+24,seed[1]+j];if(legal(a)&&legal(b))site=[a,b]}
assert.ok(site,'real original public sidewalk points');
const ddl=readFileSync(new URL('../../society/world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8').match(/CREATE TABLE(?: IF NOT EXISTS)? world63_formal_motion_(?:heads|receipts)\([\s\S]*?\);/g);
const normalized=ddl??readFileSync(new URL('../../society/world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8').match(/CREATE TABLE IF NOT EXISTS world63_formal_motion_(?:heads|receipts)\s*\([\s\S]*?\);/g);
assert.equal(normalized?.length,2);
const bounds={width:map.w,minY:map.top,maxY:map.h,cell:6144,metre:24};
const now0=100000,epochAt=1000,epochId='isolated-world-epoch',mapPin='a'.repeat(64),topologyHash='b'.repeat(64),worldMs=120000,worldVersion=9;
function fixture(indoor=false){
 const db=new DatabaseSync(':memory:');for(const sql of normalized)db.exec(sql);
 let wall=now0,granted=true,enabled=true,extra=[],confirmation=null,staleViewer=false,authorized=true,readCount=0,confirmCount=0,roomMove=false,viewerHandle='isolate-view-1';
 const grant=()=>({world:'world63',epoch:epochId,alias:'viewer',handle:viewerHandle,owner:1,life:1,version:worldVersion,room:indoor?'public-shop:1':'street',
   x:indoor?70:site[0][0],y:indoor?75:site[0][1],active:true,allowed:authorized,expires:now0+12000,vehicle:false});
 const conn={actor:grant(),generation:'generation-1',ready:true,frozen:false,closed:false};
 const base={source:'existing-formal-public-owner-v1',complete:true,ownerClass:'non-test-public',epochId,epochAt,worldVersion,worldMs,realMs:now0,mapPin,topologyHash};
 const mk=(kind,id,cid,xy,opts={})=>{
  const [x,y]=xy,ri=opts.real_ms??now0,wi=opts.world_ms??worldMs;
  const k=opts.kind??(indoor?'hold':'walk'),request_id='r-'+id,source_receipt=opts.source??(kind==='player'?(indoor?'interior-v1:'+request_id:'direction:east'):(indoor?'interior-v1:'+request_id:'routine:'+request_id));
  // Exact head/receipt schema, triggers intentionally not run in this negative
  // fixture; the adapter must reject corrupted/mismatched imported evidence.
  db.prepare('INSERT INTO world63_formal_motion_heads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,kind,id,cid,1,1,worldVersion,wi,ri,topologyHash,x,y,request_id);
  db.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,kind,id,cid,1,request_id,0,k,worldVersion,wi,ri,topologyHash,k==='walk'?x-1:x,y,x,y,source_receipt,'c'.repeat(64));
 };
 mk('player','viewer-row','viewer-cid',site[0]);mk('generated-npc','101','private-npc-cid',site[1]);mk('generated-npc','102','compact-cid',site[1]);
 mk('generated-npc','103','expired-cid',site[1],{real_ms:now0-3000});
 mk('generated-npc','104','anchor-cid',site[1],{kind:'generated-scene-anchor',source:'model-initial-anchor'});
 mk('player','other-player','private-player-cid',site[1]);
 const find=(kind,key)=>{
  readCount++;
  const head=db.prepare('SELECT * FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=?').get(epochId,epochAt,kind,key);
  const receipt=db.prepare('SELECT * FROM world63_formal_motion_receipts WHERE epoch_id=? AND epoch_at=? AND subject_kind=? AND subject_key=? AND request_id=?').get(epochId,epochAt,kind,key,head.last_request);
  return {head,receipt}
 };
 const room=(h,position)=>({verified:true,actual:true,public:true,ownerClass:'non-test-public',kind:indoor?'public-retail-floor':'public-street',
  room:grant().room,position:indoor?position:[h.x,h.y],receiptId:h.last_request,epochId,epochAt,worldVersion,mapPin,topologyHash,expiresRealMs:now0+5000,
  ...(indoor?{floor:1,venue:'public-shop',actualRoomLease:true,interiorReceiptId:h.last_request,streetAnchor:[h.x,h.y],motionKind:'walk'}:{})});
 const row=(id,kind='generated-npc')=>{
  const {head,receipt}=find(kind,id);return {head,receipt,identity:{verified:true,source:id==='102'?'approved-compact-actual-motion':'current-materialized-member',actualMotionGrant:id==='102',lifeState:'active',cid:head.cid,generation:head.generation,epochId,epochAt},
   roomProof:room(head,id==='101'?[95,75]:[120,75]),vehicle:false,privateOrigin:'not-public',privateMoney:500}
 };
 const viewer=()=>{
  const {head,receipt}=find('player','viewer-row'),g=grant(),p=room(head,[g.x,g.y]);
  if(!granted)p.ownerClass='qa-test-only';
  if(roomMove)p.public=false;
  return {...base,grant:g,subject:{kind:'player',uid:'viewer-row',cid:'viewer-cid',generation:1,viewerHandle:g.handle,viewerAlias:g.alias,owner:g.owner},head,receipt:staleViewer?{...receipt,kind:'approved-test-anchor'}:receipt,roomProof:p}
 };
 let observedRequest;
 const key=n=>JSON.stringify([n.head.subject_key,n.head.cid,n.head.generation,n.head.seq,n.head.last_request,
  n.identity.source,n.identity.lifeState,n.identity.actualMotionGrant===true,n.roomProof.kind,n.roomProof.room,n.roomProof.venue??null,
  n.roomProof.floor??null,n.roomProof.position,n.roomProof.interiorReceiptId??null,n.roomProof.expiresRealMs]);
 const api=createFormalPublicNpcView({bounds,enabled:()=>enabled,secret:new Uint8Array(32).fill(42),now:()=>wall,
  geometry:(p,s)=>p.kind==='public-street'?legal(p.position):indoor&&p.venue==='public-shop'&&p.position.every(x=>x>=16&&x<=540),
  readViewer:async()=>viewer(),
  readLocal:async(s,limit)=>{assert.deepEqual(limit,{radius:1500,limit:12});observedRequest={x:s.grant.x,y:s.grant.y};
   return {complete:true,revision:'fixture-revision',rows:[row('101'),row('102'),row('103'),row('104'),row('other-player','player'),...extra]}
  },
  confirm:async(c,q)=>{confirmCount++;if(confirmation)return confirmation(c,q);
   const live=new Set([key(row('101')),key(row('102'))]);return {viewer:viewer(),revision:q.revision,currentProofKeys:q.proofKeys.filter(k=>live.has(k))}
  }},A);
 const read=(q={mode:'current-public-v1'},a=A)=>api.read(conn,q,a);
 return {db,conn,read,viewer,row,getReads:()=>readCount,getConfirm:()=>confirmCount,getQuery:()=>observedRequest,disable:()=>enabled=false,
  qa:()=>granted=false,old:()=>staleViewer=true,moveRoom:()=>roomMove=true,expire:()=>wall+=2500,
  swapHandle:()=>{viewerHandle='isolate-view-2';conn.actor=grant()},setExtra:rows=>extra=rows,setConfirm:f=>confirmation=f,close:()=>db.close()};
}
test('read-only current actual-receipt rows within existing public street; no model, player, anchor, old receipt or private identity in DTO',async()=>{
 const f=fixture();try{
  const n=f.db.prepare('SELECT total_changes() n').get().n;
  const r=await f.read();assert.equal(r.ok,true);assert.equal(r.entities.length,2);assert.deepEqual(f.getQuery(),{x:site[0][0],y:site[0][1]});
  for(const p of r.entities){assert.deepEqual(Object.keys(p),['alias','x','y','vehicle','action','formalPresence','source','positionAuthority']);assert.equal(p.formalPresence,true);assert.deepEqual([p.x,p.y],site[1])}
  const dto=JSON.stringify(r);assert.doesNotMatch(dto,/private-npc-cid|compact-cid|viewer-cid|private-player-cid|receipt|inventory|wallet|origin|destination/);
  assert.deepEqual((await f.read()).entities,r.entities);
  f.swapHandle();const newViewer=await f.read();assert.equal(newViewer.entities.length,2);assert.ok(newViewer.entities.every(x=>!r.entities.some(y=>x.alias===y.alias)));
  assert.equal(f.db.prepare('SELECT total_changes() n').get().n,n);
 }finally{f.close()}
});
test('reject caller selectors, unavailable capability/grant, stale viewer, QA-only provenance and incomplete rows',async()=>{
 const f=fixture();try{
  assert.equal((await f.read({mode:'current-public-v1',x:1,y:1,room:'street'})).ok,false);assert.equal(f.getReads(),0);
  assert.equal((await f.read({mode:'current-public-v1'},Symbol())).ok,false);assert.equal(f.getReads(),0);
  f.qa();assert.equal((await f.read()).reason,'viewer-unverified');assert.equal(f.getConfirm(),0);
 }finally{f.close()}
 const g=fixture();try{g.old();assert.equal((await g.read()).ok,false);g.disable();assert.equal((await g.read()).ok,false)}finally{g.close()}
 const h=fixture();try{h.setExtra(Array(13).fill(h.row('101')));assert.equal((await h.read()).reason,'incomplete-owner-snapshot')}finally{h.close()}
});
test('confirmed latest row keys only: revocation, duplicate identity, foreign generation, wrong room and stale reader do not leak',async()=>{
 const f=fixture();try{
  const a=f.row('101'),b=f.row('102');f.setExtra([a,{...b,identity:{...b.identity,generation:9}},{...b,roomProof:{...b.roomProof,public:false}},
   {...b,roomProof:{...b.roomProof,ownerClass:'qa-test-only'}},{identity:{verified:true,source:'admission-only'}},
   {...b,head:{...b.head,x:0,y:0},receipt:{...b.receipt,x:0,y:0},roomProof:{...b.roomProof,position:[0,0]}}]);
  let r=await f.read();assert.equal(r.entities.length,2);assert.notEqual(r.entities[0].alias,r.entities[1].alias);
  f.setConfirm((c,q)=>({viewer:f.viewer(),revision:q.revision,currentProofKeys:q.proofKeys.slice(0,1)}));r=await f.read();assert.equal(r.entities.length,1);
  f.setConfirm((c,q)=>({viewer:f.viewer(),revision:q.revision,currentProofKeys:[...q.proofKeys,'unrequested-private-key']}));assert.equal((await f.read()).ok,false);
  f.setConfirm((c,q)=>{f.moveRoom();return {viewer:f.viewer(),revision:q.revision,currentProofKeys:q.proofKeys}});
  assert.equal((await f.read()).reason,'viewer-or-owner-changed');
 }finally{f.close()}
 const g=fixture();try{g.setConfirm((c,q)=>{g.expire();return {viewer:g.viewer(),revision:q.revision,currentProofKeys:q.proofKeys}});assert.equal((await g.read()).ok,false)}finally{g.close()}
});
test('isolated public retail local pose requires matching original exterior hold and exact current public room proof',async()=>{
 const f=fixture(true);try{
  const r=await f.read();assert.equal(r.ok,true);assert.deepEqual(r.entities.map(p=>[p.x,p.y]),[[95,75],[120,75]]);assert.ok(r.entities.every(p=>p.action==='walking'));
  assert.ok(!JSON.stringify(r).includes(String(site[1][0])),'exterior anchor not disclosed while indoors');
  f.setConfirm((c,q)=>({viewer:{...f.viewer(),roomProof:{...f.viewer().roomProof,floor:2}},revision:q.revision,currentProofKeys:q.proofKeys}));
  assert.equal((await f.read()).ok,false);
 }finally{f.close()}
});
