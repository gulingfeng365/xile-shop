// D1-shaped isolated adapter. The schema below is for SQLite tests only; no
// migration/router/bindings. A private host must maintain the native head and
// issue capabilities for committed producer frames.
export const isolatedLakeDurablePolicy=Object.freeze({mode:'isolated-lake-durable-port'});
export const isolatedLakeDurableDDL=`
CREATE TABLE isolated_lake_authority(slot TEXT PRIMARY KEY, pin TEXT NOT NULL);
CREATE TABLE isolated_lake_entity(
 slot TEXT PRIMARY KEY, revision TEXT NOT NULL, frame INTEGER NOT NULL,
 process TEXT NOT NULL, fence INTEGER NOT NULL, fenced INTEGER NOT NULL,
 anchor_motion INTEGER, body TEXT NOT NULL CHECK(json_valid(body))
);`;
const iso='isolated-world63-durable-entity-v1',sample='isolated-world63-committed-foot-v1';
const keys=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion','version','processedWorldMs','blockerRevision'];
const clockKeys=['protocol','paused','rate','revision','worldMs','motionMs'];
const clockName='world63-dual-phase-v1';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9:._-]{1,96}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>nat(x)&&x>0;
const same=(a,b,list)=>list.every(k=>a?.[k]===b?.[k]);
const pick=(o,fields)=>Object.fromEntries(fields.map(k=>[k,o[k]]));
const tuple=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const clockOK=c=>c?.protocol===clockName&&c?.paused===false&&[1.5,50].includes(c.rate)&&
 nat(c.revision)&&nat(c.worldMs)&&nat(c.motionMs);
