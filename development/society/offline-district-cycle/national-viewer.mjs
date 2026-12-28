// Local, read-only HTTP viewer for an isolated census checkpoint. No game
// binding, file browser, write method, external service or public listener.
import {createServer} from 'node:http';
import {once} from 'node:events';
import {openNationalWorkday} from './national-workday.mjs';
import {streetHtml} from './national-street.mjs';
import {withFamilyPanel} from './national-family-panel.mjs';

import {openingOccupationSlot} from '../world63-pop-generated-index.mjs';
import {industries} from '../../../site/city2d-jobs.js';

const valid=n=>Number.isSafeInteger(n)&&n>=1&&n<=25000000;
function openingSeat(run,slot){
 const p=run.openingPosition(slot);
 // Empty seats do not establish a person-to-person lookup, even if the
 // underlying permutation also pairs unclassified ranks for accounting.
 if(p?.status==='unclassified')return {status:p.status};
 const original=openingOccupationSlot(p?.ordinal);
 if(!original||p.status!=='model-employed'||p.slot!==slot||p.modelOnly!==true||p.actualAssignment!==false||
  p.unitId!==original.unitId||p.post!==original.post||p.sector!==original.sector||p.indexRole!==original.role||
  p.roleMatches!==(p.indexRole===p.rosterRole)||!industries[p.sector]?.jobs[p.rosterRole])throw Error('seat-changed');
 return {status:p.status,ordinal:p.ordinal,post:p.post,unit:original.unit,unitId:p.unitId,
  indexTitle:original.title,rosterTitle:industries[p.sector].jobs[p.rosterRole].title,roleMatches:p.roleMatches};
}

// A single, lazy, same-day request per selected resident. Never return a
// district trace or an arbitrary object from the checkpoint reader.
export function traceReader(run,day){
 return q=>{
  const raw=q.get('slot');
  if(q.size!==1||!/^[1-9][0-9]{0,7}$/.test(raw)||!valid(+raw)||typeof run.dayTrace!=='function')return null;
  const {slot,day:date,points}=run.dayTrace(+raw);
  if(date!==day||slot!==+raw||!Array.isArray(points)||points.length!==1440)throw Error('trace-changed');
  return {slot,day,points:points.map(([activity,mode,position])=>{
   if(typeof activity!=='string'||mode!=null&&typeof mode!=='string'||
    position!=null&&(!Array.isArray(position)||position.length!==2||!position.every(Number.isFinite)))throw Error('invalid-trace');
   return [activity,mode,position];
  })};
 };
}

export function familyReader(run,day,places){
 let first=1;
 const byPlace=new Map();
 for(const p of places){
  if(p.day!==day||byPlace.has(p.id)||!Number.isSafeInteger(p.population)||p.population<1)throw Error('invalid-settlement');
  byPlace.set(p.id,{first,last:first+p.population-1,name:p.name});
  first+=p.population;
 }
 if(first!==25000001||byPlace.size!==18138)throw Error('full-snapshot-required');
 return q=>{
  const m=q.get('minute');
  if(q.size!==2||!/^(0|[1-9][0-9]{0,3})$/.test(m)||+m>=1440)return null;
  const raw=q.get('slot')??q.get('opening')??String(byPlace.get(q.get('place'))?.last);
  if(!/^[1-9][0-9]{0,7}$/.test(raw)||!valid(+raw))return null;
  let slot=+raw;
  if(q.has('opening')){
   if(!openingOccupationSlot(slot)||!run.slotForOpening||!run.openingPosition)return null;
   slot=run.slotForOpening(slot);
   if(!valid(slot)||openingSeat(run,slot).ordinal!==+raw)return null;
  }
  const family=run.household(slot,+m),location=byPlace.get(family.place);
  if(!location||family.day!==day||slot<location.first||slot>location.last)throw Error('day-changed');
  const body={...family,selected:slot,label:location.name,canTrace:typeof run.dayTrace==='function'};
  if(run.openingPosition)body.members=family.members.map(p=>({...p,seat:openingSeat(run,p.slot)}));
  return body;
 };
}

export async function serveNationalViewer(file,day){
 const model=await openNationalWorkday(file,{readOnly:true});
 let server;
 try{
  const {places,totals}=model.snapshot(day);
  if(!totals.complete||totals.pending)throw Error('full-day-required');
  const inspect=familyReader(model,day,places),trace=traceReader(model,day);
  const html=Buffer.from(withFamilyPanel(streetHtml(places)));
  let host;
  server=createServer((req,res)=>{
   function send(status,text,type='text/plain'){
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
     'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
     'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'"});
    res.end(text);
   }
   if(req.headers.host!==host||req.headers.origin&&req.headers.origin!=='http://'+host||
    req.headers['sec-fetch-site']==='cross-site')return send(403,'Local viewer only');
   if(req.method!=='GET')return send(405,'Read only');
   if(req.url==='/')return send(200,html,'text/html');
   if(req.url==='/favicon.ico')return send(204,'');
   const read=req.url.startsWith('/trace?')?trace:inspect;
   if((read===inspect&&!req.url.startsWith('/household?'))||req.url.length>256)return send(404,'Unknown route');
   try{
    const body=read(new URL(req.url,'http://'+host).searchParams);
    if(!body)return send(400,'Invalid resident or time');
    return send(200,JSON.stringify(body),'application/json');
   }catch{return send(409,'Checkpoint changed or could not be verified')}
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  host='127.0.0.1:'+server.address().port;
  return {url:'http://'+host+'/',close:async()=>{
   const done=once(server,'close');
   server.close();
   server.closeAllConnections();
   await done;
   model.close();
  }};
 }catch(err){
  if(server?.listening)server.close();
  model.close();
  throw err;
 }
}
if(import.meta.main){
 const [file,day]=process.argv.slice(2);
 if(!file||!Number.isSafeInteger(+day)||+day<1)throw Error('node national-viewer.mjs <isolated.db> <completed day>');
 const app=await serveNationalViewer(file,+day);
 console.log('全国居民工作日 · 隔离只读',app.url);
 const stop=async()=>{
  process.off('SIGINT',stop);
  process.off('SIGTERM',stop);
  await app.close();
 };
 process.on('SIGINT',stop);
 process.on('SIGTERM',stop);
}
