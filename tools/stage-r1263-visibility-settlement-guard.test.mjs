import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {stageR1263VisibilitySettlementGuard,extractVisibilitySettlementGuard} from './stage-r1263-visibility-settlement-guard.mjs';
const raw=(()=>{if(!process.env.XL_R1263_ENTRY)return null;const entry=readFileSync(process.env.XL_R1263_ENTRY,'utf8'),tag='"/city2d-society.js":"',i=entry.indexOf(tag);assert.ok(i>=0&&entry.indexOf(tag,i+1)<0);const start=i+tag.length,end=entry.indexOf('"',start);return gunzipSync(Buffer.from(entry.slice(start,end),'base64')).toString('utf8')})();
test('actual foreground callback never settles a completed retained shift or expired assignment',{skip:!raw},()=>{
 const result=stageR1263VisibilitySettlementGuard(raw),old=extractVisibilitySettlementGuard(raw),next=extractVisibilitySettlementGuard(result.source);
 assert.equal(old.policy,next.policy);assert.equal(result.formalWrites,0);assert.equal(result.mayDeploy,false);
 assert.throws(()=>stageR1263VisibilitySettlementGuard(raw+' '));assert.throws(()=>stageR1263VisibilitySettlementGuard(result.source));
 const shiftMs=4*3600000;
 const run=(code,data,{hidden=false,official=true,readOnly=false,syncAfterError=false}={})=>{
  let cb,calls=[];const document={hidden,addEventListener:(event,f)=>{assert.equal(event,'visibilitychange');cb=f}};
  Function('document','data','world63OwnerPlay','world63ReadOnly','syncAfterError','sync','shiftMs',code.policy+'\n'+code.listener)(document,data,official,readOnly,syncAfterError,cmd=>calls.push(cmd),shiftMs);
  cb();return calls;
 };
 const scenario=(me,paused=false)=>({me,paused});
 const completed=scenario({work:{elapsed:shiftMs,done:true}});
 const exhausted=scenario({assignment:{elapsed:shiftMs,done:true}});
 for(const data of [completed,exhausted,{...completed,life:{meters:[{}]}}]){assert.deepEqual(run(old,data),[{type:'pulse'}]);assert.deepEqual(run(next,data),[]);}
 const active=[scenario({work:{elapsed:shiftMs-1,done:false}}),scenario({work:{elapsed:shiftMs-1,done:true}}),scenario({work:{elapsed:shiftMs,done:false}}),scenario({assignment:{elapsed:shiftMs-1,done:false}})];
 // Task completion is not a completed paid shift until actual elapsed work
 // also reaches the original shift duration. An unfinished duty remains active
 // even at the duration boundary, as the existing attendance policy requires.
 for(const data of active)assert.deepEqual(run(next,data),run(old,data));
 for(const [data,opts] of [[null,{}],[scenario({}),{}],[scenario({tram:{elapsed:100}}),{}],[scenario({work:{elapsed:0,done:false},incident:{}}),{}],[scenario({work:{elapsed:0,done:false},suspended:true}),{}],[scenario({work:{elapsed:0,done:false}},true),{}],[active[0],{hidden:true}],[active[0],{readOnly:true}],[active[0],{syncAfterError:true}],[scenario({assignment:{elapsed:shiftMs+1,done:true}}),{}]])assert.deepEqual(run(next,data,opts),[]);
});