export function encodeIsolatedLakeAuthority({authorityId,entityId,streamId,head}={}){
 if(![authorityId,entityId,streamId].every(id)||!head||!['uid','cid','sessionBinding','worldEpoch','topologyVersion'].every(k=>id(head[k]))||
    !positive(head.generation)||!positive(head.version)||!positive(head.blockerRevision)||!nat(head.epochWorldMs)||
    !nat(head.processedWorldMs)||head.epochWorldMs>head.processedWorldMs||!clockOK(head.clock)||
    head.processedWorldMs>head.clock.worldMs)return null;
 const native=positive(head.frameRevision)&&positive(head.controlRevision)?pick(head,['frameRevision','controlRevision']):{};
 return JSON.stringify({authorityId,entityId,streamId,head:{...pick(head,keys),clock:pick(head.clock,clockKeys),...native}});
}
export function isolatedLakeDurableD1({policy,env,db,owner,slot,readCommittedFoot,readWetTile,readNativeAdmission}={}){
 if(policy!==isolatedLakeDurablePolicy||env?.SOCIETY!=='sandbox'||env.WORLD63_LAKE_DURABLE!=='isolated-v1'||
  typeof db?.prepare!=='function'||!owner||typeof owner!=='object'||!id(slot)||
  typeof readCommittedFoot!=='function'||typeof readWetTile!=='function')throw Error('private isolated lake storage required');
 const ps=(q,...a)=>db.prepare(q).bind(...a).first();
 const auth='EXISTS(SELECT 1 FROM isolated_lake_authority h WHERE h.slot=e.slot AND h.pin=?)';
 const valid=(caller,p)=>caller===owner&&id(p?.processKey)&&encodeIsolatedLakeAuthority(p);
 const snapshot=(p,s)=>{const v=JSON.parse(s);Object.freeze(v.head.clock);Object.freeze(v.head);
  return Object.freeze({...v,processKey:p.processKey});};
 const identity=[...keys.slice(0,7),'version'];
 async function loadCommittedEntity(caller,who){
  const pinned=valid(caller,who);if(!pinned)return null;who=snapshot(who,pinned);
  const row=await ps(`SELECT revision,frame,body FROM isolated_lake_entity e WHERE e.slot=? AND e.fenced=1 AND ${auth}`,slot,pinned);
  if(!row)return null;
  const body=JSON.parse(row.body);
  if(body?.source!==iso||body.committed!==true||!same(body,who,['authorityId','entityId','streamId'])||
    !same(body,who.head,identity.filter(k=>k!=='sessionBinding')))return null;
  return Object.freeze({...body,revision:row.revision,frameRevision:row.frame,ownerFenced:true});
 }
 async function claimCommittedEntity(caller,who,rowRevision){
  const pinned=valid(caller,who);if(!pinned||!id(rowRevision))return false;who=snapshot(who,pinned);
  return !!await ps(`UPDATE isolated_lake_entity AS e SET process=?,fenced=0,fence=fence+1,anchor_motion=?
   WHERE slot=? AND revision=? AND fenced=1 AND process<>? AND ${auth}
   AND json_extract(body,'$.authorityId')=? AND json_extract(body,'$.entityId')=? AND json_extract(body,'$.streamId')=?
   AND json_extract(body,'$.uid')=? AND json_extract(body,'$.cid')=? AND json_extract(body,'$.generation')=?
   AND json_extract(body,'$.worldEpoch')=? AND json_extract(body,'$.epochWorldMs')=? AND json_extract(body,'$.topologyVersion')=?
   AND json_extract(body,'$.version')=? AND json_extract(body,'$.clock.motionMs')<=?
   AND json_extract(body,'$.clock.worldMs')<=? AND json_extract(body,'$.clock.revision')<=? RETURNING fence`,
   who.processKey,who.head.clock.motionMs,slot,rowRevision,
   who.processKey,pinned,who.authorityId,who.entityId,who.streamId,who.head.uid,who.head.cid,who.head.generation,
   who.head.worldEpoch,who.head.epochWorldMs,who.head.topologyVersion,who.head.version,
   who.head.clock.motionMs,who.head.clock.worldMs,who.head.clock.revision);
 }
 async function activeFence(caller,who){
  const pinned=valid(caller,who);if(!pinned)return null;who=snapshot(who,pinned);
  const r=await ps(`SELECT fence,revision FROM isolated_lake_entity e WHERE slot=? AND process=? AND fenced=0 AND ${auth}
   AND json_extract(body,'$.authorityId')=? AND json_extract(body,'$.entityId')=? AND json_extract(body,'$.streamId')=?
   AND json_extract(body,'$.uid')=? AND json_extract(body,'$.cid')=? AND json_extract(body,'$.generation')=?
   AND json_extract(body,'$.worldEpoch')=? AND json_extract(body,'$.epochWorldMs')=? AND json_extract(body,'$.topologyVersion')=?
   AND json_extract(body,'$.version')=?`,slot,who.processKey,pinned,who.authorityId,who.entityId,who.streamId,
   who.head.uid,who.head.cid,who.head.generation,who.head.worldEpoch,who.head.epochWorldMs,who.head.topologyVersion,who.head.version);
  return r?Object.freeze({fence:r.fence,revision:r.revision}):null;
 }
 async function commitEntityFrame(caller,who,fence,previous,commitId,nativeTicket){
  const pinned=valid(caller,who);
  if(!pinned||!positive(fence)||!id(previous)||!id(commitId))return null;who=snapshot(who,pinned);
  // The request contains no coordinate. Only the exact trusted producer output
  // plus its committed blocker revision may cross this boundary.
  const f=await readCommittedFoot(owner,{...who.head,commitId});
  const m=f?.motion,s=m?.segments?.[0];
  if(f?.owner!==owner||f.source!==sample||f.committed!==true||f.commitId!==commitId||
     !positive(f.frameRevision)||commitId!==who.streamId+':'+f.frameRevision||
     !same(f,who.head,keys)||!same(f.clock,who.head.clock,clockKeys)||
     m?.room!=='street'||m.kind!=='continuous-footing'||!Array.isArray(m.segments)||m.segments.length!==1||!nat(m.from)||
     m.at!==who.head.clock.motionMs||m.from>=m.at||m.at-m.from>60||s?.from!==m.from||s?.to!==m.at||
     !tuple(s.start)||!tuple(s.end)||!['held','linear'].includes(s.motion)||
     (s.motion==='held')!==(s.start[0]===s.end[0]&&s.start[1]===s.end[1]))return null;
  const [sx,sy]=s.start,[x,y]=s.end,tileKey=readWetTile(x,y);
  if(!positive(tileKey))return null;
  let action=null;
  if(nativeTicket!==undefined){
   if(typeof readNativeAdmission!=='function')return null;
   const proof=await readNativeAdmission(owner,nativeTicket);
   const delta=[x-sx,y-sy],allowed={north:[0,-1],south:[0,1],west:[-1,0],east:[1,0]};
   const d=allowed[proof?.direction];
   if(proof?.issuer!==owner||proof?.kind!=='isolated-live-native-action-v1'||!id(proof.actionId)||!positive(proof.actionSequence)||
      !d||!same(proof,who.head,keys)||!same(proof.clock,who.head.clock,clockKeys)||proof.fence!==fence||
      s.motion!=='linear'||Math.sign(delta[0])!==d[0]||Math.sign(delta[1])!==d[1]||
      !positive(f.sceneFrameRevision)||!positive(f.sceneControlRevision)||
      f.sceneFrameRevision!==proof.sceneFrameRevision||f.sceneControlRevision!==proof.sceneControlRevision||
      f.sceneFrameRevision!==who.head.frameRevision||f.sceneControlRevision!==who.head.controlRevision||
      proof.authorityId!==who.authorityId||proof.entityId!==who.entityId||proof.streamId!==who.streamId||
      proof.processKey!==who.processKey)return null;
   action={actionId:proof.actionId,actionSequence:proof.actionSequence,fence,processKey:who.processKey,
    sceneFrameRevision:f.sceneFrameRevision,controlRevision:f.sceneControlRevision};
  }
  const body=JSON.stringify({...pick(f,keys),clock:pick(f.clock,clockKeys),
   authorityId:who.authorityId,entityId:who.entityId,streamId:who.streamId,
   committed:true,source:iso,lastCommitId:commitId,room:'street',mode:'foot',x,y,tileKey,
   ...(action?{nativeAction:action}:{})});
  const written=await ps(`UPDATE isolated_lake_entity AS e SET revision=?,frame=?,body=?,anchor_motion=NULL
   WHERE slot=? AND revision=? AND frame+1=? AND process=? AND fence=? AND fenced=0 AND ${auth}
   AND json_extract(body,'$.authorityId')=? AND json_extract(body,'$.entityId')=? AND json_extract(body,'$.streamId')=?
   AND json_extract(body,'$.uid')=? AND json_extract(body,'$.cid')=? AND json_extract(body,'$.generation')=?
   AND json_extract(body,'$.worldEpoch')=? AND json_extract(body,'$.epochWorldMs')=? AND json_extract(body,'$.topologyVersion')=?
   AND json_extract(body,'$.version')=? AND json_extract(body,'$.x')=? AND json_extract(body,'$.y')=?
   AND COALESCE(anchor_motion,json_extract(body,'$.clock.motionMs'))=?
   AND (?=0 OR COALESCE(json_extract(body,'$.nativeAction.actionSequence'),0)<?) RETURNING revision`,
   commitId,f.frameRevision,body,slot,previous,f.frameRevision,who.processKey,fence,pinned,
   who.authorityId,who.entityId,who.streamId,who.head.uid,who.head.cid,who.head.generation,
   who.head.worldEpoch,who.head.epochWorldMs,who.head.topologyVersion,who.head.version,sx,sy,m.from,action?.actionSequence??0,action?.actionSequence??0);
  return written?Object.freeze({revision:written.revision,maySettle:false}):null;
 }
 // One scoped SELECT of the very row written by the action CAS. No second
 // store, synthesized acknowledgement or fallback to UI coordinates.
 async function readAtomicActionFrame(caller,who,fence,commitId){
  const pinned=valid(caller,who);if(!pinned||!positive(fence)||!id(commitId))return null;who=snapshot(who,pinned);
  const row=await ps(`SELECT body FROM isolated_lake_entity e
   WHERE slot=? AND process=? AND fence=? AND fenced=0 AND revision=? AND ${auth}`,
   slot,who.processKey,fence,commitId,pinned);
  const body=row?JSON.parse(row.body):null,action=body?.nativeAction;
  if(body?.source!==iso||body.committed!==true||body.lastCommitId!==commitId||
     !id(action?.actionId)||!positive(action?.actionSequence)||action.fence!==fence||action.processKey!==who.processKey||!same(body,who.head,keys)||
     !same(body.clock,who.head.clock,clockKeys)||!same(body,who,['authorityId','entityId','streamId'])||
     action.sceneFrameRevision!==who.head.frameRevision||action.controlRevision!==who.head.controlRevision)return null;
  return Object.freeze({...pick(body,keys),clock:Object.freeze(pick(body.clock,clockKeys)),
   authorityId:body.authorityId,entityId:body.entityId,fence,commitId,
   actionId:action.actionId,actionSequence:action.actionSequence,
   sceneFrameRevision:action.sceneFrameRevision,frameRevision:action.sceneFrameRevision,controlRevision:action.controlRevision,
   source:'isolated-world63-action-frame-durable-v1',committed:true,room:'street',locomotion:'foot',
   settledFoot:Object.freeze({x:body.x,y:body.y})});
 }
 const postLife=keys.slice(0,8);
 async function postRow(caller,who,fence,commitId){
  const pinned=valid(caller,who);
  if(!pinned||!positive(fence)||!id(commitId))return null;
  who=snapshot(who,pinned);
  const row=await ps(`SELECT body FROM isolated_lake_entity e
   WHERE slot=? AND process=? AND fence=? AND fenced=0 AND revision=? AND ${auth}`,
   slot,who.processKey,fence,commitId,pinned);
  const data=row?JSON.parse(row.body):null,action=data?.nativeAction;
  if(data?.source!==iso||data.committed!==true||data.lastCommitId!==commitId||
     !id(action?.actionId)||!positive(action?.actionSequence)||action.fence!==fence||action.processKey!==who.processKey||!same(data,who.head,postLife)||
     !same(data,who,['authorityId','entityId','streamId'])||!clockOK(data.clock)||
     !positive(who.head.frameRevision)||who.head.frameRevision<=action.sceneFrameRevision||
     !positive(who.head.controlRevision)||who.head.controlRevision<=action.controlRevision||
     who.head.blockerRevision<data.blockerRevision||
     !same(data.clock,who.head.clock,['protocol','rate','revision','paused'])||
     who.head.clock.motionMs<=data.clock.motionMs||who.head.clock.motionMs-data.clock.motionMs>240||
     who.head.clock.worldMs<data.clock.worldMs)return null;
  return {pinned,who,data,action};
 }
 async function readActionForPostScene(caller,who,fence,commitId){
  const row=await postRow(caller,who,fence,commitId);
  return row&&!row.data.postScene?Object.freeze({x:row.data.x,y:row.data.y,actionId:row.action.actionId,
   actionSequence:row.action.actionSequence,sceneFrameRevision:row.action.sceneFrameRevision}):null;
 }
 async function commitPostActionScene(caller,who,fence,commitId,observation){
  const row=await postRow(caller,who,fence,commitId);
  if(!row||row.data.postScene||observation?.issuer!==owner||observation.source!=='isolated-scene-post-action-v1'||
     observation.commitId!==commitId||observation.x!==row.data.x||observation.y!==row.data.y||
     observation.actionId!==row.action.actionId||observation.actionSequence!==row.action.actionSequence||
     !same(observation,row.who.head,[...keys,'frameRevision','controlRevision'])||
     !same(observation.clock,row.who.head.clock,clockKeys))return false;
  const record=JSON.stringify({...pick(observation,keys),clock:pick(observation.clock,clockKeys),
   frameRevision:observation.frameRevision,controlRevision:observation.controlRevision});
  return !!await ps(`UPDATE isolated_lake_entity AS e SET body=json_set(body,'$.postScene',json(?))
   WHERE slot=? AND process=? AND fence=? AND fenced=0 AND revision=? AND ${auth}
    AND json_type(body,'$.postScene') IS NULL AND json_extract(body,'$.nativeAction.actionId')=?
    AND json_extract(body,'$.nativeAction.actionSequence')=? AND json_extract(body,'$.nativeAction.fence')=?
    AND json_extract(body,'$.nativeAction.processKey')=? AND json_extract(body,'$.x')=? AND json_extract(body,'$.y')=?
    RETURNING revision`,record,slot,row.who.processKey,fence,commitId,row.pinned,row.action.actionId,row.action.actionSequence,fence,row.who.processKey,row.data.x,row.data.y);
 }
 async function readPostActionScene(caller,who,fence,commitId){
  const row=await postRow(caller,who,fence,commitId),post=row?.data.postScene;
  if(!post||!same(post,row.who.head,[...keys,'frameRevision','controlRevision'])||
     !same(post.clock,row.who.head.clock,clockKeys))return null;
  return Object.freeze({...pick(post,keys),clock:Object.freeze(pick(post.clock,clockKeys)),
   authorityId:row.data.authorityId,entityId:row.data.entityId,fence,commitId,
   actionId:row.action.actionId,actionSequence:row.action.actionSequence,
   actionClock:Object.freeze(pick(row.data.clock,clockKeys)),actionSceneFrameRevision:row.action.sceneFrameRevision,
   actionControlRevision:row.action.controlRevision,
   frameRevision:post.frameRevision,sceneFrameRevision:post.frameRevision,controlRevision:post.controlRevision,
   source:'isolated-world63-post-action-scene-v1',committed:true,room:'street',locomotion:'foot',maySettle:false,
   settledFoot:Object.freeze({x:row.data.x,y:row.data.y})});
 }
 return Object.freeze({loadCommittedEntity,claimCommittedEntity,activeFence,commitEntityFrame,readAtomicActionFrame,
  readActionForPostScene,commitPostActionScene,readPostActionScene});
}
