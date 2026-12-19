import {world63LifePolicy} from './world63-life-policy.mjs';
import {readWorld63ContinuationStatus} from './world63-continuation-read.mjs';
import {hasWorld63SwimQualificationAdapter,readWorld63SwimQualificationAdapter}
 from './world63-private-swim-adapter.mjs';
// Independent namespaced release candidate. No origin proxy, mutable command,
// player presence, account bootstrap, Cron, or new world state.
import {national} from '../../site/city2d-grid.js';
import {playerProfile} from '../../site/city2d-avatar.js';
import {readAuthority} from './authority-read.mjs';
import {trafficClockProjection} from './world-clock-contract.mjs';
import {hash,readClock} from './worker.mjs';
import {readState} from './storage.mjs';
import {view} from './model.mjs';
import {caseDesk} from './legal.mjs';
import {ownCourtReview} from './personal-legal-history.mjs';
import {validWorld63} from './world63-boundary.mjs';
import {readOfficialFarm} from './world63-farm-read.mjs';
import {readWorld63Epoch,world63VisualReturnScope} from './world63-visual-return.mjs';
import {allowsOwnerAk47Config} from './world63-owner-cosmetic.mjs';

const root='/world63-assets/';
export const ownerAk47DisplayPath='/api/world/world63/society/owner-ak47-display';
const sessionCookie='__Host-xile_session=';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
 'Vary':'Cookie','Referrer-Policy':'no-referrer'};
const reply=(error,status,extra)=>Response.json({error},{status,headers:{...headers,...extra}});
const unavailable=()=>reply('正式共享世界暂不可用。',503);

const authorityError=code=>['clock-unavailable','clock-behind-state'].includes(code)
 ?Response.json({code,error:'正式世界时钟异常。'},{status:503,headers}):unavailable();

export async function authorizeWorld63(request,env){
 if(!national||env?.SOCIETY!=='enabled'||!env.XILE_DB?.prepare)
  return unavailable();
 if(!env.WORLD_CLOCK?.fetch)return authorityError('clock-unavailable');
 const token=request.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(sessionCookie))?.slice(sessionCookie.length);
 if(!token)return reply('请先登录官网账号。',401);
 const row=await env.XILE_DB.prepare(`SELECT s.user_id FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at>?`).bind(await hash(token),new Date().toISOString()).first();
 return row?.user_id??reply('请先登录官网账号。',401)
}
const sessionTokens=request=>(request.headers.get('cookie')??'').split(/;\s*/)
 .filter(c=>c.startsWith(sessionCookie)).map(c=>c.slice(sessionCookie.length));

async function readWorld63Session(request,env,privateSwim=false){
 if(!national||env?.SOCIETY!=='enabled'||!env.XILE_DB?.prepare)
  return unavailable();
 if(!env.WORLD_CLOCK?.fetch)return authorityError('clock-unavailable');
 const tokens=sessionTokens(request),token=tokens[0];
 if(!token)return reply('请先登录官网账号。',401);
 const tokenHash=await hash(token);
 const row=await env.XILE_DB.prepare(`SELECT s.user_id FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at>?`).bind(tokenHash,new Date().toISOString()).first();
 if(typeof row?.user_id!=='string'||!row.user_id)return reply('请先登录官网账号。',401);
 if(!privateSwim||tokens.length!==1)return {uid:row.user_id};
 // The visual-return scope is a public life/storage key, NOT this session.
 // Keep the domain-separated derivative private; neither hash leaves this request.
 const sessionBinding=await hash(JSON.stringify(['world63-private-swim-session:v1',row.user_id,tokenHash]));
 return {uid:row.user_id,tokenHash,sessionBinding};
}
function swimActor(uid,player){
 const generation=player?.generation??1;
 if(typeof player?.cid!=='string'||!player.cid||!Number.isSafeInteger(generation)||generation<1||
    player.deceased===true||player.lifeStatus==='deceased'||player.incident?.stage==='dead')return null;
 return {uid,cid:player.cid,generation};
}
const epochScope=e=>e?{id:e.request_id,at:e.world_ms}:null;

