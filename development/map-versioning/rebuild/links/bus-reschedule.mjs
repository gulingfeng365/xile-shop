// CITY_NATIONAL=1 node links/bus-reschedule.mjs REVIEWED NEW_OUTPUT [--include-retimed]
// Construct detached data only. The caller must explicitly admit a revised
// timetable. Reviewed original-clock runs pass through byte-for-byte.
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {busDwellMs} from '../../../../site/city2d-rebuild-link-bus.js';
import {busRoot} from './bus-reader.mjs';
import {checkedBusGroup,encodeBusGroup,unresolvedBus,checkedRelief} from './bus-review.mjs';
import {busReview,sealBusRows} from './bus-seal.mjs';
import {releasedRegionalGroups,auditBusMotion} from './bus-survey.mjs';

const raw=q=>Buffer.from(JSON.stringify(q));
const sha=b=>createHash('sha256').update(b).digest('hex');
const close=(a,b)=>Math.abs(a-b)<1e-5;
const check=(ok,why)=>{if(!ok)throw Error('bus schedule '+why)};
const positive=v=>Number.isFinite(v)&&v>0;
const reason='signed-clearance';
const tagOf=g=>'r'+sha(raw(g)).slice(0,16);

// A revised phase is only considered when the original phase has no valid
// path. Verify every old call, stop, dwell and speed constraint. The group
// clock rolls forward by the cumulative delay on the one shared vehicle.
export function measureBusRevision(source,row,data){
  const spec=source.runs??[source],q=row.proposal;
  check(q&&row.status==='clearance'&&row.detail?.[1]==='retime'&&!row.digest&&!row.name&&
    row.review===busReview&&row.legs===spec.length&&row.key===source.key,'unreviewed '+row.id);
  const g=checkedBusGroup(data,{...q,key:row.key,legs:row.legs});
  check(!g.retiming&&g.vehicleId===source.key+':vehicle'&&g.city===spec[0].stops[0].city&&
    positive(q.oldPeriod)&&q.period===g.period&&q.period>q.oldPeriod&&
    q.previous.length===g.calls.length&&q.changes.length>0,'invalid clock '+row.id);
  const services=new Map(spec.map(s=>[s.key,s]));
  const seen=new Set(),matched=new Set(),changes=[];
  let old=0,current=0;
  for(const [i,c] of g.calls.entries()){
    const [service,from,to,offset,arrival]=q.previous[i],s=services.get(service);
    const k=s?.stops.findIndex(t=>t.name===from);
    check(k>=0&&k<2&&s.stops[1-k].name===to&&g.stations[c.from].name===from&&
      g.stations[c.to].name===to&&c.service===service&&c.to===g.calls[(i+1)%g.calls.length].from&&
      close(offset,old)&&close(c.offset,current)&&offset<=c.offset+1e-5,'changed call '+row.id+'/'+i);
    const code=service+'/'+k;
    check(!seen.has(code),'duplicate call '+row.id);seen.add(code);
    const d=q.changes.find(p=>p.service===service&&p.index===k);
    const before=arrival-offset-busDwellMs;
    check(positive(before)&&c.travel>=before-1e-5,'shortened clock '+row.id);
    if(d){
      check(d.from===from&&d.to===to&&positive(d.oldM)&&positive(d.newM)&&close(d.newM,c.length/24)&&
        close(d.oldMs,before)&&positive(d.measuredMs)&&c.travel===Math.max(d.oldMs,d.measuredMs)&&
        Array.isArray(d.turns)&&d.turns.length<=10,'unmatched diversion '+row.id+'/'+i);
      matched.add(d);
      changes.push({service,from,to,oldM:d.oldM,newM:d.newM,oldMs:d.oldMs,measuredMs:d.measuredMs,
        travelMs:c.travel,delayMs:c.travel-d.oldMs,oldStartMs:offset,startMs:c.offset});
    }else check(close(c.travel,before),'unexplained delay '+row.id+'/'+i);
    old=arrival;
    current=c.offset+busDwellMs+c.travel;
  }
  check(matched.size===q.changes.length&&close(current,q.period)&&close(old,q.oldPeriod)&&
    close(changes.reduce((sum,v)=>sum+v.delayMs,0),current-old),'period mismatch '+row.id);
  auditBusMotion(g,null);
  const basis=sha(raw([row.source,row.id,row.key,row.before,q.digest,q.previous,q.changes]));
  const retiming={tag:tagOf(g),formerMs:q.oldPeriod,periodMs:q.period};
  const assessment={id:row.id,key:g.key,city:g.city,services:spec.length,reason,basis,...retiming,
    delayMs:g.period-q.oldPeriod,changes};
  return {group:{...g,retiming},assessment};
}

// Do not put draft evidence in the public asset. Binding the timetable tag
// to all movement rows also prevents a simultaneous old call reusing a fare.
export function revisedBusRow(source,row,data,approved){
  const {group,assessment}=measureBusRevision(source,row,data);
  check(approved===true||approved===assessment.basis,'unapproved '+row.id);
  auditBusMotion(group,null);
  const {tag,formerMs,periodMs,basis}=assessment;
  const {ref,data:bytes}=encodeBusGroup(group);
  const result={id:row.id,key:row.key,legs:row.legs,before:row.before,source:row.source,review:busReview,
    status:'verified',name:'r-'+row.id+'.json',...ref,adjustment:{tag,formerMs,periodMs,reason,basis}};
  return {result,bytes,assessment};
}

