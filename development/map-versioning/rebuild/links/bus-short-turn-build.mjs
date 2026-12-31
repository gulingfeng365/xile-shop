// CITY_NATIONAL=1 node links/bus-short-turn-build.mjs REVIEWED RELIEF OUT [start] [end]
// Write proposals into an isolated evidence directory. This never creates
// a service manifest or modifies either of the two previous surveys.
import {readFileSync,writeFileSync,renameSync,existsSync,mkdirSync,appendFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {releasedRegionalGroups} from './bus-survey.mjs';
import {unresolvedBus,checkedRelief,encodeBusGroup,checkedBusGroup} from './bus-review.mjs';
import {proposeShortTurn,validateShortTurn} from './bus-short-turn.mjs';
import {busReview} from './bus-seal.mjs';

const raw=q=>Buffer.from(JSON.stringify(q));
const hash=q=>createHash('sha256').update(raw(q)).digest('hex');
const check=(ok,why)=>{if(!ok)throw Error('short turn review '+why)};
const review='world63-short-turn-v1';
export const shortTurnEligible=r=>r?.review===busReview&&r.status==='clearance'&&!r.proposal&&!r.digest&&!r.name&&
  !r.adjustment&&['no-road','no-clear-route'].includes(r.detail?.[1])&&/^[a-f0-9]{64}$/.test(r.retryOf);
function write(file,data){
  writeFileSync(file+'.part',data);
  renameSync(file+'.part',file);
}
export function shortTurnBasis(row){
  return hash([review,row.id,row.source,row.key,row.parent,row.draft?.digest,row.previous,row.blocked,row.changes]);
}
export function measureShortTurn(spec,prior,row,bytes){
  check(shortTurnEligible(prior)&&prior.key===spec.key&&spec.runs?.length===prior.legs&&row.review===review&&
    row.id===prior.id&&row.key===prior.key&&row.source===prior.source&&row.parent===hash(prior)&&
    row.status==='candidate'&&row.basis===shortTurnBasis(row),'unmatched proposal '+prior?.id);
  const group=checkedBusGroup(bytes,{...row.draft,key:row.key});
  const {previous,blocked,changes}=row;
  const {services,dispatchTag}=validateShortTurn(spec,{group,previous,blocked,changes});
  check(blocked.some(b=>b.service===prior.detail[0]&&b.reason===prior.detail[1]&&
    hash(b.conflict)===hash(prior.detail[2])),'different original obstruction '+prior.id);
  const kept=new Set(services);
  const assessment={id:row.id,key:group.key,city:group.city,basis:row.basis,dispatchTag,
    ...group.shortTurn,periodMs:group.period,services,
    suspended:spec.runs.filter(q=>!kept.has(q.key)).map(q=>q.key),blocked,
    changes:changes.map(({turns,...others})=>others)};
  return {group:{...group,dispatchTag},assessment};
}
export function approvedShortTurn(spec,prior,row,bytes,admit){
  const {group,assessment}=measureShortTurn(spec,prior,row,bytes);
  check(admit===true||assessment.basis===admit,'unapproved '+row.id);
  const {dispatchTag,basis,services}=assessment;
  const {ref,data}=encodeBusGroup(group);
  const result={id:row.id,key:row.key,source:row.source,review:busReview,status:'verified',
    before:prior.before,legs:services.length,name:'r-'+row.id+'.json',...ref,
    shortTurn:{basis,dispatchTag,...group.shortTurn}};
  return {result,bytes:data,assessment};
}

export async function surveyShortTurns(input,relief,output,{start=0,end=1809,progress}={}){
  const [base,second,out]=[input,relief,output].map(p=>resolve(p));
  check(new Set([base,second,out]).size===3,'use a separate directory');
  const spec=[null,...releasedRegionalGroups()];
  check([start,end].every(Number.isSafeInteger)&&start>=0&&start<end&&end<=spec.length,'invalid slice');
  const {pin,view,original}=await linksFixture(),groundAt=linkGround({pin,view,original});
  const source=hash({pin,keys:spec.map(s=>s&&(s.runs??[s]).map(r=>r.key))});
  const counts={inspected:0,candidates:0,services:0,original:0};
  for(const dir of ['survey','pending'])mkdirSync(join(out,dir),{recursive:true});
  for(let i=start;i<end;i++){
    const id=String(i).padStart(4,'0'),file='survey/'+id+'.json',asset='pending/'+id+'.json';
    const prior=JSON.parse(readFileSync(join(base,file)));
    if(!unresolvedBus(prior))continue;
    const row=checkedRelief(prior,JSON.parse(readFileSync(join(second,file))));
    if(!shortTurnEligible(row))continue;
    const s=spec[i];
    check(row.id===id&&row.key===s.key&&row.source===source&&row.legs===(s.runs?.length??1),'registration '+id);
    counts.inspected++;counts.original+=row.legs;
    const t=Date.now(),stored=join(out,file);
    let result;
    if(existsSync(stored)){
      result=JSON.parse(readFileSync(stored));
      check(result.parent===hash(row)&&result.review===review&&result.id===id&&result.key===row.key&&
        result.source===source&&['candidate','unavailable'].includes(result.status),'stale prior '+id);
    }else{
      const q=await proposeShortTurn(s,{original,groundAt});
      result={id,key:s.key,source,review,parent:hash(row)};
      if(q.proposal){
        const {group,...evidence}=q.proposal;
        const {ref,data}=encodeBusGroup(group);
        Object.assign(result,{status:'candidate',draft:{...ref,legs:group.calls.length/2},...evidence});
        result.basis=shortTurnBasis(result);
        measureShortTurn(s,row,result,data);
        write(join(out,asset),data);
      }else Object.assign(result,{status:'unavailable',reason:q.unavailable,blocked:q.blocked});
      write(stored,raw(result));
      const status={id,status:result.status,ms:Date.now()-t,original:row.legs,
        remaining:result.draft?.legs??0,reason:result.reason};
      appendFileSync(join(out,'progress.jsonl'),JSON.stringify(status)+'\n');
      progress?.(status);
    }
    if(result.status==='candidate'){
      const {assessment}=measureShortTurn(s,row,result,readFileSync(join(out,asset)));
      counts.candidates++;counts.services+=assessment.services.length;
    }
  }
  return counts;
}
if(import.meta.main){
  const [input,relief,out,start='0',end='1809']=process.argv.slice(2);
  check(input&&relief&&out,'supply prior survey, relief survey and separate output');
  const counts=await surveyShortTurns(input,relief,out,{start:Number(start),end:Number(end),
    progress:s=>console.error(JSON.stringify(s))});
  console.log(JSON.stringify(counts));
}
