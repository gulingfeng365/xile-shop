import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const s=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function section(start,end){
 const a=s.indexOf(start),b=s.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a);return s.slice(a,b);
}
const keydown=section("addEventListener('keydown',e=>{\n  if(e.target===document.activeElement","addEventListener('keyup',e=>{\n if(down.delete");
const restore=section('function resumePedestrianIntent(','let visualChanged=');
const footEligibility=s.match(/^const canPlanAtFeet=.*;$/m)?.[0];
assert.ok(footEligibility,'exact foot eligibility expected');
const fixture=Function('args',`
 let handler, pickingDestination=args.picking??false, checkedPedestrianResume=false, readiness='pending';
 let cleared=0,stopped=0,found=0,glass=0,tried=0,planned=0,cabKeys=0;
 const addEventListener=(name,fn)=>{if(name==='keydown')handler=fn};
 const document={activeElement:null,hidden:false},$=()=>({open:args.inventory??false});
 const perspective=null,canOrbit=()=>false,paused=()=>!!args.inventory,tell=()=>{},indoor=()=>false;
 const car=null,down=new Set(),cab=args.cab?{key:()=>{cabKeys++}}:null;
 const passage=args.window?{windowSide:()=>1,window:()=>{glass++}}:null;
 const mapEntryPainted=true,x=331,y=485,firstStreetFoot={x,y};
 const path=args.active?[[x+17,y]]:[],waypoint=args.active?{x,y}:null,autoTrip=null,busWait=null;
 const stableStreetView=()=>!args.window&&!args.cab;
 const trainRide=args.trainRide?{line:'G102',carriage:1}:null,roadTrip=args.roadTrip?{destination:'云埠',segment:4}:null;
 const manualLakeFooting=()=>false,silverRide=null,coastRide=null,cycleRide=null,bridgeRide=null,inDetention=()=>false;
 ${footEligibility}
 const society={tradeSnapshot:()=>({}),pedestrianIntentReadStatus:()=>readiness,
  pedestrianIntentIdentity:()=>({scope:'scope',cid:'role'}),live:()=>true,sessionRejected:()=>false};
 const pedestrianResume={take:()=>{tried++;return {name:'总统府',x:400,y:500}}};
 const transitGuide={cancel:()=>!!args.active};
 const stop=()=>{stopped++};
 const openDestinationFinder=()=>{found++};
 const clearPedestrianResume=()=>{cleared++};
 const guideWalkingDestination=()=>{planned++};
 const world={at:()=>true},walkable=()=>true;
 ${keydown}
 ${restore}
 if(args.press!==false)handler({code:'Escape',target:{tagName:'BODY'},preventDefault(){}});
 const snapshot=()=>({cleared,stopped,found,glass,tried,planned,cabKeys,checkedPedestrianResume});
 return {first:snapshot(),read:()=>{readiness='verified';resumePedestrianIntent(false);return snapshot()}, ride:()=>({trainRide,roadTrip})};
`);
test('street Escape cancels an unstarted pending intent before authenticated read completes',()=>{
 const f=fixture({});
 assert.deepEqual([f.first.cleared,f.first.stopped,f.first.checkedPedestrianResume,f.read().tried],
  [1,1,true,0]);
});
test('pending intent still restores if the player did not cancel',()=>{
 const f=fixture({press:false});
 assert.equal(f.first.cleared,0);
 assert.equal(f.read().planned,1);
});
test('Escape in another interface does not cancel the pending walking intent',()=>{
 for(const args of [{inventory:true},{picking:true},{window:true},{cab:true}]){
  const f=fixture(args);
  assert.equal(f.first.cleared,0,JSON.stringify(args));
  assert.equal(f.first.checkedPedestrianResume,false);
  assert.equal(f.first.found,args.picking?1:0);
  assert.equal(f.first.glass,args.window?1:0);
  assert.equal(f.first.cabKeys,args.cab?1:0);
 }
});
test('existing active journey cancellation uses the existing path, not the reload special case',()=>{
 const f=fixture({active:true});
 assert.equal(f.first.cleared,0);
 assert.equal(f.first.stopped,1);
});

test('high-speed exterior and intercity road retain their ride and leave cold intent alone on Escape',()=>{
 for(const args of [{trainRide:true},{roadTrip:true}]){
  const f=fixture(args);
  assert.deepEqual([f.first.cleared,f.first.checkedPedestrianResume,f.first.stopped],[0,false,1]);
  assert.deepEqual(f.ride(),args.trainRide?{trainRide:{line:'G102',carriage:1},roadTrip:null}:
   {trainRide:null,roadTrip:{destination:'云埠',segment:4}});
  assert.equal(f.read().tried,0);
 }
});
