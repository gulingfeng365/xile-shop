// Private service: actor/clock/attendance readers are supplied by the isolated server,
// NEVER decoded from HTTP. Public projections do not expose CIDs, UIDs or recorded speech.
import {readDutySceneMemberAsync} from './world63-occupation-duty-scene.mjs';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {address,cabinetVisit,industries} from '../../site/city2d-jobs.js';
export const MEDIA_SCOPE=Object.freeze({pilotId:'trial-media-city1',epoch:'synthetic.pop.media.city1.v1',mode:'isolated-nonplayer-v1'});
const city=1,sector=11,epoch=MEDIA_SCOPE.epoch;
const room=address(city,sector).id+':1', employer='pilot:trial-media-city1:newsroom';
export const mediaEmployer=employer;
const fail=code=>({ok:false,code,formal:false,payable:false});
const common="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-media-city1' AND epoch='synthetic.pop.media.city1.v1' AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND (lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions') OR lower(name) GLOB 'pop_pilot_retail_*' OR lower(name) GLOB 'pop_pilot_clinic_*' OR lower(name) GLOB 'pop_pilot_cleaning_*' OR lower(name) GLOB 'pop_pilot_academic_*'))";
const clock='EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=? AND world_version=? AND scene_rev=? AND world_ms=? AND scope=\'private-pop-duty-d1-v1\')';
const read=(db,sql,...v)=>db.prepare(sql).bind(...v).first();
// Material is the existing cabinetVisit interview recording exercise: one simulated
// catalogue note from the unit, not a real claim about a player, victim or case.
function material(ticket,tick){return cabinetVisit({firm:city*12+sector,ticket},tick)}
const publicRow=s=>({status:s.state,shiftStart:s.shift_start,city:s.city,kind:'simulation-interview-catalogue',label:s.state==='published'?'试点民情简报 · 模拟录音归档：'+s.claim:s.state==='rejected'?'退稿：栏目与模拟采访底稿不符':'模拟采访稿待核对',serviceReceipts:s.state==='filed'?1:2,formal:false,payable:false});
export function openMediaDesk({db,scope,readers,roleIndices,map=pilotSceneMap()}={}){
 if(!db?.prepare||!readers?.readHead||!scope||!Object.keys(MEDIA_SCOPE).every(k=>scope[k]===MEDIA_SCOPE[k])||!Array.isArray(roleIndices)||roleIndices.length!==2||!roleIndices.every(n=>Number.isSafeInteger(n)&&n>=0)||roleIndices[0]===roleIndices[1])throw Error('isolated media owner required');
 const indices=roleIndices.slice();
 async function duty(role){
  const h=await readers.readHead();if(!h||h.epochId!==epoch)return null;
  const q={index:indices[role],epochId:epoch,expectedVersion:h.worldVersion,worldMs:h.worldMs};
  const d=await readDutySceneMemberAsync(map,q,readers);
  if(!d.ok||d.state!=='working'||!d.confirmedOnDuty||d.room!==room||d.city!==city||d.sector!==sector||Math.hypot(d.x-420,d.y-250)>30||d.roleKey!=='base:'+role||d.employerId!==employer||typeof d.cid!=='string'||!d.cid.startsWith('npc-pilot:')||d.sceneRevision!==h.sceneRevision)return null;
  return {d,h,args:[epoch,h.worldVersion,h.sceneRevision,h.worldMs]};
 }
 return {
  async source(){
   try{const a=await duty(0);if(!a)return fail('reporter-not-on-duty');
    const {d,h,args}=a, ticket=Math.floor(d.shiftStart/86400000)%10000+1,tick=Math.floor(d.shiftStart/14400000),src=material(ticket,tick);
    await read(db,`INSERT INTO pop_media_tape SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE ${common} AND ${clock} ON CONFLICT(epoch,city,shift_start) DO NOTHING RETURNING heard_at`,epoch,city,d.shiftStart,d.cid,d.generation,d.id,d.assignmentRevision,d.employerRevision,h.worldMs,ticket,tick,...args);
    const heard=await read(db,`SELECT heard_at FROM pop_media_tape WHERE epoch=? AND city=? AND shift_start=? AND reporter=? AND reporter_gen=? AND reporter_actor=? AND role_revision=? AND employer_rev=? AND heard_at<=? AND ${common} AND ${clock}`,epoch,city,d.shiftStart,d.cid,d.generation,d.id,d.assignmentRevision,d.employerRevision,h.worldMs,...args);
    if(!heard)return fail('source-unavailable');
    return {ok:true,formal:false,prompt:src.prompt,options:src.options.slice(),label:'试点采访录音（模拟素材）'};
   }catch{return fail('source-unavailable')}
  },
  async file(category){
   try{const a=await duty(0);if(!a)return fail('reporter-not-on-duty');
    const {d,h,args}=a,ticket=Math.floor(d.shiftStart/86400000)%10000+1,tick=Math.floor(d.shiftStart/14400000),src=material(ticket,tick);
    // Only allow the three actual editorial categories. Never accept free text.
    if(!src.options.includes(category))return fail('unknown-category');
    const s=await read(db,`INSERT INTO pop_media_sheet(epoch,shift_start,city,reporter,reporter_gen,reporter_actor,role_revision,employer,employer_rev,captured_at,ticket,tick,claim)
     SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? FROM pop_media_tape WHERE epoch=? AND city=? AND shift_start=? AND reporter=? AND reporter_gen=? AND reporter_actor=? AND role_revision=? AND employer_rev=? AND heard_at<=? AND ticket=? AND tick=? AND ${common} AND ${clock}
     ON CONFLICT(epoch,city,shift_start) DO NOTHING RETURNING *`,epoch,d.shiftStart,city,d.cid,d.generation,d.id,d.assignmentRevision,employer,d.employerRevision,h.worldMs,ticket,tick,category,epoch,city,d.shiftStart,d.cid,d.generation,d.id,d.assignmentRevision,d.employerRevision,h.worldMs,ticket,tick,...args);
    return s?{ok:true,...publicRow(s)}:fail('duplicate-or-stale');
   }catch{return fail('media-unavailable')}
  },
  async review(){
   try{const a=await duty(1);if(!a)return fail('editor-not-on-duty');
    const {d,h,args}=a;
    const s=await read(db,`SELECT * FROM pop_media_sheet WHERE epoch=? AND city=? AND shift_start=? AND state='filed' AND ${common} AND ${clock}`,epoch,city,d.shiftStart,...args);
    if(!s||s.reporter===d.cid||s.reporter_actor===d.id||s.employer!==employer||s.employer_rev!==d.employerRevision||s.captured_at>h.worldMs)return fail('no-reviewable-source');
    const evidence=material(s.ticket,s.tick),state=s.claim===evidence.options[evidence.index]?'published':'rejected';
    const updated=await read(db,`UPDATE pop_media_sheet SET state=?,editor=?,editor_gen=?,reviewed_at=? WHERE epoch=? AND city=? AND shift_start=? AND state='filed' AND reporter=? AND claim=? AND ticket=? AND tick=? AND ${common} AND ${clock} RETURNING *`,state,d.cid,d.generation,h.worldMs,epoch,city,d.shiftStart,s.reporter,s.claim,s.ticket,s.tick,...args);
    return updated?{ok:true,...publicRow(updated)}:fail('review-stale');
   }catch{return fail('media-unavailable')}
  },
  async latest(){try{const s=await read(db,`SELECT * FROM pop_media_sheet WHERE epoch=? AND city=? AND state='published' AND ${common} ORDER BY reviewed_at DESC LIMIT 1`,epoch,city);return s?publicRow(s):null}catch{return null}},
  title:industries[sector].product
 };
}
