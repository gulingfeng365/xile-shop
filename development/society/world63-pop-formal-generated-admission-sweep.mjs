// Offline approval preflight. No production access or writes. Caller provides
// authorized exact private approval snapshot; output never prints CIDs.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {planGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
export async function sweepGeneratedAdmission(planJson,{batch=512}={}){
 const started=performance.now(),plan=JSON.parse(planJson),expected=planGeneratedAdmission(plan,plan.occupied);
 if(JSON.stringify(flattenGeneratedAdmissionRanges(expected))!==JSON.stringify(flattenGeneratedAdmissionRanges(plan))||expected.generated!==plan.generated||expected.verifiedLinkedOld!==plan.verifiedLinkedOld||!Array.isArray(plan.knownCids))throw Error('plan mismatch');
 if(!Number.isInteger(batch)||batch<1||batch>1024)throw Error('invalid local batch');
 const db=new DatabaseSync(':memory:'),h=createHash('sha256');
 db.exec('CREATE TABLE cids(cid TEXT PRIMARY KEY,ordinal INTEGER UNIQUE NOT NULL) WITHOUT ROWID; CREATE TABLE old_cids(cid TEXT PRIMARY KEY) WITHOUT ROWID;');
 const known=db.prepare('INSERT INTO old_cids VALUES(?)');for(const cid of plan.knownCids)known.run(cid);
 const insert=db.prepare('INSERT INTO cids SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM old_cids WHERE cid=?)');
 let count=0,queue=[];
 async function flush(){
  if(!queue.length)return;
  const cids=await Promise.all(queue.map(ordinal=>generatedFormalCidProposal({...plan,ordinal})));
  db.exec('BEGIN');try{for(let i=0;i<queue.length;i++){
    const cid=cids[i];if(!cid||insert.run(cid,queue[i],cid).changes!==1)throw Error('existing CID collision');
    h.update(queue[i]+':'+cid+'\n');count++;
   }db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e}
  queue=[];
 }
 try{
  for(const r of flattenGeneratedAdmissionRanges(plan))for(let ordinal=r.first;ordinal<=r.last;ordinal++){queue.push(ordinal);if(queue.length===batch)await flush()}
  await flush();
  const actual=db.prepare('SELECT count(*) n,count(DISTINCT ordinal) o,count(DISTINCT cid) c FROM cids').get();
  if(actual.n!==plan.generated||actual.o!==actual.n||actual.c!==actual.n||count!==actual.n)throw Error('cardinality mismatch');
  const sample=db.prepare('SELECT ordinal FROM cids WHERE ordinal=?');
  const queryPlan=db.prepare('EXPLAIN QUERY PLAN SELECT cid FROM cids WHERE ordinal=?').get(1).detail;
  const lookStart=performance.now();for(let i=0;i<10000;i++){sample.get(1+(i*7919)%25000000)}
  const lookMs=performance.now()-lookStart;
  const pages=db.prepare('PRAGMA page_count').get().page_count,pageSize=db.prepare('PRAGMA page_size').get().page_size;
  return {checkedGenerated:count,verifiedLinkedOld:plan.verifiedLinkedOld,combinedTarget:count+plan.verifiedLinkedOld,population:25000000,rangeCount:flattenGeneratedAdmissionRanges(plan).length,planBytes:Buffer.byteLength(planJson),planSha:createHash('sha256').update(planJson).digest('hex'),collisionSweepSha:h.digest('hex'),indexBytes:pages*pageSize,queryPlan,lookup10000ms:Math.round(lookMs),elapsedMs:Math.round(performance.now()-started),sourceWrites:0};
 }finally{db.close()}
}
