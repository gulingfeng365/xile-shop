// An isolated fictional ground light for the existing verified world owner.
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readAuthority} from './authority-read.mjs';
import {readState,writeState} from './storage.mjs';
import {readWorld63Epoch,world63VisualReturnScope} from './world63-visual-return.mjs';
import {validWorld63} from './world63-boundary.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {inCustody} from '../../site/city2d-law.js';

export const ownerGroundVisualPath='/api/world/world63/society/owner-ground-visual';
const grant='owner-ground-visual-v1-grant',total=24;
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const json=(value,status=200,more)=>Response.json(value,{status,headers:{...headers,...more}});
const miss=()=>json({error:'未开放。'},404);
const unsigned=()=>json({error:'无法核对正式测试资格。'},503);
const conflict=error=>json({error},409);
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const currentLife=p=>typeof p?.cid==='string'&&p.cid.trim()===p.cid&&p.cid.length>0&&p.cid.length<=128&&
 safe(p.generation)&&p.generation>0&&!p.suspended&&!p.incident&&p.health!==0&&
 p.lifeStatus!=='deceased'&&p.deceased!==true&&!inCustody(p.armory?.case);
const operations=new Set(['grant','equip','stow','use']);
const requestId=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const fields=['op','scope','requestId'];
let world;
function dryGround(snapshot,spot){
 if(spot?.room!=='street'||!safe(spot.x)||!Number.isSafeInteger(spot.y))return false;
 world??=expand(region(simulate(0)),0,()=>{});
 world.syncFronts(snapshot.firms);
 return !blocker('street',spot.x,spot.y,world,true);
}
function currentGrant(record,{uid,person,epoch,scope}){
 return record?.uid===uid&&record.cid===person.cid&&record.generation===person.generation&&record.epoch===epoch.request_id&&
  record.scope===scope&&safe(record.remaining)&&record.remaining<=total&&safe(record.serial)&&
  record.remaining+record.serial===total&&typeof record.equipped==='boolean';
}
function view(granted,scope,extra={}){
 return json({source:'owner-ground-visual-v1',scope,item:granted?{
  name:'地面试射器',remaining:granted.remaining,equipped:granted.equipped
 }:null,...extra});
}
async function body(request){
 try{
  if(request.headers.get('content-type')!=='application/json'||!request.body)return null;
  const reader=request.body.getReader();let bytes=0,text='';const decoder=new TextDecoder();
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>320){void reader.cancel().catch(()=>{});return null}
   text+=decoder.decode(value,{stream:true})
  }
  const p=JSON.parse(text+decoder.decode());
  return p&&Object.keys(p).length===3&&fields.every(k=>Object.hasOwn(p,k))&&operations.has(p.op)&&requestId(p.requestId)?p:null;
 }catch{return null}
}

// No armory, damage, launcher/trajectory, wanted, currency, inventory-order,
// or third-party actor APIs. The one-time marker is stored on the world head
// and committed alongside the zero-delta receipt, never refilled on GET.
export function ownerGroundVisual({isDryGround=dryGround}={}){
 return async (request,env)=>{
  try{
   const uid=await authorizeWorld63(request,env);
   if(typeof uid!=='string')return uid;
   if(!env.XILE_OWNER_UID||env.XILE_OWNER_UID!==uid)return miss();
   if(!['GET','POST'].includes(request.method))return json({error:'请求方法不支持。'},405,{Allow:'GET, POST'});
   const url=new URL(request.url);
   if(url.search)return json({error:'提交参数无效。'},400);
   if(request.method==='POST'&&request.headers.get('origin')!==url.origin)return miss();
   const p=request.method==='POST'?await body(request):null;
   if(request.method==='POST'&&!p)return json({error:'测试请求无效。'},400);
   for(let retries=0;retries<2;retries++){
    const a=await readAuthority(env,uid),row=await readState(env.XILE_DB);
    if(!a.ok||row.version!==a.world.version||row.state?.now!==a.world.processedMs||!validWorld63(row.state))
     return unsigned();
    const person=Object.hasOwn(row.state.people??{},uid)?row.state.people[uid]:null;
    if(!currentLife(person))return miss();
    const epoch=await readWorld63Epoch(env.XILE_DB);
    if(!epoch)return unsigned();
    const scope=await world63VisualReturnScope(env.XILE_DB,uid,person,epoch);
    if(!scope)return unsigned();
    const binding={uid,person,epoch,scope},old=row.state.ownerGroundVisual??null;
    const record=currentGrant(old,binding)?old:null;
    if(!p)return view(record,scope);
    if(p.scope!==scope||a.clock.paused)return conflict('当前测试资格或世界时钟已变化。');
    if(old&&!record)return conflict('当前角色没有这件测试物。');
    const key=p.op==='grant'?grant:p.requestId;
    const q=(sql,...args)=>env.XILE_DB.prepare(sql).bind(...args);
    const receipt=await q('SELECT command,delta,version FROM society_receipts WHERE actor=? AND request_id=?',uid,key).first();
    if(receipt){
     if(!Number.isSafeInteger(receipt.version)||receipt.version>row.version||
       receipt.delta!==0||receipt.command!==JSON.stringify({type:'owner-ground-visual-v1',op:p.op,scope})||!record)
      return conflict('这次测试请求已使用或不属于当前角色。');
     return view(record,scope,{replay:true,effect:false});
    }
    let next,effect=false;
    if(p.op==='grant'){
     if(record)return view(record,scope,{replay:true,effect:false});
     next={uid,cid:person.cid,generation:person.generation,epoch:epoch.request_id,scope,remaining:total,serial:0,equipped:false};
    }else if(!record)return conflict('请先领取该角色唯一的测试物。');
    else if(p.op==='equip'||p.op==='stow'){
     next={...record,equipped:p.op==='equip'};
    }else{
     if(!record.equipped||record.remaining<1)return conflict('测试物未装备或次数已用完。');
     if(person.ride||person.tram||person.assignment||person.railJourney||person.swimming?.active===true)
      return conflict('仅可在角色脚下的干燥地面显示光效。');
     const at=await q("SELECT room,x,y FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?",
      uid,Date.now()-3000).first();
     if(!isDryGround(row.state,at))return conflict('仅可在已同步的干燥地面显示光效。');
     next={...record,remaining:record.remaining-1,serial:record.serial+1};
     effect=true;
    }
    row.state.ownerGroundVisual=next;
    const version=row.version+1,command=JSON.stringify({type:'owner-ground-visual-v1',op:p.op,scope});
    try{
     await env.XILE_DB.batch([q('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)',uid,key,command,0,version,a.clock.worldMs),
      ...writeState(env.XILE_DB,row.state,version,row.previous)]);
     return view(next,scope,{replay:false,effect});
    }catch(error){
     if(!/society_conflict|UNIQUE constraint/.test(error.message))throw error;
    }
   }
   return conflict('正式存档已更新，请再核对。');
  }catch{return unsigned()}
 };
}
