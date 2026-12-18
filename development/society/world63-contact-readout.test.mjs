import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const source=name=>readFileSync(new URL('../../site/'+name,import.meta.url),'utf8');
const map=source('city2d.js'),html=source('open-world.html'),traffic=source('city2d-traffic.js');
function block(src,a,b){
 assert.equal(src.split(a).length,2,a);
 const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
 assert.ok(j>i,b);return src.slice(i,j);
}
const meterCode=block(map,'    const speed=Math.round(kmh(throttle));','  }else if(nextMarchPoint){');
const contactCode=block(map,'function stopOnVehicleContact(body){','function manualLakeFooting(){');
const trafficCode=block(traffic,'const eps=1e-7;','// Nearby traffic keeps its lane and identity.');
function dashboard(set={}){
 const s={now:0,contactUntil:1050,staticContactUntil:0,throttle:0,tunnel:false,
  signal:null,mode:'自动',reverse:false,condition:82,...set};
 const values=[],data={},dash=[];
 const speedometer={get textContent(){return values.at(-1)??''},set textContent(v){values.push(v)}};
 const go=new Function('p',`const {s,speedometer:meterNode,data,dash}=p;
  const $=id=>id==='speedometer'?meterNode:{},
  performance={now:()=>s.now},x=0,y=0,heading=0,bodyYaw=0,throttle=s.throttle,reverse=s.reverse,
  contactUntil=s.contactUntil,staticContactUntil=s.staticContactUntil,drivingRegistered=true,world63OwnerPlay=true,
  kmh=v=>v,world={at:()=>({})},inTunnel=()=>s.tunnel,crossing=()=>s.signal===null?null:{x:20,y:0},
  instruction=()=>({lights:[s.signal,s.signal],mode:s.mode}),transportTime=()=>0,dutyOrders=[],
  society={tradeSnapshot:()=>({me:{caravan:{condition:s.condition}}})},
  drivingDashboard={speed:v=>dash.push(v)},canvas={dataset:data};
  `+meterCode);
 return {s,go:()=>go({s,speedometer,data,dash}),values,data,dash,text:()=>speedometer.textContent};
}
test('the existing driver readout does not rewrite the same contact feedback every physics substep',()=>{
 assert.match(html,/<output id="speedometer"><\/output>/);
 const q=dashboard();
 for(let n=0;n<120;n++){q.s.now=n*8;q.go();}
 assert.equal(q.text(),'D　0 km/h · 车况 82% · 车辆接触');
 assert.equal(q.values.length,1);
 assert.equal(q.dash.length,120,'separate driving overlay updated as before');
});
test('real changes to contact timing, road signal, tunnel and speed keep their original priority',()=>{
 const q=dashboard({signal:0,mode:'交警',staticContactUntil:1300});
 q.go();const a='D　0 km/h · 车况 82%';
 assert.equal(q.text(),a+' · 红灯 · 交警 · 车辆接触');
 q.s.signal=2;q.go();q.go();
 assert.equal(q.text(),a+' · 绿灯 · 交警 · 车辆接触');
 assert.equal(q.data.signal,'绿灯');
 q.s.now=1050;q.go();q.go();
 assert.equal(q.text(),a+' · 绿灯 · 交警 · 固定障碍');
 q.s.tunnel=true;q.s.now=1300;q.go();
 assert.equal(q.text(),'下穿 · '+a);
 assert.equal(q.data.signal,undefined);
 q.s.reverse=true;q.s.throttle=3;q.s.condition=null;q.go();
 assert.equal(q.text(),'下穿 · R　3 km/h');
 assert.equal(q.values.length,5);
});
const makeEpisodes=new Function(trafficCode.replace(/^export /gm,'')+'\nreturn createRoadContactEpisodes;')();
function episodes(){
 const timers={time:0},events=[],announcements=[];
 const wrap=new Function('edges',`const {timers,ledger,events,announcements}=edges;
  const performance={now:()=>timers.time},roadContactEpisodes=ledger;
  const canvas={dispatchEvent:e=>events.push(e)},tell=s=>announcements.push(s);
  function CustomEvent(type,value){this.type=type;this.detail=value.detail;}
  let throttle=23,yawRate=1,brakeUntil=0,contactUntil=0,trafficContact=null,contactSequence=0;
  `+contactCode+`return {touch:stopOnVehicleContact,get:()=>({throttle,yawRate,brakeUntil,contactUntil}),ledger};`);
 const trace=wrap({timers,ledger:makeEpisodes(),events,announcements});
 return {timers,events,announcements,trace};
}
const body=(x,route)=>({x,y:0,c:1,s:0,halfLength:10,halfWidth:5,kind:'car',level:'surface',...route&&{route}});
test('persistent keyed contact is one cue; distinct contact or verified separation re-arms it immediately',()=>{
 const q=episodes(),other=body(25,'car-a'),second=body(25,'car-b');
 q.trace.touch(other);
 assert.equal(q.events.length,1);
 for(const t of [10,30,1050,2200]){
  q.timers.time=t;
  q.trace.ledger.observe(body(8),[other]);q.trace.touch(other);
 }
 assert.equal(q.events.length,1);
 assert.equal(q.trace.get().throttle,0);
 assert.ok(q.trace.get().brakeUntil>q.timers.time);
 q.timers.time=2201;q.trace.touch(second);
 assert.equal(q.events.length,2,'not a global hush for a genuinely distinct contact');
 q.trace.ledger.observe(body(-100),[other,second]);
 q.timers.time=2202;q.trace.touch(other);
 assert.equal(q.events.length,3,'confirmed separation makes this a second episode');
 assert.equal(q.announcements.length,3);
});
test('an anonymous contact keeps the original presentation time-box; no identity is manufactured',()=>{
 const q=episodes(),unknown=body(23);
 q.trace.touch(unknown);
 q.timers.time=1049;q.trace.touch({...unknown});
 assert.equal(q.events.length,1);
 q.timers.time=1050;q.trace.touch({...unknown});
 assert.equal(q.events.length,2,'unknown geometry does not prove the contact stayed the same');
});