async function readCurrentSwimRole(request,env,session){
 if(!session?.sessionBinding||!session.tokenHash)return null;
 const tokens=sessionTokens(request);
 if(tokens.length!==1||!tokens[0]||await hash(tokens[0])!==session.tokenHash)return null;
 const firstEpoch=await readWorld63Epoch(env.XILE_DB);
 if(!firstEpoch)return null;
 // A single SELECT binds the same still-valid session to the current version
 // and its character. Read no other player's body and never process a command.
 const row=await env.XILE_DB.prepare(`WITH current_actor AS (
  SELECT w.version, json_extract(w.body,'$.now') AS processed_ms,
   CASE WHEN json_extract(w.body,'$.format')=2 THEN e.body ELSE
    (SELECT p.value FROM json_each(w.body,'$.people') p WHERE p.key=s.user_id LIMIT 1) END AS player
  FROM sessions s JOIN users u ON u.id=s.user_id
  JOIN society_world w ON w.singleton=1
  LEFT JOIN society_entities e ON e.kind='people' AND e.entity_id=s.user_id
  WHERE s.token_hash=? AND s.expires_at>? AND s.user_id=?
 ) SELECT version,processed_ms,json_extract(player,'$.cid') AS cid,
  json_extract(player,'$.generation') AS generation,json_extract(player,'$.deceased') AS deceased,
  json_extract(player,'$.lifeStatus') AS life_status,json_extract(player,'$.incident.stage') AS incident_stage
 FROM current_actor`).bind(session.tokenHash,new Date().toISOString(),session.uid).first();
 if(!row)return null;
 const clock=await readClock(env),lastEpoch=await readWorld63Epoch(env.XILE_DB);
 if(!lastEpoch||firstEpoch.request_id!==lastEpoch.request_id||firstEpoch.world_ms!==lastEpoch.world_ms||
    !Number.isSafeInteger(row.processed_ms)||row.processed_ms<lastEpoch.world_ms||row.processed_ms>clock.worldMs)return null;
 const player={cid:row.cid,generation:row.generation,deceased:row.deceased===1,lifeStatus:row.life_status,
  incident:{stage:row.incident_stage}};
 const actor=swimActor(session.uid,player);
 if(!actor)return null;
 const visualReturnScope=await world63VisualReturnScope(env.XILE_DB,session.uid,player,lastEpoch);
 return {actor,epoch:epochScope(lastEpoch),clock,visualReturnScope,expectedVersion:row.version,sessionBinding:session.sessionBinding};
}
async function readAdmission(env,user,reason,ownerVisualReturn=false){
 let clock;
 try{clock=await readClock(env)}catch{return authorityError('clock-unavailable')}
 const row=await env.XILE_DB.prepare(`SELECT u.id AS uid,b.deposit,b.frozen
  FROM users u LEFT JOIN bank_accounts b ON b.user_id=u.id WHERE u.id=?`).bind(user).first();
 if(!row||row.uid!==user||
    row.deposit!=null&&(!Number.isSafeInteger(row.deposit)||row.deposit<0||![0,1].includes(row.frozen)))
  return unavailable();
 // Existing login is authority; this branch neither creates a game character
 // nor reads a legacy save to populate one. Missing bank is not zero balance.
 const epoch=reason==='new-player'?await readWorld63Epoch(env.XILE_DB):null;
 const visualReturnScope=ownerVisualReturn?await world63VisualReturnScope(env.XILE_DB,user,null,epoch):null;
 return Response.json({admission:reason,readOnly:true,preview:false,now:clock.worldMs,paused:clock.paused,
  ...(visualReturnScope?{visualReturnScope}:{}),
  ...(epoch?{npcAgeOriginMs:epoch.world_ms}:{}),
  trafficClock:trafficClockProjection(clock),
  ...(clock.calendar?{calendar:clock.calendar}:{}),
  account:row.deposit==null?null:{deposit:row.deposit,frozen:row.frozen===1}},
 {headers});
}
async function readWorldView(env,user,url,ownerCommunications,backpack,ownerFarmRead,ownerVisualReturn,ownerSuperWalk,readOwnContinuation,privateSwim=null){
 let authority=await readAuthority(env,user);
 if(!authority.ok){
  return authority.code==='world-not-initialized'?readAdmission(env,user,'world-not-ready'):authorityError(authority.code);
 }
 const {state,version}=await readState(env.XILE_DB);
 // The D1 head can advance between authority and the batched state read.
 // Refresh authority once only when the snapshot was provably newer.
 // An older snapshot, invalid state or another change still fails closed.
 if(version>authority.world.version){
  authority=await readAuthority(env,user);
  if(!authority.ok)return authorityError(authority.code);
 }
 if(version!==authority.world.version||state?.now!==authority.world.processedMs||
    !validWorld63(state))
  return unavailable();
 if(!Object.hasOwn(state.people??{},user))return readAdmission(env,user,'new-player',ownerVisualReturn);
 if(url.searchParams.get('feed')==='police')
  return Response.json(await caseDesk(env.XILE_DB,state,user,authority.clock,ownerCommunications===true),{headers});
 const focus=url.searchParams.get('crew')?.split(',').slice(0,2).map(Number)
  .filter(n=>Number.isInteger(n)&&n>=0&&n<63);
 // Same authorized view projection, without the mutating processWorld path.
 const projected=view(state,user,focus?.length?focus:[0]);
 // Stored character birthdays are absolute. Aging the read projection does
 // not require a purchase/action to advance the persisted world snapshot.
 const player=state.people[user];
 projected.avatar=playerProfile(user,player.avatar,player.generation,authority.clock.worldMs);
 for(const group of projected.associations.groups)for(const item of group.issues){
  delete item.reviews;delete item.ownReview;delete item.mayReview
 }
 const ledger=(await env.XILE_DB.prepare(`SELECT delta,world_ms FROM society_receipts
  WHERE actor=? AND delta!=0 AND version<=? ORDER BY version DESC LIMIT 8`)
  .bind(user,version).all()).results;
 const crop=ownerFarmRead?readOfficialFarm(state,user,authority):null;
 const court=ownerCommunications?ownCourtReview(state,user,authority.clock):null;
 const epoch=await readWorld63Epoch(env.XILE_DB);
 const continuationPreview=await readWorld63ContinuationStatus({enabled:env.WORLD63_CONTINUATION_READ_SCOPE,
  reader:readOwnContinuation,ownerId:user,player,version,epoch,policy:world63LifePolicy});
 const visualReturnScope=ownerVisualReturn
  ?await world63VisualReturnScope(env.XILE_DB,user,state.people[user],epoch):null;
 if(privateSwim&&projected.me?.sceneCondition){
  const {request,session,adapter}=privateSwim;
  const verdict=await readWorld63SwimQualificationAdapter(adapter,{
   actor:swimActor(user,player),epoch:epochScope(epoch),clock:authority.clock,expectedVersion:version,
   sessionBinding:session.sessionBinding,visualReturnScope
  },()=>readCurrentSwimRole(request,env,session));
  // On the explicitly managed path, no approved current read means unknown.
  // No private evidence, reasons, revisions or login data go into the view.
  projected.me={...projected.me,sceneCondition:{...projected.me.sceneCondition,swimTrained:verdict.swimTrained}};
 }
 const superWalk=ownerSuperWalk===true&&typeof env.XILE_OWNER_UID==='string'&&
  env.XILE_OWNER_UID.length>0&&user===env.XILE_OWNER_UID&&!authority.clock.paused&&
  !projected.me.suspended&&!projected.me.incident;
 return Response.json({...projected,...(superWalk?{ownerEquipment:['super-walk']}:{}),account:authority.account,ledger,readOnly:true,preview:false,
  ...(crop?{officialFarm:crop}:{}),
  ...(court?{ownCourtReview:court}:{}),
  ...(ownerCommunications?{worldLifePolicy:world63LifePolicy}:{}),
  ...(continuationPreview?{continuationPreview}:{}),
  trafficClock:trafficClockProjection(authority.clock),
  ...(visualReturnScope?{visualReturnScope}:{}),
  ...(epoch?{npcAgeOriginMs:epoch.world_ms}:{}),
  worldVersion:version,...(backpack?{officialBackpackAvailable:true}:{}),paused:authority.clock.paused,...(ownerCommunications&&!authority.clock.paused?{communications:true}:{}),...(authority.clock.calendar?{calendar:authority.clock.calendar}:{})},
 {headers})
}

