// Sweep actual car/truck footprints over both directions. Designed as a slower
// acceptance check than the unit suite, especially on CPU-limited machines.
import {originY,region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {onRoad,roadCenter,throughLane} from '../site/city2d-streets.js';
import {wards,villages} from '../site/city2d-atlas.js';
import {models} from '../site/city2d-vehicles.js';
const entries=Object.entries(models);
const maxLength=Math.max(...entries.map(([,m])=>m[0]-5)),maxWidth=Math.max(...entries.map(([,m])=>m[1]-6));
const world=expand(region(simulate(0)),0,()=>{});
const at=(i,j)=>world.at(i*840,originY(j));
const stats={tiles:0,towers:0,checks:0,closures:0,clashes:0},errors=new Map();
function fail(tile,reason,b){
 const id=tile.key+reason;
 if(!errors.has(id))errors.set(id,[tile.x/840,tile.y,reason,b]);
 stats.clashes++
}
function sample(tile,x,y,horizontal){
 const mapX=tile.x+x,mapY=tile.y+y;
 if(!onRoad(tile,mapX,mapY))fail(tile,'off-carriageway',[x,y]);
 if(tile.lake)return;
 // Largest vehicle, plus each shorter vehicle's front/rear wheels. Preselect
 // only obstacles that can overlap the entire catalogue's maximum clearance envelope.
 const w=horizontal?maxLength:maxWidth,h=horizontal?maxWidth:maxLength;
 const hit=tile.boxes.find(([u,v,a,b])=>x+w>=u-8&&x-w<=u+a+8&&y+h>=v-8&&y-h<=v+b+8);
 if(!hit&&(!tile.water||Math.abs(tile.water[0]-x)>tile.water[2]+w||Math.abs(tile.water[1]-y)>tile.water[3]+h)){stats.checks+=entries.length;return}
 for(const [name,[half,side]] of entries){
  stats.checks++;
  for(const i of [5-half,0,half-5])for(const j of [6-side,side-6]){
   const u=x+(horizontal?i:j),v=y+(horizontal?j:i);
   if(v<0||v>=560+tile.dy||u<0||u>=840)continue;
   if(tile.water){
    const [a,b,r,q]=tile.water;
    if(((u-a)/r)**2+((v-b)/q)**2<1)fail(tile,'water',[x,y])
   }
   if(hit&&tile.boxes.some(([a,b,c,d])=>u>=a-8&&u<=a+c+8&&v>=b-8&&v<=b+d+8))
    fail(tile,(horizontal?'E/W ':'N/S ')+name,[x,y,...hit])
  }
 }
}
function scan(i,j){
 const tile=at(i,j);
 if(!tile?.key)return;
 stats.tiles++;stats.towers+=tile.towers?.length??0;
 const dir=tile.network?.closed;
 if(dir){
  stats.closures++;
  if(at(i,j+dir)?.network?.closed!==-dir)fail(tile,'asymmetric closure',dir)
 }
 for(const d of [-1,1]){
  for(let u=0;u<840;u+=8)sample(tile,u,throughLane(tile,u,d),true);
  for(let v=0;v<560+tile.dy;v+=8){
   if(dir*(v-280-tile.dy)>0)continue;
   sample(tile,(tile.avenue?420:roadCenter(tile,v))+d*20,v,false)
  }
 }
}
for(const area of [...wards,...villages]){
 const r=area.village?2:6,end=area.village?3:6;
 for(let i=area.i-r;i<area.i+end;i++)for(let j=area.j-r;j<area.j+end;j++)scan(i,j)
}
for(let i=0;i<16;i++)for(let j=-2;j<18;j++)scan(i,j);
console.log(stats);
if(errors.size){
 console.error(JSON.stringify([...errors.values()].slice(0,12)));
 process.exitCode=1
}
