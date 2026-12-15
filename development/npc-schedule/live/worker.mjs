import {activityAt,DAY_MINUTES} from './schedule-model.mjs';
import {roster} from './roster.mjs';
import {page,view} from './assets.mjs';
const OFFSET=480, validPlaces=new Set(['shop','bank','reading','archive']);
const dayOfWeek=day=>((day+4)%7+7)%7;
const weekend=d=>[0,6].includes(dayOfWeek(d));
function seed(day,i,j){let h=2166136261;for(const c of [day,i,j].join(':'))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
function visits(p,i,day){
 const hash=Math.imul(day,2654435761)^Math.imul(i+1,374761393), offset=(hash>>>0)%21-10;
 const rows=(weekend(day)?p.weekend:p.weekday).map(([start,end,first,second],idx)=>({
  start:start+offset,end:end+offset,place:second&&(hash>>>(idx+4)&1)?second:first, kind:'visit'
 }));
 for(const row of rows){
   if(!validPlaces.has(row.place)||row.start<0||row.end>DAY_MINUTES||row.end<=row.start)throw Error('Invalid published visit');
   // Same existing authored role/venue pairing, not the venue's general opening hours.
   if(p.workplace===row.place&&!weekend(day))row.kind='duty';
 }
 if(!rows.some(x=>x.place==='shop'))for(let at=480+seed(day,i,32)%31;at<=1320;at+=15){
   if(rows.every(x=>at>=x.end+5||at+18<=x.start-5)){rows.push({start:at,end:at+18,place:'shop',kind:'visit'});break;}
 }
 return rows.sort((a,b)=>a.start-b.start);
}
const siteSlot=row=>row?{start:row.start,end:row.end,place:row.place}:null;
export function snapshot(clock){
 if(clock?.ok!==true||clock.scope!=='transit-npc'||!Number.isSafeInteger(clock.worldMs)||clock.worldMs<0||clock.worldMs>253402271999999||
    clock.offsetMinutes!==OFFSET||!Number.isSafeInteger(clock.revision)||clock.revision<1||!Number.isSafeInteger(clock.rate)||clock.rate<0||
    clock.rate>1000||clock.paused!==(clock.rate===0))throw Error('Invalid authoritative world clock');
 const worldMs=clock.worldMs,abs=Math.floor(worldMs/60000)+OFFSET,day=Math.floor(abs/DAY_MINUTES),minute=abs%DAY_MINUTES;
 const residents=roster.map((p,i)=>{
  const schedule=visits(p,i,day),{current,next,wraps}=activityAt(schedule,minute);
  const tomorrow=wraps, publicNext=tomorrow?visits(p,i,day+1)[0]:next;
  let nextDuty=null;
  if(p.workplace)for(let delta=0;delta<=7&&!nextDuty;delta++){
   const found=(delta?visits(p,i,day+delta):schedule).find(v=>v.kind==='duty'&&(delta||v.start>minute));
   if(found)nextDuty={day:delta,...siteSlot(found)};
  }
  return {uid:p.uid,current:siteSlot(current),next:siteSlot(publicNext),tomorrow,nextDuty,
    activity:current?.kind??(minute<390||minute>=1410?'rest':'offsite')};
 });
 return {schema:'xile-neighbors-schedule/1',worldMs,revision:clock.revision,paused:clock.paused,residents};
}
const response=(body,status=200,headers={})=>Response.json(body,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','x-xile-neighbors-schedule':'v1',...headers}});
export default {async fetch(request,env){
 const url=new URL(request.url),p=url.pathname;
 if(p==='/api/world/neighbors-schedule'){
   if(request.method!=='GET')return response({error:'METHOD'},405,{allow:'GET'});
   if(url.search)return response({error:'UNEXPECTED_QUERY'},400);
   try{
     const upstream=await env.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock',{signal:AbortSignal.timeout(3500)}));
     if(!upstream.ok)throw Error('World clock unavailable');
     return response(snapshot(await upstream.json()));
   }catch{return response({error:'WORLD_CLOCK_UNAVAILABLE'},503);}
 }
 if(p==='/neighbors'||p==='/neighbors/'||p==='/neighbors-schedule-view.js'){
   if(!['GET','HEAD'].includes(request.method))return response({error:'METHOD'},405,{allow:'GET, HEAD'});
   const script=p.endsWith('.js');
   return new Response(request.method==='HEAD'?null:script?view:page,{headers:{
    'content-type':(script?'application/javascript':'text/html')+'; charset=utf-8',
    'cache-control':'no-cache','x-xile-neighbors-schedule':'v1','x-content-type-options':'nosniff'}});
 }
 return fetch(request);
}};
