import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {stops} from '../site/city2d-transit.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,civicMetroStreetLanding,civicMetroLandingClear} from '../site/city2d-streets.js';
const w=region(simulate(0));expand(w,0,()=>{});
const station=stops.get('喜乐市政厅');
const tile=w.at(station.i*width,originY(station.j));
const point=()=>civicMetroStreetLanding(tile,(x,y)=>!blocker('street',x,y,w,true));
const p=point();
test('only the same registered civic A entrance moves feet to the non-carriageway sidewalk',()=>{
 assert.deepEqual([p.x,p.y],[7894135,8350045]);
 assert.equal(p.id,'metro-'+tile.key);
 const [x,y]=tile.stops[p.id];
 assert.deepEqual([x,y],[7894120,8350068]);
 assert.equal(pedestrianRoadPlace(tile,x,y),'road');
 assert.equal(pedestrianRoadPlace(tile,p.x,p.y),null);
 assert.equal(civicMetroStreetLanding(tile,()=>false),null);
 assert.equal(civicMetroLandingClear(p,null),false);
 assert.equal(civicMetroLandingClear(p,[{x:p.x,y:p.y}]),false);
});
test('exact A interaction waits for a registered blocking body and preserves the unrelated rental exit',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const begin=src.indexOf("else if(k==='exit'){\n   const civic=");
 const end=src.indexOf("\n  else if(residents[k])",begin);
 assert.ok(begin>=0&&end>begin);
 const act=new Function('test',`
 const {landing,bodies,civicMetroLandingClear,rental,room='metro-241573310'}=test;
 let x=420,y=499,locationId=room,officialHomeBuild=null,rentalEntryFoot=null,roomArt=null,notice='',rentalReads=0;
 const canvas={dataset:{floor:1}},world={syncFronts(){}},companyList=[],world63OwnerPlay=true;
 const inMetro=()=>room.startsWith('metro-'),metro={name:'喜乐市政厅'},metroStreetGate=()=>landing,metroLandingBodies=()=>bodies;
 const officialRentalExit=()=>{rentalReads++;return rental},street={},destinations=()=>{},$=()=>({textContent:notice}),tell=s=>{notice=s};
 function move(k){if(false){} ${src.slice(begin,end)}}
 move('exit');return {x,y,locationId,notice,rentalReads};
 `);
 const hull={x:p.x,y:p.y,c:1,s:0,halfLength:40,halfWidth:20,level:'surface'};
 let f=act({landing:p,bodies:[hull],civicMetroLandingClear});
 assert.equal(f.locationId,p.id);assert.equal(f.rentalReads,0);assert.match(f.notice,/在站内稍候/);
 f=act({landing:p,bodies:[],civicMetroLandingClear});
 assert.deepEqual([f.x,f.y,f.locationId,f.rentalReads],[p.x,p.y,'street',0]);
 f=act({room:'rental-room',rental:[1,2],civicMetroLandingClear});
 assert.deepEqual([f.x,f.y,f.locationId,f.rentalReads],[1,2,'street',1]);
 f=act({room:'rental-room',rental:null,civicMetroLandingClear});
 assert.equal(f.locationId,'rental-room');assert.match(f.notice,/公寓出口/);
});
