// Run with CITY_NATIONAL=1 on the archived-source branch; no course/runtime startup.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {national,coreI,coreJ,streetTop,blockKey} from '../../site/city2d-grid.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,lakeFooting,lakeReturnPoint,parkLakeSurface} from '../../site/city2d-geometry.js';
import {seats} from '../../site/city2d-nation-data.js';

export function verifyWorld63ArchivedLakeResource(){
 assert.equal(national,true);
 const city=simulate(12),world=expand(region(city),12,()=>{});
 const i=coreI+1,j=coreJ+1,x=i*width,y=streetTop(j);
 const [u,v,rx,ry]=parkLakeSurface,mid=[x+u,y+v],tile=world.at(...mid);
 assert.deepEqual([i,j,city.region.columns,tile?.key,blockKey(i,j)],[9338,11594,120,121,241510764]);
 assert.equal(seats[0].id,'YD-XL-XLC');
 assert.equal(tile?.lake,true);
 assert.deepEqual(tile.water,parkLakeSurface);
 assert.deepEqual(parkLakeSurface,[420,343,212,119]);
 assert.deepEqual(mid,[7844340,8347863]);
 assert.equal(lakeFooting(tile,...mid)?.kind,'deep');
 const stops=['入口','银杏坡','湖心桥','风铃亭'];
 assert.deepEqual(Object.keys(tile.stops).sort(),[...stops,'stop121'].sort());
 assert.deepEqual(tile.stops.stop121.slice(2,4),['公交站','查看公交站牌']);
 for(const label of stops)assert.equal(tile.stops[label][3],'欣赏湖景');
 const candidates=[['west',1,0],['east',-1,0],['north',0,1],['south',0,-1]];
 const approach=candidates.map(([inputDirection,dx,dy])=>{
  const bank=[mid[0]+dx*(rx+13),mid[1]+dy*(ry+13)];
  const same=(px,py)=>world.at(px,py)===tile&&!blocker('street',px,py,world,true,true);
  const [px,py]=bank;
  if(!same(px,py)||lakeFooting(tile,px,py)||blocker('street',px,py,world,true))return null;
  const trace=Array.from({length:21},(_,n)=>[px-n*dx,py-n*dy]);
  if(!trace.every(point=>same(...point)))return null;
  const foot=trace.find(point=>lakeFooting(tile,...point)?.kind==='shore');
  if(!foot)return null;
  const back=lakeReturnPoint(tile,...foot,(a,b,last)=>same(a,b)&&(!last||!lakeFooting(tile,a,b)));
  return back&&Math.hypot(back.x-foot[0],back.y-foot[1])<=24?{inputDirection,bank,firstShallow:foot}:null;
 }).find(Boolean);
 assert.ok(approach,'archived park geometry must contain a reachable shallow bank');
 return {world:'world63-national',city:seats[0].id,
  i,j,regionTileKey:tile.key,nationalBlockKey:blockKey(i,j),origin:[x,y],lakeCenter:mid,
  parkLakeSurface:[...parkLakeSurface],viewStops:stops,transportStop:'stop121',approach,authority:'none'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify(verifyWorld63ArchivedLakeResource(),null,2));
}
