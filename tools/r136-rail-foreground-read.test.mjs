import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections} from '../site/city2d-hubs.js';
import {railwayElapsed,railMotionProtocol} from '../site/city2d-rail-resume.js';
import {railForegroundView,railReadIdentity,railWakeSnapshot} from '../site/city2d-rail-foreground.js';
const src=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),society=src('city2d-society.js'),transit=src('city2d-transit.js');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const hooks=part(society," if(world63OwnerPlay){\n  document.addEventListener('visibilitychange',()=>{\n   ownerLease.suspend();"," function flushPending()");
const frame=part(transit,'   const elapsed=railTrip?railwayElapsed(railTrip,railMotion(railTrip))','  },line.model,controls)');
const setup=part(society,' const sceneClock=createWorldSceneClock()',' const trafficTime=');
const wire=new Function('e','railwayElapsed','railForegroundView','railReadIdentity','railWakeSnapshot',`
 const world63OwnerPlay=true,ownerLease={suspend(){},intended:()=>false},ownerEquipSeen=false;
 const createWorldSceneClock=()=>null,performance={now:()=>e.frameAt},sessionRejected=false;
 const document={hidden:false,addEventListener:(name,f)=>e.doc[name]=f},window={addEventListener:(name,f)=>e.win[name]=f};
 let data=e.data,ownerEquipmentLastRead=0;
 const refreshOwnerEquipment=force=>{e.gets.push({force,issued:railView.issuing()});return Promise.resolve()};
 `+setup+hooks+`
 observeRailIdentity(data,null);
 const railTrip=data.me.railJourney,progress={max:railTrip.arriveMotion-railTrip.departMotion,value:-1};
 const railMotion=ride=>railView.time(ride,e.frameAt,e.projected),phase=null,controls=null,route=null;
 let railRatio=null;const next=()=>{e.arrive.push(progress.value)},departureReady=()=>true;
 return {railView,progress,repaint:t=>{`+frame+`}}
 `);
test('returning ordinary K102 tab holds stale ETA, resumes exact fresh in-flight motion and waits for the real arrival receipt path',()=>{
 const line=connections.find(l=>l.name==='K102'&&l.mode==='普通铁路');
 const [from,to]=line.path;
 const ride={id:'isolated-original-ride',generation:3,line:line.name,from,to,motionProtocol:railMotionProtocol,
  departMotion:4000,arriveMotion:4000+line.seconds*1000};
 const e={data:{visualReturnScope:'a'.repeat(64),me:{generation:3,railJourney:ride},paused:false},
  doc:{},win:{},gets:[],arrive:[],frameAt:0,projected:ride.departMotion+1000};
 const c=wire(e,railwayElapsed,railForegroundView,railReadIdentity,railWakeSnapshot);
 c.repaint(e.projected);assert.equal(c.progress.value,1000);
 e.doc.visibilitychange();e.win.pageshow({persisted:true});assert.ok(e.gets.length>=1&&e.gets.every(row=>row.force));
 assert.ok(e.gets.every(row=>row.issued===e.gets[0].issued),'one pending authority for the two adjacent browser events');
 const issued=e.gets[0].issued;
 e.frameAt=3200;e.projected=ride.arriveMotion+100;
 c.repaint(e.projected);assert.equal(c.progress.value,1000);assert.deepEqual(e.arrive,[]);
 const packet={...e.data,trafficClock:{protocol:railMotionProtocol,motionMs:ride.departMotion+4200,worldMs:10000,revision:2,paused:false,rate:1.5}};
 assert.equal(c.railView.observe(null,packet,e.frameAt),false,'read issued before wake cannot clear the hold');
 assert.equal(c.railView.observe(issued,{...packet,visualReturnScope:'other-role'},e.frameAt),false);
 assert.equal(c.railView.observe(issued,{...packet,me:{...packet.me,railJourney:{...ride,id:'different'}}},e.frameAt),false);
 assert.equal(c.railView.observe(issued,packet,e.frameAt),true);
 assert.equal(c.railView.observe(issued,{...packet,trafficClock:{...packet.trafficClock,revision:1}},e.frameAt),false);
 c.repaint(e.projected);assert.equal(c.progress.value,4200);assert.deepEqual(e.arrive,[]);
 e.frameAt+=300;c.repaint(e.projected);assert.equal(c.progress.value,4500);assert.deepEqual(e.arrive,[]);
 e.doc.visibilitychange();c.repaint(e.projected);assert.equal(c.progress.value,4500);
 const confirmed={...packet,trafficClock:{...packet.trafficClock,motionMs:ride.arriveMotion},
  me:{generation:3,railHistory:[{id:ride.id,generation:3,line:line.name,from,to}]}};
 const second=e.gets.at(-1).issued;
 assert.equal(c.railView.observe(second,confirmed,e.frameAt),true);
 c.repaint(e.projected);assert.deepEqual(e.arrive,[line.seconds*1000],'existing arrival callback is only eligible on due exact lane');
 assert.deepEqual(e.data.me.railJourney,ride);
});
