// Candidate only: no existing production caller. Never derive current position
// from a historical birthHome or raw visual presence. Activation is a separate
// approved ordinary-player location authority, NOT the protected QA encounter.
import {readAuthority} from './authority-read.mjs';
import {formalMotionContextAuthority,readFormalMotionContext} from './world63-pop-formal-local-scene-feed.mjs';
import {formalMotionEncounterAuthority,initializeFormalPlayerMotion} from './world63-formal-motion-encounter.mjs';
import {residentialUnits} from '../../site/city2d-residential-units.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {driveSurface} from '../../site/city2d-drive-ground.js';
export const ordinaryBirthOriginAuthority=Symbol('ordinary-fresh-birth-writer');
const S=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const N=x=>Number.isSafeInteger(x)&&x>=0;
const epoch="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
export const ordinaryBirthCaptureEnabled=(env,authority)=>authority===ordinaryBirthOriginAuthority&&env?.WORLD63_ORDINARY_BIRTH_FOOT_ORIGIN==='owner-approved-fresh-birth-v1';
// The original writer chooses the home/landing under its real transaction and
// enforces virgin UID/CID/generation/no receipt/no occupied dwelling. The marker
// is captured in that SAME UPDATE, not a subsequent client location report.
export function captureOrdinaryBirthSQL(sql,env,authority){
 if(!ordinaryBirthCaptureEnabled(env,authority))return sql;
 const expressions=['(SELECT point FROM selected)','(SELECT point FROM chosen WHERE id=entity_id)'];
 const matches=expressions.filter(expr=>sql.includes("body=json_set(body,'$.birthHome',json("+expr+"))"));
 if(matches.length!==1)throw Error('unrecognized birth writer');
 const expr=matches[0],at="body=json_set(body,'$.birthHome',json("+expr+"))";
 if(sql.split(at).length!==2)throw Error('ambiguous birth writer');
 const v=k=>"json_extract("+expr+",'$."+k+"')";
 const marker="json_object('kind','ordinary-fresh-birth-v1','registration',"+v('registration')+",'cid',json_extract(body,'$.cid'),'generation',json_extract(body,'$.generation'),'door',"+v('door')+",'x',"+v('x')+",'y',"+v('y')+",'worldVersion',(SELECT version FROM society_world WHERE singleton=1),'epochId',(SELECT request_id FROM ("+epoch+")),'epochAt',(SELECT world_ms FROM ("+epoch+")),'realMs',CAST(unixepoch('subsec')*1000 AS INTEGER))";
 return sql.replace(at,"body=json_set(body,'$.birthHome',json("+expr+"),'$.ordinaryFootOrigin',"+marker+")")
}
export function legalOrdinaryBirthPoint(map,home){
 if(!home||!S(home.door)||!S(home.room)||!S(home.home)||!N(home.x)||!N(home.y)||!N(home.floor)||home.floor<1)return false;
 const t=map?.at(home.x,home.y),p=t?.stops?.[home.door],lot=t?.lots?.find(x=>x.plotId===home.door);
 if(!t||t.lake||t.water||t.network?.tunnel||!p||!lot||!Array.isArray(p)||![p[0],p[1]].every(Number.isFinite)||Math.hypot(home.x-p[0],home.y-p[1])>240)return false;
 if(![...residentialUnits(lot)].some(x=>x.home===home.home&&x.room===home.room&&x.floor===home.floor))return false;
 if(driveSurface(t,home.x,home.y)!=='sidewalk'||blocker('street',home.x,home.y,map,true)||pedestrianRoadPlace(t,home.x,home.y)==='road')return false;
 const n=Math.max(1,Math.ceil(Math.hypot(home.x-p[0],home.y-p[1])/2));
 for(let i=0;i<=n;i++){const x=home.x+(p[0]-home.x)*i/n,y=home.y+(p[1]-home.y)*i/n;
  if(map.at(x,y)?.key!==t.key||blocker('street',x,y,map,true)||driveSurface(t,x,y)==='paved')return false
 }
 return true
}
export async function readOrdinaryBirthAnchor(env,uid,registration,context,authority){
 if(!ordinaryBirthCaptureEnabled(env,authority)||!S(uid)||!S(registration)||!context||context.uid!==uid||!context.clockRunning)return null;
 const row=await env.XILE_DB.prepare(`SELECT e.body,w.version,
 EXISTS(SELECT 1 FROM society_receipts WHERE actor=e.entity_id) acted,
 (SELECT seen FROM society_presence WHERE actor=e.entity_id) seen,
 (SELECT room FROM society_presence WHERE actor=e.entity_id) room,
 (SELECT x FROM society_presence WHERE actor=e.entity_id) x,
 (SELECT y FROM society_presence WHERE actor=e.entity_id) y,
 EXISTS(SELECT 1 FROM world63_formal_motion_receipts WHERE subject_kind='player' AND subject_key=e.entity_id AND epoch_id=? AND epoch_at=?) priorMotion
 FROM society_entities e CROSS JOIN society_world w WHERE e.kind='people' AND e.entity_id=? AND w.singleton=1`).bind(context.epochId,context.epochAt,uid).first();
 if(!row||row.version!==context.worldVersion||row.acted||row.priorMotion)return null;
 let person;try{person=JSON.parse(row.body)}catch{return null}
 const m=person?.ordinaryFootOrigin,h=person?.birthHome,now=Date.now();
 if(!m||m.kind!=='ordinary-fresh-birth-v1'||m.registration!==registration||h?.registration!==registration||
  m.cid!==person.cid||m.cid!==context.actorCid||m.generation!==1||person.generation!==1||context.actorGeneration!==1||
  m.epochId!==context.epochId||m.epochAt!==context.epochAt||!N(m.worldVersion)||m.worldVersion>context.worldVersion||
  !N(m.realMs)||now<m.realMs||now-m.realMs>30000||m.door!==h.door||m.x!==h.x||m.y!==h.y||
  person.railJourney||person.metro2Journey||person.ride||person.highwayJourney||person.tram||person.caravan||!legalOrdinaryBirthPoint(context.map,h))return null;
 // A raw visual sample cannot grant a location; contradictory activity can
 // only reject the genuine writer's short-lived source.
 if(N(row.seen)&&row.seen>=m.realMs&&(row.room!=='street'||!Number.isFinite(row.x)||!Number.isFinite(row.y)||Math.hypot(row.x-m.x,row.y-m.y)>8))return null;
 return {uid,cid:m.cid,generation:1,epochId:m.epochId,epochAt:m.epochAt,worldVersion:context.worldVersion,topologyHash:context.topologyHash,kind:'verified-arrival-anchor',receiptId:'birth-registration:'+registration,position:[m.x,m.y]}
}
// Call only from the successful original birth writer, with the stamp it just
// generated, before normal movement. No public route accepts this marker.
export async function initializeOrdinaryBirthFoot(env,uid,registration,authority){
 if(!ordinaryBirthCaptureEnabled(env,authority))return {ok:false,code:'disabled'};
 const q=await readFormalMotionContext(env,uid,await readAuthority(env,uid),formalMotionContextAuthority);
 const a=await readOrdinaryBirthAnchor(env,uid,registration,q,authority);
 if(!a)return {ok:false,code:'no-current-birth-origin'};
 return initializeFormalPlayerMotion(env,{uid,requestId:'ordinary-birth:'+registration},q,{readApprovedAnchor:async subject=>subject.uid===a.uid&&subject.cid===a.cid&&subject.generation===a.generation&&subject.epochId===a.epochId&&subject.epochAt===a.epochAt&&subject.worldVersion===a.worldVersion?a:null},formalMotionEncounterAuthority)
}

