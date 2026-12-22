import {saveBusQueue,takeBusQueue} from '../site/city2d-visual-return.js';
import {persistBoardedRide,readBoardedRide,restoreBoardedRide} from '../site/city2d-bus-ride-resume.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const scope='a'.repeat(64),pose={scene:'auto',at:500,x:5,y:6};
const leg={from:'甲',to:'乙',line:{name:'8 路',mode:'公交',route:'eight'}};
const trip={scope,legs:[leg],leg,index:0,state:'wait',destination:{x:2,y:3,name:'市政厅'}};
const wait={planned:leg,from:leg.from,to:leg.to,route:leg.line.route};
for(const run of [true,false,'true',1,undefined])test('wait and ride restore '+typeof run+' '+run,()=>{
 const st=new Map();const mem={setItem:st.set.bind(st),getItem:st.get.bind(st),removeItem:st.delete.bind(st)};
 saveBusQueue(()=>mem,scope,pose,trip,wait,run);
 const q=takeBusQueue(()=>mem,scope,pose);
 assert.equal(q.state,'verify-wait');assert.equal(q.runAfterWait===true,run===true);
 assert.equal(q.runToStop,undefined);
 persistBoardedRide(mem,scope,{...leg,key:'eight',runAfterRide:run,arrivalPhase:500},trip);
 assert.equal(readBoardedRide(mem,'b'.repeat(64)),null);
 const r=restoreBoardedRide(readBoardedRide(mem,scope),scope);
 assert.equal(r.runAfterRide,run===true);assert.equal(r.arrivalPhase,500);
});
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const fn=src.slice(src.indexOf('function scheduleQueueSurvey'),src.indexOf('function updateAutoTrip()'));
for(const reason of ['hidden','scope','changed','clock','ended','complete'])test('survey '+reason,()=>{
 const ride={key:'eight',scope},timers=[],scene={},log=[];
 const ctx={silverRide:ride,world:scene,document:{hidden:false},society:{sessionRejected:()=>false,visualReturnScope:()=>scope},
 apricotLocal:{pendingRoute:()=>true,pump:(s,o)=>{assert.equal(o.priority,'eight');log.push('pump');return true}},
 openTransit:{refreshPhysicalServices:()=>log.push('refresh')},refreshFinderBusLookup:null,x:0,y:0,setTimeout:cb=>timers.push(cb)};
 Function('ctx','ride','with(ctx){'+fn+';scheduleQueueSurvey(ride,true);scheduleQueueSurvey(ride,true)}')(ctx,ride);
 assert.equal(timers.length,1);
 if(reason==='hidden')ctx.document.hidden=true;
 if(reason==='scope')ride.scope='b'.repeat(64);
 if(reason==='changed')ride.key='other';
 if(reason==='clock')ride.waitingClock=true;
 if(reason==='ended')ctx.silverRide=null;
 timers.shift()();assert.deepEqual(log,reason==='complete'?['pump','refresh']:[]);assert.equal(ride.surveyScheduled,false)
});
