// Node SQLite isolation only. This is a last-point journal, not a movement restore or damage authority.
export const isolatedLakePointJournalPolicy=Object.freeze({mode:'isolated-lake-last-foot-journal'});
export const isolatedLakePointJournalDDL=`
CREATE TABLE isolated_lake_head_fixture(
 slot TEXT PRIMARY KEY, pin TEXT NOT NULL CHECK(json_valid(pin))
);
CREATE TABLE isolated_lake_last_foot(
 slot TEXT PRIMARY KEY, life TEXT NOT NULL, stream TEXT NOT NULL,
 commit_id TEXT NOT NULL, frame INTEGER NOT NULL, motion_ms INTEGER NOT NULL,
 world_ms INTEGER NOT NULL, state_version INTEGER NOT NULL,
 x REAL NOT NULL, y REAL NOT NULL
);`;
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,128}$/.test(s);
const n=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>n(x)&&x>0;
const keys=['uid','cid','sessionBinding','generation','worldEpoch','epochWorldMs','topologyVersion','version','processedWorldMs','blockerRevision'];
const times=['protocol','paused','rate','revision','worldMs','motionMs'];
const equal=(a,b,fields)=>fields.every(k=>a?.[k]===b?.[k]);
const pick=(o,fields)=>Object.fromEntries(fields.map(k=>[k,o[k]]));
function usable(p){
 const t=p?.clock;
 return p&&['uid','cid','sessionBinding','worldEpoch','topologyVersion'].every(k=>id(p[k]))&&
  positive(p.generation)&&positive(p.version)&&positive(p.blockerRevision)&&
  n(p.epochWorldMs)&&n(p.processedWorldMs)&&p.processedWorldMs>=p.epochWorldMs&&
  t?.protocol==='world63-dual-phase-v1'&&t.paused===false&&[1.5,50].includes(t.rate)&&
  n(t.revision)&&n(t.worldMs)&&n(t.motionMs)&&t.worldMs>=p.processedWorldMs;
}
const life=h=>JSON.stringify([...keys.slice(0,7).map(k=>h[k]),h.clock.protocol,h.clock.revision,h.clock.rate]);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const status=(ok,reason)=>Object.freeze({ok,reason,maySettle:false});

// Upserts use the same raw trusted fixture head string; if a new producer/admin
// commit advances the head during a verified read, the one SQL write matches zero rows.
const storeLast=`
INSERT INTO isolated_lake_last_foot(slot,life,stream,commit_id,frame,motion_ms,world_ms,state_version,x,y)
 SELECT ?,?,?,?,?,?,?,?,?,? FROM isolated_lake_head_fixture
 WHERE slot=? AND pin=? AND (
  (? IS NULL AND ?=1) OR EXISTS(SELECT 1 FROM isolated_lake_last_foot WHERE slot=?)
 )
ON CONFLICT(slot) DO UPDATE SET commit_id=excluded.commit_id,frame=excluded.frame,motion_ms=excluded.motion_ms,
 world_ms=excluded.world_ms,state_version=excluded.state_version,x=excluded.x,y=excluded.y
WHERE isolated_lake_last_foot.life=excluded.life AND isolated_lake_last_foot.stream=excluded.stream
 AND isolated_lake_last_foot.commit_id=? AND excluded.frame=isolated_lake_last_foot.frame+1
 AND isolated_lake_last_foot.motion_ms=? AND isolated_lake_last_foot.x=? AND isolated_lake_last_foot.y=?
 AND excluded.world_ms>=isolated_lake_last_foot.world_ms
 AND excluded.state_version>=isolated_lake_last_foot.state_version
RETURNING commit_id`;

export function isolatedLakePointJournal({policy,db,owner,slot,stream,readExactCommitted}={}){
 if(policy!==isolatedLakePointJournalPolicy||!db?.prepare||!owner||typeof owner!=='object'||
    !id(slot)||!id(stream)||typeof readExactCommitted!=='function')throw Error('private isolated journal required');
 function head(){
  const record=db.prepare('SELECT pin FROM isolated_lake_head_fixture WHERE slot=?').get(slot);
  if(!record)return null;
  const parsed=JSON.parse(record.pin);
  return usable(parsed)?{raw:record.pin,pin:{...pick(parsed,keys),clock:Object.freeze(pick(parsed.clock,times))}}:null;
 }
 async function publish(caller,commitId,previousCommitId=null){
  if(caller!==owner||!id(commitId)||previousCommitId!==null&&!id(previousCommitId))return status(false,'unbound');
  try{
   const current=head();
   if(!current)return status(false,'authority-missing');
   const record=await readExactCommitted(Object.freeze({...current.pin,commitId}));
   const f=record?.frameRevision,w=record?.motion,seg=w?.segments?.[0];
   if(!record||record.owner!==owner||record.commitId!==commitId||record.source!=='isolated-world63-committed-foot-v1'||
      record.committed!==true||!positive(f)||commitId!==stream+':'+f||!equal(record,current.pin,keys)||
      !equal(record.clock,current.pin.clock,times)||w?.kind!=='continuous-footing'||w?.room!=='street'||
      w?.segments?.length!==1||!n(w.from)||w.at!==record.clock.motionMs||w.from>=w.at||
      !seg||seg.from!==w.from||seg.to!==w.at||!point(seg.start)||!point(seg.end)||
      !['linear','held'].includes(seg.motion)||seg.motion==='held'&&
        (seg.start[0]!==seg.end[0]||seg.start[1]!==seg.end[1]))
     return status(false,'unverified-commit');
   const result=db.prepare(storeLast).get(slot,life(current.pin),stream,commitId,f,w.at,record.clock.worldMs,record.version,
    ...seg.end,slot,current.raw,previousCommitId,f,slot,previousCommitId,w.from,...seg.start);
   return result?.commit_id===commitId?status(true,'stored'):status(false,'stale-or-discontinuous');
  }catch{return status(false,'journal-unavailable')}
 }
 // Restart exposes only a historical coordinate for the same live life and clock phase.
 // It deliberately cannot produce a committed movement proof or a placement command.
 function readLast(caller){
  if(caller!==owner)return null;
  try{
   const current=head();
   if(!current)return null;
   const r=db.prepare(`
SELECT a.commit_id,a.frame,a.motion_ms,a.world_ms,a.state_version,a.x,a.y
FROM isolated_lake_last_foot a JOIN isolated_lake_head_fixture h ON h.slot=a.slot AND h.pin=?
WHERE a.slot=? AND a.life=? AND a.stream=? AND a.motion_ms<=? AND a.world_ms<=? AND a.state_version<=?
`).get(current.raw,slot,life(current.pin),stream,current.pin.clock.motionMs,current.pin.clock.worldMs,current.pin.version);
   return r?Object.freeze({source:'isolated-last-foot-history',commitId:r.commit_id,frame:r.frame,
    foot:Object.freeze({x:r.x,y:r.y}),motionMs:r.motion_ms,maySettle:false}):null;
  }catch{return null}
 }
 return Object.freeze({publish,readLast});
}
