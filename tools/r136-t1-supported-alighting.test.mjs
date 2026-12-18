import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {railways,stations,corridor,shapeAvenue,railY} from '../site/city2d-corridors.js';
import {tramPlatformAnchor,xinglinTramArrivalUnavailable} from '../site/city2d-transit.js';

const src=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const part=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return src.slice(i,j)};
const chooser=part('  const departureLegs=','  if(enforcePlatforms&&departureLegs[0]?.line.mode===');
const rideGate=part('  if(!clockReady()||(enforcePlatforms&&xinglinTramArrivalUnavailable','  const disruption=');
const exit=part('  let alight=false;','  async function next(){');
const lift=new Function('d','xinglinTramArrivalUnavailable',`
 const {legs,formal}=d,leg=legs[0],line=leg.line,enforcePlatforms=formal;
 const presented={gated:legs},legList=legs,clockReady=()=>true,departureReady=()=>true,atBoardingPoint=()=>true;
 const flightHud=null,panel={},railRide=line.mode==='高铁',ordinary=line.mode==='普通铁路',
  through=false,resumed=false,pendingFlight=false,national=true,metroRide=null,metro2Name='喜乐 2 号线';
 const approvedFlights=new WeakSet(),confirmedOrdinary=new WeakMap(),railTrip=null,atAirportGate=()=>false;
 const notes=[],buttons=[];const note=s=>notes.push(s),btn=(p,textContent,onclick)=>{const b={textContent,onclick};buttons.push(b);return b};
 let trip=legs,boarding=leg.line;const dialog={open:false},plan=()=>{throw Error('unexpected navigation')};
 const xinglinTramArrivalHint='杏林书院东向右门未接通下车站台，不能在这里下车。';
 function menu(){`+chooser+`return true}
 function begin(){`+rideGate+`return true}
 function nextStop(){`+exit+`return ()=>alight}
 return {menu,begin,nextStop,notes,buttons}
 `);
test('real Xinglin Academy north platform admits westward alight, suppresses east arrival and intermediate alight only',()=>{
 const train=railways.find(r=>r.name==='杏林 T1'&&r.mode==='有轨电车');
 assert.deepEqual(train.path.slice(0,3),['杏林广场','杏林书院','梧桐园']);
 const station=stations.find(q=>q.name==='杏林书院'),tile={key:241552488,x:7899360,y:8348960,stops:{},lots:[]};
 shapeAvenue(tile,station.i,station.j,corridor(station.i,station.j));
 const north=tramPlatformAnchor(station,tile);
 assert.deepEqual(north,{id:'tram-241552488',x:7899922,y:8349061});
 assert.ok(north.y<tile.y+railY(-1));
 assert.deepEqual(Object.keys(tile.stops).filter(k=>k.startsWith('tram-')),[north.id]);
 const leg=(from,to,line=train)=>({line,from,to});
 const east=leg(train.path[0],station.name),west=leg(train.path[2],station.name),through=leg(station.name,train.path[2]);
 assert.equal(xinglinTramArrivalUnavailable(east),true);
 assert.equal(xinglinTramArrivalUnavailable(west),false);
 assert.equal(xinglinTramArrivalUnavailable(leg(train.path[0],station.name,{...train,name:'other'})),false);
 const qa=(legs,formal=true)=>lift({legs,formal},xinglinTramArrivalUnavailable);
 const denied=qa([east]);assert.equal(denied.menu(),undefined);assert.equal(denied.begin(),undefined);
 assert.match(denied.notes[0],/未接通下车站台/);assert.equal(denied.buttons.length,0);
 const wl=qa([west]);assert.equal(wl.menu(),true);assert.equal(wl.begin(),true);
 const alight=wl.nextStop();assert.equal(wl.buttons[0].textContent,'下一站下车');wl.buttons[0].onclick();assert.equal(alight(),true);
 const continuing=qa([east,through]);
 assert.equal(continuing.menu(),true);assert.equal(continuing.begin(),true);
 assert.equal(continuing.nextStop()(),false);assert.equal(continuing.buttons.length,0);
 assert.match(continuing.notes[0],/此班不能在下一站下车/);
 const trial=qa([east],false);assert.equal(trial.menu(),true);assert.equal(trial.begin(),true);
});
