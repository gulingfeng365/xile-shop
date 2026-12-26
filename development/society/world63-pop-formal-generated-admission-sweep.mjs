// Offline approval preflight. No production access or writes. Caller provides
// authorized exact private approval snapshot; output never prints CIDs.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {resolveGeneratedPopulation} from './world63-pop-generated-index.mjs';
import {generatedFormalCidProposal} from './world63-pop-formal-durable.mjs';
import {planGeneratedAdmission,flattenGeneratedAdmissionRanges} from './world63-pop-formal-generated-admission.mjs';
export async function sweepGeneratedAdmission(planJson,{batch=512,additionalKnownCids=[]}={}){
 const started=performance.now(),plan=JSON.parse(planJson),expected=planGeneratedAdmission(plan,plan.occupied);
 if(JSON.stringify(flattenGeneratedAdmissionRanges(expected))!==JSON.stringify(flattenGeneratedAdmissionRanges(plan))||expected.generated!==plan.generated||expected.verifiedLinkedOld!==plan.verifiedLinkedOld||!Array.isArray(plan.knownCids))throw Error('plan mismatch');
 if(!Number.isInteger(batch)||batch<1||batch>1024)throw Error('invalid local batch');
 const db=new DatabaseSync(':memory:'),h=createHash('sha256');
 db.exec('PRAGMA temp_store=MEMORY; CREATE TABLE cids(cid TEXT PRIMARY KEY,ordinal INTEGER UNIQUE NOT NULL) WITHOUT ROWID; CREATE TABLE old_cids(cid TEXT PRIMARY KEY) WITHOUT ROWID;');
 const known=db.prepare('INSERT INTO old_cids VALUES(?)');for(const cid of new Set([...plan.knownCids,...additionalKnownCids])){if(typeof cid!=='string'||!cid||cid.length>128)throw Error('invalid CID to clear');known.run(cid)}
 const insert=db.prepare('INSERT INTO cids SELECT ?,? WHERE NOT EXISTS(SELECT 1 FROM old_cids WHERE cid=?)');
 let count=0,queue=[];
 async function flush(){
  if(!queue.length)return;
  const cids=queue.map(ordinal=>{const base=resolveGeneratedPopulation(ordinal,plan);if(!base)throw Error('invalid frozen ordinal');return 'npc-cid-'+createHash('sha256').update(JSON.stringify(['world63-pop-formal-generated-cid-v1',base.populationReference])).digest('hex')});
  // Exact same SHA-256 and canonical input as the Worker, verified at every
  // batch boundary via the actual WebCrypto resolver. Native SQLite enforces
  // unique CID and ordinal for the entire tested population.
  for(const i of [0,queue.length-1])if(cids[i]!==await generatedFormalCidProposal({...plan,ordinal:queue[i]}))throw Error('worker CID implementation mismatch');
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
  return {checkedGenerated:count,verifiedLinkedOld:plan.verifiedLinkedOld,combinedTarget:count+plan.verifiedLinkedOld,population:25000000,rangeCount:flattenGeneratedAdmissionRanges(plan).length,planBytes:Buffer.byteLength(planJson),planSha:createHash('sha256').update(planJson).digest('hex'),collisionSweepSha:h.digest('hex'),additionalCidListSha:createHash('sha256').update(JSON.stringify([...new Set(additionalKnownCids)].sort())).digest('hex'),indexBytes:pages*pageSize,queryPlan,lookup10000ms:Math.round(lookMs),elapsedMs:Math.round(performance.now()-started),sourceWrites:0};
 }finally{db.close()}
}
