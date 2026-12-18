import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {railways,stations,corridor,shapeAvenue,pavement,railY}=await import('../site/city2d-corridors.js');
const source=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const transit=source('city2d-transit.js'),city=source('city2d.js');
const sub=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const fn=sub(transit,'export function transitPlatformKind(','export function transfersAtArrival').replaceAll('export ','');
const at=sub(city,'function arrivedAtTransitPlatform(station,','const journeyHud');
const preview=sub(transit,'  if(enforcePlatforms&&xinglinEastboundPlatformMissing(departureLegs[0])){','  if(enforcePlatforms&&departureLegs[0]?.line.mode');
const guards=new Function('station','anchor','west','east','fromElsewhere',fn+at+
 (function(){/*
 const cycleRide=false,silverRide=null,car=null,cab=null,passage=null,bridgeRide=null;
 const inDetention=()=>false,indoor=()=>false,column=x=>Math.floor(x/840),row=y=>Math.floor((y+160)/720);
 const transitPlatformPoint=()=>({...anchor,checkpoint:null}),x=anchor.x,y=anchor.y;
 function describe(leg){
  const notes=[];const note=s=>notes.push(s),departureLegs=[leg],enforcePlatforms=true;
  function gate(){PREVIEW;return 'original-plan'}
  return {continues:gate(),notes}
 }
 return {west:canBoardTransitLeg(west,station,arrivedAtTransitPlatform,true),
  east:canBoardTransitLeg(east,station,arrivedAtTransitPlatform,true),
  legacy:canBoardTransitLeg(east,station,arrivedAtTransitPlatform,false),
  westMenu:describe(west),eastMenu:describe(east),
  elsewhere:xinglinEastboundPlatformMissing(fromElsewhere),includeOther:xinglinEastboundPlatformMissing({...east,line:{...east.line,name:'other-tram'}}),
  anchorAt:(other,tile)=>tramPlatformAnchor(other,tile)
 };
 */}).toString().split('/*')[1].split('*/')[0].replace('PREVIEW',preview));

test('Xinglin Academy north-only stop refuses eastbound without suppressing westbound or inventing a south gate',()=>{
 const line=railways.find(r=>r.name==='杏林 T1'&&r.mode==='有轨电车');
 assert.deepEqual(line.path.slice(0,3),['杏林广场','杏林书院','梧桐园']);
 const station=stations.find(r=>r.name==='杏林书院'),avenue=corridor(station.i,station.j);
 const tile={key:241552488,x:7899360,y:8348960,stops:{},lots:[]};
 shapeAvenue(tile,station.i,station.j,avenue);
 const anchor={x:7899922,y:8349061,id:'tram-241552488'};
 assert.deepEqual(tile.stops[anchor.id].slice(0,2),[anchor.x,anchor.y]);
 assert.ok(anchor.y<tile.y+railY(-1));
 assert.ok(tile.y+pavement(true,1)>tile.y+railY(1),'painted southern sidewalk is not a boarding point');
 assert.deepEqual(Object.keys(tile.stops).filter(k=>k.startsWith('tram-')),[anchor.id]);
 const west={line,from:station.name,to:line.path[0]},east={line,from:station.name,to:line.path[2]};
 const next=guards(station,anchor,west,east,{line,from:line.path[0],to:station.name});
 assert.deepEqual(next.anchorAt(station,tile),anchor);
 assert.equal(next.west,true);assert.equal(next.east,false);
 assert.equal(next.legacy,true);assert.equal(next.elsewhere,false);assert.equal(next.includeOther,false);
 assert.deepEqual(next.westMenu,{continues:'original-plan',notes:[]});
 assert.equal(next.eastMenu.continues,undefined);
 assert.match(next.eastMenu.notes.join(''),/东向尚未接通实际上车站台/);
});
