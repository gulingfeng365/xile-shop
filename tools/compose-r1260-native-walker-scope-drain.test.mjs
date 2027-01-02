import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {composeNativeWalkerScopeDrain,composeR1260NativeWalkerScopeDrainEntry,plans} from './compose-r1260-native-walker-scope-drain.mjs';
const sourceA=process.env.R1260_CITY2D,sourceB=process.env.R1260_REBUILD_GAME;
const actual=!!(sourceA&&sourceB);
const guard=plans.game.edits.find(e=>e.after.includes('const localDrain=')).after;
const expression=guard.match(/const localDrain=(!!\([\s\S]*?\));/)[1];
const decide=new Function('visualReadDrift','driver','binding','snapshot','session','document','inside','driftView','driftPin','world','sameRevision','closeTo','context','return '+expression);
const base=()=>{
 const pin={revision:'r',manifestDigest:'x'},point=[12,15],scope='existing-authenticated-scope',view={pin,districtAt:()=> 'D'};
 return {visualReadDrift:{scope,point},driver:null,binding:{mode:'approved'},snapshot:{mode:'live-v1',suspended:true},
   session:{scope,scene:()=> 'street'},document:{hidden:false},inside:()=>false,driftView:view,driftPin:pin,world:{pin:()=>pin},
   sameRevision:(a,b)=>a.revision===b.revision&&a.manifestDigest===b.manifestDigest,
   closeTo:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=420,context:{point:()=>point}};
};
const run=x=>decide(...['visualReadDrift','driver','binding','snapshot','session','document','inside','driftView','driftPin','world','sameRevision','closeTo','context'].map(k=>x[k]));
test('local signed visual drain only: same live street and no new owner authority',()=>{
 assert.equal(run(base()),true);
 const b=base();b.snapshot.suspended=false;assert.equal(run(b),true,'same frame scope drift already prevents new admission');
 for(const c of [
  x=>x.visualReadDrift=null,x=>x.driver={},x=>x.binding.mode='candidate',x=>x.snapshot.mode='off',x=>x.snapshot.mode='historical-v1',
  x=>x.session.scope='other',x=>x.session.scope=null,x=>x.document.hidden=true,x=>x.inside=()=>true,x=>x.session.scene=()=> 'indoor',
  x=>x.driftView=null,x=>x.driftPin={revision:'other',manifestDigest:'x'},x=>x.world.pin=()=>null,
  x=>x.driftView.districtAt=()=>null,x=>x.context.point=()=>[1000,1000]
 ]){const x=base();c(x);assert.equal(run(x),false)}
 assert(guard.includes("const admission=localDrain?'drain'"));
 assert(guard.includes('if(visualReadDrift&&!localDrain){sampler?.suspend();return [];}'));
 const q=plans.game.edits.filter(e=>e.after.includes('drainOnly'));
 assert(q.some(e=>e.after.includes('if(!drainOnly&&!rosterJob')));
 assert(q.some(e=>e.after.includes('if(drainOnly&&rosterJob){rosterJob.controller.abort();rosterJob=null;}')));
 assert(plans.game.edits.some(e=>e.after.includes('person,driver,localDrain')));
});
test('actual original leaf composition and drift-only caller; no private crowd read changes',{skip:!actual},()=>{
 const a=readFileSync(sourceA,'utf8'),b=readFileSync(sourceB,'utf8');
 const aa=composeNativeWalkerScopeDrain(a,'city2d'),bb=composeNativeWalkerScopeDrain(b,'game');
 assert(aa.includes('society.visualReturnScope()===nativeFootScope&&nativeFootView.visualReturnScope!==nativeFootScope'));
 assert(aa.includes('streetDriver,streetVisualReadDrift'));
 assert(bb.includes("localDrain?'drain'"));
 for(const [s,k]of [[a+' ','city2d'],[b+' ','game'],[b,'city2d']])assert.throws(()=>composeNativeWalkerScopeDrain(s,k),/exact original/);
 // Existing private anonymous projection/roster request logic outside these
 // exact source intervals is not changed; no new API or runtime invoked.
 assert.equal(plans.city2d.edits.length,4);assert.equal(plans.game.edits.length,5);
});

const originalOwner=process.env.R1260_ENTRY;
test("actual complete entry with both cache-import edges and gzip slots",{skip:!originalOwner},()=>{const a=readFileSync(originalOwner,"utf8");assert.equal(typeof composeR1260NativeWalkerScopeDrainEntry(a),"string");assert.throws(()=>composeR1260NativeWalkerScopeDrainEntry(a+" "),/exact original entry/);});

test('actual early caller evaluates without referencing later draw data binding',()=>{
 const changed=plans.city2d.edits.find(e=>e.after.includes('const streetVisualReadDrift='));
 const snippet=changed.after.slice(0,changed.after.lastIndexOf('  const rate='));
 assert(!/\bdata\s*\??\./.test(snippet),'no late frame data TDZ');
 const names=['rebuilt','society','reviewedScopeStatus','reviewedScopeDenied','car','world63OwnerPlay','national','mapEntryPainted','document','indoor','cab','bridgeRide','cycleRide','roadTrip','trainRide','passage','streetTramRide','silverRide','coastRide','x','y'];
 const evaluate=new Function(...names,snippet+'\nreturn streetVisualReadDrift;');
 const current=()=>({scope:'accepted-life',me:{cid:'original-cid',generation:1,suspended:false},visualReturnScope:'lagging-read'});
 const mk=()=>({rebuilt:{managed:false,session:{scope:'accepted-life'}},society:{tradeSnapshot:()=>current(),visualReturnScope:()=> 'accepted-life',mapScopeReadState:()=> 'transient',sessionRejected:()=>false,live:()=>true},reviewedScopeStatus:()=> 'wait',reviewedScopeDenied:false,car:false,world63OwnerPlay:true,national:true,mapEntryPainted:true,document:{hidden:false},indoor:()=>false,cab:false,bridgeRide:false,cycleRide:false,roadTrip:false,trainRide:false,passage:false,streetTramRide:false,silverRide:false,coastRide:false,x:12,y:15});
 const run=x=>evaluate(...names.map(k=>x[k]));
 assert.deepEqual(run(mk()),{scope:'accepted-life',point:[12,15]});
 for(const edit of [x=>x.reviewedScopeDenied=true,x=>x.reviewedScopeStatus=()=> 'denied',x=>x.society.visualReturnScope=()=> 'other',x=>x.society.tradeSnapshot=()=>null,x=>x.society.tradeSnapshot=()=>({...current(),visualReturnScope:'accepted-life'}),x=>x.society.tradeSnapshot=()=>({...current(),me:{cid:'old',generation:0}}),x=>x.document.hidden=true,x=>x.car=true]){
  const f=mk();edit(f);assert.equal(run(f),null);
 }
});
