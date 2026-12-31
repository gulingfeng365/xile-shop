import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {composeRecruitmentScope,hostHash} from './compose-world63-g10-formal-recruitment-control-scope.mjs';
const host=readFileSync(process.env.XILE_RECRUITMENT_HOST,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(host),"4ed6c029c529ffc5822f84ca19cc4b527477872ba9e33e16627904ae3bddc5e4");
const candidate=composeRecruitmentScope(host,"4ed6c029c529ffc5822f84ca19cc4b527477872ba9e33e16627904ae3bddc5e4");
const role=host.slice(host.indexOf(' const volunteerScope='),host.indexOf(' const volunteerPending='));
const action=host.slice(host.indexOf(' const action=(root,label,type,args={},disabled=false)=>{'),host.indexOf(' const incident=incidentDialog'));
const start=host.indexOf(' async function sync(command){'),end=host.indexOf('  if(busy)return;',start);
const syncPrefix=host.slice(start,end)+'if(busy)return;requests.push(command);return {ok:true}}';
function block(src,modern){const a=src.indexOf(modern?'    const recruitmentTicket=':'    s.jobs.forEach((_,i)=>{'),b=src.indexOf('    });\n   }else{',a);assert.ok(a>=0&&b>a);return src.slice(a,b+7)}
const make=(modern,{mine=false,exam=false,busy=false,formal=true}={})=>{
 const nodes=[],requests=[],commandQueue=[],views=[],scope='a'.repeat(64),me={cid:'fixture-cid',generation:2,firm:mine?7:2,role:0,certificates:{},xp:{},training:{}};
 const data={me,paused:false,tick:7},f={hiring:true,open:true,staff:[],crew:[]};
 const box={nodes,requests,commandQueue,views,world63OwnerPlay:formal,world63ReadOnly:false,busy,tab:1,firm:7,city:0,sector:7,scope,visualReturnScope:scope,sceneWakeEpoch:1,trafficFocusEpoch:1,sessionRejected:false,visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,
   dialog:{open:true},document:{hidden:false,body:{hasAttribute:()=>false}},notice:{},data,me,f,s:{jobs:[0]},work:null,roleGeneration:d=>d?.me?.generation,
   jobAt:()=>({title:'岗位',pay:20,duty:'值勤',requires:0}),requirements:()=>({pass:exam?1:0,threshold:0,questions:2,civil:false}),publicCandidate:()=>null,
   card:()=>({isConnected:true}),el:()=>({}),button:(root,label,fn,disabled=false)=>{const b={root,label,fn,disabled};nodes.push(b);return b},
   show:n=>views.push(n)};
 vm.createContext(box);vm.runInContext(role+'\n'+action+'\n'+syncPrefix+'\n'+block(modern?candidate.output:host,modern),box);
 return {box,b:nodes.at(-1)};
};
test('actual old R838 callback reads later mutable selected firm; candidate old card never submits to new firm',async()=>{
 const old=make(false);assert.equal(old.b.label,'应聘');old.box.firm=19;old.b.root.isConnected=false;await old.b.fn();assert.equal(old.box.requests.length,1);assert.equal(old.box.requests[0].firm,19);
 const patched=make(true);patched.box.firm=19;patched.b.root.isConnected=false;assert.equal(patched.b.fn(),false);assert.equal(patched.box.requests.length,0);
 const live=make(true);await live.b.fn();assert.equal(live.box.requests.length,1);assert.equal(live.box.requests[0].firm,7);assert.equal(live.box.requests[0].role,0);
});
test('real original sync queue: exam and apply click while busy; new gate never enqueues stale mutation',async()=>{
 for(const exam of [false,true]){
  const old=make(false,{exam,busy:true});old.b.fn();assert.equal(old.box.commandQueue.length,1);assert.equal(old.box.commandQueue[0].command.type,exam?'exam':'apply');
  const next=make(true,{exam,busy:true});assert.equal(next.b.disabled,false);assert.equal(next.b.fn(),false);assert.equal(next.box.commandQueue.length,0);
  assert.match(next.box.notice.textContent,/正在同步岗位/);next.box.busy=false;await next.b.fn();assert.equal(next.box.requests.length,1);
  assert.equal(next.box.requests[0].type,exam?'exam':'apply');assert.equal(next.box.requests[0].firm,7);
 }
});
test('current identity/snapshot, scope, scene, hidden tab or selected city mismatch blocks old recruitment',()=>{
 const changes=[b=>{b.data={...b.data,me:{...b.data.me,cid:'new'}}},b=>{b.data.me.generation=3},b=>{b.visualReturnScope='b'.repeat(64)},b=>{b.sceneWakeEpoch++},b=>{b.trafficFocusEpoch++},b=>{b.document.hidden=true},b=>{b.dialog.open=false},b=>{b.sessionRejected=true},b=>{b.city=3},b=>{b.sector=9},b=>{b.tab=2},b=>{b.visualReturnPending=true}];
 for(const mutate of changes){const t=make(true);mutate(t.box);assert.equal(t.b.fn(),false);assert.equal(t.box.requests.length,0);assert.equal(t.box.commandQueue.length,0)}
});
test('old mine control no longer opens another role; current mine and nonformal compatibility remain',()=>{
 const mine=make(true,{mine:true});assert.equal(mine.b.label,'我的班次');assert.equal(mine.b.fn(),true);assert.equal(mine.box.views[0],3);assert.equal(mine.box.requests.length,0);
 const stale=make(true,{mine:true});stale.box.data={...stale.box.data,me:{...stale.box.data.me,cid:'new'}};assert.equal(stale.b.fn(),false);assert.equal(stale.box.views.length,0);
 const preview=make(true,{formal:false});preview.b.fn();assert.equal(preview.box.requests[0].firm,7);
});
test('exact R838 source and isolated narrow anchors; unrelated server dispatch remains untouched',()=>{
 assert.equal(candidate.after,'f382ddc772ab52f2997aafb9b8afa9629eb8797df5915393483b2adf2ace2a7b');
 assert.throws(()=>composeRecruitmentScope(host+'\n'));
 for(const a of ['async function sync(command){','commandQueue.push({command,resolve})','action(r,f.hiring?\'停止招聘\':\'开放招聘\',\'hiring\',{firm});','action(box,\'领薪 \'+j.pay,\'pay\',{},!work.done||work.elapsed<shiftMs)']){
  assert.ok(host.includes(a));assert.equal(candidate.output.split(a).length,host.split(a).length);
 }
});

