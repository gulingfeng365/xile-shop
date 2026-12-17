import {hash} from './worker.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {inCustody} from '../../site/city2d-law.js';

export const publicLobbyFixtureSchema=`
CREATE TABLE r86_public_lobby (
 uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 epoch TEXT NOT NULL,epoch_at INTEGER NOT NULL,
 terminal TEXT NOT NULL,scene TEXT NOT NULL,sequence INTEGER NOT NULL,
 at_real INTEGER NOT NULL,motion INTEGER NOT NULL,clock_rev INTEGER NOT NULL,
 occupied INTEGER NOT NULL CHECK(occupied IN (0,1)), rev INTEGER NOT NULL CHECK(rev>0),
 PRIMARY KEY(uid,cid,generation,epoch,epoch_at)
);
`;
const bounded=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9_.:-]{1,128}$/.test(s);
const terminalId=s=>typeof s==='string'&&/^metro-[0-9]{1,15}$/.test(s);
const scopeSQL='uid=? AND cid=? AND generation=? AND epoch=? AND epoch_at=?';
export const publicLobbyTTL=30000;
const maximumEvidenceAge=1000;
const outsideFloor=0,firstFloor=1;
const entry=Object.freeze({x:420,y:470}),innerExit=Object.freeze({x:420,y:499});
const fail=code=>({ok:false,code});
const finite=(p)=>[p?.x,p?.y].every(Number.isFinite);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

/**
 * The existing physical public front door, and the *ordinary lobby entrance*
 * used by subway(), not a platform, gate, concourse ticket entitlement,
 * business or arbitrary saved position. Safe reconstruction still requires
 * an independently trusted doorway observation from this same scene.
 */
export function authoredPublicLobby(world,terminal,x,y){
 if(!terminalId(terminal)||!bounded(x)||!bounded(y))return null;
 const tile=world.at(x,y),station=tile?.terminal,door=tile?.stops?.[terminal];
 if(terminal!=='metro-'+tile?.key||!['高铁','航空'].includes(station?.mode)||
    typeof station.name!=='string'||station.name.length<1||!door||door[0]!==x||door[1]!==y||
    blocker('street',x,y,world,true))return null;
 const room=terminal+':1';
 if([entry,innerExit].some(p=>blocker(room,p.x,p.y,world,true)))return null;
 return {terminal,room,floor:firstFloor,door:{x,y},entry:{...entry},innerExit:{...innerExit}};
}

/**
 * Private, SQLite only: inject an existing world entity admission/doorway
 * authority. Browser requests can call only the projection, never record.
 * In particular, do not feed readTrustedCrossing with presence, JWT claims
 * over caller coordinates, camera positions, or the resume projection itself.
 */
