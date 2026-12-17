// Shared seed implementation for explicit initialization of an empty 63-city store.
// The existing map model owns the seed, the shared clock supplies its timestamp,
// and the existing CAS guard makes the first snapshot atomic. No player migration.
import {national} from '../../site/city2d-grid.js';
import {readClock} from './worker.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';

const refuse=reason=>({ok:false,reason});
// Check only explicitly provisioned world rows. Accounts without a people
// entity are not discovered or enrolled by fixture bootstrap.
const disallowedProfile=`EXISTS(SELECT 1 FROM society_entities e
 WHERE e.kind<>'people' OR e.revision<>0 OR e.body<>?
 OR NOT EXISTS(SELECT 1 FROM users u WHERE u.id=e.entity_id))`;
const occupied=`EXISTS(SELECT 1 FROM society_world) OR EXISTS(SELECT 1 FROM society_receipts)
 OR EXISTS(SELECT 1 FROM society_presence) OR EXISTS(SELECT 1 FROM society_outfits)`;
export async function initializeFreshNationalFixture(env){
 if(env?.SOCIETY!=='sandbox'||env.SOCIETY_FRESH_NATIONAL!=='isolated')return refuse('isolation-required');
 return initializeEmptyNationalWorld(env,{markerId:'national-initial-world.fixture.v1',command:'fixture-bootstrap',
  pauseReason:'pause-required-for-initial-fixture'});
}

// Server-operator entry only. Intentionally never imported by a public Worker.
// expectedClock is independently sampled from the official clock before the
// cutover; this tool must not bootstrap a running or different clock revision.
export async function initializePausedNationalWorld(env,expectedClock){
 if(env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||
    !Number.isSafeInteger(expectedClock?.worldMs)||expectedClock.worldMs<0||
    !Number.isSafeInteger(expectedClock?.revision)||expectedClock.revision<0)
  return refuse('operator-config-required');
 return initializeEmptyNationalWorld(env,{markerId:'national-initial-world.formal.v1',command:'initial-national-world',
  pauseReason:'paused-authoritative-clock-required',expectedClock:{...expectedClock}});
}

async function initializeEmptyNationalWorld(env,{markerId,command,pauseReason,expectedClock}){
 if(!national)return refuse('national-mode-required');
 try{
  const db=env.XILE_DB;
  const canonicalProfile=JSON.stringify(newBlankPlayer());
  const blocked=occupied+' OR '+disallowedProfile;
  const first=await db.prepare('SELECT ('+blocked+') AS blocked').bind(canonicalProfile).first();
  if(!first||first.blocked!==0)return refuse('world-not-empty');
  const clock=await readClock(env);
  if(!clock.paused||expectedClock&&(clock.rate!==0||clock.worldMs!==expectedClock.worldMs||
      clock.revision!==expectedClock.revision))return refuse(pauseReason);
  const s=create(clock.worldMs);
  if(s.now!==clock.worldMs||Object.keys(s.people).length||s.firms.length!==63*12||
     s.firms.some((row,i)=>row.city!==Math.floor(i/12)||row.sector!==i%12))
   return refuse('unexpected-seed');
  // Repeat the occupancy guard inside the batch. A racing signup may insert
  // a canonical rev0 person. Other inserted rows abort via world_ms NOT NULL.
  const marker=db.prepare(`INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms)
     VALUES('',?,?,0,1,CASE WHEN (`+
     blocked+') THEN NULL ELSE ? END)').bind(markerId,command,canonicalProfile,clock.worldMs);
  // No people are copied into the seed; writeState must not overwrite the
  // enrolled entity rows, and readState will resolve them as before.
  await db.batch([marker,...writeState(db,s,1)]);
  let players=null;
  try{({n:players}=await db.prepare("SELECT COUNT(*) AS n FROM society_entities WHERE kind='people'").first())}
  catch{/* A count failure cannot undo the committed world. */}
  return {ok:true,worldVersion:1,worldMs:clock.worldMs,simulatedFirms:s.firms.length,
      initialNpcDetail:s.npcs.length,players};
 }catch{return refuse('world-not-initialized')}
}
