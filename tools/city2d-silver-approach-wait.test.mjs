import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {silverRightApproachWait,silverRightBusSurvey,compilePhysicalBus,silverRightBus} from '../site/city2d-physical-bus.js';
import {national,coreX,coreY} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
const scope='verified-owner-fixture',control={},[x,y]=streetStops.bus;
const world=()=>{
 const w=region(simulate(0));w.at(coreX,coreY).stops={...streetStops};expand(w,0,()=>{});return w
};
const ctx=(world,patch={})=>({world,scope,control,now:0,x,y,state:'validating',valid:true,...patch});
test('one click in the legacy sign survives real async route survey and starts at most one walk',{skip:!national},()=>{
 const city=world(),route=compilePhysicalBus(city,silverRightBus),p=route.stations[0];
 const curb={x:p.footX,y:p.footY,id:'silver-right:银杏路'};
 const queue=silverRightApproachWait(),survey=silverRightBusSurvey({timer:()=>0});
 assert.equal(queue.arm(ctx(city)),true);
 assert.equal(queue.arm(ctx(city)),false,'repeat cannot stack intended walks');
 assert.equal(survey.request(city),null);
 assert.equal(survey.pump(city,{maxSteps:2}),false);
 assert.equal(queue.tick(ctx(city,{now:1,state:survey.state(city)})),null);
 for(let i=0;i<50&&survey.state(city)==='validating';i++)survey.pump(city,{maxSteps:128});
 assert.equal(survey.state(city),'operating');
 assert.deepEqual(queue.tick(ctx(city,{now:800,state:survey.state(city),berth:curb})),{kind:'walk',control,berth:{x:curb.x,y:curb.y}});
 assert.equal(queue.tick(ctx(city,{now:801,state:survey.state(city),berth:curb})),null);
});
test('cancel, timed-out, obstructed or stale contexts never launch an eventual walk or issue a ride',()=>{
 const city={},curb={x:7843625,y:8346762,id:'silver-right:银杏路'};
 const queue=silverRightApproachWait({timeoutMs:120});
 assert.equal(queue.arm(ctx(city)),true);
 assert.equal(queue.cancel(),true);
 assert.equal(queue.tick(ctx(city,{state:'operating',berth:curb})),null);
 for(const patch of [{scope:'different owner'},{world:{}},{control:{}},{valid:false},{x:x+1}]){
  assert.equal(queue.arm(ctx(city)),true);
  assert.deepEqual(queue.tick(ctx(city,{state:'operating',berth:curb,...patch})),{kind:'invalid',control});
  assert.equal(queue.tick(ctx(city,{state:'operating',berth:curb})),null);
 }
 for(const patch of [{state:'unavailable'},{state:'operating'},{state:'operating',berth:{x,y,id:'old-sign'}}]){
  assert.equal(queue.arm(ctx(city)),true);
  assert.deepEqual(queue.tick(ctx(city,patch)),{kind:'unavailable',control});
 }
 assert.equal(queue.arm(ctx(city)),true);
 assert.deepEqual(queue.tick(ctx(city,{now:120,state:'operating',berth:curb})),{kind:'timeout',control});
 assert.equal(queue.tick(ctx(city,{now:130,state:'operating',berth:curb})),null);
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const settle=source.slice(source.indexOf('function updateSilverApproachWait()'),source.indexOf('function getApricotRoute()'));
 assert.match(settle,/return startAutoWalk\(\{\.\.\.outcome\.berth/);
 assert.doesNotMatch(settle,/enterSilverBus|silverService\.wait|fetch\(|\.compete\(/);
 assert.match(source,/cancel\(\);tell\('回到'/);
 assert.match(source,/updateSilverApproachWait\(\);\n  maybeValidateCivic/);
});

test('the inspected old-stop modal alone does not deadlock admission; other dialogs and real pause still block it',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const pause=source.split('\n').find(line=>line.startsWith('const paused=')).replace('const paused=','');
 const approach=source.slice(source.indexOf('function silverApproachContext('),source.indexOf('function silverApproachNotice('));
 const stopModal={open:true},control={isConnected:true},panels={contest:{hidden:true},incident:{hidden:true},
  rides:{contains:node=>node===control}};
 let live=true,clockPaused=false;
 const mock={world63OwnerPlay:true,world:{},x:7843370,y:8347130,mapEntryPainted:true,
  privateMotionView:null,custodyHoldsMovement:()=>false,document:{hidden:false},performance:{now:()=>0},growth:{open:false},modal:stopModal,worksDialog:{open:false},talk:{open:false},
  $:id=>panels[id]??{},near:()=> 'bus',indoor:()=>false,inDetention:()=>false,path:[],
  society:{sceneTime:()=>0,visualReturnScope:()=> 'fixture',live:()=>live,roadClockPaused:()=>clockPaused,tradeSnapshot:()=>({me:{}})},
  car:null,cab:null,cycleRide:null,passage:null,bridgeRide:null,silverRide:null,coastRide:null,busWait:null,autoTrip:null};
 const route=runInNewContext(pause,mock);
 assert.equal(route(),true,'Global movement still pauses while this dialog is open');
 assert.equal(route(false,{}),true,'Unrelated caller cannot bypass the dialog');
 assert.equal(route(false,stopModal),false,'Only this actual dialog can be ignored for local validation');
 const read=runInNewContext('const paused='+pause+'\n'+approach+'\nsilverApproachContext',mock);
 assert.equal(read(control).valid,true,'A restored authenticated player can request the walk once');
 panels.inventory={open:true};assert.equal(read(control).valid,false);panels.inventory.open=false;
 panels.transport={open:true};assert.equal(read(control).valid,false);panels.transport.open=false;
 panels.incident.hidden=false;assert.equal(read(control).valid,false);panels.incident.hidden=true;
 live=false;assert.equal(read(control).valid,false,'Paused/unavailable account is not admitted');live=true;
 clockPaused=true;assert.equal(read(control).valid,false,'Actual paused shared motion clock is not a walking authorization');
 clockPaused=null;assert.equal(read(control).valid,false,'Unconfirmed motion clock is not a walking authorization');
 clockPaused=false;assert.equal(read(control).valid,true);
});