export function isolatedPublicLobbyEntry({db,world,clock,wallNow=()=>Date.now(),readTrustedCrossing,readTrustedPresence}={}){
 if(!db?.prepare||!db?.exec||typeof world?.at!=='function'||
   ![clock,wallNow,readTrustedCrossing,readTrustedPresence].every(x=>typeof x==='function'))throw TypeError('missing server scene dependencies');
 const sample=()=>{const c=clock();return c&&{...c,motion:c.motionMs,real:wallNow()}};
 const get=(sql,...a)=>db.prepare(sql).get(...a);
 const state=c=>{
  if(c?.protocol!=='world63-dual-phase-v1'||![c.revision,c.worldMs,c.real,c.motion].every(bounded)||
     !(c.paused===true&&c.rate===0||c.paused===false&&c.rate===1.5))return null;
  const epoch=get(`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0
   AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1)
   OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`);
  const head=get("SELECT version,json_extract(body,'$.now') AS now FROM society_world WHERE singleton=1");
  return epoch&&bounded(epoch.world_ms)&&bounded(head?.now)&&head.now<=c.worldMs&&bounded(head.version)&&head.version>0?
   {epoch,head}:null;
 };
 function person(uid,c){
  const s=state(c);
  if(!s||!id(uid))return null;
  const raw=get("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?",uid);
  const p=raw&&JSON.parse(raw.body);
  if(!p||!id(p.cid)||!bounded(p.generation)||!p.generation||p.suspended||p.incident||p.deceased||
    p.lifeStatus==='deceased'||p.metro2Journey||p.tram||p.ride||p.railJourney||p.flight?.until>c.worldMs||inCustody(p.armory?.case))return null;
  return {...s,args:[uid,p.cid,p.generation,s.epoch.request_id,s.epoch.world_ms],uid,p};
 }
 const context=(a,c)=>({uid:a.uid,cid:a.p.cid,generation:a.p.generation,
  epoch:a.epoch.request_id,epochAt:a.epoch.world_ms,clockRev:c.revision,motion:c.motion});
 const sameScope=(frame,w)=>frame&&['uid','cid','generation','epoch','epochAt','clockRev'].every(k=>frame[k]===w[k]);
 const currentFrame=(f,c)=>bounded(f.motion)&&bounded(f.atReal)&&f.atReal<=c.real&&
   c.real-f.atReal<=maximumEvidenceAge&&f.motion<=c.motion&&c.motion-f.motion<=maximumEvidenceAge;
 const row=a=>get('SELECT * FROM r86_public_lobby WHERE '+scopeSQL,...a.args);
 const want=(p,room,floor)=>p?.room===room&&p.floor===floor&&finite(p)&&!p.vehicle&&p.onFoot===true;
 function clearApproach(from,door){
  const count=Math.max(1,Math.ceil(dist(from,door)/2));
  for(let i=0;i<=count;i++){
   const f=i/count;
   if(blocker('street',from.x+f*(door.x-from.x),from.y+f*(door.y-from.y),world,true))return false;
  }
  return true;
 }
 function transition(a,c,event){
  const w=context(a,c),f=readTrustedCrossing(Object.freeze({...w,event}));
  if(!sameScope(f,w)||f.event!==event||!currentFrame(f,c)||!id(f.scene)||f.complete!==true||
   !bounded(f.sequence)||!['enter','leave'].includes(f.op)||!bounded(f.from?.motion)||
   f.from.motion>=f.motion||f.motion-f.from.motion>240||f.to?.motion!==f.motion||
   f.from.scene!==f.scene||f.to.scene!==f.scene)return fail('missing-trusted-door-crossing');
  const lobby=authoredPublicLobby(world,f.terminal,f.door?.x,f.door?.y);
  if(!lobby)return fail('no-authored-public-door');
  const prior=row(a);
  if(prior&&(f.motion<=prior.motion||f.atReal<prior.at_real))return fail('replayed-crossing');
  const occupied=f.op==='enter';
  const street=occupied?f.from:f.to,inside=occupied?f.to:f.from;
  if(!want(street,'street',outsideFloor)||!want(inside,lobby.room,firstFloor)||
    dist(street,lobby.door)>(occupied?12:0)||!clearApproach(street,lobby.door)||
    dist(inside,occupied?lobby.entry:lobby.innerExit)>(occupied?0:5)||
    blocker(lobby.room,inside.x,inside.y,world,true))return fail('nonphysical-door-transition');
  if(occupied&&prior?.occupied===1&&c.real-prior.at_real<=publicLobbyTTL&&prior.clock_rev===c.revision)
   return fail('enter-without-leaving');
  if(!occupied&&(!prior?.occupied||prior.terminal!==lobby.terminal||prior.scene!==f.scene||
    prior.clock_rev!==f.clockRev||f.sequence<=prior.sequence))return fail('wrong-lobby-visit');
  if(prior?.scene===f.scene&&f.sequence<=prior.sequence)return fail('stale-scene-sequence');
  const out=db.prepare(`INSERT INTO r86_public_lobby VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
   ON CONFLICT(uid,cid,generation,epoch,epoch_at) DO UPDATE SET terminal=excluded.terminal,scene=excluded.scene,
   sequence=excluded.sequence,at_real=excluded.at_real,motion=excluded.motion,clock_rev=excluded.clock_rev,
   occupied=excluded.occupied,rev=excluded.rev WHERE r86_public_lobby.rev=? AND r86_public_lobby.motion<excluded.motion`)
   .run(...a.args,lobby.terminal,f.scene,f.sequence,f.atReal,f.motion,c.revision,Number(occupied),(prior?.rev??0)+1,prior?.rev??0);
  return out.changes===1?{ok:true,state:occupied?'public-lobby':'left'}:fail('cas-conflict');
 }
 // Called solely by the authoritative scene after its own door interaction.
 function record(sceneUid,event){
  if(!id(sceneUid)||!id(event))return fail('invalid-scene-event');
  db.exec('BEGIN IMMEDIATE');
  try{
   const c=sample(),a=person(sceneUid,c);
   const result=!a||c.paused?fail('world-authority-unavailable'):transition(a,c,event);
   db.exec('COMMIT');return result;
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 function trustedLobby(a,c){
  const visit=row(a);
  if(visit?.occupied!==1||visit.clock_rev!==c.revision||visit.at_real>c.real||visit.motion>c.motion||
    c.real-visit.at_real>publicLobbyTTL)return null;
  // Entered once is not "still there": a current owner-scene presence proof
  // for the same visit is required as well. Never present a stale entry after
  // teleport, transfer, disconnect or a lost egress observation.
  const w=context(a,c);
  const f=readTrustedPresence(Object.freeze({...w,terminal:visit.terminal,scene:visit.scene,sequence:visit.sequence}));
  if(!sameScope(f,w)||!currentFrame(f,c)||f.scene!==visit.scene||f.terminal!==visit.terminal||
    !bounded(f.sequence)||f.sequence<visit.sequence||f.motion<visit.motion||f.atReal<visit.at_real||
    !want(f,visit.terminal+':1',firstFloor))return null;
  const lobby=authoredPublicLobby(world,visit.terminal,f.door?.x,f.door?.y);
  if(!lobby||blocker(lobby.room,f.x,f.y,world,true))return null;
  return {...lobby,rev:visit.rev,visit,frame:f,scope:w};
 }
 const sessionId=(key,c)=>bounded(c?.real)&&get(`SELECT s.user_id AS uid FROM sessions s JOIN users u ON u.id=s.user_id
  WHERE s.token_hash=? AND s.expires_at>?`,key,new Date(c.real).toISOString())?.uid;
 async function fetch(req){
  const headers={'Cache-Control':'private, no-store','Vary':'Cookie','Content-Type':'application/json'};
  const json=(body,status=200)=>Response.json(body,{status,headers});
  if(req.method!=='GET')return json({code:'read-only'},405);
  const prefix='__Host-xile_session=';
  const token=req.headers.get('cookie')?.split(/;\s*/).find(s=>s.startsWith(prefix))?.slice(prefix.length);
  if(!token||token.length<16||token.length>512)return json({code:'sign-in-required'},401);
  const key=await hash(token),c=sample(),uid=sessionId(key,c);
  if(!uid)return json({code:'sign-in-required'},401);
  const unavailable=()=>json({publicLobby:null});
  const a=person(uid,c);
  if(!a||!trustedLobby(a,c))return unavailable();
  const scope=await world63VisualReturnScope(null,uid,a.p,a.epoch);
  const latest=sample(),fresh=sessionId(key,latest)===uid&&person(uid,latest),lobby=fresh&&trustedLobby(fresh,latest);
  if(!scope||!lobby||fresh.args.some((v,i)=>v!==a.args[i]))return unavailable();
  return json({publicLobby:{mode:'world63-public-lobby-v1',scope,terminal:lobby.terminal,
   floor:lobby.floor,anchor:'public-hall-entry',x:lobby.entry.x,y:lobby.entry.y}});
 }
 // Internal scene consumer only. It exposes no HTTP mutation and does not
 // treat the author's public restore anchor as a real participant location.
 function inspectActiveVisit(uid){
  const c=sample(),a=person(uid,c),lobby=a&&trustedLobby(a,c);
  if(!lobby||c.paused)return null;
  const {terminal,room,floor,visit,frame,scope}=lobby;
  return Object.freeze({...scope,terminal,room,floor,scene:visit.scene,sequence:frame.sequence,
   frameMotion:frame.motion,frameReal:frame.atReal,x:frame.x,y:frame.y,rev:visit.rev,
   expiresReal:visit.at_real+publicLobbyTTL,sampleReal:c.real});
 }
 return {record,fetch,inspectActiveVisit};
}
