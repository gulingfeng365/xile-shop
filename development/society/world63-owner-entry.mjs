// Owner-gated release candidate only. No fixture login, bootstrap, migration,
// legacy API alias, remote fallback, Cron, or new-player write path.
import worker from './worker.mjs';
import {authorizeWorld63,world63AuthEntry} from './world63-auth-entry.mjs';
import {readAuthority} from './authority-read.mjs';
import {readPersonalJournal} from './personal-journal.mjs';
import {ownPoliceCallReceipt} from './legal.mjs';
import {readState} from './storage.mjs';
import {world63HomeBuild} from './world63-home-build.mjs';
import {readWorld63EquipmentScope,world63VisualReturnScope} from './world63-visual-return.mjs';
import {readOfficialInventory} from '../../site/xile-owned-inventory.mjs';
import {existingWorld63,validWorld63} from './world63-boundary.mjs';

const api='/api/world/world63/society', presence=api+'/presence',backpack=api+'/official-backpack',homeBuild='/api/world/world63/home-build';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const reply=(error,status,extra)=>Response.json({error},{status,headers:{...headers,...extra}});
const missing=()=>reply('未开放。',404);
const unavailable=()=>reply('正式共享世界暂不可用。',503);

const ownCallFeed='own-call-receipt';
const phoneReply=fields=>Response.json({source:'world63-own-call-receipt',access:'read-only',...fields},{headers});
async function ownCallRead(request,env,url){
 if(request.method!=='GET')return reply('仅允许读取。',405,{Allow:'GET'});
 if(url.searchParams.getAll('feed').length!==1||url.searchParams.getAll('view').length>1||
    [...url.searchParams.keys()].some(k=>k!=='feed'&&k!=='view'))
  return reply('个人回执不接受其他查询参数。',400);
 const view=url.searchParams.get('view');
 if(view!==null&&view!=='scope')return reply('不支持该回执视图。',400);
 const user=await authorizeWorld63(request,env);
 if(typeof user!=='string')return user;
 if(view==='scope')return phoneReply({status:'scope',actorScope:await readWorld63EquipmentScope(env.XILE_DB,user)});
 const authority=await readAuthority(env,user);
 if(!authority.ok)return authority.code==='world-not-initialized'?phoneReply({status:'world-not-ready'}):unavailable();
 const {state,version}=await readState(env.XILE_DB);
 if(version!==authority.world.version||state?.now!==authority.world.processedMs||!validWorld63(state))return unavailable();
 if(!Object.hasOwn(state.people??{},user))return phoneReply({status:'new-player'});
 const actorScope=await world63VisualReturnScope(env.XILE_DB,user,state.people[user]);
 if(!actorScope)return unavailable();
 const call=await ownPoliceCallReceipt(env.XILE_DB,state,user,authority.clock,true);
 return phoneReply({status:'ready',actorScope,paused:authority.clock.paused,call});
}

async function requireInitialized(env,user){
 const authority=await readAuthority(env,user);
 if(!authority.ok){
  if(authority.code==='world-not-initialized')return reply('全国世界尚未建立，未写入数据。',409);
  return unavailable()
 }
 if(authority.clock.paused)return reply('世界时钟已暂停。',409);
 const {state,version}=await readState(env.XILE_DB);
 if(version!==authority.world.version||state?.now!==authority.world.processedMs||!validWorld63(state))return unavailable();
 if(!Object.hasOwn(state.people??{},user))return reply('新角色尚未建立，未写入数据。',409);
}

export function world63OwnerEntry(files){
 const read=world63AuthEntry(files,{api,presence,backpack,homeBuild,ownerCommunications:true,ownerFarmRead:true,ownerVisualReturn:true,officialNutrition:true,ownerSuperWalk:true,ownerCoastPilot:true});
 return {
  async fetch(request,env){
   // Runtime owner config only; no request-controlled or "sandbox" fallback switch.
   if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1')return missing();
   const url=new URL(request.url);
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
     return Response.json({source:'official-owned-sku',access:'read-only',items,truncated:inventory.length>items.length,
      ...(sku!==null?{actorScope}:{})},{headers})
    }catch{return reply('官网背包暂不可用。',503)}
   }
   const isApi=url.pathname===api,isPresence=url.pathname===presence;
   if(!isApi&&!isPresence){
    const response=await read.fetch(request,env);
    // Only document navigation to the actual entry redirects. API/assets keep
    // normal authorization responses, and Location contains no client input.
    if(url.pathname==='/open-world'&&request.method==='GET'&&
       request.headers.get('accept')?.includes('text/html')&&response.status===401)
     return new Response(null,{status:303,headers:{...headers,Location:'/account#desk'}});
    return response;
   }
   if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply('地图运行模式不匹配。',403);
   if(isApi&&url.searchParams.getAll('feed').includes(ownCallFeed)){
    try{return await ownCallRead(request,env,url)}catch{return unavailable()}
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
    const unavailableWrite=await requireInitialized(env,user);
    if(unavailableWrite)return unavailableWrite;
    // Transform path only, retain original Origin, Cookie, body and method.
    url.pathname=isPresence?'/api/world/society/presence':'/api/world/society';
    return worker.fetch(new Request(url,request),{
     SOCIETY:'enabled',XILE_DB:env.XILE_DB,WORLD_CLOCK:env.WORLD_CLOCK,
     WORLD63_DUAL_PHASE:env.WORLD63_DUAL_PHASE,[existingWorld63]:true
    })
   }catch{return unavailable()}
  }
 }
}
