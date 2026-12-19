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
 return JSON.stringify({authorityId,entityId,streamId,head:{...pick(head,keys),clock:pick(head.clock,clockKeys)}});
}
export function isolatedLakeDurableD1({policy,env,db,owner,slot,readCommittedFoot,readWetTile}={}){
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
 async function commitEntityFrame(caller,who,fence,previous,commitId){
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
  const body=JSON.stringify({...pick(f,keys),clock:pick(f.clock,clockKeys),
   authorityId:who.authorityId,entityId:who.entityId,streamId:who.streamId,
   committed:true,source:iso,lastCommitId:commitId,room:'street',mode:'foot',x,y,tileKey});
  const written=await ps(`UPDATE isolated_lake_entity AS e SET revision=?,frame=?,body=?,anchor_motion=NULL
   WHERE slot=? AND revision=? AND frame+1=? AND process=? AND fence=? AND fenced=0 AND ${auth}
   AND json_extract(body,'$.authorityId')=? AND json_extract(body,'$.entityId')=? AND json_extract(body,'$.streamId')=?
   AND json_extract(body,'$.uid')=? AND json_extract(body,'$.cid')=? AND json_extract(body,'$.generation')=?
   AND json_extract(body,'$.worldEpoch')=? AND json_extract(body,'$.epochWorldMs')=? AND json_extract(body,'$.topologyVersion')=?
   AND json_extract(body,'$.version')=? AND json_extract(body,'$.x')=? AND json_extract(body,'$.y')=?
   AND COALESCE(anchor_motion,json_extract(body,'$.clock.motionMs'))=? RETURNING revision`,
   commitId,f.frameRevision,body,slot,previous,f.frameRevision,who.processKey,fence,pinned,
   who.authorityId,who.entityId,who.streamId,who.head.uid,who.head.cid,who.head.generation,
   who.head.worldEpoch,who.head.epochWorldMs,who.head.topologyVersion,who.head.version,sx,sy,m.from);
  return written?Object.freeze({revision:written.revision,maySettle:false}):null;
 }
 return Object.freeze({loadCommittedEntity,claimCommittedEntity,activeFence,commitEntityFrame});
}
