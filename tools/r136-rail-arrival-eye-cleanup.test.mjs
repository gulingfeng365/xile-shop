import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections} from '../site/city2d-hubs.js';
import {transitCabinLocation,railMotionProtocol} from '../site/city2d-rail-resume.js';
import {isG102CabinLeg} from '../site/city2d-g102-cabin.js';
import {metro2Name,metro2Stops} from '../site/city2d-corridors.js';

const src=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),city=src('city2d.js'),transit=src('city2d-transit.js');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const hatch=part(city,'function boardPassenger(leg','// A station name or');
const clean=part(city,'let eyeTicket=0;','eyeToggle.onclick=async');
const next=part(transit,'  async function next(){','  let interfere;');
const fix="  if(passage===leave&&['高铁','普通铁路'].includes(line.mode))closePerspective();";
assert.ok(hatch.includes(fix));
assert.match(city,/ticket!==eyeTicket/);
function create(variant){
 return new Function('d','transitCabinLocation','isG102CabinLeg',`
 const {leg,railTrip}=d,line=leg.line,world63OwnerPlay=true,car=false;
 const canvas={dataset:{},focus(){}},eye={hidden:true},eyeToggle={setAttribute(){}};
 const classes=new Set(),worldViewport={classList:{add:k=>classes.add(k),remove:(...a)=>a.forEach(k=>classes.delete(k)),toggle:(k,v)=>v?classes.add(k):classes.delete(k)}};
 const locNames={},guideLines={},stop=()=>{},clearInput=()=>{},destinations=()=>{},refresh=()=>{},pad=()=>{},tell=()=>{},resize=()=>{};
 let x=0,y=0,locationId='street',floor,room,passage,path,nav,lastPaint,lastTrainFrame,perspective=null;
 `+clean+variant+`
 const leave=boardPassenger(leg),hud={hidden:false},panel={},dialog={append(){},close(){}};
 const railHud={hide(){hud.hidden=true}},track=value=>d.camera=value,game=canvas;
 const metroRide=null,journey=Promise.resolve({me:{railJourney:railTrip}}),boarded=true;
 let trip=[leg],finishing=false,releaseKeys,turnRail,drag,from,alight=false;
 const stops=new Map([[leg.to,{name:leg.to}]]),progress={};
 const railRecord=()=>d.current,railLife=a=>{d.calls.push(a);return Promise.resolve({me:d.current})};
 const setTimeout=f=>{d.retry=f},arrive=(dest,mode)=>{d.arrived={dest,mode,point:[x,y]};locationId='station-fixture'};
 `+next+`
 return {leave,next,progress,inject(){
   perspective={dispose(){d.disposed++}};eye.hidden=false;classes.add('eye-level')
 },issue:()=>++eyeTicket,live:token=>token===eyeTicket,read:()=>({eyeHidden:eye.hidden,fullscreen:d.fullscreen,locationId,passage,classes:[...classes],label:eyeToggle.textContent})};
 `);
}
test('A/B verified original K102 exit only: stale first-person removed, wrong receipt and separate fullscreen untouched',async()=>{
 const line=connections.find(l=>l.name==='K102');
 for(const [from,to] of [line.path,line.path.slice().reverse()]){
  const leg={line,from,to},railTrip={id:'fixture-k102',line:line.name,from,to,generation:2,motionProtocol:railMotionProtocol};
  const own={id:railTrip.id,line:line.name,to,generation:2};
  const data=()=>({leg,railTrip,fullscreen:true,camera:'original rail',disposed:0,arrived:null,calls:[],
   current:{railHistory:[{...own,id:'stale-journey'}]}});
  const a=data(),old=create(hatch.replace(fix,''))(a,transitCabinLocation,isG102CabinLeg);
  old.inject();const oldTicket=old.issue();a.current={railHistory:[own]};await old.next();
  assert.equal(a.camera,null,'old track clears yet first-person remains');
  assert.equal(old.read().eyeHidden,false);assert.equal(old.live(oldTicket),true);
  const d=data(),app=create(hatch)(d,transitCabinLocation,isG102CabinLeg);
  app.inject();const pending=app.issue(),orig=app.read().passage;
  await app.next();
  assert.equal(app.read().passage,orig);assert.equal(app.read().eyeHidden,false);
  assert.equal(d.arrived,null);assert.match(app.progress.title,/等待到站确认/);assert.equal(app.live(pending),true);
  d.retry();d.current={railHistory:[own]};await app.next();
  assert.equal(d.camera,null);assert.equal(d.disposed,1);assert.equal(app.read().eyeHidden,true);
  assert.ok(!app.read().classes.includes('eye-level'));assert.equal(app.live(pending),false);
  assert.equal(app.read().label,'第一人称');assert.equal(app.read().fullscreen,true);
  assert.deepEqual(d.arrived,{dest:{name:to},mode:'普通铁路',point:[420,402]});
  assert.deepEqual(d.calls,[{op:'arrive',line:'K102',journey:railTrip.id}]);
 }
 const leg={line:{mode:'地铁',name:metro2Name},from:metro2Stops[0],to:metro2Stops[1]};
 const d={leg,disposed:0},noRail=create(hatch)(d,transitCabinLocation,isG102CabinLeg);
 noRail.inject();const token=noRail.issue();noRail.leave();
 assert.equal(noRail.live(token),true);assert.equal(d.disposed,0,'non-rail behavior unchanged');
});
