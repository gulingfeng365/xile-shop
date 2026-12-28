import {municipalView} from './world63-municipal-formal.mjs';
import {municipalDutyRequest,readAuthorizedMunicipalDutyCoverage,municipalDutyReadAuthority} from './world63-municipal-duty-view.mjs';
import {highwayEnabled} from './highway-authority.mjs';
import {servicePageKind,serviceEndpoint} from './world63-occupation-service-entry-contract.mjs';
import {homeMarketView} from './home-market.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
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
import {occupationCityParam,readOccupationReadout} from './world63-occupation-readout.mjs';
import {readAuthorizedOccupationCity} from './world63-occupation-city-feed.mjs';
import {formalPopTarget,readAuthorizedFormalRegistry} from './world63-pop-formal-registry.mjs';
import {attachLifeReport} from './world63-national-life-report.mjs';
import {populationIndexRequest,readAuthorizedPopulationIndex,confirmPublicPopulationIndex,attachPublicAdultGate} from './world63-pop-generated-index.mjs';
import {generatedAdmissionAuthority} from './world63-pop-formal-generated-admission.mjs';
import {attachAdmittedPopulationIndex} from './world63-pop-formal-generated-lazy.mjs';
import {readFormalC38Bridge} from './world63-c38-formal-allocation-owner.mjs';
import {identityBridgeAuthority} from './world63-c38-identity-bridge.mjs';
import {attachC38HistoricalPopulationIndex,resolveApprovedC38PnQuery} from './world63-c38-lifecycle-view.mjs';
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
// One snapshot of the signed-in user's two balances. A historical welcome
// receipt is informational only, never an extra credit or a work payment.
async function playerFunds(db,user){
 const select=fields=>db.prepare(`SELECT u.id AS uid,b.deposit,b.frozen${fields}
  FROM users u LEFT JOIN bank_accounts b ON b.user_id=u.id WHERE u.id=?`).bind(user).first();
 let row;
 try{
  row=await select(`,u.balance AS wallet,
   (SELECT CASE WHEN COUNT(*)=1 AND MAX(reference_id)=u.id AND MAX(created_at)=u.created_at
    THEN MAX(amount) END FROM wallet_ledger WHERE user_id=u.id AND kind='welcome') AS welcome`);
 }catch(error){
  // Some older, read-only deployments have only the original bank schema.
  if(!/no such (table: (?:main\.)?wallet_ledger|column: u\.(balance|created_at))/i.test(error.message))throw error;
  try{row=await select(',u.balance AS wallet')}catch(missing){
   if(!/no such column: u\.balance/i.test(missing.message))throw missing;
   row=await select('');
  }
 }
 if(!row||row.uid!==user||
    row.deposit!=null&&(!Number.isSafeInteger(row.deposit)||row.deposit<0||![0,1].includes(row.frozen)))
  return null;
 const welcome=Number.isSafeInteger(row.welcome)&&row.welcome>0?row.welcome:null;
 return {wallet:Number.isSafeInteger(row.wallet)&&row.wallet>=0?{balance:row.wallet,welcome}:null,
  account:row.deposit==null?null:{deposit:row.deposit,frozen:row.frozen===1}};
}
async function readAdmission(env,user,reason,ownerVisualReturn=false){
 let clock;
 try{clock=await readClock(env)}catch{return authorityError('clock-unavailable')}
 const funds=await playerFunds(env.XILE_DB,user);
 if(!funds)return unavailable();
 // Existing login is authority; this branch neither creates a game character
 // nor reads a legacy save to populate one. Missing bank is not zero balance.
 const epoch=reason==='new-player'?await readWorld63Epoch(env.XILE_DB):null;
 const visualReturnScope=ownerVisualReturn?await world63VisualReturnScope(env.XILE_DB,user,null,epoch):null;
 return Response.json({admission:reason,readOnly:true,preview:false,now:clock.worldMs,paused:clock.paused,
  ...(visualReturnScope?{visualReturnScope}:{}),
  ...(epoch?{npcAgeOriginMs:epoch.world_ms}:{}),
  trafficClock:trafficClockProjection(clock),
  ...(clock.calendar?{calendar:clock.calendar}:{}),
  ...funds},
 {headers});
}
async function readWorldView(env,user,url,ownerCommunications,backpack,ownerFarmRead,ownerVisualReturn,ownerSuperWalk){
 let authority=await readAuthority(env,user);
 if(!authority.ok){
  return authority.code==='world-not-initialized'?readAdmission(env,user,'world-not-ready'):authorityError(authority.code);
 }
 if(url.searchParams.get('feed')==='formal-local-scene'){
  const {readAuthorizedFormalLocalScene}=await import('./world63-pop-formal-local-scene-feed.mjs');
  const appendScene=await import('./pop-formal-append-scene-runtime.mjs').then(x=>x.createAppendSceneReadRuntime(()=>import('./world63-pop-unified-generated-admission.mjs'))).catch(()=>null);
  return readAuthorizedFormalLocalScene(env,user,authority,url,appendScene,readAuthority,{readFormalC38Bridge,identityBridgeAuthority})
 }
 if(url.searchParams.get('feed')==='occupation-population-index'){
  const historical=await readFormalC38Bridge(env);
  let q;
  if(url.searchParams.has('pn')){
   const pn=url.searchParams.getAll('pn');
   if(pn.length!==1||!/^PN[0-9]{9}$/.test(pn[0])||[...url.searchParams.keys()].some(k=>!['feed','pn'].includes(k)))return reply('无效历史PN查询。',400);
   if(!historical)return reply('历史人口身份分配暂未启用或不可核验。',503);
   const ordinal=await resolveApprovedC38PnQuery(pn[0],historical.bridge);
   if(ordinal===null)return reply('历史PN未核证。',404);
   q={ok:true,resident:ordinal};
  }else q=populationIndexRequest(url);
  if(!q.ok)return reply('无效人口编号或地区。',400);
  const read=async()=>{const result=await readAuthorizedPopulationIndex(env.XILE_DB,{uid:user,version:authority.world.version,processedMs:authority.world.processedMs,query:q});
   if(!result)return null;const formal=await attachAdmittedPopulationIndex(env.XILE_DB,result,generatedAdmissionAuthority);if(!formal)return null;let projected=formal;
   if(historical){if(authority.clock.worldMs<Math.max(formal.asOfWorldMs,formal.unifiedGeneratedAdmission?.asOfWorldMs??0)){const refreshed=await readAuthority(env,user);if(refreshed.ok)authority=refreshed}if(authority.clock.worldMs>=Math.max(formal.asOfWorldMs,formal.unifiedGeneratedAdmission?.asOfWorldMs??0))projected=await attachC38HistoricalPopulationIndex(formal,{worldMs:authority.clock.worldMs,bridge:historical.bridge})}
   projected=await attachLifeReport(env,projected,q.modelFamily);
   return await confirmPublicPopulationIndex(env.XILE_DB,user,projected)?attachPublicAdultGate(projected):null};
  let result=await read();
  if(!result){
   const newer=await readAuthority(env,user);
   if(newer.ok&&newer.world.version>authority.world.version){authority=newer;result=await read()}
  }
  return result?Response.json({populationIndex:result},{headers}):unavailable()
 }
 if(url.searchParams.get('feed')==='occupation-formal'){
  const q=formalPopTarget(url);
  if(!q.ok||[...url.searchParams.keys()].some(k=>!['feed','firm','role'].includes(k)))return reply('无效正式人口查询。',400);
  const read=()=>readAuthorizedFormalRegistry(env.XILE_DB,{uid:user,version:authority.world.version,processedMs:authority.world.processedMs,target:q.target});
  let result=await read();
  if(!result){
   const newer=await readAuthority(env,user);
   if(newer.ok&&newer.world.version>authority.world.version){authority=newer;result=await read()}
  }
  return result?Response.json({formalPopulationRegistry:result},{headers}):unavailable()
 }
 if(url.searchParams.get('feed')==='occupation-city'){
  const city=occupationCityParam(url.searchParams.get('city'));
  if(city===null||url.searchParams.getAll('city').length!==1)return reply('无效城市。',400);
  const read=()=>readAuthorizedOccupationCity(env.XILE_DB,{uid:user,city,version:authority.world.version,
   processedMs:authority.world.processedMs});
  let result=await read();
  if(!result){
   const newer=await readAuthority(env,user);
   if(newer.ok&&newer.world.version>authority.world.version){authority=newer;result=await read()}
  }
  return result?Response.json({occupationCitySummary:result},{headers}):unavailable()
 }
 if(url.searchParams.get('feed')==='occupation'){
  const city=occupationCityParam(url.searchParams.get('city'));
  if(city===null||url.searchParams.getAll('city').length!==1)return reply('无效城市。',400);
  const read=()=>readOccupationReadout(env.XILE_DB,{uid:user,city,version:authority.world.version,
   processedMs:authority.world.processedMs,worldMs:authority.clock.worldMs});
  let result=await read();
  // Bounded retry only if the trusted version actually advanced.
  if(!result){
   const newer=await readAuthority(env,user);
   if(newer.ok&&newer.world.version>authority.world.version){authority=newer;result=await read()}
  }
  return result?Response.json({occupationReadout:result},{headers}):unavailable()
 }
 if(url.searchParams.get('feed')==='occupation-public-services'){if(!ownerVisualReturn)return reply('未开放正式公共服务。',404);try{const M=await import('./world63-formal-public-service-feed.mjs');return M.readAuthorizedFormalPublicServices(env,user,authority,url)}catch{return reply('正式公共服务暂不可用。',503)}}
 if(url.searchParams.get('feed')==='municipal-duty'){if(!ownerVisualReturn)return reply('未开放正式市政岗位读取。',404);const q=municipalDutyRequest(url);if(!q)return reply('无效市政岗位查询。',400);const result=await readAuthorizedMunicipalDutyCoverage(env.XILE_DB,{uid:user,city:q.city,worldVersion:authority.world.version,processedMs:authority.world.processedMs},{},municipalDutyReadAuthority);return result?Response.json({municipalDutyCoverage:result},{headers}):unavailable();}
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
 if(ownerVisualReturn)projected.municipal=municipalView(state,user,focus?.length?focus:[0]);
 if(ownerCommunications&&highwayEnabled(env,true))projected.highwayToll={enabled:true,fee:2};
 // Stored character birthdays are absolute. Aging the read projection does
 // not require a purchase/action to advance the persisted world snapshot.
 const player=state.people[user];
 if(ownerVisualReturn&&player.caravan?.vehicleParking?.status==='driving'){
  // Read only the authenticated actor's existing driving receipt; do not expose it.
  // A just-committed departure can resume from its true persisted anchor even
  // before the first following visual heartbeat.
  const {verifiedParkingResume}=await import('./world63-vehicle-parking.mjs');
  const row=await env.XILE_DB.prepare("SELECT json_extract(detail,'$.registeredMotion') AS motion FROM society_outfits WHERE actor=?").bind(user).first();
  let motion;try{motion=JSON.parse(row?.motion||'null')}catch{motion={invalid:true}}
  const resume=verifiedParkingResume(player.caravan,player,motion);
  if(resume)projected.me.verifiedVehicleResume=resume
 }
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
 const visualReturnScope=ownerVisualReturn
  ?await world63VisualReturnScope(env.XILE_DB,user,state.people[user],epoch):null;
 if(visualReturnScope)projected.homeMarket=homeMarketView(state,user);
 const superWalk=ownerSuperWalk===true&&typeof env.XILE_OWNER_UID==='string'&&
  env.XILE_OWNER_UID.length>0&&user===env.XILE_OWNER_UID&&!authority.clock.paused&&
  !projected.me.suspended&&!projected.me.incident;
 const funds=await playerFunds(env.XILE_DB,user);
 if(!funds)return unavailable();
 return Response.json({...projected,...(superWalk?{ownerEquipment:['super-walk']}:{}),...funds,ledger,readOnly:true,preview:false,
  ...(crop?{officialFarm:crop}:{}),
  ...(court?{ownCourtReview:court}:{}),
  ...(ownerCommunications?{worldLifePolicy:world63LifePolicy}:{}),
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

export function world63AuthEntry(files,{api='/api/world/society',presence=null,backpack=null,homeBuild=null,ownerCommunications=false,ownerFarmRead=false,ownerVisualReturn=false,officialNutrition=false,ownerSuperWalk=false,ownerCoastPilot=false,ownerAk47=false}={}){
 const assets=new Map(Object.entries(files));
 return {
  async fetch(request,env){
   const url=new URL(request.url);
   if(url.pathname===api){
    if(request.method!=='GET')return reply('仅允许读取。',405,{Allow:'GET'});
    try{
     if(url.searchParams.getAll('feed').includes('occupation-workforce-capacity')){const M=await import('./pop-formal-workforce-capacity-runtime.mjs');return M.fetchFormalWorkforceCapacity(request,env,{authorize:authorizeWorld63,readAuthority})}
     if(url.searchParams.getAll('feed').includes('occupation-initial-income')){const M=await import('./pop-formal-income-runtime.mjs');return M.fetchFormalInitialIncome(request,env,{authorize:authorizeWorld63,readAuthority,readC38Summary:async env=>{const C=await import('./world63-c38-identity-bridge.mjs'),H=await readFormalC38Bridge(env);return H?.bridge?.readVerifiedManifestSummary(C.identityBridgeAuthority)},encoded:M.initialIncomeEncoded})}
     const user=await authorizeWorld63(request,env);
     return typeof user==='string'?await readWorldView(env,user,url,ownerCommunications,backpack,ownerFarmRead,ownerVisualReturn,ownerSuperWalk):user
    }catch{return unavailable()}
   }
   const page=url.pathname==='/open-world';
   const path=page?'/open-world.html':url.pathname.startsWith(root)?'/'+url.pathname.slice(root.length):'';
   const packed=path&&assets.get(path);
   if(!packed||(!page&&path.endsWith('.html')))return new Response(null,{status:404,headers});
   if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
   let coastPilot=false,ak47Display=false,serviceKind=null,formalEncounterPage=false;
   if(page){
    try{
     const user=await authorizeWorld63(request,env);
     if(typeof user!=='string')return user;
     if(env?.WORLD63_FORMAL_ENCOUNTER_ACTIVE==='owner-approved-formal-encounter-v1')try{const scope=JSON.parse(env.WORLD63_FORMAL_ENCOUNTER_SCOPE);formalEncounterPage=typeof scope?.uid==='string'&&scope.uid===user}catch{}
     serviceKind=servicePageKind(url,env,user);
     ak47Display=ownerAk47&&allowsOwnerAk47Config(env,user);
     const clock=await readClock(env);
     coastPilot=ownerCoastPilot&&await hasCoastPilot(env,user,clock);
    }catch{return unavailable()}
   }
   const mime=path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'text/javascript';
   const same=url.origin;
   const pilotConnect=page&&url.searchParams.get('pop-pilot')==='1'&&env?.WORLD63_POP_PILOT_ACTIVE==='isolated-nonplayer-v1'?' '+same+'/api/world/world63/pop-pilot':'';
   const connect=page?`${same}${api}${presence?' '+same+presence:''}${backpack?' '+same+backpack:''}${homeBuild?' '+same+homeBuild:''}${ownerCommunications?' '+same+'/api/world/npc':''}${officialNutrition?' '+same+'/api/nutrition':''}${ak47Display?' '+same+ownerAk47DisplayPath:''}${pilotConnect}${serviceKind?' '+same+serviceEndpoint(serviceKind):''}${formalEncounterPage?' '+same+'/api/world/world63/society/formal-encounter':''}`:"'none'";
   const csp=`default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src ${connect}; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`;
   const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
   let body=request.method==='HEAD'?null:new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
   if(body&&page&&serviceKind)body=(await new Response(body).text()).replace(/<body(?=\s)/,'<body data-world63-pop-service-pilot="'+serviceKind+'"');
   if(body&&coastPilot&&page)body=(await new Response(body).text()).replace(
    /<body(?=\s)/,'<body data-world63-coast-pilot');
   return new Response(body,{headers:{...headers,'Content-Security-Policy':csp,
    'Content-Type':mime+'; charset=utf-8','X-City2D-Version':'world63-auth-r1'}})
  }
 }
}
