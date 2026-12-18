// Cold-load candidate; not imported by the production map. Host context must
// come from authenticated role GETs with a request-bound session marker. A local hint is only a same-run guard, never seat authority.
export const apricot6ActiveSeatPath='/api/world/world63/society/apricot6-active-seat';
const route='apricot-north-bus:06';
const stops=new Set(['杏花北苑','杏花北苑西南站']);
const slot='world63:apricot6-active-seat-hint:v2';
const number=n=>Number.isSafeInteger(n)&&n>=0;
const valid=x=>typeof x?.scope==='string'&&/^[a-f0-9]{64}$/.test(x.scope)&&
 typeof x.cid==='string'&&/^[a-z0-9:_-]{1,120}$/i.test(x.cid)&&number(x.generation)&&x.generation>0;
const same=(a,b)=>valid(a)&&valid(b)&&['scope','cid','generation'].every(k=>a[k]===b[k]);
const facets=['route','vehicleId','cycle','from','to'];
const run=r=>r?.route===route&&r.vehicleId===route&&number(r.cycle)&&stops.has(r.from)&&stops.has(r.to)&&r.from!==r.to;
const sameRun=(a,b)=>run(a)&&run(b)&&facets.every(k=>a[k]===b[k]);
const select=(value,fields)=>Object.fromEntries(fields.map(k=>[k,value[k]]));
const active=r=>r?.ok===true&&['seated','riding'].includes(r.state)&&typeof r.paused==='boolean'&&run(r)&&
 [r.vehicle?.x,r.vehicle?.y,r.vehicle?.angle].every(Number.isFinite)&&r.vehicle.stopped===(r.state==='seated');
const exiting=r=>r?.ok===true&&['awaiting-exit','exit-blocked'].includes(r.state)&&run(r)&&r.stop===r.to&&
 number(r.arrivalCycle)&&r.arrivalCycle===r.cycle+(r.from==='杏花北苑西南站'?1:0);
const empty=status=>Object.freeze({status,attachment:null});
const bound=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const ready=c=>c?.status==='verified'&&valid(c.identity)&&bound(c.seatSessionBinding)&&c.canApply===true;
const sameContext=(a,b)=>ready(a)&&ready(b)&&same(a.identity,b.identity)&&a.seatSessionBinding===b.seatSessionBinding;

async function readSeat(fetchImpl){
 try{
  const r=await fetchImpl(apricot6ActiveSeatPath,{method:'GET',credentials:'same-origin',cache:'no-store',
    redirect:'error',headers:{'X-Xile-Map-Mode':'national-63'}});
  if(r.status===401)return {kind:'denied'};
  if(r.status!==200||r.redirected)return {kind:'unknown'};
  const data=await r.json();
  if(!bound(data?.seatSessionBinding))return {kind:'unknown'};
  if(data?.ok===true&&data.state==='none')return {kind:'none',seatSessionBinding:data.seatSessionBinding};
  if(exiting(data))return {kind:'exit',data,seatSessionBinding:data.seatSessionBinding};
  return active(data)?{kind:'active',data,seatSessionBinding:data.seatSessionBinding}:{kind:'unknown'};
 }catch{return {kind:'unknown'}}
}

export function apricot6ColdResume({storage,readContext,refreshContext,fetchImpl}={}){
 if(![storage,readContext,refreshContext,fetchImpl].every(fn=>typeof fn==='function'))throw TypeError('Missing cold-seat host adapter');
 let epoch=0,busy=false,finished=false,following=null;
 function readHint(){
  let raw;
  try{raw=storage().getItem(slot)}catch{return {kind:'unavailable'}}
  if(raw==null)return {kind:'none'};
  try{
   const row=JSON.parse(raw);
   return valid(row?.identity)&&run(row?.run)?{kind:'hint',raw,row}:{kind:'bad'};
  }catch{return {kind:'bad'}}
 }
 function erase(){
  try{storage().removeItem(slot);return true}catch{return false}
 }
 function cancel(){
  epoch++;finished=true;following=null;erase();
 }
 async function check(existingOnly=false){
  if(existingOnly?!following:finished)return empty('none');
  if(busy)return empty('pending');
  const before=readContext(), hint=readHint();
  if(before?.status==='denied'||hint.kind==='bad'){cancel();return empty('rejected')}
  if(!ready(before)||hint.kind==='unavailable')return empty('pending');
  if(existingOnly&&!sameContext(before,following.context)){cancel();return empty('rejected')}
  if(hint.kind==='hint'&&!same(before.identity,hint.row.identity)){cancel();return empty('rejected')}
  const attempt=epoch;
  let reply, confirmed;
  busy=true;
  try{
   reply=await readSeat(fetchImpl);
   if(attempt!==epoch)return empty('superseded');
   if(reply.kind==='denied'){cancel();return empty('rejected')}
   if(reply.kind==='unknown')return empty('pending');
   if(reply.seatSessionBinding!==before.seatSessionBinding){cancel();return empty('rejected')}
   // A seat GET can race with a change in role. Require a new authoritative role
   // GET, not just the projection which was in memory when this GET began.
   confirmed=await refreshContext();
  }catch{return empty('pending')}
  finally{busy=false}
  if(attempt!==epoch)return empty('superseded');
  const latest=readContext();
  if(confirmed?.status==='denied'||latest?.status==='denied'||
     (ready(confirmed)&&!sameContext(before,confirmed))||
     (ready(latest)&&!sameContext(before,latest))){cancel();return empty('rejected')}
  if(!sameContext(before,confirmed)||!sameContext(confirmed,latest))return empty('pending');
  const afterHint=readHint();
  if(afterHint.kind==='unavailable')return empty('pending');
  if(afterHint.kind!==hint.kind||afterHint.raw!==hint.raw)return empty('superseded');
  if(reply.kind==='none'){cancel();return empty('none')}
  if(hint.kind==='hint'&&!sameRun(hint.row.run,reply.data)||existingOnly&&!sameRun(following.run,reply.data)){
   cancel();return empty('rejected')
  }
  if(reply.kind==='exit'){
   const data=reply.data;
   // No authoritative pose or landing point on this wire. A cold document
   // must not create a new follow; an existing same-run view stays as-is.
   return Object.freeze({status:data.state,attachment:null,exit:Object.freeze({
    ...select(data,[...facets,'arrivalCycle','stop']),keepExistingFollow:existingOnly,
    message:data.state==='exit-blocked'?'本站右门出口受阻，仍在原车上。':'已到目的站，等候下车。尚未下车。'
   })});
  }
  if(existingOnly)return empty('following');
  if(hint.kind==='hint'&&!erase())return empty('pending');
  finished=true;
  const data=reply.data;
  following={run:select(data,facets),context:before};
  // Exterior presentation only: never a boarding action, fare, walking path,
  // seat claim, client-generated clock, or automatic alighting.
  const attachment=Object.freeze({...select(data,facets),state:data.state,paused:data.paused,
    view:'exterior-vehicle-follow',vehicle:Object.freeze(select(data.vehicle,['x','y','angle','stopped']))});
  return Object.freeze({status:'confirmed',attachment});
 }
 function rememberConfirmedSeat(attachment){
  const context=readContext();
  if(!ready(context)||attachment?.view!=='exterior-vehicle-follow'||!active({ok:true,...attachment}))return false;
  const row={identity:select(context.identity,['scope','cid','generation']),run:select(attachment,facets)};
  try{storage().setItem(slot,JSON.stringify(row));return true}catch{return false}
 }
 return Object.freeze({check:()=>check(),refreshExit:()=>check(true),cancel,rememberConfirmedSeat});
}
