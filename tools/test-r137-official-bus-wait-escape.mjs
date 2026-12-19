import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Both arguments are immutable Worker assets, decoded from the original and candidate package.
// The repository mirror's city2d.js is not the exact production byte sequence.
if(process.argv.length!==4)throw Error('Usage: node tools/test-r137-official-bus-wait-escape.mjs ORIGINAL_MAP CANDIDATE_MAP');
export function verifyBusWaitEscape(baseline,candidate,assert) {
 const keyStart="addEventListener('keydown',e=>{\n  if(e.target===document.activeElement&&";
 const keyEnd="addEventListener('keyup',e=>{";
 const old="    const cancelled=transitGuide?.cancel();";
 const next="    const cancelled=autoTrip?.state==='wait'&&busWait&&busWait.planned===autoTrip.leg\n     ?cancelAutoTrip():transitGuide?.cancel();";
 assert.equal(baseline.split(old).length,2);
 assert.equal(candidate,baseline.replace(old,next),'Single hunk, existing Escape ownership/persistence unchanged');
 function replay(s,scenario){
  const get=(a,b)=>{
   const i=s.indexOf(a),end=s.indexOf(b,i+1);
   assert.ok(i>=0&&end>i,'Source anchor '+a);
   return s.slice(i,end);
  };
  const keys=get(keyStart,keyEnd),cancel=get("function cancelAutoTrip(){","function startAutoWalk"),
   tick=get("function updateSilverBus(confirmedPhase=null){","function matchingBusLine");
  return new Function("scenario", `
   const leg={from:'杏花北苑西南站',to:'杏花北苑',line:{label:'杏花北苑 6 路'}};
   const bus={route:'apricot-north-bus:06',atStop:leg.from,nextStop:leg.to};
   const automated=['auto','seated','modal','independent'].includes(scenario);
   let autoTrip=automated?{state:scenario==='seated'?'ride':'wait',leg}:null;
   let busWait=['auto','manual','modal','independent'].includes(scenario)?{...leg,route:bus.route,planned:scenario==='independent'?{...leg}:leg}:null;
   let silverRide=scenario==='seated'?{key:bus.route}:null,coastRide=null;
   const walking=['walk','walk-warning'].includes(scenario);
   const busHud={hidden:!busWait},busBoard={},busCancel={},busCaption={};
   const federalHere=()=>null,federalBoardPrompt={},transportStops=new Map(),world={};
   const society={trafficTime:()=>0,boardingIssue:()=>null,tradeSnapshot:()=>({})};
   const arrivedAtTransitPlatform=()=>true,silverTraffic=()=>bus,canEnterSilver=q=>q===bus&&!!busWait;
   const tripApproval={open:scenario==='modal',matches:()=>true,contains:()=>true};
   const pocketModalOpen=()=>false,world63OwnerPlay=true,silverRightBus={},apricotBus={},civicFeeder={};
   const apricotLocal={nextArrival:()=>null},qingheBus=apricotLocal,regionalBus=apricotLocal,
    campusFederalValidation=apricotLocal,xuelinValidation=apricotLocal;
   const notice='总统府·步行导航中',status={textContent:scenario==='walk-warning'?'车况警告':notice};
   const document={activeElement:null}, $=id=>id==='status'?status:{open:false}, canvas={dataset:{autoTrip:'wait'}};
   const pickingDestination=false,paused=()=>scenario==='modal',passage=null,perspective=null,
    canOrbit=()=>false,leverInput=()=>false,cab=null,car=null,indoor=()=>false;
   const path=walking?[{}]:[],waypoint=walking?{transit:true,mode:'步行'}:null;
   const canPlanAtFeet=()=>!silverRide,journeyHud={hidden:!walking},journeyStatus={textContent:notice};
   let checkedPedestrianResume=false,cleared=0,attempts=0,stopCount=0,guideCancel=0;
   const pedestrianResume=scenario.startsWith('intent'),firstStreetFoot=true,
    stableStreetView=()=>scenario!=='intent-unstable',clearPedestrianResume=()=>{cleared++};
   const transitGuide={cancel:()=>{guideCancel++;return walking}},
    stop=()=>{stopCount++},tell=message=>{status.textContent=message};
   let keyboard=null;
   const addEventListener=(_type,fn)=>{keyboard=fn};
   const enterSilverBus=()=>{attempts++;return true};
   `+keys+cancel+tick+`
   keyboard({code:'Escape',target:{tagName:'CANVAS'}});
   if(!silverRide)updateSilverBus();
   return {attempts,stopCount,guideCancel,cleared,checkedPedestrianResume,notice:status.textContent,
    wait:!!busWait,trip:autoTrip?.state??null,hidden:busHud.hidden,seated:!!silverRide};
  `)(scenario);
 }
 const outcomes={};
 for(const name of ['auto','walk','walk-warning','intent','intent-unstable','manual','seated','modal','independent']){
  const A=replay(baseline,name),B=replay(candidate,name);
  if(name!=='auto')assert.deepEqual(B,A,name);
  outcomes[name]=B;
 }
 assert.equal(replay(baseline,'auto').attempts,1);
 assert.deepEqual(outcomes.auto,{attempts:0,stopCount:1,guideCancel:1,cleared:0,checkedPedestrianResume:false,notice:'已取消自动出行，可继续手动操作。',wait:false,trip:null,hidden:true,seated:false});
 assert.equal(outcomes.walk.notice,'已停止步行导航。');
 assert.equal(outcomes['walk-warning'].notice,'车况警告');
 assert.equal(outcomes.intent.cleared,1);
 assert.equal(outcomes.intent.checkedPedestrianResume,true);
 assert.equal(outcomes['intent-unstable'].cleared,0);
 assert.equal(outcomes.manual.wait,true);
 assert.equal(outcomes.seated.seated,true);
 assert.equal(outcomes.modal.stopCount,0);
 assert.equal(outcomes.independent.wait,true);
 return outcomes;
}

verifyBusWaitEscape(readFileSync(process.argv[2],'utf8'),readFileSync(process.argv[3],'utf8'),assert);
console.log('9 cases (original/candidate): automatic waiting, plain walk, existing warning, stable/unstable intent, manual wait, seated, modal, unrelated wait');
