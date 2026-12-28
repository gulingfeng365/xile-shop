import test from 'node:test';
import assert from 'node:assert/strict';
import {municipalPanel,municipalCaseTimeline} from './city2d-municipal-panel.js';
import {patchMunicipalTimelineCaches} from '../tools/world63-municipal-timeline-packed.mjs';
const scope='a'.repeat(64),city=1,now=3600000;
const snapshot={visualReturnScope:scope,readOnly:true,preview:false,worldVersion:7,now,paused:false};
const base={id:5,city,kind:'identity-copy',revision:0,status:'submitted',submittedAt:now-185000};
test('current processed game clock gives bounded wait, not fixed time or worker time',()=>{
 assert.match(municipalCaseTimeline(base,snapshot,scope),/3 分钟.*不是预计办结时间/);
 assert.match(municipalCaseTimeline({...base,submittedAt:now},snapshot,scope),/0 游戏分钟/);
 assert.match(municipalCaseTimeline({...base,submittedAt:now-1},snapshot,scope),/不足 1 游戏分钟/);
 const resolved={...base,status:'accepted-for-review',revision:1,submittedAt:0,resolvedAt:now-180000};
 assert.match(municipalCaseTimeline(resolved,snapshot,scope),/57 分钟.*不等于经办员工时/);
 assert.equal(municipalCaseTimeline({...resolved,status:'withdrawn'},snapshot,scope),municipalCaseTimeline(resolved,snapshot,scope));
 assert.equal(municipalCaseTimeline({...resolved,status:'returned-incomplete'},snapshot,scope),municipalCaseTimeline(resolved,snapshot,scope));
});
test('missing formal scope or invalid future/stale receipt does not invent time',()=>{
 for(const bad of [{visualReturnScope:'b'.repeat(64)},{readOnly:false},{preview:true},{synthetic:true},{simulationOnly:true},{formal:false},{worldVersion:0},{now:undefined}]){
  assert.equal(municipalCaseTimeline(base,{...snapshot,...bad},scope),null);
 }
 for(const bad of [{submittedAt:now+1},{submittedAt:undefined},{resolvedAt:now},{id:0},{revision:-1},{status:'accepted-for-review'},{status:'withdrawn',resolvedAt:base.submittedAt-1},{status:'withdrawn',resolvedAt:now+1}]){
  assert.equal(municipalCaseTimeline({...base,...bad},snapshot,scope),null);
 }
});
const el=(root,tag,text='')=>{const n={tag,text,children:[],dataset:{}};root.children.push(n);return n};
function fixture(m,data=snapshot){const root={children:[]},calls=[];let valid=true;const args={data:{...data,municipal:m,firms:[]},city,scope,card:(a,b)=>{const c=el(root,'article',a);el(c,'p',b);return c},el,button:(r,t,fn,disabled)=>{const b=el(r,'button',t);b.onclick=disabled?null:fn;return b},sync:q=>calls.push(q),visit:(...x)=>calls.push(x),current:()=>valid};args.data.firms[12]={city,sector:0,open:true};const walk=n=>[n,...n.children.flatMap(walk)],all=()=>walk(root);return {root,args,calls,all,stop:()=>valid=false}}
test('resident sees same private returned rows and elapsed record, no added permissions',()=>{
 const f=fixture({available:true,ownCases:[base,{...base,id:6,status:'returned-incomplete',resolvedAt:now-120000,revision:1}],mayReview:null,queue:[{...base,id:99}]});
 municipalPanel(f.args);const rendered=JSON.stringify(f.root);assert.match(rendered,/已等待 3 分钟/);assert.match(rendered,/实际记录间隔：1 分钟/);
 assert.doesNotMatch(rendered,/#99|当前可见待办顺序/);
 const btn=f.all().find(x=>x.text==='撤回申请');btn.onclick();assert.deepEqual(f.calls,[{type:'works',op:'municipal-withdraw',city,scope,caseId:5,revision:0}]);
 f.stop();btn.onclick();assert.equal(f.calls.length,1);
});
test('reviewer sees visible sorted queue without claiming FIFO and existing command unchanged',()=>{
 const f=fixture({available:true,ownCases:[],mayReview:city,queue:[base,{...base,id:8},{...base,city:2,id:99}]});
 municipalPanel(f.args);let rendered=JSON.stringify(f.root);assert.match(rendered,/当前可见待办顺序 1 \/ 2/);assert.match(rendered,/当前可见待办顺序 2 \/ 2/);assert.doesNotMatch(rendered,/#99/);
 const btn=f.all().find(x=>x.text==='核验当前材料并生成回执');btn.onclick();assert.deepEqual(f.calls,[{type:'works',op:'municipal-review',city,scope,caseId:5,revision:0}]);
 for(const rows of [[base,{...base,id:4}],[base,{...base,id:5}]]){
  const invalid=fixture({available:true,ownCases:[],mayReview:city,queue:rows});municipalPanel(invalid.args);assert.doesNotMatch(JSON.stringify(invalid.root),/当前可见待办顺序/);
 }
 const noncurrent=fixture({available:true,ownCases:[],mayReview:city,queue:[base]}, {...snapshot,preview:true});
 municipalPanel(noncurrent.args);assert.doesNotMatch(JSON.stringify(noncurrent.root),/当前可见待办顺序|已等待 3 分钟/);
 assert.match(JSON.stringify(noncurrent.root),/历时暂不可核实/);
});
test('exact three cache changes preserve all other shared controls',()=>{
 const oldSociety="import {municipalPanel} from './city2d-municipal-panel.js?v=municipal649v2';\nbakery education other";
 const oldCity="import {connect} from './city2d-society.js?v=latest-release-807';\nmap other";
 const oldShell='<script src="/world63-assets/city2d.js?v=live-807"></script>';
 const p=patchMunicipalTimelineCaches(oldSociety,oldCity,oldShell);
 assert.match(p.society,/bakery education other/);assert.match(p.city,/map other/);
 for(const [i,k]of ['society','city','shell'].entries())assert.equal(p[k].replace(p.changes[i].next,p.changes[i].old),[oldSociety,oldCity,oldShell][i]);
});
