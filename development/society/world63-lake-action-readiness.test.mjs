import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {isolatedLakeActionReadiness,isolatedLakeActionReadinessPolicy} from './world63-lake-action-readiness.mjs';
const sql=new DatabaseSync(':memory:'),owner={};
sql.exec('CREATE TABLE current(h TEXT); CREATE TABLE frame(body TEXT);');
const h={admitted:true,authorityId:'test:authority',entityId:'test:entity',uid:'test:uid',cid:'test:cid',
 sessionBinding:'test:session',generation:3,worldEpoch:'test:epoch',epochWorldMs:1000,topologyVersion:'test:map',
 version:8,fence:3,controlRevision:5,frameRevision:20,blockerRevision:12,
 clock:{protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:2,worldMs:1800,motionMs:1200}};
function patch(table,value){sql.exec('DELETE FROM '+table);
 sql.prepare('INSERT INTO '+table+' VALUES(?)').run(JSON.stringify(value));}
patch('current',h);
const row={...h,source:'isolated-world63-action-frame-durable-v1',committed:true,actionId:'test:action',
 commitId:'test:frame20',actionSequence:14};
patch('frame',row);
let headReads=0,frameReads=0,onRead;
const options={owner,policy:isolatedLakeActionReadinessPolicy,env:{SOCIETY:'sandbox',
 WORLD63_DUAL_PHASE:'isolated-v1',WORLD63_LAKE_DURABLE:'isolated-v1'},
 readAuthority:async()=>{headReads++;return JSON.parse(sql.prepare('SELECT h FROM current').get().h);},
 readAtomicActionFrame:async(_owner,pin)=>{
  frameReads++;
  const r=sql.prepare(`SELECT frame.body FROM frame,current WHERE json_extract(h,'$.fence')=?
   AND json_extract(h,'$.sessionBinding')=? AND json_extract(h,'$.frameRevision')=?`)
   .get(pin.fence,pin.sessionBinding,pin.frameRevision);
  onRead?.();
  return r?JSON.parse(r.body):null;
 }};
const off=isolatedLakeActionReadiness(options);
assert.equal((await off(owner)).reason,'not-mounted');
assert.equal(headReads,0);assert.equal(frameReads,0);
const on=isolatedLakeActionReadiness({...options,enabled:true});
assert.equal((await on({})).reason,'not-mounted');
assert.equal(frameReads,0);
patch('current',{...h,admitted:false});
assert.equal((await on(owner)).reason,'owner-not-current');assert.equal(frameReads,0);
patch('current',h);
patch('frame',{...h,source:'isolated-world63-durable-entity-v1',committed:true,lastCommitId:'test:foot'});
assert.equal((await on(owner)).reason,'atomic-action-frame-missing');
patch('frame',{...row,clock:{...row.clock,motionMs:row.clock.worldMs}});
assert.equal((await on(owner)).reason,'atomic-action-frame-missing');
patch('frame',row);
onRead=()=>patch('current',{...h,fence:4,admitted:false});
assert.equal((await on(owner)).reason,'authority-changed');
onRead=undefined;patch('current',h);
assert.deepEqual(await on(owner),{ready:true,reason:'current-action-frame-readable',maySettle:false});
sql.close();
console.log('PASS: not mounted no reads; revoked and changed fence fail closed; legacy committed endpoint insufficient; only atomic scoped action+frame is readable');
