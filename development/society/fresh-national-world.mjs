// Explicit fixture-only initialization of an empty formal-shaped 63-city store.
// The existing map model owns the seed, the shared clock supplies its timestamp,
// and the existing CAS guard makes the first snapshot atomic. No player migration.
import {national} from '../../site/city2d-grid.js';
import {readClock} from './worker.mjs';
import {create} from './model.mjs';
import {writeState} from './storage.mjs';

const refuse=reason=>({ok:false,reason});
export async function initializeFreshNationalFixture(env){
 if(env?.SOCIETY!=='sandbox'||env.SOCIETY_FRESH_NATIONAL!=='isolated')return refuse('isolation-required');
 if(!national)return refuse('national-mode-required');
 try{
  const db=env.XILE_DB;
  const first=await db.prepare(`SELECT
    (SELECT COUNT(*) FROM society_world) AS heads,
    (SELECT COUNT(*) FROM society_entities) AS entities,
    (SELECT COUNT(*) FROM society_receipts) AS receipts,
    (SELECT COUNT(*) FROM society_presence) AS presence,
    (SELECT COUNT(*) FROM society_outfits) AS outfits`).first();
  if(!first||Object.values(first).some(v=>v!==0))return refuse('world-not-empty');
  const clock=await readClock(env);
  if(!clock.paused)return refuse('pause-required-for-initial-fixture');
  const s=create(clock.worldMs);
  if(s.now!==clock.worldMs||Object.keys(s.people).length||s.firms.length!==63*12||
     s.firms.some((row,i)=>row.city!==Math.floor(i/12)||row.sector!==i%12))
   return refuse('unexpected-seed');
  // No balance transfer. The system marker is separately identifiable and a
  // concurrent initialized head will make the existing trigger reject the batch.
  const marker=db.prepare(`INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms)
    VALUES('','national-initial-world.fixture.v1','fixture-bootstrap',0,1,?)`).bind(clock.worldMs);
  await db.batch([marker,...writeState(db,s,1)]);
  return {ok:true,worldVersion:1,worldMs:clock.worldMs,simulatedFirms:s.firms.length,
      initialNpcDetail:s.npcs.length,players:0};
 }catch{return refuse('world-not-initialized')}
}
