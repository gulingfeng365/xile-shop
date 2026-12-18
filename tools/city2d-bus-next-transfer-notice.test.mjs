import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {certifiedCityBusSpecs} from '../site/city2d-city-bus-certified.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('  if(alight){',source.indexOf('function updateSilverBus('));
const end=source.indexOf('  // Follow the same ordinary map actor',start);
const alight=Function('autoTrip','witness','walkable','first','tell','label',
 'let x=0,y=0; const alight=Boolean(witness),proof=witness,world63OwnerPlay=true;'+
 'let silverRide={key:first.line.route,to:first.to};'+
 'const silverRightBus={},apricotBus={},canvas={dataset:{}},busHud={},transportStops=new Map();'+
 'const transitPlatformPoint=()=>witness,stop=()=>{},destinations=()=>{},refresh=()=>{},rememberStreetView=()=>{};'+source.slice(start,end));

const lines=['清河北苑 4 路','清河北苑 5 路'].map(name=>certifiedCityBusSpecs.find(c=>c.name===name));
const hub=lines[0].stops[0].name;
const first={from:lines[0].stops[1].name,to:hub,line:{route:lines[0].key,label:lines[0].name}};
const second={from:lines[1].stops[0].name,to:lines[1].stops[1].name,line:{route:lines[1].key,label:lines[1].name}};
function run(autoTrip,witness={x:11,y:22},walkable=true){
 const notes=[];const notice=t=>notes.push(t);
 alight(autoTrip,witness,()=>walkable,first,notice,notice);return notes;
}
const pendingRide=(legs=[first,second])=>({state:'ride',index:0,legs});
test('alighting at the shared stop names the next planned leg, without claiming boarding',()=>{
 assert.equal(first.to,second.from);
 const trip=pendingRide();
 assert.deepEqual(run(trip),['已在 清河北苑 下车。正在核对下一段换乘：清河北苑 → 清河北苑东站（清河北苑 5 路）。尚未上车。']);
 assert.deepEqual(trip.actualAlight,{name:hub,x:11,y:22});
 assert.equal(trip.index,1);
 assert.equal(trip.state,'resume-connector');
});
test('manual or final alighting stays unchanged; unavailable or unconfirmed curb does not announce transfer',()=>{
 for(const trip of [null,pendingRide([first])])assert.deepEqual(run(trip),['已到 清河北苑，已从站边下车。']);
 const trip=pendingRide();
 assert.deepEqual(run(trip,null),[]);
 assert.deepEqual(run(trip,{x:11,y:22},false),['到站下车点暂不可用。']);
 assert.equal(trip.state,'ride');
});
