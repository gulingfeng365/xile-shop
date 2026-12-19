// Isolated NPC succession contract. No production route, character update,
// asset transfer or mortality toggle. The registrar supplies these records.
import {chooseFirstNpcBirth} from '../../development/society/world63-lineage-candidate.mjs';

export function makeIsolatedNpcClaims(db,scope){
 if(scope!=='npc-lineage-ephemeral-v1'||db.prepare('PRAGMA database_list').all().some(r=>r.file))
  throw Error('isolated in-memory database required');
 db.exec(`
  CREATE TABLE IF NOT EXISTS npc_lineage_cursor (id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL, through INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS npc_lineage_terminal (event TEXT PRIMARY KEY, owner TEXT NOT NULL, cid TEXT NOT NULL,
    generation INTEGER NOT NULL, world_ms INTEGER NOT NULL, cursor INTEGER NOT NULL, UNIQUE(owner,generation));
  CREATE TABLE IF NOT EXISTS npc_lineage_birth (sequence INTEGER PRIMARY KEY, cid TEXT NOT NULL UNIQUE, world_ms INTEGER NOT NULL,
    kind TEXT NOT NULL, state TEXT NOT NULL, custody TEXT);
  CREATE TABLE IF NOT EXISTS npc_lineage_claim (event TEXT PRIMARY KEY, owner TEXT NOT NULL, previous_cid TEXT NOT NULL,
    next_cid TEXT NOT NULL UNIQUE, generation INTEGER NOT NULL, UNIQUE(owner,generation));
 `);
 const cur=db.prepare('SELECT version,through FROM npc_lineage_cursor WHERE id=1');
 const ended=db.prepare(`SELECT event AS eventId, owner AS ownerId, cid, generation, world_ms AS worldMs,
  cursor AS birthCursor FROM npc_lineage_terminal WHERE event=?`);
 const receipt=db.prepare(`SELECT event AS eventId, owner AS ownerId, previous_cid AS fromCid,
  next_cid AS nextCid, generation FROM npc_lineage_claim WHERE event=?`);
 const births=db.prepare(`SELECT sequence,cid,world_ms AS worldMs,kind AS actorKind,state,custody
  FROM npc_lineage_birth WHERE sequence>? AND sequence<=? ORDER BY sequence LIMIT 2049`);
 const reserve=db.prepare(`UPDATE npc_lineage_birth SET state='claimed',custody=? WHERE cid=? AND kind='npc'
  AND state='available' AND custody='unassigned'`);
 const record=db.prepare('INSERT INTO npc_lineage_claim VALUES (?,?,?,?,?)');
 const advance=db.prepare('UPDATE npc_lineage_cursor SET version=version+1 WHERE id=1 AND version=?');
 const wait=code=>({status:'waiting',code});
 const attempt=(eventId,expectedVersion,{preview=false,expectedPlan}={})=>{
  if(typeof eventId!=='string'||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)return wait('invalid-request');
  db.exec(preview?'BEGIN':'BEGIN IMMEDIATE');
  try{
   const term=ended.get(eventId), current=cur.get();
   const terminal=term&&{...term,state:'confirmed-death',actorKind:'npc'};
   const claim=term&&receipt.get(eventId);
   if(!term||claim){
    const result=chooseFirstNpcBirth({terminal,claim});
    db.exec('ROLLBACK');return result; // The identical receipt is authoritative.
   }
   if(!current||current.version!==expectedVersion||current.version>=Number.MAX_SAFE_INTEGER){
    db.exec('ROLLBACK');return wait('stale-birth-version');
   }
   const plan=chooseFirstNpcBirth({terminal,through:current.through,births:births.all(term.birthCursor,current.through)});
   if(plan.status!=='candidate'){
    db.exec('ROLLBACK');return plan;
   }
   if(preview){
    db.exec('ROLLBACK');
    const same=['eventId','ownerId','fromCid','nextCid','generation','source'].every(k=>plan[k]===expectedPlan?.[k]);
    return same?{...plan,status:'trace-ready'}:wait('birth-candidate-changed');
   }
   if(reserve.run(plan.ownerId,plan.nextCid).changes!==1||advance.run(expectedVersion).changes!==1){
    db.exec('ROLLBACK');return wait('stale-birth-version');
   }
   record.run(plan.eventId,plan.ownerId,plan.fromCid,plan.nextCid,plan.generation);
   db.exec('COMMIT');return {...plan,status:'recorded'};
  }catch(e){db.exec('ROLLBACK');throw e}
 };
 const commit=(eventId,expectedVersion)=>attempt(eventId,expectedVersion);
 commit.preview=(eventId,expectedVersion,expectedPlan)=>attempt(eventId,expectedVersion,{preview:true,expectedPlan});
 return commit;
}
