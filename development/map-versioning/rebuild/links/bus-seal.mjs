// Offline only. CITY_NATIONAL=1 node links/bus-seal.mjs OUTPUT_ROOT
// Read the complete source-specific survey, never a wildcard list of bus
// files left by an older build. Every served byte must have a manifest edge.
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {requirePin} from '../../../../site/city2d-map-contract.js';
import {isLinkPoint} from '../../../../site/city2d-rebuild-link-motion.js';
import {busOptions,busLeg,busCall,busVehicle,busDwellMs,validBusClock,busStationService} from '../../../../site/city2d-rebuild-link-bus.js';
import {busFormat,busRoot,busManifest,busSiteId} from './bus-reader.mjs';

export const busReview='world63-signed-lanes-v2';
const check=(ok,msg)=>{if(!ok)throw Error('bus seal '+msg)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const raw=b=>Buffer.from(JSON.stringify(b));
const from=b=>JSON.parse(b);
const close=(a,b)=>Math.abs(a-b)<1e-5;
const sorted=(a,b)=>a.city-b.city;
function atomic(path,bytes){
  writeFileSync(path+'.part',bytes);
  renameSync(path+'.part',path);
}
function ref(key,data){
  check(data.length>0&&data.length<=1_000_000,'asset length '+key);
  return {key,bytes:data.length,digest:sha(data)};
}
function validate(group,services){
  const {key,city,vehicleId,stations,calls}=group;
  check(vehicleId===(key==='silver-bus:01'?key:key+':vehicle'),'vehicle '+key);
  check(Number.isSafeInteger(city)&&city>=0&&city<63,'city '+key);
  check(calls.length===services.length*2&&new Set(services).size===services.length&&
    services.every(k=>calls.filter(c=>c.service===k).length===2),'dispatchers '+key);
  check(stations.length>=2&&new Set(stations.map(s=>s.name)).size===stations.length,'unique curbs '+key);
  let t=0,legs=0;
  for(const [i,c] of calls.entries()){
    check(c.from!==c.to&&c.to===calls[(i+1)%calls.length].from&&close(c.offset,t)&&
      c.rows.length>=2&&c.travel>0&&c.length>0,'phase '+c.service);
    const same=(q,p)=>close(q[1],p[0])&&close(q[2],p[1]);
    check(c.rows[0][0]===0&&c.rows[0][4]===0&&same(c.rows[0],stations[c.from].axisPoint)&&
      same(c.rows.at(-1),stations[c.to].axisPoint)&&c.rows.at(-1)[0]===c.travel&&c.rows.at(-1)[4]===c.length,
      'path endpoints '+c.service);
    for(let i=0;i<c.rows.length;i++){
      const q=c.rows[i],p=c.rows[i-1];
      check(q.length===5&&q.every(Number.isFinite)&&(!p||q[0]>p[0]&&q[4]>p[4]&&
        Math.hypot(q[1]-p[1],q[2]-p[2])<=q[4]-p[4]+1e-5),'path '+c.service);
    }
    t=c.offset+busDwellMs+c.travel;
  }
  check(close(t,group.period),'period '+key);
  for(const s of stations){
    check(s.name&&s.siteId===busSiteId(key,s.name)&&!s.name.includes(':')&&s.siteId.length<=240&&
      [s.axisPoint,s.street,s.foot,s.door,s.anchor].every(isLinkPoint)&&Number.isFinite(s.heading),'curb '+key);
    const options=busOptions(group,s.siteId);
    check(options.length===stations.length-1&&new Set(options.map(o=>o.to)).size===options.length,'destinations '+key);
    for(const o of options){
      const leg=busLeg(group,o),run=busCall(leg,2_476_900_000);
      check(busVehicle(leg,run,run.openMs)?.canBoard&&busVehicle(leg,run,run.alightMs)?.canAlight,
        'phase windows '+o.service);
      legs++;
    }
  }
  return legs;
}

export function sealBusRows({pin,rows,source,read,write}){
  requirePin(pin);
  const names=new Set(),operators=new Set(),places=new Map(),routes=[];
  const stats={groups:0,services:0,calls:0,stops:0,journeys:0,unavailable:{}};
  for(const {result:q,services,key,id} of rows){
    check(q.id===id&&/^\d{4}$/.test(id)&&q.key===key&&q.legs===services.length&&q.source===source&&q.review===busReview,'survey '+key);
    check(!names.has(key),'duplicate group '+key);names.add(key);
    for(const k of services){check(!operators.has(k),'duplicate service '+k);operators.add(k)}
    if(q.status!=='verified'){
      check(['owner','clearance','berth','district','geometry'].includes(q.status)&&!q.digest,'unverified '+key);
      stats.unavailable[q.status]=(stats.unavailable[q.status]??0)+1;
      continue;
    }
    check(!q.proposal&&q.name==='r-'+id+'.json'&&q.raw>0&&q.raw<=6_000_000,'asset '+key);
    const path=busRoot+q.name,bytes=Buffer.from(read(path));
    const checkRef=ref(path,bytes);
    check(q.bytes===bytes.length&&q.digest===checkRef.digest,'digest '+key);
    const payload=from(bytes);
    check(payload.codec==='gzip','unsupported codec '+key);
    const json=gunzipSync(Buffer.from(payload.data,'base64'),{maxOutputLength:q.raw});
    check(json.length===q.raw,'inflated length '+key);
    const g=from(json);
    check(key===g.key&&q.city===g.city&&JSON.stringify(g.stations.map(s=>[s.siteId,s.name,...s.street]))===
      JSON.stringify(q.stations),'curbs '+key);
    check(validBusClock(g),'clock '+key);
    if(g.retiming){
      const {retiming,...base}=g;
      const tag='r'+sha(raw(base)).slice(0,16);
      check(retiming.tag===tag&&q.adjustment?.tag===tag&&q.adjustment.reason==='signed-clearance'&&
        q.adjustment.formerMs===retiming.formerMs&&q.adjustment.periodMs===g.period&&
        /^[0-9a-f]{64}$/.test(q.adjustment.basis),'adjustment '+key);
      stats.rescheduled=(stats.rescheduled??0)+1;
    }else check(q.adjustment===undefined,'missing revised clock '+key);
    if(g.shortTurn){
      const {dispatchTag,...base}=g,{shortTurn:span}=g;
      const certificate=q.shortTurn;
      check(certificate&&/^[0-9a-f]{64}$/.test(certificate.basis)&&
        certificate.dispatchTag===dispatchTag&&dispatchTag==='d'+sha(raw(base)).slice(0,16)&&
        ['origin','terminal','first','end','total','formerMs'].every(k=>certificate[k]===span[k])&&
        span.end-span.first===services.length,'short turn '+key);
      stats.shortTurns=(stats.shortTurns??0)+1;
      stats.suspendedSections=(stats.suspendedSections??0)+span.total-services.length;
    }else check(!q.shortTurn&&!g.dispatchTag,'missing short turn '+key);
    stats.journeys+=validate(g,services);
    const city=places.get(g.city)??{city:g.city,stops:[]};
    for(const [i,s] of q.stations.entries()){
      const {service,routeName,fleet,headwayMs}=busStationService(g,i);
      city.stops.push([...s,service,routeName,fleet,headwayMs]);
    }
    places.set(g.city,city);
    routes.push({...checkRef,raw:q.raw,group:key,city:g.city,calls:g.calls.length,stops:g.stations.length,
      ...(g.retiming?{timetableTag:g.retiming.tag}:{}),
      ...(g.shortTurn?{shortTurn:true,timetableTag:g.dispatchTag}:{})});
    stats.groups++;stats.services+=services.length;stats.calls+=g.calls.length;stats.stops+=g.stations.length;
  }
  check(routes.length>0,'empty directory');
  const cities=[];
  for(const row of Array.from(places.values()).sort(sorted)){
    const path=busRoot+'c-'+String(row.city).padStart(2,'0')+'.json',bytes=raw(row);
    const xs=row.stops.map(a=>a[2]),ys=row.stops.map(a=>a[3]);
    const bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
    cities.push({...ref(path,bytes),city:row.city,bounds,stops:row.stops.length});
    write(path,bytes);
  }
  const payload={format:busFormat,pin,source,stats,cities,routes};
  const bytes=raw(payload),anchor={pin,...ref(busManifest,bytes)};
  write(busManifest,bytes);
  return {anchor,manifest:payload};
}
export async function sealBusMap(out){
  const root=resolve(out),read=key=>readFileSync(join(root,key));
  const pin=from(readFileSync(new URL('../rail-map/pin.json',import.meta.url)));
  const {releasedRegionalGroups}=await import('./bus-survey.mjs');
  const specs=[null,...releasedRegionalGroups()];
  check(specs.length===1809,'requires full national sources');
  const keys=specs.map(s=>s&&(s.runs??[s]).map(r=>r.key));
  const source=sha(raw({pin,keys}));
  const rows=specs.map((spec,i)=>{
    const id=String(i).padStart(4,'0');
    const result=from(read('survey/'+id+'.json'));
    return {id,key:spec?.key??'silver-bus:01',result,services:keys[i]??['silver-bus:01']};
  });
  const output=sealBusRows({pin,rows,source,read,write:(path,data)=>atomic(join(root,path),data)});
  atomic(join(root,'links-bus-pin.json'),raw(output.anchor));
  return output;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(!process.argv[2])throw Error('output directory required');
  const {anchor,manifest}=await sealBusMap(process.argv[2]);
  const refs=[anchor,...manifest.cities,...manifest.routes];
  console.log(JSON.stringify({anchor,stats:manifest.stats,files:refs.length,
    bytes:refs.reduce((n,x)=>n+x.bytes,0),largest:Math.max(...refs.map(q=>q.bytes))}));
}