// This authorizes only a free, local-view ferry pilot. It grants no new
// action permissions and never provisions an actor or a bank account.
async function hasCoastPilot(env,user,clock){
 if(env.WORLD63_COAST_PILOT!=='authorized-north-coast-v1')return false;
 const publicFree=env.WORLD63_COAST_PILOT_AUDIENCE==='public-free-pilot-v1';
 if(!publicFree&&!(typeof env.WORLD63_COAST_PILOT_UID==='string'&&env.WORLD63_COAST_PILOT_UID===user))return false;
 try{
  const actor=await env.XILE_DB.prepare(`SELECT 1 AS enrolled FROM society_entities e
    JOIN society_world w ON w.singleton=1 AND w.version>0
    WHERE e.kind='people' AND e.entity_id=? AND json_extract(w.body,'$.now')<=?`)
   .bind(user,clock.worldMs).first();
  return actor?.enrolled===1
 }catch{return false}
}

export function world63AuthEntry(files,{api='/api/world/society',presence=null,backpack=null,homeBuild=null,ownerCommunications=false,ownerFarmRead=false,ownerVisualReturn=false,officialNutrition=false,ownerSuperWalk=false,ownerCoastPilot=false,ownerAk47=false,readOwnContinuation=null,privateSwimQualification=null,privateSwimQualificationEnabled=false}={}){
 const assets=new Map(Object.entries(files));
 const swimAdapter=privateSwimQualificationEnabled===true&&hasWorld63SwimQualificationAdapter(privateSwimQualification)?privateSwimQualification:null;
 return {
  async fetch(request,env){
   const url=new URL(request.url);
   if(url.pathname===api){
    if(request.method!=='GET')return reply('仅允许读取。',405,{Allow:'GET'});
    try{
     if(swimAdapter){
      const session=await readWorld63Session(request,env,true);
      return typeof session?.uid==='string'?await readWorldView(env,session.uid,url,ownerCommunications,backpack,ownerFarmRead,ownerVisualReturn,ownerSuperWalk,readOwnContinuation,{request,session,adapter:swimAdapter}):session;
     }
     const user=await authorizeWorld63(request,env);
     return typeof user==='string'?await readWorldView(env,user,url,ownerCommunications,backpack,ownerFarmRead,ownerVisualReturn,ownerSuperWalk,readOwnContinuation):user
    }catch{return unavailable()}
   }
   const page=url.pathname==='/open-world';
   const path=page?'/open-world.html':url.pathname.startsWith(root)?'/'+url.pathname.slice(root.length):'';
   const packed=path&&assets.get(path);
   if(!packed||(!page&&path.endsWith('.html')))return new Response(null,{status:404,headers});
   if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
   let coastPilot=false,ak47Display=false;
   if(page){
    try{
     const user=await authorizeWorld63(request,env);
     if(typeof user!=='string')return user;
     ak47Display=ownerAk47&&allowsOwnerAk47Config(env,user);
     const clock=await readClock(env);
     coastPilot=ownerCoastPilot&&await hasCoastPilot(env,user,clock);
    }catch{return unavailable()}
   }
   const mime=path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'text/javascript';
   const same=url.origin;
   const connect=page?`${same}${api}${presence?' '+same+presence:''}${backpack?' '+same+backpack:''}${homeBuild?' '+same+homeBuild:''}${ownerCommunications?' '+same+'/api/world/npc':''}${officialNutrition?' '+same+'/api/nutrition':''}${ak47Display?' '+same+ownerAk47DisplayPath:''}`:"'none'";
   const csp=`default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src ${connect}; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`;
   const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
   let body=request.method==='HEAD'?null:new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
   if(body&&coastPilot&&page)body=(await new Response(body).text()).replace(
    /<body(?=\s)/,'<body data-world63-coast-pilot');
   return new Response(body,{headers:{...headers,'Content-Security-Policy':csp,
    'Content-Type':mime+'; charset=utf-8','X-City2D-Version':'world63-auth-r1'}})
  }
 }
}
