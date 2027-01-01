// CITY_NATIONAL=1 node links/bus-review.mjs RAW REVIEWED [first] [end]
// A second, offline pass checks shoulder space, retired road sections and
// parking. Recompile obstructed legs inside their old reserved envelopes.
// Never write a changed-clock proposal into the serving tree.
import {readFileSync,writeFileSync,renameSync,mkdirSync,appendFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {verifyBusStop,silverGroup} from './bus.mjs';
import {releasedRegionalGroups,auditBusMotion} from './bus-survey.mjs';
import {rerouteRegionalGroup,corridorGrounds,blockedCalls} from './bus-corridor.mjs';
import {silverRightBus} from '../../../../site/city2d-physical-bus.js';
import {busRoot} from './bus-reader.mjs';
import {busReview} from './bus-seal.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const raw=b=>Buffer.from(JSON.stringify(b));
const check=(ok,msg)=>{if(!ok)throw Error('review '+msg)};
function write(path,data){
  writeFileSync(path+'.part',data);
  renameSync(path+'.part',path);
}
export function encodeBusGroup(group){
  const bytes=raw(group),data=raw({codec:'gzip',data:gzipSync(bytes,{level:9}).toString('base64')});
  check(data.length<=1_000_000&&bytes.length<=6_000_000,'oversize bus');
  const ref={city:group.city,bytes:data.length,raw:bytes.length,digest:sha(data),
    stations:group.stations.map(s=>[s.siteId,s.name,...s.street])};
  return {ref,data};
}
export function checkedBusGroup(data,row){
  check(row.raw>0&&row.raw<=6_000_000&&row.bytes===data.length&&row.digest===sha(data),'input bytes');
  const payload=JSON.parse(data);
  check(payload.codec==='gzip','input codec');
  const bytes=gunzipSync(Buffer.from(payload.data,'base64'),{maxOutputLength:row.raw});
  check(bytes.length===row.raw,'input length');
  const group=JSON.parse(bytes);
  check(group.key===row.key&&group.city===row.city&&group.calls.length===row.legs*2&&
    JSON.stringify(group.stations.map(s=>[s.siteId,s.name,...s.street]))===JSON.stringify(row.stations),
    'input registration');
  return group;
}
async function reviewOne(row,input,spec,options,extended=false){
  const {groundAt,original}=options;
  if(row.status==='verified'){
    check(row.name==='r-'+row.id+'.json','input key');
    const group=checkedBusGroup(readFileSync(join(input,busRoot,row.name)),row);
    const grounds=await corridorGrounds(spec??silverRightBus,groundAt);
    if(!grounds)return {unavailable:'district'};
    for(const s of group.stations)if(!await verifyBusStop(original,s,groundAt))
      return {unavailable:'berth',detail:[s.siteId]};
    if(!blockedCalls(group,grounds).some(Boolean)){
      auditBusMotion(group,null,original);
      return {group};
    }
  }else{
    check(['owner','clearance','district','geometry','berth'].includes(row.status),'incomplete input');
    if(row.status!=='clearance')return {unavailable:row.status,detail:row.detail};
  }
  if(!spec)return {group:await silverGroup(original,groundAt),unavailable:'clearance'};
  return rerouteRegionalGroup(spec,options,{measureRetime:true,extended});
}

// Revisit only groups whose previous pass could not resolve a physical
// obstruction. The previous pass, input and output are distinct trees.
// No working or rescheduled group is eligible to be overwritten.
export function unresolvedBus(row){
  return !!row&&row.review===busReview&&row.status==='clearance'&&!row.proposal&&
    !row.digest&&!row.name&&!row.adjustment&&!row.retryOf;
}
export function checkedRelief(prior,row){
  check(unresolvedBus(prior)&&row?.retryOf===sha(raw(prior))&&
    ['id','key','source','legs','before','review'].every(k=>prior[k]===row[k])&&
    !row.adjustment&&['clearance','verified','berth','district','owner','geometry'].includes(row.status),
    'ineligible relief '+prior?.id);
  return row;
}
export async function reviewBusMap(input,output,first=0,end=1809,{retry}={}){
  const root=resolve(output),dir=join(root,busRoot),info=join(root,'survey'),retime=join(root,'retime');
  check((!retry||![root,resolve(input)].includes(resolve(retry)))&&resolve(input)!==root&&Number.isSafeInteger(first)&&Number.isSafeInteger(end)&&
    first>=0&&first<end&&end<=1809,'expected different input/output directories and [first,end) indices');
  for(const path of [dir,info,retime])mkdirSync(path,{recursive:true});
  const fixture=await linksFixture(),options={...fixture,groundAt:linkGround(fixture)};
  const specs=[null,...releasedRegionalGroups()];
  check(specs.length===1809,'national source list required');
  const source=sha(raw({pin:fixture.pin,keys:specs.map(s=>s&&(s.runs??[s]).map(r=>r.key))}));
  const start=Date.now(),summary={};
  for(let i=first;i<end;i++){
    const id=String(i).padStart(4,'0'),meta=id+'.json',name='r-'+meta,t=Date.now();
    const q=JSON.parse(readFileSync(join(input,'survey',meta))),spec=specs[i];
    check(q.id===id&&q.key===(spec?.key??'silver-bus:01')&&q.source===source,'original reference '+id);
    const before=sha(raw(q));
    const failed=retry&&JSON.parse(readFileSync(join(retry,'survey',meta)));
    if(retry){
      check(failed?.before===before&&failed.id===id&&failed.key===q.key&&failed.source===source&&
        failed.review===busReview&&failed.legs===q.legs&&!failed.retryOf&&failed.status!=='error','retry input '+id);
      if(!unresolvedBus(failed))continue;
    }
    const held=join(info,meta),path=join(dir,name),prior=existsSync(held)&&JSON.parse(readFileSync(held));
    let result=prior;
    const retryOf=retry?sha(raw(failed)):undefined;
    if(prior){
      check(prior.retryOf===retryOf&&prior.before===before&&prior.review===busReview&&prior.source===source&&prior.key===q.key,
        'different prior result '+id);
      if(prior.digest)check(prior.digest===sha(readFileSync(path)),'prior geometry '+id);
      if(prior.proposal)check(prior.proposal.digest===sha(readFileSync(join(retime,meta))),'prior proposal '+id);
    }
    if(!prior||prior.status==='error'){
      result={id,key:q.key,source,legs:q.legs,before,review:busReview,...(retry?{retryOf}:{})};
      try{
        const {group,unavailable,detail,changes,candidate}=await reviewOne(q,input,spec,options,!!retry);
        if(group){
          const {ref,data}=encodeBusGroup(group);
          write(path,data);
          Object.assign(result,{status:'verified',name,...ref,...(changes?.length?{changes}:{})});
        }else{
          result.status=unavailable??'geometry';
          if(detail)result.detail=detail;
        }
        if(candidate){
          check(!group&&result.status==='clearance','proposal mixed with a live route');
          const {changes,previous,group:proposed}=candidate;
          const {ref,data}=encodeBusGroup(proposed);
          write(join(retime,meta),data);
          result.proposal={...ref,changes,previous,oldPeriod:previous.at(-1)[4],period:proposed.period};
        }
      }catch(error){
        result.status='error';result.detail=String(error.stack??error).slice(0,1000);
      }
      result.ms=Date.now()-t;
      write(held,raw(result));
      const log={i,id,key:q.key,raw:q.status,status:result.status,ms:result.ms,services:q.legs,
        changes:result.changes?.length??0,detail:result.detail,
        extraMs:result.proposal?result.proposal.period-result.proposal.oldPeriod:null};
      appendFileSync(join(root,'progress.jsonl'),JSON.stringify(log)+'\n');
    }
    const key=result.proposal?'retime':result.changes?'sameClock':result.status;
    summary[key]=(summary[key]??0)+1;
    if(i%20===0||key==='error')console.log(JSON.stringify({i,ms:Date.now()-start,summary,
      ...(key==='error'?{detail:result.detail}:{})}));
  }
  return summary;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [input,output,first='0',end='1809',flag,retry,...extra]=process.argv.slice(2);
  check(input&&output&&!extra.length&&(!flag&&!retry||flag==='--retry'&&retry),
    'usage: bus-review.mjs RAW OUTPUT [first] [end] [--retry REVIEWED]');
  const summary=await reviewBusMap(input,output,Number(first),Number(end),{retry});
  console.log(JSON.stringify({summary}));
  if(summary.error)process.exitCode=1;
}
