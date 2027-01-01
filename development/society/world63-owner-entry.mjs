import {gateQaManufacturingWrite} from './world63-qa-manufacturing-write-gate.mjs';
import {formalManufacturingPresenceEntry,captureManufacturingPresence} from './world63-manufacturing-presence.mjs';
import {serviceRoleForPath,serviceBinding} from './world63-occupation-service-entry-contract.mjs';
import {createTrialCity2OccupationPilotGateway} from './world63-occupation-pilot-entry.mjs';
// Owner-gated release candidate only. No fixture login, bootstrap, migration,
// legacy API alias, remote fallback, Cron, or new-player write path.
import worker,{readClock} from './worker.mjs';
import {readPresenceAuthority} from './world63-presence-authority.mjs';
import {authorizeWorld63,world63AuthEntry,ownerAk47DisplayPath} from './world63-auth-entry.mjs';
import {legacyNpcRegistrationPath,world63LegacyNpcRegistration} from './world63-pop-formal-legacy-registry.mjs';
import {generatedAdmissionOwnerPath,world63GeneratedAdmissionOwner} from './world63-pop-formal-generated-owner.mjs';
import {readAuthority,readGearAuthority} from './authority-read.mjs';
import {formalEncounterPath,createFormalEncounterGateway} from './world63-formal-motion-encounter-gateway.mjs';
import {formalMotionContextAuthority,readFormalMotionContext,listInitialSceneCandidates,readInitialSceneCandidate} from './world63-pop-formal-local-scene-feed.mjs';
import {readPersonalJournal} from './personal-journal.mjs';
import {readState} from './storage.mjs';
import {world63HomeBuild} from './world63-home-build.mjs';
import {readWorld63EquipmentScope} from './world63-visual-return.mjs';
import {readWorld63OwnerCollection} from './world63-owner-cosmetic.mjs';
import {ownerAk47Display} from './world63-owner-ak47-display.mjs';
import {readOfficialInventory} from '../../site/xile-owned-inventory.mjs';
import {existingWorld63,validWorld63,xlGearEntry,xlGearHandoff} from './world63-boundary.mjs';
import {world63Nutrition} from './world63-nutrition.mjs';

const api='/api/world/world63/society', presence=api+'/presence',backpack=api+'/official-backpack',homeBuild='/api/world/world63/home-build';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const reply=(error,status,extra)=>Response.json({error},{status,headers:{...headers,...extra}});
const missing=()=>reply('未开放。',404);
const unavailable=()=>reply('正式共享世界暂不可用。',503);

async function requireInitialized(env,user,entry,fresh=false){
 const authority=entry&&!fresh?await readGearAuthority(env,user,entry):await readAuthority(env,user);
 if(!authority.ok){
  if(authority.code==='world-not-initialized')return reply('全国世界尚未建立，未写入数据。',409);
  return unavailable()
 }
 if(authority.clock.paused)return reply('世界时钟已暂停。',409);
 const row=await readState(env.XILE_DB,fresh?undefined:entry?.typed),{state,version}=row;
 // The earlier head can be overtaken while the clock is pending.
 // Fall back to the original read order once, before dispatching anything.
 if(entry&&!fresh&&Number.isSafeInteger(version)&&version>authority.world.version)
  return requireInitialized(env,user,entry,true);
 if(version!==authority.world.version||state?.now!==authority.world.processedMs||!validWorld63(state))return unavailable();
 if(!Object.hasOwn(state.people??{},user))return reply('新角色尚未建立，未写入数据。',409);
 if(entry)entry.row=row;
}

async function requirePresenceInitialized(env,user){
 const code=await readPresenceAuthority(env,user,readClock);
 if(code==='ready')return;
 if(code==='legacy')return requireInitialized(env,user);
 if(code==='world-not-initialized')return reply('全国世界尚未建立，未写入数据。',409);
 if(code==='clock-paused')return reply('世界时钟已暂停。',409);
 if(code==='actor-not-initialized')return reply('新角色尚未建立，未写入数据。',409);
 return unavailable();
}

