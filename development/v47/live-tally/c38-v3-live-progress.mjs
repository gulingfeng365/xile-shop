
import {PHYSICAL_V3,stationByIdV3,ONLINE_V3,SCOPE_V3,MAP_VERSION_V3} from './official-national-station-v3.mjs';
const MAX=Number.MAX_SAFE_INTEGER;
const int=(x,min=0,max=MAX)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const need=(x,m)=>{if(!x)throw Error('v3-live:'+m);};
const optOk=x=>typeof x==='string'&&x.length>0&&x.length<=160;
function validatePlan(p){
 need(p?.mapVersion===MAP_VERSION_V3&&p.clock==='wall'&&int(p.opensAt)&&int(p.closesAt,p.opensAt+1)&&
  Array.isArray(p.options)&&p.options.length>=2&&p.options.length<=20&&p.options.every(o=>optOk(o.id)&&optOk(o.label))&&
  new Set(p.options.map(x=>x.id)).size===p.options.length&&int(p.registeredNpc)&&int(p.registeredPlayers,0,1000000),'signed plan required');
}
function choiceOK(c,ids){
 return !!c&&Object.keys(c).length===ids.length&&ids.every(id=>Object.hasOwn(c,id)&&int(c[id]));
}
// Called only with the actual certified or ready-to-certify private physical
// station forecasts in the new contest. No early option totals leave this module.
export function prepareV3FrozenTimeline(plan,rows){
 validatePlan(plan);
 need(Array.isArray(rows)&&rows.length===PHYSICAL_V3,'all physical station forecasts required');
 const len=plan.closesAt-plan.opensAt,stride=Math.max(1000,Math.ceil(len/1200));
 const bins=Array(Math.ceil(len/stride)+1).fill(0),seen=new Set(),ids=plan.options.map(x=>x.id);
 let registered=0,total=0;
 for(const r of rows){
  const slot=stationByIdV3(r?.station,SCOPE_V3,MAP_VERSION_V3);
  need(slot&&slot.ordinal<PHYSICAL_V3&&!seen.has(r.station)&&int(r.registered)&&int(r.completed,0,r.registered)&&
    Array.isArray(r.completions)&&choiceOK(r.choices,ids),'invalid physical station forecast');
  seen.add(r.station);registered+=r.registered;
  let prev=plan.opensAt-1,s=0;
  for(const evt of r.completions){
   const [ms,count]=evt;need(Array.isArray(evt)&&evt.length===2&&int(ms,Math.max(prev+1,plan.opensAt),plan.closesAt-1)&&int(count,1,r.completed),'invalid station participation series');
   bins[Math.ceil((ms-plan.opensAt)/stride)]+=count;s+=count;prev=ms;
  }
  need(s===r.completed&&ids.reduce((n,id)=>n+r.choices[id],0)===s,'station choices and turnout mismatch');total+=s;
 }
 need(registered===plan.registeredNpc && bins.reduce((a,b)=>a+b,0)===total,'station turnout differs from signed roster');
 for(let i=1;i<bins.length;i++)bins[i]+=bins[i-1];
 return {stepMs:stride,cumulative:bins,npcFinal:total};
}
// Public mixed API wire format. physical result rows must reflect actual proof
// commits; no display pacing, test votes, late additions, or player/NPC splits.
export function publicV3Progress({plan,now,verifiedTimeline,livePlayerCast,cutoffCast,certifiedStations}){
 validatePlan(plan);need(int(now)&&int(livePlayerCast,0,plan.registeredPlayers),'invalid tally context');
 const scheduled=now<plan.opensAt,closed=now>=plan.closesAt,N=plan.registeredPlayers+plan.registeredNpc;
 const opts=plan.options.map(x=>x.id);
 const out={id:plan.id,title:plan.title,opensAt:new Date(plan.opensAt).toISOString(),closesAt:new Date(plan.closesAt).toISOString(),
  status:scheduled?'scheduled':closed?'counting':'open',registered:N,cast:null,turnout:null,stationsReported:closed?0:null,stationsTotal:closed?PHYSICAL_V3:null,
  options:plan.options.map(o=>({id:o.id,label:o.label,total:null}))};
 if(!scheduled&&!closed&&verifiedTimeline){
  const m=verifiedTimeline;
  need(int(m.stepMs,1000)&&Array.isArray(m.cumulative)&&m.cumulative.length>=2&&m.cumulative.at(-1)===m.npcFinal&&int(m.npcFinal,0,plan.registeredNpc),'unverified attendance');
  const stage=m.cumulative[Math.min(m.cumulative.length-1,Math.floor((now-plan.opensAt)/m.stepMs))];
  need(int(stage,0,m.npcFinal),'invalid current attendance');
  out.cast=stage+livePlayerCast;
 }
 if(closed&&int(cutoffCast,0,N))out.cast=cutoffCast;
 if(closed&&Array.isArray(certifiedStations)&&certifiedStations.length){
  const running=Object.fromEntries(opts.map(id=>[id,0])),seen=new Set();
  for(const x of certifiedStations){
   const slot=stationByIdV3(x.station,SCOPE_V3,MAP_VERSION_V3);
   need(slot&&!seen.has(x.station)&&x.certified===true&&int(x.publishedAt,plan.closesAt,now)&&choiceOK(x.choices,opts),'unverified published station');
   seen.add(x.station);for(const id of opts)running[id]+=x.choices[id];
   if(x.station!==ONLINE_V3)out.stationsReported++;
  }
  // Do not publish the online box alone as that would reveal the player split.
  if(out.stationsReported>0&&seen.has(ONLINE_V3)){
   const accumulated=opts.reduce((a,id)=>a+running[id],0);
   need(out.cast===null||accumulated<=out.cast,'opened ballots exceed the immutable turnout');
   out.options=out.options.map(o=>({...o,total:running[o.id]}));
   if(out.stationsReported===PHYSICAL_V3&&out.cast!==null){
    need(accumulated===out.cast,'final station counts must reconcile to turnout');
    out.status='final';
   }
  }
 }
 if(out.cast!==null)out.turnout=N?out.cast/N:0;
 return out;
}
