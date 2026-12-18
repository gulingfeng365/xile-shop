import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const source=process.env.XILE_TEST_REF?execFileSync('git',['show',process.env.XILE_TEST_REF+':site/city2d.js'],{encoding:'utf8'}):readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const paused=source.slice(source.indexOf('const paused='),source.indexOf('const locNames='));
const gate=source.slice(source.indexOf('function canEnterSilver('),source.indexOf('function enterSilverBus('));
const hud=source.slice(source.indexOf(' const bus=silverTraffic(leg.route),canBoard='),source.indexOf('\n}\nfunction matchingBusLine('));
const enter=source.slice(source.indexOf('function enterSilverBus('),source.indexOf('// Android can suspend'));
function fixture(open=[],expected={}){
 const names=new Set(open),wait={route:'silver-01',from:'A',to:'B',line:{label:'银杏公交'}};
 wait.planned={line:wait.line};
 const bus={route:wait.route,atStop:wait.from,nextStop:wait.to,vehicleId:'vehicle',cycle:1,...expected.bus};
 const shown={...bus,...expected.shown};
 const ctx={
  mapEntryPainted:true,document:{hidden:false},$:id=>({open:names.has(id),hidden:true}),growth:{open:false},worksDialog:null,modal:{open:false},talk:null,
  roadBodies:[],x:0,y:0,car:false,cab:false,cycleRide:false,passage:false,
  busWait:wait,silverRide:null,renderedBuses:new Map([[bus.route,shown]]),transportStops:new Map(),
  walkable:()=>true,indoor:()=>false,inDetention:()=>false,arrivedAtTransitPlatform:()=>true,
  visibleStreetBusBoarding:(v,r)=>!!r&&v.cycle===r.cycle&&v.vehicleId===r.vehicleId,
  society:{live:()=>true,boardingIssue:()=>'',tradeSnapshot:()=>null,trafficTime:()=>1,visualReturnScope:()=>'scope'},
  busSeatScope:()=>{throw Error('boarding path reached unexpectedly')},
  silverTraffic:()=>expected.missing?null:bus,matchingBusLine:()=>expected.unverified?null:wait.line,
  busCancel:{hidden:true},silverRightBus:{key:'off'},apricotBus:{key:'off'},civicFeeder:{key:'off'},
  world:{},apricotLocal:{nextArrival:()=>null},qingheBus:{nextArrival:()=>null},regionalBus:{nextArrival:()=>null},campusFederalValidation:{nextArrival:()=>null},xuelinValidation:{nextArrival:()=>null},leg:wait,autoTrip:{state:'wait',leg:wait.planned},message:null,getNotice:()=>ctx.message,busBoard:{hidden:false},label:t=>ctx.message=t,
  pocketModalOpen:lookup=>['inventory','streetPhoneDialog'].some(id=>lookup(id).open)
 }; 
 return runInNewContext(paused+gate+enter+'\n({hint:()=>{'+hud+'; return null},getMessage:getNotice,state:()=>[busWait,autoTrip.state,busBoard.hidden,busCancel.hidden],click:enterSilverBus})',ctx);
}
test('an exact stopped bus gives the pocket-overlay notice, but neither pocket can board',()=>{
 for(const id of ['inventory','streetPhoneDialog']){
  const t=fixture([id]);t.hint();
  assert.match(t.getMessage(),/继续在实际站点等候/);
  assert.equal(t.click(),false);
 }
});
test('non-pocket overlays and combinations cannot show a false prepared-to-board notice',()=>{
 for(const ids of [['photo'],['photo','inventory'],['streetPhoneDialog','transport']]){
  const t=fixture(ids);t.hint();assert.doesNotMatch(t.getMessage(),/继续在实际站点等候|停稳开门/);
  assert.equal(t.click(),false);
 }
});
test('a wrong route, direction, departed vehicle or stale cycle cannot produce the pocket notice',()=>{
 for(const changes of [{bus:{route:'wrong'}},{bus:{atStop:'B',nextStop:'A'}},{bus:{atStop:null}},{shown:{cycle:0}},{shown:{vehicleId:'stale'}}]){
  const t=fixture(['inventory'],changes);t.hint();
  assert.doesNotMatch(t.getMessage(),/继续在实际站点等候|停稳开门/);assert.equal(t.click(),false);
 }
});
test('when a painted bus remains but certification disappears, the bag does not announce boardability or cancel the wait',()=>{
 const t=fixture(['inventory'],{missing:true,unverified:true});
 t.hint();assert.match(t.getMessage(),/暂未重新核实，不会自动上车/);
 assert.equal(t.click(),false);
 const [wait,state,boardHidden,cancelHidden]=t.state();
 assert.equal(wait.route,'silver-01');assert.equal(state,'wait');assert.equal(boardHidden,true);assert.equal(cancelHidden,false);
});
