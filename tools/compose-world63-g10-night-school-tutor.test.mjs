import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runInNewContext,SourceTextModule} from 'node:vm';
import {test} from 'node:test';
import {composeNightSchoolTutor,undoNightSchoolTutor} from './compose-world63-g10-night-school-tutor.mjs';
import fixture from './fixtures/r850-g10-night-school-owner.json' with {type:'json'};
const tiny='export function createWorld63VolunteerPending({current}){return current}\n const action=(root,label,type,args={},disabled=false)=>{return null};\nfunction display(box,args){action(box,\'来讲一堂课\',\'tutor\',args);}';
const sha=s=>createHash('sha256').update(s).digest('hex');
const out=composeNightSchoolTutor(tiny,sha(tiny)),script=out.changes[1].after+' return null;};';
const eligible=runInNewContext(out.changes[0].after.split('export function createWorld63VolunteerPending')[0].replace('export function','function')+';nightSchoolTutorEligible');
function setup(){
 const scope='c'.repeat(64),project={id:4,city:3,kind:'library',finished:false,volunteered:false,due:22};
 const snapshot={paused:false,trafficClock:{paused:false},worldVersion:8,visualReturnScope:scope,tick:10,me:{cid:'own',firm:0,energy:40,training:{}},firms:[{sector:5}],projects:[project]};
 let g={snapshot,project,scope,generation:7,city:3,tab:6,busy:false,wake:false,queued:false,official:true,readOnly:false,hidden:false,open:true,rejected:false};
 return {g,snapshot,project,scope};
}
function ownerUse({energy=40,school=true,training=0,prior=false,kind='library'}={}){
 // Execute the extracted unchanged R850 owner and progress functions, not a fake implementation.
 const owner=runInNewContext(fixture.owner+fixture.advance+';VA',{w3:()=>{},QA:()=>{throw Error('fixture cannot close project')},F:1});
 const project={id:4,city:3,kind,finished:false,volunteers:prior?{own:'volunteer'}:{},donors:{},progress:0,goal:6,messages:[]};
 const actor={firm:0,energy,training:{0:training}};
 const state={firms:[{sector:school?5:6}],projects:[project],districts:[{},{},{},{support:50}],tick:10,now:10};
 const call=()=>owner(state,'own',actor,{type:'tutor',project:4},{check:(x,m)=>{if(!x)throw Error(m||'denied')},log:()=>{}});
 return {call,project,actor,state};
}
function controls({result,delay=false}={}){
 const {g,snapshot,project,scope}=setup();const root={isConnected:true};let resolve,requests=[],states=[];
 const context={nightSchoolTutorEligible:eligible,world63OwnerPlay:true,world63ReadOnly:false,tab:6,data:snapshot,visualReturnScope:scope,city:3,roleGeneration:()=>7,sceneWakeEpoch:1,trafficFocusEpoch:1,document:{hidden:false},dialog:{open:true},sessionRejected:false,busy:false,commandQueue:[],visualReturnPending:false,pending:null,
  button:(root,label,click,disabled=false)=>{let b={label,click,disabled,setAttribute:()=>{}};states.push(b);return b;},
  el:()=>({textContent:'',setAttribute:()=>{}}),
  sync:async cmd=>{requests.push(cmd??'GET');if(!cmd)return;context.busy=true;context.pending={key:JSON.stringify(cmd)};
   if(delay)await new Promise(r=>resolve=r);
   context.busy=false;
   if(result!=='ambiguous'){context.pending=null;project.volunteered=true;return {me:snapshot.me};}
   return {error:'unknown'}
  }};
 const action=runInNewContext(script+';action',context);
 return {root,context,requests,states,resolve:()=>resolve?.(),action,snapshot,project};
}
test('unique anchor, exact inverse, wrong baseline rejected',()=>{
 assert.equal(undoNightSchoolTutor(out.source,out.changes,sha(tiny)),tiny);
 assert.throws(()=>composeNightSchoolTutor(tiny,'bad'));new SourceTextModule(out.source);
});
test('original eligibility and explicit unknown/foreign/expired project rejection',()=>{
 const {g}=setup();assert.equal(eligible(g),true);
 for(const key of ['hidden','rejected','busy','wake','queued','readOnly'])assert.equal(eligible({...g,[key]:true}),false,key);
 for(const patch of [{scope:'d'.repeat(64)},{city:4},{generation:0},{tab:5},{open:false},{project:{...g.project}},{project:null}])assert.equal(eligible({...g,...patch}),false);
 for(const [k,v] of [['volunteered',true],['finished',true],['due',10],['kind','festival']]){const old=g.project[k];g.project[k]=v;assert.equal(eligible(g),false,k);g.project[k]=old;}
 g.snapshot.me.energy=9;assert.equal(eligible(g),false);g.snapshot.me.energy=40;g.snapshot.firms[0].sector=6;
 assert.equal(eligible(g),false);g.snapshot.me.training[0]=1;assert.equal(eligible(g),true);
});
test('original owner executes valid teacher and qualified trainee once, denies replay/ineligible',()=>{
 for(const opt of [{},{school:false,training:1}]){const x=ownerUse(opt);assert.match(x.call(),/3\/6/);assert.equal(x.actor.energy,30);assert.equal(x.project.progress,3);assert.equal(x.project.volunteers.own,'tutor');assert.throws(x.call);assert.equal(x.actor.energy,30);assert.equal(x.project.progress,3);}
 for(const opt of [{energy:9},{school:false},{prior:true},{kind:'festival'}]){const x=ownerUse(opt);assert.throws(x.call);assert.equal(x.project.progress,0);}
});
test('actual composed UI never queues or submits a stale role/city/project',async()=>{
 for(const change of [c=>c.busy=true,c=>c.commandQueue.push({}),c=>c.city=4,c=>c.document.hidden=true,c=>c.sceneWakeEpoch++,c=>c.visualReturnScope='d'.repeat(64),c=>c.data={...c.data,me:{...c.data.me,cid:'other'}}]){
  const x=controls(),b=x.action(x.root,'报名','tutor',{project:4});change(x.context);await b.click();assert.equal(x.requests.length,0);
 }
});
test('actual composed UI concurrent click one submission, refresh shows participation not duplicate',async()=>{
 const x=controls({delay:true}),b=x.action(x.root,'报名','tutor',{project:4});const p=b.click();await b.click();assert.equal(x.requests.length,1);x.resolve();await p;
 const next=x.action(x.root,'报名','tutor',{project:4});assert.equal(next.disabled,true);await next.click();assert.equal(x.requests.length,1);
});
test('actual composed UI ambiguous result only retries explicit same owner payload; foreign scope denied',async()=>{
 const x=controls({result:'ambiguous'}),b=x.action(x.root,'报名','tutor',{project:4});await b.click();assert.equal(x.requests.length,1);
 // Refresh uses GET and cannot enqueue the ambiguous POST.
 const refresh=x.states.find(b=>b.label==='刷新活动');await refresh.click();assert.equal(x.requests[1],'GET');await b.click();assert.equal(x.requests.length,3);
 assert.equal(JSON.stringify(x.requests[0]),JSON.stringify(x.requests[2]));
 x.context.visualReturnScope='d'.repeat(64);x.snapshot.visualReturnScope=x.context.visualReturnScope;
 const other=x.action(x.root,'报名','tutor',{project:4});await other.click();assert.equal(x.requests.length,3);
});
