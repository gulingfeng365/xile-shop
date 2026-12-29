import assert from 'node:assert/strict';
import test from 'node:test';
import {clearDriveHull,clearManualWaterHull,waterHullClear} from '../site/city2d-drive-ground.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {coreI,coreJ,streetTop,streetInset,metre,pixelsPerKm} from '../site/city2d-grid.js';

const i=coreI+10,j=coreJ+10,x=streetX(i),y=streetY(j);
function fixture(){
 const tiles=new Map();let lookups=0;
 const world={top:0,w:20000*840,h:22000*720,at(u,v){
   lookups++;
   const col=Math.floor(u/840),row=j,key=col+'|'+row;
   if(!tiles.has(key)){
    const t=measuredTile({lookup:()=>({bounds:[col*840,streetTop(row),840,560+streetInset(row)],changed:true}),
     segment:(c,r,axis)=>axis===0&&r===row?{restrictions:[],crossings:[]}:null},{around:()=>[]},col,row);
    tiles.set(key,t);
   }
   return tiles.get(key);
 }};
 return {world,count:()=>lookups,reset:()=>{lookups=0}};
}
test('ordinary nationwide dry hull checks fixtures using the nine already-resolved water tiles',()=>{
 const f=fixture();assert.equal(clearDriveHull(f.world,[30,16],x,y,0),true);
 assert.equal(f.count(),18);
 f.reset();assert.equal(waterHullClear(f.world,[30,16],x,y,0),true);assert.equal(f.count(),9);
});
test('the reuse still detects a solid on the adjacent tile and updates after fixture mutation',()=>{
 const f=fixture(),seam=(i+1)*840;
 const tile=f.world.at(seam+1,y);const box=[seam+8-tile.x,y-8-tile.y,12,16,'building'];
 assert.equal(clearDriveHull(f.world,[30,16],seam-6,y,.13),true);
 tile.boxes.push(box);
 assert.equal(clearDriveHull(f.world,[30,16],seam-6,y,.13),false);
 assert.equal(clearManualWaterHull(f.world,[30,16],seam-6,y,.13),false);
 tile.boxes.pop();
 assert.equal(clearDriveHull(f.world,[30,16],seam-6,y,.13),true);
});
test('existing dry and intentional manual-water semantics remain distinct with lake geometry',()=>{
 const f=fixture(),t=f.world.at(x,y);
 t.lake=true;t.water=[x-t.x,y-t.y,200,160];
 assert.equal(waterHullClear(f.world,[30,16],x,y,.4),false);
 assert.equal(clearDriveHull(f.world,[30,16],x,y,.4),false);
 assert.equal(clearManualWaterHull(f.world,[30,16],x,y,.4),true);
});