export function cityBusEvidence(manifest){
  // Each digest covers the ordered file names, lengths and byte digests in
  // this city. The manifest itself is covered by the detached bus-table pin.
  return Array.from({length:63},(_,city)=>{
    const index=manifest.cities.find(c=>c.city===city);
    const routes=manifest.routes.filter(r=>r.city===city);
    check(!routes.length===!index,'city index '+city);
    const files=(index?[index,...routes]:[]).map(({key,bytes,digest})=>({key,bytes,digest}));
    files.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
    return {city,groups:routes.length,services:routes.reduce((sum,r)=>sum+r.calls/2,0),
      stops:index?.stops??0,revised:routes.filter(q=>q.timetableTag).length,
      files,bytes:files.reduce((sum,r)=>sum+r.bytes,0),digest:sha(raw(files))};
  });
}

export function packageBusDirectory(input,output,{admit=false,relief}={}){
  const root=resolve(input),out=resolve(output);
  check((!relief||![root,out].includes(resolve(relief)))&&root!==out&&(!existsSync(out)||!readdirSync(out).length),'use an empty, separate output directory');
  const write=(key,data)=>writeFileSync(join(out,key),data,{flag:'wx'});
  const pin=JSON.parse(readFileSync(new URL('../rail-map/pin.json',import.meta.url)));
  const specs=[null,...releasedRegionalGroups()];
  check(specs.length===1809,'expected the whole national directory');
  const keys=specs.map(s=>s&&(s.runs??[s]).map(r=>r.key));
  const source=sha(raw({pin,keys}));
  const rows=[],adjustments=[],declined=[],unavailable=[],sameClock=[],retried=[];
  mkdirSync(join(out,busRoot),{recursive:true});
  mkdirSync(join(out,'survey'),{recursive:true});
  for(const [i,spec] of specs.entries()){
    const id=String(i).padStart(4,'0'),key=spec?.key??'silver-bus:01',services=keys[i]??[key];
    const path='survey/'+id+'.json',base=JSON.parse(readFileSync(join(root,path)));
    check(!base.retryOf,'relief cannot be the primary input '+id);
    const useRelief=relief&&unresolvedBus(base);
    const read=k=>readFileSync(join(useRelief?relief:root,k));
    const q=useRelief?checkedRelief(base,JSON.parse(read(path))):base;
    if(useRelief)retried.push({id,status:q.proposal?'retime':q.status,reason:base.detail?.[1],retryOf:q.retryOf});
    check(q.id===id&&q.source===source&&q.review===busReview&&q.legs===services.length&&q.key===key&&
      !q.adjustment&&q.status!=='error','unverified source '+id);
    let result=q;
    const asset=busRoot+'r-'+id+'.json';
    if(q.status==='verified'){
      check(!q.proposal&&q.name==='r-'+id+'.json','existing service '+id);
      const bytes=read(asset),g=checkedBusGroup(bytes,q);
      check(!g.retiming,'already rescheduled '+id);
      write(asset,bytes);
      if(q.changes?.length)sameClock.push({id,key,city:q.city,periodMs:g.period,changes:q.changes});
    }else if(q.proposal){
      const data=read('retime/'+id+'.json');
      const approved=admit===true||admit instanceof Map&&admit.get(id);
      if(approved){
        const revised=revisedBusRow(spec,q,data,approved);
        result=revised.result;
        write(asset,revised.bytes);
        adjustments.push(revised.assessment);
      }else declined.push(measureBusRevision(spec,q,data).assessment);
    }else unavailable.push({id,key,services:services.length,city:spec?.stops[0].city??0,status:q.status,detail:q.detail});
    write(path,raw(result));
    rows.push({result,services,key,id});
  }
  if(admit instanceof Map)check(adjustments.length===admit.size,'unmatched approval');
  const {anchor,manifest}=sealBusRows({pin,source,rows,read:k=>readFileSync(join(out,k)),write});
  const cities=cityBusEvidence(manifest);
  const largest=Math.max(anchor.bytes,...cities.flatMap(c=>c.files.map(f=>f.bytes)));
  const report={anchor,source,stats:manifest.stats,cities,largest,
    bytes:cities.reduce((sum,c)=>sum+c.bytes,anchor.bytes),files:cities.reduce((sum,c)=>sum+c.files.length,1),
    sameClock,adjustments,declined,unavailable,retried};
  write('links-bus-evidence.json',raw(report));
  write('links-bus-pin.json',raw(anchor));
  return report;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [input,output,...args]=process.argv.slice(2);
  const admit=args[0]==='--include-retimed';
  if(admit)args.shift();
  const [flag,relief,...over]=args;
  check(input&&output&&!over.length&&(!flag&&!relief||flag==='--relief'&&relief),
    'usage: bus-reschedule.mjs REVIEWED NEW_OUTPUT [--include-retimed] [--relief RETRIED]');
  const r=packageBusDirectory(input,output,{admit,relief});
  const {anchor,stats,largest,bytes,files}=r;
  console.log(JSON.stringify({anchor,stats,largest,bytes,files,
    unchangedDetours:r.sameClock.length,proposed:r.declined.length,unavailable:r.unavailable.length}));
}
