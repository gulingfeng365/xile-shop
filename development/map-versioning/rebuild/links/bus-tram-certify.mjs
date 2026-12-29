// Read-only admission of proposed crossing work. Keep the measured candidate
// and its approval separate. Verify the unchanged timetable origin, physical
// operator, body envelope, tram cycle, curbs and byte registration before
// minting a private approval record. No online release authority is granted.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {reserveOwners} from '../corridors/rural/conflicts.mjs';
import {sweptReserve} from './bus-reserve.mjs';
import {releasedRegionalGroups} from './bus-survey.mjs';
import {readIntersections,readService,clockBasis,planningArgs,retryList} from './bus-tram-build.mjs';
import {checkedBusGroup,encodeBusGroup} from './bus-review.mjs';
import {validateTramDiversion} from './bus-tram-route.mjs';
import {metre} from '../../../../site/city2d-grid.js';

const raw=q=>Buffer.from(JSON.stringify(q));
const sha=b=>createHash('sha256').update(b).digest('hex');
const writer=(file,b)=>{writeFileSync(file+'.part',b);renameSync(file+'.part',file)};
const inset=(r,n)=>({left:r.left+n,top:r.top+n,right:r.right-n,bottom:r.bottom-n});
const gap=(a,b)=>Math.hypot(Math.max(0,a.left-b.right,b.left-a.right),Math.max(0,a.top-b.bottom,b.top-a.bottom));

export function surroundingClearance(group,owners){
  const owner=owners.find(o=>o.kind==='bus'&&o.id===group.key);
  const body=sweptReserve(group,owner);
  // The rural planner protects each old bus domain plus 100 metres.
  // Require the revised swept chassis to stay inside the original domain.
  assert.ok(body.marginM>100);
  const actual=inset(owner,body.marginM*metre);
  let busM=Infinity,otherTramM=Infinity;
  for(const o of owners){
    if(o.kind==='tram'){
      if(o.id!==group.city)otherTramM=Math.min(otherTramM,gap(actual,o)/metre);
    }else if(o.id!==group.key)busM=Math.min(busM,gap(actual,inset(o,100*metre))/metre);
  }
  assert.ok(busM>0&&otherTramM>0);
  return {busM,otherTramM,body};
}

export async function approveTramGroup({g,record,source,asset,spec,owners,original,groundAt}){
  assert.equal(record.review,'world63-tram-priority-v1');
  assert.equal(record.status,'candidate');assert.equal(record.basis,clockBasis(record));
  assert.ok(record.parent===source.digest&&record.key===source.key&&record.id===source.id);
  assert.equal(record.draft.legs,source.legs);
  const proposed=checkedBusGroup(asset,{...record.draft,key:g.key});
  const track=owners.find(o=>o.kind==='tram'&&o.id===g.city);
  const separation=await validateTramDiversion({spec,base:g,proposed,record,track,original,groundAt});
  const surrounding=surroundingClearance(proposed,owners);
  // Reason metadata is outside the ticket namespace. A timing-only change
  // must not be described to riders as a road diversion.
  const traffic=record.replacements.length||g.retiming?'road':'clock';
  const final=proposed.shortTurn?proposed:
    {...proposed,retiming:{...proposed.retiming,tramPriority:traffic}};
  const {ref,data}=encodeBusGroup(final);
  const {id,key,review,before,legs}=source,base={id,key,review,before,legs,source:source.source,
    status:'verified',name:'r-'+id+'.json',...ref};
  const adoption=final.shortTurn?{shortTurn:{...source.shortTurn,basis:record.basis,dispatchTag:final.dispatchTag}}:
    {adjustment:{...final.retiming,basis:record.basis,reason:'signed-clearance'}};
  const summary={id,key,city:g.city,review:record.review,basis:record.basis,prior:source.digest,asset:ref.digest,
    previousMs:g.period,period:final.period,shortTurn:!!g.shortTurn,traffic,
    changes:record.replacements.map(({turns,...q})=>q),separation,surrounding};
  return {data,result:{...base,...adoption},summary};
}
export async function certifyTramDirectory(root,anchor,check,digest,proposals,out,{start=0,end=Infinity,progress,retry}={}){
  const folder=resolve(out),read=key=>readFileSync(join(root,key));
  assert.ok(![resolve(root),resolve(proposals)].includes(folder));
  const initial=readIntersections(read,anchor,check,digest);
  const list=retry?retryList(initial,retry):initial;
  if(retry)assert.notEqual(folder,resolve(retry.folder));
  assert.ok(Number.isSafeInteger(start)&&start>=0&&end>start&&start<list.length);
  const fixture=await linksFixture(),groundAt=linkGround(fixture);
  assert.deepEqual(fixture.pin,anchor.pin);
  const owners=reserveOwners(),specs=new Map(releasedRegionalGroups().map(s=>[s.key,s]));
  const summary={pin:anchor.pin,source:anchor.digest,report:digest,start,end:Math.min(end,list.length),accepted:[],blocked:[],errors:[]};
  if(retry)summary.prior=retry.digest;
  for(const d of ['audit','assets'])mkdirSync(join(folder,d),{recursive:true});
  for(let i=start;i<Math.min(end,list.length);i++){
    const ref=list[i],id=ref.key.slice(-9,-5),filename=id+'.json';
    const approval=join(folder,'audit',filename),asset=join(folder,'assets',filename);
    const startMs=Date.now();
    try{
      const record=JSON.parse(readFileSync(join(proposals,'audit',filename)));
      assert.ok(record.id===id&&record.source===anchor.digest&&record.report===digest&&record.basis===clockBasis(record));
      assert.equal(record.prior?.digest,retry?.digest);
      if(record.status==='investigate'){
        summary.blocked.push({id,key:ref.group,reason:record.reason});
        continue;
      }
      assert.ok(!existsSync(approval)&&!existsSync(asset),'use the existing pinned report or a new group');
      const {q,g}=readService(read,ref);
      const {data,...item}=await approveTramGroup({g,source:q,record,spec:specs.get(g.key),
        owners,original:fixture.original,groundAt,asset:readFileSync(join(proposals,'assets',filename))});
      writer(asset,data);writer(approval,raw(item));
      const hash=sha(raw(item));
      summary.accepted.push({id,hash,...item.summary});
      progress?.({i,id,ms:Date.now()-startMs});
    }catch(e){
      const row={i,id,group:ref.group,reason:e.message.slice(0,230),where:e.stack.split('\n').find(s=>s.includes('/links/'))};
      summary.errors.push(row);progress?.(row);
    }
  }
  return summary;
}
if(import.meta.main){
  const [root,pin,file,digest,proposals,out,...parts]=process.argv.slice(2);
  assert.ok(root&&pin&&file&&digest&&proposals&&out,
    'bus-tram-certify.mjs ROOT PIN SEPARATION SHA PROPOSALS NEW_ROOT [--repair-prior DIR PROGRESS_SHA] [START END]');
  const result=await certifyTramDirectory(root,JSON.parse(readFileSync(pin)),readFileSync(file),digest,proposals,out,
    {...planningArgs(parts),progress:r=>console.error(JSON.stringify(r))});
  console.log(JSON.stringify(result));if(result.errors.length)process.exitCode=1;
}
