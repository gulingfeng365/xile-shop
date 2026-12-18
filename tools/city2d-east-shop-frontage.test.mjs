// Run: CITY_NATIONAL=1 node tools/city2d-east-shop-frontage.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {expand} from '../site/city2d-roam.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace,parkingBays} from '../site/city2d-streets.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {ordinaryFrontagePilot} from '../site/city2d-building-frontage.js';
const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const street={},venues=new Map();
const world=expand(region(simulate(0)),0,(tile,add)=>{
 for(const [id,point] of Object.entries(tile.stops))if(add)street[id]=point;else delete street[id];
 for(const lot of tile.lots)if(add)venues.set(lot.plotId,lot);else venues.delete(lot.plotId);
});
const id='road-1096601895',old=[8403990,9476440],east=[8404141,9476348],curb=[8404164,9476286];
const at=(i,j)=>world.at(i*width+420,originY(j)+360);
const tile=at(10004,13161),lot=tile.lots.find(l=>l.plotId===id);
assert.deepEqual(Object.keys(ordinaryFrontagePilot),['274150473']);
assert.deepEqual([lot.frontage.side,lot.frontage.orbitFace,lot.frontage.eyeFace],['east',1,1]);
assert.equal(lot.name,'锦田渡口绣坊');assert.equal(venues.get(id),lot);
assert.deepEqual(tile.stops[id].slice(0,2),east);assert.deepEqual(street[id],tile.stops[id]);
assert.deepEqual(tile.stops[id][4],[8403854,9476286,272,131]);
assert.deepEqual([tile.x+lot.frontage.wall[0]+24,tile.y+lot.frontage.wall[1]],east);
assert.deepEqual(at(5767,3328).stops['road-277338719'].slice(0,2),[4844915,2396840]);
assert.deepEqual(at(10633,10690).stops['road-890730573'].slice(0,2),[8932356.5,7697160]);
const bays=parkingBays(tile);
const clear=(x,y)=>world.at(x,y)===tile&&!blocker('street',x,y,world,true)&&!pedestrianRoadPlace(tile,x,y)
 &&!bays.some(b=>Math.abs(x-tile.x-b.x)<b.length/2+24&&Math.abs(y-tile.y-b.y)<22);
function swept(a,b,c,d){
 const n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)));for(let i=0;i<=n;i++)if(!clear(a+(c-a)*i/n,b+(d-b)*i/n))return false;
 return true;
}
function walk(p){
 const path=findFootPath(curb,p,{width:world.w,cell:6,maxNodes:6000,passable:clear,edgePassable:swept});
 assert.ok(path.length&&swept(...path.at(-1),...p));
 const points=[curb,...path,p];
 return points.slice(1).reduce((sum,t,i)=>sum+Math.hypot(t[0]-points[i][0],t[1]-points[i][1]),0)/24;
}
const oldM=walk(old),eastM=walk(east);assert.ok(oldM>15&&eastM>0&&eastM<4);
const near=main.match(/const near=\(\)=>officialHomeBuild[\s\S]*?(?=\nfunction target)/)?.[0];
const room=main.match(/^const roomKey=.*$/m)?.[0], exit=main.match(/\[x,y\]=origin\?\?street\[locationId\];locationId='street';/)?.[0];
const entry=main.match(/locationId=lot\.plotId;x=room\.seat\?161:420;y=490;/)?.[0];
assert.ok(near&&room&&exit&&entry);
const event=Function('world','street','lot','point',[
 "let [x,y]=point,locationId='street',floor=1,officialHomeBuild=null,room={};",
 "const indoor=()=>locationId!=='street',inStore=()=>false,local=()=>world.at(x,y).stops,pois=()=>street;",near,room,
 "const picked=near(),origin=undefined;",entry,"const interior=roomKey();",exit,
 "return {picked,interior,after:[x,y],outside:roomKey()};"
].join('\n'));
assert.deepEqual(event(world,street,lot,east),{picked:id,interior:id+':1',after:east,outside:'street'});
assert.notEqual(event(world,street,lot,old).picked,id);
assert.match(read('city2d-art.js'),/frontagePad\(lot\);groundFacade\(lot\)/);
assert.match(read('city2d-orbit.js'),/lot\.frontage\?\.orbitFace/);
assert.match(read('city2d-perspective.js'),/lot\.frontage\?\.eyeFace/);
console.log(JSON.stringify({id,oldM,eastM,staysOnSameLot:true,oldDoorStopsInteracting:true,rendererSource:true}));
