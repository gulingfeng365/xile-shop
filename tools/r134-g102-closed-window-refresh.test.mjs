// Offline frontend replay. The site sources run, but no real HTTP, browser,
// wallet, storage or production role is used. Run: node --test tools/r134-g102-closed-window-refresh.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {setImmediate as settle} from 'node:timers/promises';

const input=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const pick=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const transit=input('city2d-transit.js'),city=input('city2d.js');
const auth=input('city2d-rail-resume.js');
const roomGate=pick(city,'function arrivedAtTransitPlatform','const journeyHud');
const board=pick(transit,'  const boardFromHere=()=>','  const groundBus=');
const resume=pick(transit,' open.resumeRail=me=>',' open.legacyRailChoice=');
const finish=pick(transit,'   if(journey){\n    await journey;','   if(!hud.hidden)');
const windowCode=pick(city,' if(hasWindow){\n  windowBack=button',' leave.view=inside=>');
const railAuth=pick(auth,"export const railMotionProtocol=","// Camera commands").replaceAll('export ','');
const run=new Function('leg','records','packet','out',railAuth+
 (function(){/*
 const {line}=leg,first=line,firstLeg=leg,origin={},destination={};
 const departureLegs=[leg],legList=[leg],enforcePlatforms=true;
 const boardableTransitLegs=items=>items,airportGroundBoarding=()=>true,departureReady=()=>true,clockReady=()=>true;
 let cycleRide,silverRide,car,cab,passage,bridgeRide;
 let trip=null,ordinaryPending=false,pendingFlight=false;
 const inDetention=()=>false,inMetro=()=>true,here=()=>packet.room,near=()=>packet.entrance;
 const station={name:leg.from},transitPlatformPoint=()=>({id:packet.stationRoom,checkpoint:'service',x:420,y:220});
 const atTransitStop=()=>arrivedAtTransitPlatform(station,'高铁');
 const atBoardingPoint=atTransitStop,atAirportGate=()=>false;
 const dialog={open:true},plan=()=>{},note=m=>out.notes.push(m),preferred=line;
 const connections=[line],verifiedRail=new WeakMap(),confirmedOrdinary=new WeakMap(),open={};
 let motion,frameRide;
 const railLife=async command=>{
   out.commands.push(command);
   return command.op==='board'?{me:records.open}:records.arrival;
 };
 const railRecord=()=>records.fresh;
 const clock=()=>motion;
 const ride=(options={})=>{
   const me=verifiedRail.get(trip[0]).me;
   frameRide=me.railJourney;
   out.rides.push({id:frameRide.id,cid:me.cid,generation:me.generation,resumed:!!options.resumed});
 };
 */}).toString().split('/*')[1].split('*/')[0]+roomGate+board+resume+
 (function(){/*
 return {
  board, getRide:()=>frameRide, setMotion:t=>{motion=t},
  reload:me=>{trip=null;frameRide=null;return open.resumeRail(me)},
  progress:()=>railwayElapsed(frameRide,motion),
  window(){
   const hasWindow=true, canvas={dataset:{cabin:'高铁',g102Window:'right',chainage:'100'},focus(){}};
   let windowSide=1,windowBack,lastTrainFrame=0,lastPaint='nonempty';
   const leave=()=>{},button=(_label,f)=>({hidden:false,click:f}),worldViewport={append(){}};
   const make=()=>{WINDOW_SOURCE;windowBack.click();return {side:leave.windowSide(),view:canvas.dataset,hidden:windowBack.hidden}};
   return make()
  },
  async finish(){
    const railTrip=frameRide, journey=Promise.resolve(), boarded=true,progress={title:''},setTimeout=()=>{};
    FINISH_SOURCE;
    return {canLeave:true,title:progress.title};
  }
 };
 */}).toString().split('/*')[1].split('*/')[0]
 .replace('WINDOW_SOURCE',windowCode).replace('FINISH_SOURCE',finish.replace('setTimeout(()=>{finishing=false},1000);return','setTimeout(()=>{},1000);return {canLeave:false,title:progress.title}')));

test('G102 01 -> close window and reload -> same ride -> reject another generation arrival',async()=>{
 const from='喜乐西站',to='松泽湖站',line={name:'G102',mode:'高铁',path:[from,to],seconds:37};
 const railJourney={id:'replay-g102',generation:4,line:line.name,from,to,departMotion:100000,arriveMotion:137000,
  motionProtocol:'world63-dual-phase-v1'};
 const me={cid:'test-only-role',generation:4,railJourney};
 const records={open:me,fresh:null,arrival:null},out={commands:[],notes:[],rides:[]};
 const packet={room:'metro-241469164',stationRoom:'metro-241469164',entrance:'ordinaryRail'};
 const view=run({line,from,to},records,packet,out);
 assert.equal(view.board(),false,'02 is not the G102 gate');
 assert.deepEqual(out.commands,[]);
 packet.entrance='service';
 assert.equal(view.board(),true,'01 with signed matching board reply');
 await settle();
 assert.equal(view.getRide(),railJourney);
 view.setMotion(116000);const beforeClose=view.progress();
 view.setMotion(117000);const atClose=view.progress();assert.equal(atClose-beforeClose,1000);
 const closed=view.window();
 assert.equal(closed.side,0);assert.equal(closed.view.cabin,'高铁');
 assert.equal(closed.view.g102Window,undefined);assert.equal(closed.view.chainage,undefined);assert.equal(closed.hidden,true);
 // Same-role persisted active journey is the sole reload input; the old view
 // was closed and is not restored. Rehydration doesn't replay the board write.
 view.setMotion(118000);
 assert.equal(view.reload(null),false);
 assert.equal(view.reload(me),true);
 assert.equal(view.progress(),18000);
 assert.equal(view.progress()-atClose,atClose-beforeClose,'refresh does not change the motion projection rate');
 assert.deepEqual(out.rides,[{id:railJourney.id,cid:me.cid,generation:4,resumed:false},
   {id:railJourney.id,cid:me.cid,generation:4,resumed:true}]);
 assert.deepEqual(out.commands,[{op:'board',line:'G102',from,to}]);
 view.setMotion(137000);assert.equal(view.progress(),37000);
 const otherGeneration={id:railJourney.id,generation:3,line:'G102',to};
 records.fresh={...me,railHistory:[otherGeneration]};
 records.arrival={me:records.fresh};
 assert.deepEqual(await view.finish(),{canLeave:false,title:'等待到站确认'});
 assert.equal(view.getRide(),railJourney);
 assert.deepEqual(out.commands.at(-1),{op:'arrive',line:'G102',journey:railJourney.id});
 const count=out.commands.length;
 records.fresh={...me,railHistory:[{...otherGeneration,generation:4}]};
 assert.equal((await view.finish()).canLeave,true);
 assert.equal(out.commands.length,count,'matching persisted arrival needs no additional write');
});
