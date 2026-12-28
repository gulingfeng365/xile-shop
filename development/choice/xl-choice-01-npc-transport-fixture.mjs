// Explicit isolated existing schema read fixture. No original motion writer,
// signed anchor, real NPC, route movement or actual payments.
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
export const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const topologyHash=h('explicit-isolated-motion-context');
export function transportFixture(f,{map,origin,targets,proofs,localService,graphService,intercityService,readPins,kind='walking-graph',lineId=null,revision=2,preferences={walkingMetres:100}}){
 const q=f.rows[0].q,regionId=targets[0].districtId,context={...q,source:'formal-motion-context-v1',processedMs:q.worldMs,nowMs:1000,clockRunning:true,topologyHash,map};
 // Exact original table definitions. Do not run/override original write
 // triggers or fake a signed authorized anchor. Seed already-observed
 // synthetic read records directly in disposable SQLite fixture only.
 const sql=readFileSync(new URL('../society/world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8');
 f.raw.exec(sql.slice(0,sql.indexOf('CREATE TRIGGER')));
 const requestId='explicit-isolated-existing-motion-head',xy=origin.point;
 f.raw.prepare('INSERT INTO world63_formal_motion_heads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(q.epochId,q.epochAt,'generated-npc',String(q.ordinal),q.cid,q.generation,0,q.worldVersion,q.worldMs,1000,topologyHash,...xy,requestId);
 f.raw.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(q.epochId,q.epochAt,'generated-npc',String(q.ordinal),q.cid,q.generation,requestId,-1,'generated-scene-anchor',q.worldVersion,q.worldMs,1000,topologyHash,...xy,...xy,'explicit-isolated-existing-anchor-receipt',h([q.epochId,q.epochAt,'generated-npc',String(q.ordinal),q.cid,q.generation,requestId,-1,'generated-scene-anchor','explicit-isolated-existing-anchor-receipt',xy,xy,topologyHash]));
 const event=n=>({eventId:'transport-event-'+n,actorKey:q.cid,domain:'transport',trigger:'route-changed',epochId:q.epochId,worldVersion:q.worldVersion,worldMs:q.worldMs,revision:n});
 let checkpoint={...event(revision),committed:true,q,ownerReceipt:'isolated-original-travel-event',processedRevision:0,cooldownUntilWorldMs:0,memberRevision:2,memberEventRequestId:'fixture-original-pop-event-'+q.ordinal,candidateScopeVersion:'fixture-transport-scope',regionId,preferences};
 let dynamics=new Set(),active=true,footing=true,stalePins=false,ownerReads=0,needReads=0,candidateReads=0,sqlReads=0,motionReads=0,dynamicReads=0,footingReads=0;
 const candidates=targets.map(t=>({id:t.id,version:'fixture-v1',destinationId:t.id,originId:origin.id,kind,expiresAt:q.worldMs+30000,...(kind==='intercity-station'?{lineId,fromStopIndex:0,toStopIndex:1}:{})}));
 const deps={db:{prepare(sql){assert.match(sql,/^\s*(SELECT|WITH|PRAGMA)/i);sqlReads++;return f.db.prepare(sql)}},localService,graphService,intercityService,readOwnedEvent:async e=>{ownerReads++;return e.eventId===checkpoint.eventId?checkpoint:null},readTravelNeed:async q=>{needReads++;return {...q,committed:true,source:'isolated-original-npc-travel-need-owner',receiptId:'isolated-travel-need',originId:origin.id,seekingTravel:active}},
 readMotionContext:async()=>{motionReads++;return context},
 readCurrentFooting:async({scope,head})=>{footingReads++;return {authorityVerified:true,scope,id:String(q.ordinal),cid:q.cid,generation:q.generation,sceneRevision:head.seq+1,mode:footing?'walk':'ride',vehicle:!footing,outdoorGroundVerified:footing,position:head.position}},
 readOriginalEntrance:async({scope})=>({authorityVerified:true,scope,...origin}),
 readOriginalDestination:async({scope,optionId,optionVersion,destinationId})=>({authorityVerified:true,scope,...targets.find(t=>t.id===destinationId),optionId,optionVersion}),
 readCurrentMapPins:async({scope,districtIds})=>({authorityVerified:true,scope,...readPins(districtIds),motionTopologyHash:stalePins?h('other-topology'):topologyHash}),
 readCurrentDynamicWalkingRoute:async x=>{dynamicReads++;const index=targets.findIndex(t=>t.id===x.destinationId),p=proofs[index];return dynamics.has(x.destinationId)&&p?{...x,authorityVerified:true,currentTraversalVerified:true,dynamicSignalCompliance:true,routeMetres:p.distanceMetres,estimatedDurationMs:30000-index*5000}:null},
 readCandidateScope:async p=>{candidateReads++;return {authorized:true,complete:true,scopeKind:'owner-enumerated-exact-destinations',version:checkpoint.candidateScopeVersion,q:p.q,ownerReceipt:p.ownerReceipt,needReceipt:p.needReceipt,regionId,originId:origin.id,motionPin:p.motionPin,candidates}}};
 return {deps,event,candidates,checkpoint:patch=>checkpoint={...checkpoint,...patch},activateDynamic:ids=>dynamics=new Set(ids),inactive:()=>active=false,disableFooting:()=>footing=false,stalePins:()=>stalePins=true,corruptReceipt:()=>f.raw.prepare("UPDATE world63_formal_motion_receipts SET payload_hash=?").run(h('corrupted-receipt')),staleMotion:()=>f.raw.prepare('UPDATE world63_formal_motion_heads SET world_ms=world_ms-1').run(),counts:()=>({ownerReads,needReads,candidateReads,sqlReads,motionReads,dynamicReads,footingReads})};
}
