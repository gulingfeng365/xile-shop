import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const exact=(a,b)=>{
 const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return source.slice(i,j)
};
const select=exact('function selectFormalDestination(','function resolveMapAccess(');
const preview=exact('const sameAutoPlan=','const openTransit=');
const create=Function('assert',[
 "let oldWalking='石桥邮局',starts=[],oldAutoCancellations=0,checks=0,pending=true,autoTrip=null,refreshTripPlanning=null;",
 "const world={},x=7844099,y=8347480,car=null,cab=null,cycleRide=null,passage=null,silverRide=null,bridgeRide=null,coastRide=null,metro2Name='';",
 "const travel={close(){}},publicMode={checked:true},$=name=>({travel,autoPublicTrip:publicMode})[name];",
 "const blockIndoorFinderRoute=()=>false,canPlanAtFeet=()=>true,tell=()=>{},kilometres=n=>n/24000;",
 "const regionalBus={planningPending:()=>pending,planningServices(){}},campusFederalValidation={planningPending:()=>false,planningServices(){}};",
 "const silverRightSurvey={relevant:()=>false},apricotSix={relevant:()=>false},xuelinValidation={state:()=>null},civicValidation={compiled:()=>null,settled:()=>false};",
 "const regionalPlanningAccess=12000,document={querySelectorAll:()=>[{value:'公交'}]};",
 "const tripSummary={textContent:''},tripConfirm={},tripWalkInstead={};",
 "const tripApproval={open:false,showModal(){this.open=true},close(){this.open=false;this.onClose()},addEventListener(_,fn){this.onClose=fn}};",
 "const unboardedTripCaption=()=>'',society={visualReturnScope:()=> 'fixture',live:()=>true,boardingIssue:()=>false};",
 "const transportStops=new Map([['总统府站',{name:'总统府站',x:7890380,y:8343724}]]),transitPlatformPoint=p=>p;",
 "const plan={kind:'bus',from:'总统府站',to:'喜乐西站公交站',line:{route:'federal-avenue-bus:01',label:'联邦大道 1 路'}};",
 "const sampleAutomaticTrip=(destination,modes)=>{checks++;assert.equal(modes.has('公交'),true);return {from:{x,y},plan:pending?{kind:'unavailable'}:plan}};",
 "const startAutoWalk=(point,exact)=>{starts.push([point.name,exact]);oldWalking=point.name;return true};",
 "const guideWalkingDestination=name=>{starts.push([name,false]);oldWalking=name};",
 "const cancelAutoTrip=()=>{oldAutoCancellations++;autoTrip=null};",
 "const transitGuide={cancel(){oldWalking=null}};",
 preview,select,
 "return {select:()=>selectFormalDestination('喜乐西站',[7893290,8346600]), read:()=>({oldWalking,starts,oldAutoCancellations,checks,autoTrip,text:tripSummary.textContent,hidden:tripConfirm.hidden}),",
 "late:()=>refreshTripPlanning,cancel:()=>tripApproval.close(),approve:()=>tripConfirm.onclick(),ready:()=>{pending=false}, seedOldAuto:()=>{autoTrip={state:'wait'}}};"
].join('\n'));
test('cancel an unconfirmed public preview, then late verification cannot cancel or replace the existing walking guide',()=>{
 const c=create(assert);c.select();
 assert.equal(c.read().oldWalking,'石桥邮局');
 assert.equal(c.read().hidden,true);assert.match(c.read().text,/正在核对/);
 const late=c.late();c.cancel();c.ready();late();
 assert.equal(c.read().checks,1);assert.equal(c.read().oldWalking,'石桥邮局');
 assert.deepEqual(c.read().starts,[]);assert.equal(c.read().autoTrip,null);
});
test('verified preview alone never starts walking or boarding; actual confirmation replaces ordinary walk; prior bus gate unchanged',()=>{
 const c=create(assert);c.select();c.ready();c.late()();
 assert.match(c.read().text,/总统府站.*联邦大道 1 路.*喜乐西站公交站/);
 assert.equal(c.read().hidden,false);assert.equal(c.read().oldWalking,'石桥邮局');
 assert.deepEqual(c.read().starts,[]);assert.equal(c.read().autoTrip,null);
 c.approve();
 assert.deepEqual(c.read().starts,[['总统府站',true]]);
 assert.equal(c.read().oldWalking,'总统府站');
 assert.equal(c.read().autoTrip.state,'approach');
 const previousBus=create(assert);previousBus.seedOldAuto();previousBus.select();
 assert.equal(previousBus.read().oldAutoCancellations,1);
});
