import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Run against the candidate. An optional second argument is an extracted R137 city2d.js for A/B evidence.
const current=readFileSync(process.argv[2]??new URL('../site/city2d.js',import.meta.url),'utf8');
export function run(source) {
 const section=(start,end)=>{
  const from=source.indexOf(start),to=source.indexOf(end,from+1);
  if(from<0||to<0)throw Error('Missing real source anchor: '+start);
  return source.slice(from,to)
 };
 const keys=section("addEventListener('keydown',e=>{\n  if(e.target===document.activeElement&&", "addEventListener('keyup',e=>{");
 const cancel=section("function cancelAutoTrip(){","function startAutoWalk");
 const tick=section("function updateSilverBus(confirmedPhase=null){","function matchingBusLine");
 const test = new Function("keys","cancel","tick", "return new Function('scenario', "+JSON.stringify(`
 const leg={from:'杏花北苑西南站',to:'杏花北苑',line:{label:'杏花北苑 6 路'}};
 const bus={route:'apricot-north-bus:06',atStop:leg.from,nextStop:leg.to};
 const autoTripKey=scenario!=='walk'&&scenario!=='manual';
 let autoTrip=autoTripKey?{state:scenario==='seated'?'ride':'wait',leg}:null;
 let busWait=['walk','seated'].includes(scenario)?null:{...leg,route:bus.route,planned:scenario==='independent'?{...leg}:leg};
 let silverRide=scenario==='seated'?{key:bus.route}:null, coastRide=null;
 const busHud={hidden:!busWait},busBoard={},busCancel={},busCaption={};
 const federalHere=()=>null,federalBoardPrompt={},renderedBuses=new Map();
 const society={trafficTime:()=>0,boardingIssue:()=>null};
 const arrivedAtTransitPlatform=()=>true,transportStops=new Map();
 const silverTraffic=()=>bus,canEnterSilver=q=>q===bus&&!!busWait;
 const pocketModalOpen=()=>false,world63OwnerPlay=true,silverRightBus={},apricotBus={},civicFeeder={};
 const apricotLocal={nextArrival:()=>null},qingheBus=apricotLocal,regionalBus=apricotLocal,
  campusFederalValidation=apricotLocal,xuelinValidation=apricotLocal,world={};
 const document={activeElement:null}, $=()=>({open:false}),canvas={dataset:{autoTrip:'wait'}};
 const pickingDestination=false,paused=()=>scenario==='modal',passage=null,perspective=null,
  canOrbit=()=>false,leverInput=()=>false,cab=null,car=null,indoor=()=>false;
 let keyHandler=null, cancelGuide=0,stops=0,attempts=0;
 const addEventListener=(_type,handler)=>keyHandler=handler;
 const transitGuide={cancel:()=>{cancelGuide++}},stop=()=>{stops++},tell=()=>{};
 // Detect an attempted auto-entry only. No seat/transaction is created by this fixture.
 const enterSilverBus=()=>{attempts++;return true};
 __SOURCE__
 keyHandler({code:'Escape',target:{tagName:'CANVAS'}});
 if(!silverRide)updateSilverBus(); // a later frame with the same bus visible at the curb
 return {attempts,stops,cancelGuide,wait:!!busWait,trip:autoTrip?.state??null,hud:busHud.hidden,seated:!!silverRide};
 `)+".replace('__SOURCE__',keys+cancel+tick))")(keys,cancel,tick);
 return Object.fromEntries(['wait','walk','manual','seated','modal','independent'].map(s=>[s,test(s)]));
}

const actual=run(current);
assert.deepEqual(actual.wait,{attempts:0,stops:1,cancelGuide:1,wait:false,trip:null,hud:true,seated:false});
assert.equal(actual.walk.stops,1);
assert.equal(actual.manual.wait,true);
assert.equal(actual.manual.attempts,0);
assert.equal(actual.seated.seated,true);
assert.equal(actual.seated.trip,'ride');
assert.equal(actual.modal.stops,0);
assert.equal(actual.modal.wait,true);
assert.equal(actual.independent.wait,true);
assert.equal(actual.independent.attempts,0);
if(process.argv[3]){
 const before=run(readFileSync(process.argv[3],'utf8'));
 assert.equal(before.wait.attempts,1);
 for(const key of ['walk','manual','seated','modal','independent'])assert.deepEqual(actual[key],before[key],key);
}
console.log('6 cases: active auto wait, plain walking, manual wait, already seated, modal, independent wait');
