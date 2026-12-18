import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections,railAxes} from '../site/city2d-hubs.js';
import {trainPosition} from '../site/city2d-alignment.js';
import {consist} from '../site/city2d-terminal.js';
import {transitCabinLocation,railMotionProtocol,railwayElapsed,railCameraControls} from '../site/city2d-rail-resume.js';
import {isG102CabinLeg} from '../site/city2d-g102-cabin.js';

const src=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),city=src('city2d.js'),transit=src('city2d-transit.js');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const cabin=part(city,'function boardPassenger(leg){','// A station name or');
const camera=part(transit,'  if(railRide){\n   const alignment=','  }else if(!flightHud&&transitSize[line.mode])');
const painter=part(transit,'  const paintRailPosition=()=>{','  reset(line.mode+');
const exit=part(transit,'  let alight=false;', '  async function next(){');
const next=part(transit,'  async function next(){', '  let interfere;');
const frame=part(transit,'   if(progress.value>=progress.max)', '  },line.model,controls)');
const build=new Function('d',`
 const {leg,railTrip,railAxes,trainPosition,consist,railCameraControls,railwayElapsed,transitCabinLocation,isG102CabinLeg}=d;
 const {line}=leg;const railRide=true,ordinary=line.mode==='普通铁路',world63OwnerPlay=true;
 const car=false,canvas={dataset:{},focus(){}},game=canvas,worldViewport={classList:{add(){},remove(){},toggle(){}},append(){}};
 const locNames={},guideLines={},stop=()=>{},clearInput=()=>{},closePerspective=()=>{},destinations=()=>{},refresh=()=>{},pad=()=>{},tell=()=>{},resize=()=>{};
 let x=0,y=0,locationId='street',floor,room,passage,trainRide,path,nav,lastPaint,lastTrainFrame;
 `+cabin+`
 const restore=boardPassenger(leg);let trip=[leg];const railHud={show(){},hide(){hud.hidden=true}},hud={hidden:false};
 const track=view=>trainRide=view;
 const panel={buttons:[],prepend(x){this.buttons=[x,...this.buttons.filter(v=>v!==x)]}},
 btn=(p,label,onclick)=>{const b={textContent:label,onclick,dataset:{},setAttribute(){}};p.buttons.push(b);return b};
 const dialog={append(){},close(){}},stops=new Map([[leg.to,{name:leg.to}]]),formalVehicles=true,flightHud=null;
 let route,railRatio=null,turnRail,bearing=0,drag,from;
 `+painter+camera+`};
 const notes=[],note=s=>notes.push(s),progress={max:line.seconds*1000};
 let finishing=false,boarded=true,journey=Promise.resolve({me:{railJourney:railTrip}}),releaseKeys;
 const metroRide=null,depart=()=>true,departureReady=depart,railRecord=()=>d.receipt;
 const railLife=a=>{d.calls.push(a);return Promise.resolve({me:d.receipt})};
 const leave=restore,arrive=(dest,mode)=>d.arrived={dest,mode},enforcePlatforms=true;
 const setTimeout=f=>d.retry=f;
 `+exit+next+`
 function paint(ms){
  progress.value=railwayElapsed(railTrip,ms);progress.position=progress.value/progress.max;
  `+frame+`
 }
 return {paint,panel,notes,progress,where:()=>({x,y,locationId,passage,trainRide}),end:next}
 `);

test('K102 actual exterior and cabin toggles keep the legal trip; only original arrival exits, no false cancel option',async()=>{
 const line=connections.find(r=>r.name==='K102'&&r.mode==='普通铁路');
 for(const [from,to] of [line.path,line.path.slice().reverse()]){
  const leg={line,from,to},railTrip={line:'K102',id:'qa-k102',generation:4,from,to,motionProtocol:railMotionProtocol,
   departMotion:5000,arriveMotion:5000+line.seconds*1000};
  const d={leg,railTrip,railAxes,trainPosition,consist,railwayElapsed,railCameraControls,transitCabinLocation,isG102CabinLeg,calls:[]};
  const app=build(d),view=app.panel.buttons.find(b=>b.textContent==='回车厢');
  assert.ok(view);
  assert.equal(app.panel.buttons.some(b=>/下一站下车|取消下车/.test(b.textContent)),false);
  assert.match(app.notes.join(' '),new RegExp('本程终点：'+to+'.*到站确认'));
  const at=railTrip.departMotion+line.seconds*100;
  app.paint(at);
  const original=app.where();
  view.onclick();assert.equal(view.textContent,'车外跟车');
  view.onclick();assert.equal(view.textContent,'回车厢');
  app.paint(at+250);
  const changed=app.where();
  assert.equal(changed.passage,original.passage);assert.equal(changed.locationId,original.locationId);
  assert.deepEqual([changed.x,changed.y],[original.x,original.y]);
  assert.notEqual(changed.trainRide.at,original.trainRide.at);assert.equal(d.calls.length,0);
  assert.equal(d.arrived,undefined);
  d.receipt={railHistory:[{id:'wrong-ride',generation:railTrip.generation,line:'K102',to}]};
  app.paint(railTrip.arriveMotion);
  await new Promise(r=>setImmediate(r));
  assert.equal(app.where().passage,original.passage);assert.equal(d.arrived,undefined);assert.match(app.progress.title,/等待到站/);
  d.retry();
  d.receipt={railHistory:[{id:railTrip.id,generation:railTrip.generation,line:'K102',to}]};
  await app.end();
  assert.deepEqual(d.arrived,{dest:{name:to},mode:'普通铁路'});
  assert.equal(app.where().passage,null);
  assert.deepEqual(d.calls,[{op:'arrive',line:'K102',journey:railTrip.id}]);
 }
});
