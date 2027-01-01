// Isolated owner-coordinator lease shared by player and typed purchase tests.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFamilyTraffic,familyTrafficAuthority as auth} from './world63-family-mobility-traffic.mjs';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const category='private-commercial-moving';
export async function reserveTestRegion(path,db,world,q,moving){
 const {rect}=q,env={XILE_DB:db};
 const {regionalCellsForRect,createRegionalCollisionCoordinator,regionalSourceCategories:categories,
  regionalCollisionOwner:owner}=await import(path);
 const stmt=(sql,...params)=>db.prepare(sql).bind(...params);
 const all=async(sql,...params)=>(await stmt(sql,...params).all()).results;
 const read=createFamilyTraffic({regionalCellsForRect,map:world},auth);
 const {epochId,epochAt,worldVersion,worldMs,topologyHash,uid:observerUid}=q;
 const scope={epochId,epochAt,worldVersion,worldMs,topologyHash,city:0,clockRevision:4};
 const tiles=regionalCellsForRect(world,rect);
 assert.ok(tiles?.length>1);
 const partial=await read(env,q);
 assert.ok(partial.ok,partial.reason);
 assert.deepEqual(partial.cells,tiles.map(t=>t.cellKey));
 assert.equal(partial.payload.sweptBodies.length,moving);
 // Only the test constructs a full set of fixture receipts. The family
 // source cannot vouch for independent commercial/public traffic.
 const at=Date.now();
 const range={fromRealMs:at-100,throughRealMs:at};
 const claim={...scope,...range,subjectKey:'1',cid:'fixture-npc',generation:1,priorMotionReceipt:'fixture-prior'};
 const frames=tiles.map(({cellKey,bounds})=>({cellKey,bounds,scope,expectedRevision:0,...range,
  fromMotionMs:6000,motionMs:6100,sources:categories.map(kind=>{
   const payload=kind==='formal-motion'?{stationaryHeadReceipts:[],overlayOwnerCids:[]}:
    kind==='ordinary-street'?{accountedPresenceActors:[],sweptBodies:[]}:
    kind==='registered-parked'?{parkedOwnerKeys:[]}:kind===category?partial.payload:{sweptBodies:[]};
   return {category:kind,sourceOwner:'fixture-owner:'+kind,sourceRevision:1,receiptId:hash([cellKey,kind]),
    sourceDigest:hash([cellKey,kind,payload]),complete:true,payload};
  })}));
 const proofHash='b'.repeat(64);
 const coordinator=createRegionalCollisionCoordinator({
  readMotionContext:async(_,uid)=>({source:'formal-motion-context-v1',uid,...scope,processedMs:worldMs,
   clockRunning:true,map:world,resolveCity:()=>0}),
  readProcessedClock:async()=>({source:'formal-committed-processed-clock-v1',ok:true,paused:false,
   readyForActualActivities:true,...scope,processedWorldMs:worldMs}),
  readInstalledFenceProof:async()=>({verified:true,sameTransactionalDatabase:true,allWritersFenced:true,
   sourceCategories:categories,proofHash}),
  verifyFrameSources:async(_,actual)=>JSON.stringify(frames)===JSON.stringify(actual)
 });
 const insert=`INSERT INTO world63_region_source_watermark_v1 VALUES(${Array(22).fill('?').join(',')})`;
 await db.batch(frames.flatMap(f=>f.sources.map(source=>stmt(insert,epochId,epochAt,f.cellKey,
  source.category,source.sourceOwner,source.sourceRevision,source.receiptId,source.sourceDigest,1,
  f.bounds[0],f.bounds[2],f.bounds[1],f.bounds[3],0,topologyHash,worldVersion,worldMs,4,at-100,at,6000,6100))));
 const incomplete=structuredClone(frames);
 incomplete[0].sources.find(source=>source.category===category).complete=partial.complete;
 assert.equal((await coordinator.publishFrames(env,{frames:incomplete,rect,observerUid},owner)).ok,false);
 const publication=await coordinator.publishFrames(env,{frames,rect,observerUid},owner);
 assert.ok(publication.ok,publication.code);
 const heads='world63_region_frame_head_v1',watermarks='world63_region_source_watermark_v1';
 const refs=(await all('SELECT cell_key,revision,frame_hash FROM '+heads+' ORDER BY cell_key'))
  .map(x=>[x.cell_key,x.revision,x.frame_hash]);
 assert.equal(refs.length,tiles.length);
 const lease=crypto.randomUUID(),now=Date.now();
 await stmt('INSERT INTO world63_region_lease_v1 VALUES(?,?,?,?,?,?,?,?,?,?,?)',
  lease,epochId,epochAt,hash(claim),'e'.repeat(64),JSON.stringify(claim),JSON.stringify(refs),
  JSON.stringify(rect),proofHash,now,now+2000).run();
 return {stmt,all,read,tiles,partial,heads,watermarks,lease};
}
