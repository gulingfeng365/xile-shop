// Produce offline candidate workings only. The independent proofs and
// manifest admission are separate steps. The original table is read-only.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,mkdirSync,existsSync,appendFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {reserveOwners} from '../corridors/rural/conflicts.mjs';
import {busManifest} from './bus-reader.mjs';
import {releasedRegionalGroups} from './bus-survey.mjs';
import {encodeBusGroup,checkedBusGroup} from './bus-review.mjs';
import {planTramDiversion} from './bus-tram-route.mjs';

const raw=q=>Buffer.from(JSON.stringify(q));
const sha=b=>createHash('sha256').update(b).digest('hex');
const write=(path,bytes)=>{writeFileSync(path+'.part',bytes);renameSync(path+'.part',path)};
export function readIntersections(read,anchor,proof,digest){
  assert.equal(anchor.key,busManifest);
  const bytes=read(busManifest);
  assert.equal(bytes.length,anchor.bytes);assert.equal(sha(bytes),anchor.digest);
  const m=JSON.parse(bytes);
  assert.deepEqual(m.pin,anchor.pin);
  assert.equal(sha(proof),digest);
  const assessment=JSON.parse(proof);
  assert.equal(assessment.digest,anchor.digest);assert.deepEqual(assessment.pin,m.pin);
  assert.equal(assessment.groups,m.routes.length);
  const blocked=new Set(assessment.errors.map(e=>e.group));
  assert.equal(blocked.size,assessment.errors.length);
  const rows=m.routes.filter(r=>blocked.has(r.group));
  assert.equal(rows.length,blocked.size);
  return rows;
}
export function readService(read,ref){
  assert.match(ref.key,/^links\/bus-map\/r-\d{4}\.json$/);
  const id=ref.key.slice(-9,-5),q=JSON.parse(read('survey/'+id+'.json'));
  assert.ok(q.id===id&&q.key===ref.group&&q.status==='verified'&&q.digest===ref.digest&&
    q.city===ref.city&&q.bytes===ref.bytes&&q.raw===ref.raw&&q.legs*2===ref.calls);
  const g=checkedBusGroup(read(ref.key),q);
  return {id,q,g};
}
export function clockBasis(row){
  const {basis,...fields}=row;
  return sha(raw(fields));
}
// The failed subset is fixed by the digest of a completed planning log.
// Its contents are selection hints only. The signed old data still supplies
// every stop, authority and timetable for independent admission.
export function retryList(list,{bytes,digest}){
  assert.equal(sha(bytes),digest);
  const prior=bytes.toString('utf8').trim().split('\n').map(s=>JSON.parse(s));
  assert.equal(prior.length,list.length);
  return list.filter((ref,i)=>{
    const row=prior[i];
    assert.ok(row.i===i&&row.id===ref.key.slice(-9,-5));
    assert.ok(row.status==='candidate'||row.status==='investigate'&&row.reason==='unresolved-road');
    return row.status==='investigate';
  });
}
export function planningArgs(parts){
  let retry;
  if(parts[0]==='--repair-prior'){
    const [,folder,digest]=parts.splice(0,3);
    assert.match(digest,/^[a-f0-9]{64}$/);
    retry={folder,bytes:readFileSync(join(folder,'progress.jsonl')),digest};
  }
  const [start='0',end='Infinity',...extra]=parts;
  assert.ok(!extra.length);
  return {start:Number(start),end:Number(end),retry};
}
export async function proposeTramDirectory(root,anchor,proof,digest,out,{start=0,end=Infinity,progress,retry,
  level=retry?3:2,limit=retry?8:6}={}){
  const folder=resolve(out),read=key=>readFileSync(join(root,key));
  const initial=readIntersections(read,anchor,proof,digest);
  const list=retry?retryList(initial,retry):initial;
  if(retry)assert.notEqual(folder,resolve(retry.folder));
  assert.ok(folder!==resolve(root)&&Number.isSafeInteger(start)&&start>=0&&end>start&&start<list.length);
  const fixture=await linksFixture(),options={...fixture,groundAt:linkGround(fixture)};
  assert.deepEqual(fixture.pin,anchor.pin);
  const specs=new Map(releasedRegionalGroups().map(q=>[q.key,q]));
  const tracks=new Map(reserveOwners().filter(t=>t.kind==='tram').map(t=>[t.id,t]));
  for(const dir of ['audit','assets'])mkdirSync(join(folder,dir),{recursive:true});
  for(let i=start;i<Math.min(end,list.length);i++){
    const ref=list[i],{id,g}=readService(read,ref),spec=specs.get(g.key),track=tracks.get(g.city);
    const path=join(folder,'audit',id+'.json'),asset=join(folder,'assets',id+'.json');
    if(existsSync(path)){
      const row=JSON.parse(readFileSync(path));
      assert.ok(row.parent===ref.digest&&row.basis===clockBasis(row)&&row.draft.digest===sha(readFileSync(asset)));
      assert.equal(row.prior?.digest,retry?.digest);
      continue;
    }
    const began=Date.now(),trace=[];
    let previous;
    if(retry){
      const record=JSON.parse(readFileSync(join(retry.folder,'audit',id+'.json')));
      assert.ok(record.parent===ref.digest&&record.basis===clockBasis(record)&&record.key===g.key&&
        record.source===anchor.digest&&record.report===digest&&record.status==='investigate'&&record.id===id);
      const draft=checkedBusGroup(readFileSync(join(retry.folder,'assets',id+'.json')),{...record.draft,key:g.key});
      previous={record,draft};
    }
    const result=await planTramDiversion(spec,g,track,options,{maxLevel:level,limit,trace:e=>trace.push(e),retry:previous});
    const {group,calls,...evidence}=result;
    const {ref:draft,data}=encodeBusGroup(group??{...g,calls});
    const q={review:'world63-tram-priority-v1',status:group?'candidate':'investigate',id,key:g.key,city:g.city,
      parent:ref.digest,source:anchor.digest,report:digest,previousMs:g.period,nextMs:group?.period,
      ...(retry?{prior:{digest:retry.digest,basis:previous.record.basis}}:{}),
      ...(limit===6?{}:{limit}),...evidence,trace,draft:{...draft,legs:g.calls.length/2}};
    q.basis=clockBasis(q);
    write(asset,data);write(path,raw(q));
    const status={i,id,status:q.status,ms:Date.now()-began,changes:q.replacements.length,
      reason:q.reason,blocked:q.omitted?.length,before:q.previousMs,after:q.nextMs};
    appendFileSync(join(folder,'progress.jsonl'),JSON.stringify(status)+'\n');
    progress?.(status);
  }
}
if(import.meta.main){
  const [root,pin,proof,digest,out,...parts]=process.argv.slice(2);
  assert.ok(root&&pin&&proof&&digest&&out,
    'bus-tram-build.mjs ROOT PIN SEPARATION SHA OUTPUT [--repair-prior DIR PROGRESS_SHA] [START END]');
  await proposeTramDirectory(root,JSON.parse(readFileSync(pin)),readFileSync(proof),digest,out,
    {...planningArgs(parts),progress:q=>console.log(JSON.stringify(q))});
}