export function world63OwnerEntry(files){
 const pilot=createTrialCity2OccupationPilotGateway({authorize:authorizeWorld63});
 const ak47=ownerAk47Display();
 const encounter=createFormalEncounterGateway({authorize:authorizeWorld63,readMotionContext:async(env,uid)=>readFormalMotionContext(env,uid,await readAuthority(env,uid),formalMotionContextAuthority),readInitialSceneCandidate:(env,q,x)=>readInitialSceneCandidate(env,q,x,formalMotionContextAuthority),listInitialSceneCandidates:(env,q,x)=>listInitialSceneCandidates(env,q,x,formalMotionContextAuthority)});
 const read=world63AuthEntry(files,{api,presence,backpack,homeBuild,ownerCommunications:true,ownerFarmRead:true,ownerVisualReturn:true,officialNutrition:true,ownerSuperWalk:true,ownerCoastPilot:true,ownerAk47:true});
 return {
  async fetch(request,env){
   // Runtime owner config only; no request-controlled or "sandbox" fallback switch.
   if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1')return missing();
   const url=new URL(request.url);
   if(url.pathname===api&&url.searchParams.getAll('feed').includes('national-statistics')){
    try{
     const {fetchNationalStatistics}=await import('./world63-statistics-runtime.mjs');
     return await fetchNationalStatistics(request,env,{authorize:authorizeWorld63,readClock,readIncome:async env=>{
      const {readFormalC38Bridge}=await import('./world63-c38-formal-allocation-owner.mjs');
      const {identityBridgeAuthority}=await import('./world63-c38-identity-bridge.mjs');
      const historical=await readFormalC38Bridge(env);
      const c38Summary=await historical?.bridge?.readVerifiedManifestSummary(identityBridgeAuthority);
      if(!c38Summary)return;
      const {initialIncomeEncoded:incomeEncoded}=await import('./pop-formal-income-runtime.mjs');
      return {c38Summary,incomeEncoded};
     }});
    }catch{return unavailable()}
   }
   const qaGate=await gateQaManufacturingWrite(request,env,authorizeWorld63);
   if(qaGate.handled&&!qaGate.allowed)return qaGate.response;
   if(url.pathname===generatedAdmissionOwnerPath)return world63GeneratedAdmissionOwner(request,env,authorizeWorld63);
   if(url.pathname===legacyNpcRegistrationPath)return world63LegacyNpcRegistration(request,env,authorizeWorld63);
   if(url.pathname===formalEncounterPath)return encounter(request,env);
   if(url.pathname==='/api/world/world63/pop-pilot')return pilot(request,env);
   const serviceRole=serviceRoleForPath(url.pathname);
   if(serviceRole){
    const binding=serviceBinding(env,serviceRole);
    if(!binding)return missing();
    try{
     const uid=await authorizeWorld63(request,env);
     if(typeof uid!=='string'||uid!==binding.uid)return missing();
     const service=await import('./world63-occupation-service-runtime.mjs');
     return await service.fetchWorld63OccupationServicePilot(request,env,authorizeWorld63);
    }catch{return reply('独立职业服务试点暂不可用。',503)}
   }
   if(url.pathname===ownerAk47DisplayPath)return ak47(request,env);
   if(url.pathname==='/api/nutrition'){
    const nutrition=await world63Nutrition(request,env);
    if(nutrition)return nutrition;
   }
    if(url.pathname===homeBuild){
    if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply('地图运行模式不匹配。',403);
    if(!['GET','POST'].includes(request.method))return reply('请求方法不支持。',405,{Allow:'GET, POST'});
    if(url.search)return reply('装修请求不接受查询参数。',400);
    if(request.method==='POST'&&(request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json'))
     return reply('请在本站的全国地图操作。',403);
    try{return await world63HomeBuild(request,env)}catch{return unavailable()}
   }
   if(url.pathname===backpack){
    if(request.method!=='GET')return reply('仅允许读取。',405,{Allow:'GET'});
    try {
     const user=await authorizeWorld63(request,env);
     if(typeof user!=='string')return user;
     // Website purchases belong to the account, even before it has a map profile.
     // This read does not require the world clock to run or create a character.
     const sku=url.searchParams.get('sku');
     if(sku!==null&&sku!=='notes')return reply('不支持单件查询。',400);
     const owned=await readOfficialInventory(env.XILE_DB,user);
     const inventory=sku===null?owned:owned.filter(item=>item.id===sku);
     const items=inventory.slice(0,100).map(({id,name,quantity})=>({id,name,quantity}));
     const actorScope=sku!==null&&items.length?await readWorld63EquipmentScope(env.XILE_DB,user):null;
     const ownerCollection=sku===null?await readWorld63OwnerCollection(env,user):null;
     return Response.json({source:'official-owned-sku',access:'read-only',items,truncated:inventory.length>items.length,
      ...(sku!==null?{actorScope}:{}),...(ownerCollection?{ownerCollection}:{})},{headers})
    }catch{return reply('官网背包暂不可用。',503)}
   }
   const isApi=url.pathname===api,isPresence=url.pathname===presence;
   if(!isApi&&!isPresence){
    const response=await read.fetch(request,env);
    // Only document navigation to the actual entry redirects. API/assets keep
    // normal authorization responses, and Location contains no client input.
    if(url.pathname==='/open-world'&&request.method==='GET'&&
       request.headers.get('accept')?.includes('text/html')&&response.status===401)
     return new Response(null,{status:303,headers:{...headers,Location:'/account#world-entry'}});
    return response;
   }
   if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply('地图运行模式不匹配。',403);
   const feeds=isApi?url.searchParams.getAll('feed'):[];
   if(feeds.includes('occupation')||feeds.includes('occupation-city')||feeds.includes('occupation-formal')||feeds.includes('occupation-population-index')||feeds.includes('municipal-duty')||feeds.includes('occupation-public-services')||feeds.includes('formal-local-scene')){
    if(request.method!=='GET')return reply('仅允许读取。',405,{Allow:'GET'});
    if(feeds.length!==1)return reply('无效资料类型。',400);
    return read.fetch(request,env);
   }
   if(isApi&&url.searchParams.get('feed')==='personal-journal'){
    if(request.method!=='GET')return reply('仅允许读取。',405,{Allow:'GET'});
    try{
     const user=await authorizeWorld63(request,env);
     if(typeof user!=='string')return user;
     return Response.json(await readPersonalJournal(env.XILE_DB,user),{headers})
    }catch{return reply('个人记录暂不可用。',503)}
   }
   if(isApi&&request.method==='GET')return read.fetch(request,env);
   if(request.method!=='POST')return reply('请求方法不支持。',405,{Allow:isApi?'GET, POST':'POST'});
   if(request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json')
    return reply('请在本站的全国地图操作。',403);
   try{
    const user=await authorizeWorld63(request,env);
    if(typeof user!=='string')return user;
    const manufacturingCommand=isApi?await request.clone().json().catch(()=>null):null;
    const manufacturingPresence=await captureManufacturingPresence((sql,...args)=>env.XILE_DB.prepare(sql).bind(...args),user,manufacturingCommand,true);
    const gearEntry=xlGearHandoff(user,manufacturingCommand);
    const unavailableWrite=isPresence?await requirePresenceInitialized(env,user):await requireInitialized(env,user,gearEntry);
    if(unavailableWrite)return unavailableWrite;
    // Transform path only, retain original Origin, Cookie, body and method.
    url.pathname=isPresence?'/api/world/society/presence':'/api/world/society';
    return worker.fetch(new Request(url,request),{
     [xlGearEntry]:gearEntry,
     SOCIETY:'enabled',XILE_DB:env.XILE_DB,WORLD_CLOCK:env.WORLD_CLOCK,
     WORLD63_DUAL_PHASE:env.WORLD63_DUAL_PHASE,
     WORLD63_HIGHWAY_TOLL:env.WORLD63_HIGHWAY_TOLL,
     // Forward only the existing server-owned approval. The internal resolver still checks the exact actor and scope.
     WORLD63_FORMAL_ENCOUNTER_ACTIVE:env.WORLD63_FORMAL_ENCOUNTER_ACTIVE,
     WORLD63_FORMAL_ENCOUNTER_SCOPE:env.WORLD63_FORMAL_ENCOUNTER_SCOPE,
     WORLD63_ATOMIC_REGISTERED_EGRESS_SCOPE:env.WORLD63_ATOMIC_REGISTERED_EGRESS_SCOPE,
     WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE:env.WORLD63_SIGNED_ORDINARY_EGRESS_SCOPE,
     WORLD63_VEHICLE_INSTANCE:env.WORLD63_VEHICLE_INSTANCE==='new-issues-v1'?'new-issues-v1':undefined,[formalManufacturingPresenceEntry]:manufacturingPresence,[existingWorld63]:true
    })
   }catch{return unavailable()}
  }
 }
}
