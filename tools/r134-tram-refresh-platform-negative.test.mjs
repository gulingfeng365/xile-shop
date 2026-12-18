// Negative coverage: ordinary tram has no durable boarding authority to reload.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {railways,stations,railClock}=await import('../site/city2d-corridors.js');
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {visualReturnMemory}=await import('../site/city2d-visual-return.js');
const source=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const transit=source('city2d-transit.js'),map=source('city2d.js');
const anchor=new Function(slice(transit,'export function tramPlatformAnchor','export function tramLegsHavePlatforms').replace('export ','')+'return tramPlatformAnchor')();
const restore=slice(map,'function stableStreetView(data){','// Capture the latest physics position');
const gate=slice(map,'function arrivedAtTransitPlatform(station','const journeyHud');
const run=new Function('world','stand','station','scoped','memory',
 (function(){/*
 const recordedScope=scoped;
 const data={me:{generation:4}}; // normal account, not the unrelated tram-management state
 const society={visualReturnScope:()=>recordedScope,tradeSnapshot:()=>data};
 const visualReturn=memory,canObserve=()=>!passage;
 let visualChanged=false,visualScope=recordedScope,lastSafeStreet=null,lastPaint='',mapEntryPainted=false;
 let x=stand.x,y=stand.y,passage=null,car=null,cycleRide=null,cab=null,bridgeRide=null,silverRide=null,coastRide=null;
 const indoor=()=>!!passage,inDetention=()=>false,inCustody=()=>false,inMetro=()=>false;
 const destinations=()=>{},refresh=()=>{},near=()=>'',here=()=>'',column=u=>Math.floor(u/840),row=v=>Math.floor((v+160)/720);
 const transitPlatformPoint=()=>({...stand,checkpoint:null});
 GATE
 RESTORE
 return {
  saveStanding:()=>{if(stableStreetView(data))visualReturn.remember(x,y,true)},
  enterLocalCabin:()=>{passage={id:'local-only'};[x,y]=[420,402]},
  afterReload:(mapStart)=>{passage=null;[x,y]=mapStart;return resumeStreetView()},
  at:()=>[x,y],stable:()=>stableStreetView(data),
  platform:()=>arrivedAtTransitPlatform(station,'有轨电车')
 };
 */}).toString().split('/*')[1].split('*/')[0].replace('GATE',gate).replace('RESTORE',restore));

test('actual Xinglin T1 stand reload is a street return, not proof of the same tram',()=>{
 const line=railways.find(l=>l.mode==='有轨电车'&&l.name==='杏林 T1');
 assert.deepEqual(line.path.slice(0,2),['杏林广场','杏林书院']);
 const world=region(simulate(0));expand(world,0,()=>{});
 const from=stations.find(s=>s.name===line.path[0]),to=stations.find(s=>s.name===line.path[1]);
 const standAt=s=>anchor(s,world.at(s.i*width,originY(s.j)));
 const start=standAt(from),end=standAt(to);
 assert.ok(start&&end&&start.id!==end.id);assert.equal(anchor(to,world.at(from.i*width,originY(from.j))),null);
 const busPhase=railClock(1000,1);assert.equal(busPhase.waiting,true);
 const scoped='a'.repeat(64),storage=new Map();
 function memory(){return visualReturnMemory({storage:()=>({getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}),walkable:()=>true})}
 const loaded=memory();loaded.observe(scoped);
 const before=run(world,start,from,scoped,loaded);
 assert.equal(before.platform(),true);
 before.saveStanding();before.enterLocalCabin();
 assert.deepEqual(before.at(),[420,402]);assert.equal(before.stable(),false);assert.equal(before.platform(),false);
 before.saveStanding(); // rendered cabin feet are deliberately not persisted
 const reloaded=run(world,start,from,scoped,memory());
 assert.equal(reloaded.afterReload([0,0]),true);
 assert.deepEqual(reloaded.at(),[start.x,start.y]);assert.equal(reloaded.platform(),true);
 assert.notDeepEqual(reloaded.at(),[end.x,end.y]);
 assert.equal(run(world,start,from,'b'.repeat(64),memory()).afterReload([0,0]),true);
 const unknown=run(world,start,from,'b'.repeat(64),memory());unknown.afterReload([0,0]);
 assert.deepEqual(unknown.at(),[0,0]);
 console.log({from:from.name,start,to:to.name,end,waiting:busPhase.waiting});
});
