// Offline proposal only. A blocked through duty can be shortened only to
// a continuous returnable portion using the SAME vehicle, curbs and owner.
// Never split one released vehicle into two simultaneous services.
import {createHash} from 'node:crypto';
import {inspectCorridor} from './bus-corridor.mjs';
import {dispatchRegionalGroup,checkRegionalService,auditBusMotion} from './bus-survey.mjs';
import {busDwellMs} from '../../../../site/city2d-rebuild-link-bus.js';

const hash=q=>createHash('sha256').update(JSON.stringify(q)).digest('hex');
const check=(q,why)=>{if(!q)throw Error('short turn '+why)};
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-5;

function servedSpans(sections){
  const list=[];
  for(let at=0;at<sections.length;){
    if(!sections[at].route){at++;continue}
    const first=at;
    let extraMs=0;
    while(at<sections.length&&sections[at].route){
      for(const d of sections[at].changes??[])extraMs+=Math.max(0,d.measuredMs-d.oldMs);
      at++;
    }
    list.push({first,end:at,span:at-first,extraMs});
  }
  // The longest section retains the most direct journeys. Ties prefer
  // less extra running time and then the first original outbound stop.
  return list.sort((a,b)=>b.span-a.span||a.extraMs-b.extraMs||a.first-b.first);
}
function originalPhases(spec,initial,original){
  const phases=[];
  for(const r of spec.runs)for(const [i,s] of r.stops.entries()){
    const t=initial.dispatcher.nextArrival(original,0,r.key,s.name);
    const a=initial.dispatcher.at(original,t+1,r.key);
    check(a&&a.stopped&&a.atStop===s.name&&a.nextStop===r.stops[1-i].name&&
      a.vehicleId===spec.key+':vehicle','original owner');
    phases.push([r.key,a.atStop,a.nextStop,t,a.arrivalPhase,a.x,a.y,a.angle,a.doorX,a.doorY,a.footX,a.footY]);
  }
  return phases.sort((a,b)=>a[3]-b[3]);
}
export async function proposeShortTurn(spec,options){
  if(!spec.runs?.length||spec.runs.length<2||spec.runs.some(s=>!s.corridor||!s.surveyedEnvelope))
    return {unavailable:'standalone'};
  const checkAll=await inspectCorridor(spec,options,{measureRetime:true,extended:true});
  if(checkAll.unavailable)return {unavailable:checkAll.unavailable};
  const {initial,section}=checkAll;
  const sections=spec.runs.map((s,i)=>section(i));
  const blocked=sections.flatMap((s,i)=>s.route?[]:[{i,service:spec.runs[i].key,reason:s.reason,
    conflict:s.blocked?.find(Boolean)}]);
  if(!blocked.length)return {unavailable:'complete-duty'};
  const previous=originalPhases(spec,initial,options.original);
  for(const {first,end} of servedSpans(sections)){
    const runs=spec.runs.slice(first,end);
    const replayed=new Map(runs.map((s,i)=>[s.key,sections[first+i].route]));
    const selected={...spec,runs};
    const probe=dispatchRegionalGroup(selected,options.original,replayed);
    const measured=await checkRegionalService(selected,options,probe);
    if(!measured.group)continue;
    const {group,dispatcher}=measured;
    auditBusMotion(group,dispatcher,options.original);
    const changes=sections.slice(first,end).flatMap(s=>s.changes??[]);
    const shortTurn={first,end,total:spec.runs.length,formerMs:previous.at(-1)[4],
      origin:runs[0].stops[0].name,terminal:runs.at(-1).stops[1].name};
    const proposal={group:{...group,shortTurn},previous,changes,blocked};
    validateShortTurn(spec,proposal);
    return {proposal};
  }
  return {unavailable:'no-returnable-span',blocked};
}

export function validateShortTurn(spec,{group:g,previous,changes,blocked}){
  check(g?.key===spec.key&&!g.dispatchTag&&!g.retiming&&!g.vehicles&&!g.fleet&&
    g.vehicleId===spec.key+':vehicle'&&g.city===spec.stops[0].city&&
    g.shortTurn&&previous?.length===spec.runs.length*2,'source');
  const {first,end,total,formerMs,origin,terminal}=g.shortTurn;
  check([first,end,total].every(Number.isSafeInteger)&&total===spec.runs.length&&first>=0&&end<=total&&
    first<end&&end-first<total&&spec.runs.every(s=>s.corridor&&s.surveyedEnvelope),'range');
  const runs=spec.runs.slice(first,end);
  check(origin===runs[0].stops[0].name&&terminal===runs.at(-1).stops[1].name&&
    g.stations.length===runs.length+1&&g.calls.length===runs.length*2,'endpoints');
  const failed=new Set();
  for(const {i,service,reason,conflict} of blocked){
    check(Number.isSafeInteger(i)&&i>=0&&i<total&&!failed.has(i)&&
      spec.runs[i].key===service&&(i<first||i>=end)&&
      ['no-road','no-clear-route'].includes(reason)&&!!conflict,'obstruction');
    failed.add(i);
  }
  check(failed.has(first-1)||!first,'missing earlier run');
  check(failed.has(end)||end===total,'missing later run');
  const sequence=list=>[...list,...list.slice().reverse()];
  let before=0,after=0;
  const original=new Map(),used=new Set();
  for(const [i,s] of sequence(spec.runs).entries()){
    const dir=Number(i>=total),q=previous[i];
    check(q.length===12&&q[0]===s.key&&q[1]===s.stops[dir].name&&q[2]===s.stops[1-dir].name&&
      close(q[3],before)&&q[4]>q[3]+busDwellMs&&q.slice(3).every(Number.isFinite),'original phase');
    before=q[4];original.set(s.key+'/'+dir,q);
  }
  check(original.size===2*total&&close(before,formerMs),'period');
  for(const [i,s] of sequence(runs).entries()){
    const dir=Number(i>=runs.length),k=s.key+'/'+dir,q=original.get(k);
    const c=g.calls[i],a=g.stations[c.from],b=g.stations[c.to];
    check(c.service===s.key&&a.name===q[1]&&b.name===q[2]&&c.to===g.calls[(i+1)%g.calls.length].from&&
      close(c.offset,after)&&[...a.axisPoint,a.heading,...a.anchor,...a.foot].every((v,i)=>close(v,q[5+i])),'berth');
    const oldMs=q[4]-q[3]-busDwellMs;
    const change=changes.find(p=>p.service===s.key&&p.index===dir);
    if(change){
      check(change.from===q[1]&&change.to===q[2]&&close(change.oldMs,oldMs)&&change.measuredMs>0&&
        close(c.length/24,change.newM)&&Array.isArray(change.turns)&&change.turns.length<=10&&
        close(c.travel,Math.max(change.oldMs,change.measuredMs)),'departure');
      used.add(k);
    }else check(close(c.travel,oldMs),'unexplained change');
    after=c.offset+busDwellMs+c.travel;
  }
  check(used.size===changes.length&&close(g.period,after),'duty');
  const dispatchTag='d'+hash(g).slice(0,16);
  auditBusMotion({...g,dispatchTag},null);
  return {services:runs.map(s=>s.key),dispatchTag};
}
