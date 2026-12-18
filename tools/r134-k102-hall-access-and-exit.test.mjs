import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker,terminalAccessCounter}=await import('../site/city2d-geometry.js');
const {connections,terminals,ordinaryRailGate,hasOrdinaryRail}=await import('../site/city2d-hubs.js');
const {metro2Gate}=await import('../site/city2d-corridors.js');
const {hasTerminalGuide,terminalGuideSign,terminalWayfinding,terminalAccessStatus}=await import('../site/city2d-terminal.js');
const {findFootPath}=await import('../site/city2d-journey-guide.js');

const source=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const pick=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const city=source('city2d.js');
const mapSubway=pick(city,'function subway(tile){','function walkBridge(');
const presenceGate=pick(city,'function arrivedAtTransitPlatform(station','const journeyHud');
const chooseMode=city.split('\n').find(l=>l.includes("if(inMetro()&&k!=='exit'){openTransit"));
const exitBody=pick(city,"  else if(k==='exit'){\n   const origin=officialRentalExit();","  else if(residents[k])");
assert.ok(chooseMode&&exitBody.length>80);
const build=new Function('p','tile','deps', (function(){/*
 const {metro2Gate,terminalGuideSign,terminalAccessCounter,ordinaryRailGate,hasTerminalGuide,hasOrdinaryRail}=deps;
 const world63OwnerPlay=true,store={exit:[420,499,'出站','回到街道',[0,0,0,0]]};
 const locNames={},guideLines={},canvas={dataset:{floor:'1'}},companyList=[];
 const world={syncFronts(){}},stop=()=>{},clearInput=()=>{},destinations=()=>{};
 const action=[],tell=m=>action.push(m),refresh=()=>{};
 let metro,room,locationId,floor,x,y,at='',officialHomeBuild,rentalEntryFoot,roomArt;
 const inMetro=()=>locationId?.startsWith('metro-'),here=()=>locationId,near=()=>at;
 const cycleRide=null,car=null,cab=null,passage=null,bridgeRide=null,silverRide=null;
 const inDetention=()=>false,officialRentalExit=()=>undefined;
 const transitPlatformPoint=(station,mode)=>({id:'metro-'+station.key,checkpoint:mode==='普通铁路'?'ordinaryRail':'service'});
 const street={['metro-'+tile.key]:p},openTransit=(_station,mode)=>action.push(mode);
 MAP
 GATE
 function use(k){at=k;
  CHOOSE
  if(false){}
  EXIT
 }
 subway(tile);
 return {room,check:(station,mode)=>arrivedAtTransitPlatform(station,mode),use,
  on:p=>{at=p;[x,y]=room[p]??[x,y]},view:()=>({xy:[x,y],locationId,mode:action.at(-1)})};
 */}).toString().split('/*')[1].split('*/')[0].replace('MAP',mapSubway).replace('GATE',presenceGate).replace('CHOOSE',chooseMode).replace('EXIT',exitBody));

test('K102 either direction: 02 accessible, 01 and other hall rejected, timeout exit uses original street door',()=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const line=connections.find(q=>q.name==='K102'&&q.mode==='普通铁路');
 assert.deepEqual(line.path,['喜乐西站','松泽湖站']);
 const frames=line.path.map(name=>{
  const s=terminals.find(t=>t.name===name),tile=world.at(s.i*width,originY(s.j));
  const streetDoor=tile.stops['metro-'+tile.key];
  assert.ok(streetDoor&&tile.terminal.name===name);
  return {tile,streetDoor,s,roomId:'metro-'+tile.key,
   v:build(streetDoor,tile,{metro2Gate,terminalGuideSign,terminalAccessCounter,ordinaryRailGate,hasTerminalGuide,hasOrdinaryRail})};
 });
 for(const [index,a] of frames.entries()){
  const b=frames[1-index],{v,roomId}=a;
  assert.equal(line.path.find(name=>name!==a.s.name),b.s.name);
  const passable=(x,y)=>!blocker(roomId,x,y,world,true);
  const reach=(p)=>{const w=findFootPath(terminalAccessCounter.point,p,{width:840,maxNodes:4000,passable});return !!w.length&&Math.hypot(w.at(-1)[0]-p[0],w.at(-1)[1]-p[1])<29};
  const guide=terminalWayfinding(a.s,v.room);
  assert.deepEqual(guide.map(x=>x.name),['01 高铁检票口','02 普铁检票口','出站口']);
  const survey=terminalAccessStatus(a.s,v.room,1,reach);
  assert.equal(survey.entries.find(x=>x.id==='ordinaryRail').reachable,true);
  assert.equal(survey.entries.find(x=>x.id==='exit').reachable,true);
  v.on('service');assert.equal(v.check(a.tile,'普通铁路'),false);
  v.on('ordinaryRail');assert.equal(v.check(a.tile,'普通铁路'),true);assert.equal(v.check(b.tile,'普通铁路'),false);
  v.use('ordinaryRail');assert.equal(v.view().mode,'普通铁路'); // only opens dialog; no board operation
  // World authority unavailable/pending is independent of walking through the existing exit.
  v.on('exit');v.use('exit');
  assert.equal(v.view().locationId,'street');
  assert.deepEqual(v.view().xy,a.streetDoor.slice(0,2));
  assert.notDeepEqual(v.view().xy,b.streetDoor.slice(0,2));
 }
});
