import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const at=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const source=at('city2d.js'),helper=at('city2d-destination-search.js');
const cut=(src,a,b)=>{
 const start=src.indexOf(a),end=src.indexOf(b,start+a.length);
 assert.ok(start>=0&&end>start,a);return src.slice(start,end);
};
const init=cut(source,"const tripApproval=document.createElement('dialog');",'// Verify a full static');
const offer=cut(source,'function offerAutomaticTrip(', 'const openTransit=');
const cancellation=cut(source,'function cancelAutoTrip()','function startAutoWalk(');
const caption=helper.match(/export function unboardedTripCaption[\s\S]*?\n\}/)?.[0].replace('export ','');
assert.ok(caption);
const shell=new Function('f',`
 let autoTrip=f.oldPlan??null,busWait=f.oldWait??null,refreshTripPlanning,pathStarts=0,cleanups=0,returned=null;
 const canvas={dataset:{}},busHud={hidden:false},transitGuide={cancel(){cleanups++}},x=10,y=20,msg=[];
 const dom=()=>({open:false,textContent:'',hidden:false,setAttribute(){},addEventListener(){},append(...children){this.children=children},
  showModal(){this.open=true},close(){this.open=false}});
 const document={body:{append(){}},createElement:dom},button=(textContent,onclick)=>({textContent,onclick});
 const world63OwnerPlay=false,world={},regionalBus={},campusFederalValidation={planningPending:()=>false},
  silverRightSurvey={relevant:()=>false},apricotSix={relevant:()=>false},xuelinValidation={state:()=>''},civicValidation={compiled:()=>null,settled:()=>true};
 const canPlanAtFeet=()=>!f.ride,regionalPlanningAccess=0,coastRide=null,silverRide=f.ride;
 const society={visualReturnScope:()=> 'own',live:()=>f.live!==false,boardingIssue:()=>f.issue};
 const sampleAutomaticTrip=()=>({plan:f.plan,from:{x,y}}),sameAutoPlan=()=>true;
 const transportStops=new Map([['本站',{}]]),transitPlatformPoint=()=>f.platform;
 const startAutoWalk=()=>{pathStarts++;return f.start!==false},tell=m=>msg.push(m),stop=()=>{},kilometres=n=>n/24000;
 const guideWalkingDestination=()=>{},openDestinationFinder=(_shortcut,recovery)=>{returned=recovery};
 const $=key=>key==='findMapDestination'?{value:'总 统'}:null;
 ${init}
 ${caption}
 ${cancellation}
 ${offer}
 offerAutomaticTrip('总统府',12,34,new Set(f.modes??['公交']));
 return {tripApproval,tripCancel,tripSummary,tripConfirm,tripWalkInstead,refresh:()=>refreshTripPlanning?.(),
  state:()=>({autoTrip,busWait,pathStarts,cleanups,returned,msg})};
`);
const good={kind:'bus',from:'本站',to:'终点站',line:{label:'线路'}};

test('unavailable bus plan offers an editable search with the original reason and clears only the unboarded plan',()=>{
 const f={plan:{kind:'unavailable'},oldPlan:{state:'wait'},oldWait:{route:'old'}},s=shell(f);
 const reason=s.tripSummary.textContent;
 assert.match(reason,/没找到能接到/);assert.equal(s.tripConfirm.hidden,true);
 assert.equal(s.tripWalkInstead.hidden,false);assert.equal(s.tripCancel.textContent,'返回找地点');
 s.tripCancel.onclick();
 assert.equal(s.tripApproval.open,false);
 const after=s.state();
 assert.deepEqual(after.returned,{query:'总 统',reason});
 assert.equal(after.autoTrip,null);assert.equal(after.busWait,null);assert.equal(after.pathStarts,0);
});

test('station loss, denied startup and suspended service show a stable reason without leaving a pending trip',()=>{
 for(const [f,message,starts] of [[{plan:good,platform:null},/无法核对上车站/,0],
  [{plan:good,platform:{x:16,y:17},start:false},/未能启动/,1],[{plan:good,issue:'世界未同步'},/世界未同步/,0]]){
  const s=shell(f);s.tripConfirm.onclick();s.refresh();s.tripConfirm.onclick();
  assert.equal(s.tripApproval.open,true);assert.match(s.tripSummary.textContent,message);
  assert.equal(s.tripCancel.textContent,'返回找地点');
  const state=s.state();assert.equal(state.autoTrip,null);assert.equal(state.pathStarts,starts);
  s.tripCancel.onclick();assert.match(s.state().returned.reason,message);
 }
});

test('an existing ride stays untouched and non-bus failures/healthy confirmations retain their old controls',()=>{
 const f={plan:{kind:'unavailable'},oldPlan:{state:'ride'},oldWait:{value:'keep'}},s=shell(f);
 f.ride={receipt:'keep-this'};s.tripCancel.onclick();
 assert.equal(s.tripApproval.open,true);assert.match(s.tripSummary.textContent,/未更改乘车状态/);
 assert.equal(s.state().cleanups,0);assert.equal(s.state().returned,null);
 assert.equal(s.state().autoTrip,f.oldPlan);assert.equal(s.state().busWait,f.oldWait);
 const nonBus=shell({plan:{kind:'unavailable'},modes:[]});
 assert.equal(nonBus.tripCancel.textContent,'取消');
 nonBus.tripCancel.onclick();assert.equal(nonBus.state().returned,null);
 const normal=shell({plan:good,platform:{x:22,y:24}});
 assert.equal(normal.tripCancel.textContent,'取消');normal.tripConfirm.onclick();
 assert.equal(normal.state().autoTrip.state,'approach');
 assert.equal(normal.state().pathStarts,1);
 assert.match(source,/resetDestinationSearch\?\.\(recovery\?\.query\);\s+if\(recovery\?\.reason\)\$\('tripIntro'\)\.textContent=recovery\.reason;/);
 assert.match(source,/return \(query=''\)=>\{catalogue=destinationEntries\(\);generated=new Map\(\);input\.value=query;update\(\)\}/);
});
