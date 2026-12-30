import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {create,act,view} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
import {originalRecruitmentCaseState,formalRecruitmentChoices} from '../../site/city2d-society.js';
const current=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const oldSource=process.env.XILE_RECRUITMENT_CASE_OLD,old=oldSource&&readFileSync(oldSource,'utf8');
const a='isolated-job-departure-one',b='isolated-job-departure-other';
const snapshot=(s,id)=>({...view(s,id,[0]),preview:false,paused:false});
function fixture(){
 const s=create(0);
 s.people[a]={...newBlankPlayer(),cid:'synthetic-job-a',generation:1,certificates:{'1-0':true}};
 s.people[b]={...newBlankPlayer(),cid:'synthetic-job-b',generation:1};
 // Original in-memory legitimate occupation/complaint fixture only. No
 // police-case functionality, new right or production record is changed.
 assert.equal(act(s,a,{type:'apply',firm:1,role:0},null,null),0);
 const before=snapshot(s,a);assert.equal(before.cases.length,0);
 const row=formalRecruitmentChoices(before,{city:0}).find(q=>q.firm!==1&&q.status==='direct');assert.ok(row);
 assert.equal(act(s,b,{type:'complain',firm:6},null,null),0);
 return {s,before,row};
}
function gateSource(src){
 const start=src.indexOf('const recruitmentGate=(function createRecruitmentClickGate('),end=src.indexOf('})({',start);
 assert.ok(start>=0&&end>start);
 return new Function('return ('+src.slice(start+'const recruitmentGate=('.length,end+1)+');')();
}
function actualButton(src,data){
 const lines=src.split('\n'),i=lines.findIndex(x=>x.includes('const departureBlocked=!!(work||me.review?.length||me.incident||me.suspended'));
 assert.ok(i>=0);
 const frag=lines[i-1]?.includes('const caseState=')?lines.slice(i-1,i+1).join('\n'):lines[i];
 return new Function('data','me','work','world63OwnerPlay','originalRecruitmentCaseState',frag+'; return departureBlocked;')(data,data.me,data.me.work,true,originalRecruitmentCaseState);
}
test('actual original unresolved own work assignment makes the old recommendation/apply control falsely ready; current exact original condition blocks only changing roles', {skip:!old},async()=>{
 const {s,row}=fixture(),q=snapshot(s,a),own=q.cases.find(c=>c.agent===true&&!c.result);
 assert.ok(own);assert.equal(own.boss,false);assert.equal(originalRecruitmentCaseState(q),true);
 const legacyModule=await import(pathToFileURL(resolve(oldSource)).href);
 const legacy=legacyModule.formalRecruitmentChoices(q,{city:0}).find(x=>x.firm===row.firm&&x.role===row.role);assert.equal(legacy.status,'direct');
 const before=s.people[a].firm,role=s.people[a].role;const cmd={type:'apply',firm:row.firm,role:row.role};
 assert.throws(()=>act(s,a,cmd,null,null),/先处理当班或案件/);assert.equal(s.people[a].firm,before);assert.equal(s.people[a].role,role);
 const after=formalRecruitmentChoices(q,{city:0}).find(x=>x.firm===row.firm&&x.role===row.role);
 assert.equal(after.status,'blocked');assert.match(after.condition,/本人尚有未结工作事项/);
 assert.equal(actualButton(old,q),false);assert.equal(actualButton(current,q),true);
 let sent=[];const make=src=>gateSource(src)({sameView:()=>true,isBusy:()=>false,send:cmd=>sent.push(cmd),openMyShift:()=>{},feedback:()=>{}});
 make(old)({isConnected:true},cmd,{blocked:actualButton(old,q)});assert.equal(sent.length,1);
 make(current)({isConnected:true},cmd,{blocked:actualButton(current,q)});assert.equal(sent.length,1);
 // Exact original exam remains allowed while the original role change is blocked.
 const exam=formalRecruitmentChoices(q,{city:0}).find(x=>x.status==='exam');assert.ok(exam);
 assert.equal(act(s,a,{type:'exam',op:'begin',firm:exam.firm,role:exam.role},null,null),0);
 assert.equal(s.people[a].exam.key,exam.firm+'-'+exam.role);
});
test('other residents with the same public case do not inherit its owner block; ordinary legal job choice works',()=>{
 const {s,row}=fixture(),q=snapshot(s,b);assert.ok(q.cases.some(c=>c.agent===false&&c.boss===false&&!c.result));
 assert.equal(originalRecruitmentCaseState(q),false);assert.equal(actualButton(current,q),false);
 const r=formalRecruitmentChoices(q,{city:0}).find(x=>x.firm===row.firm&&x.role===row.role);assert.equal(r.status,'direct');
 assert.equal(act(s,b,{type:'apply',firm:row.firm,role:row.role},null,null),0);assert.equal(s.people[b].firm,row.firm);
});
test('old/incomplete case data stays unknown, not a false block or clearance; complete resolved and other records are clear',()=>{
 const {s,row}=fixture(),q=snapshot(s,a);
 for(const cases of [undefined,null,[{agent:true,boss:false}],[{agent:'true',boss:false,result:''}]]){
  const bad={...q,cases};assert.equal(originalRecruitmentCaseState(bad),null);assert.equal(actualButton(current,bad),false);
  const r=formalRecruitmentChoices(bad,{city:0}).find(x=>x.firm===row.firm&&x.role===row.role);assert.equal(r.status,'unknown');assert.match(r.condition,/待核实/);
 }
 assert.equal(originalRecruitmentCaseState({cases:[{agent:true,boss:false,result:'已处理'}]}),false);
 assert.equal(originalRecruitmentCaseState({cases:[{agent:false,boss:true,result:''}]}),true);
 assert.equal(originalRecruitmentCaseState({cases:[null,{agent:true,boss:false,result:''}]}),true);
});
