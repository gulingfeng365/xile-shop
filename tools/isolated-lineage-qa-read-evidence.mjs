// Emits only evidence from live read-only requests to the isolated options page.
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {startNativeResumeFixture} from './isolated-lineage-native-resume-fixture.mjs';

const states=[
 [401,'authenticated-owner-required','unauthenticated'],
 [409,'native-role-required','authenticated-native-role-required'],
 [409,'native-role-no-eligible-event','authenticated-native-role-no-event'],
];
const strip=(reply,body,server,wanted)=>{
 const [http,code,state]=wanted;
 assert.equal(reply.status,http);assert.equal(server.http,http);assert.equal(body.code,code);
 assert.equal(reply.headers.get('Cache-Control'),'private, no-store');
 if(http===401)assert.equal(server.accountHash,null);
 else{
  assert.match(server.accountHash,/^[a-f0-9]{64}$/);
  assert.ok(body.readOnly===true&&body.options?.length===0&&body.personalCategories?.length===0);
 }
 return {state,http,accountHash:server.accountHash};
};

export async function makeLineageReadEvidence(){
 if(!national)throw Error('national-fixture-required');
 const close=[];
 try{
  const f=await startNativeResumeFixture({after:cb=>close.unshift(cb)},{capture:true});
  const prior=[f.read(f.before),f.read(f.after)],snapshots=[];
  for(const [index,session] of [false,true,true].entries()){
   if(index===2)f.useNativeSnapshot();
   const r=await f.rq(f.options,'application/json',undefined,session),data=await r.json();
   snapshots.push(strip(r,data,f.observed()[index],states[index]));
  }
  assert.equal(snapshots[1].accountHash,snapshots[2].accountHash);
  assert.deepEqual([f.read(f.before),f.read(f.after)],prior);
  return {schema:'world63-lineage-qa-read-evidence/v1',environment:'isolated-loopback-http',
   officialAcceptance:false,writeApproval:false,observedAt:new Date().toISOString(),browser:null,viewport:null,
   path:'/__lineage_qa/options',method:'GET',observations:snapshots,readSideWrites:0};
 }finally{
  for(const dispose of close)await dispose();
 }
}

if(import.meta.main){
 try{process.stdout.write(JSON.stringify(await makeLineageReadEvidence())+'\n')}
 catch{process.stderr.write('world63-lineage-read-evidence: local read preflight blocked\n');process.exitCode=1}
}
