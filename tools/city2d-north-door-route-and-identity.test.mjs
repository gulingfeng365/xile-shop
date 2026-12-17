import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {localFootwaySpan,parkingBays,pedestrianRoadPlace} from '../site/city2d-streets.js';
import {findFootPath} from '../site/city2d-journey-guide.js';

const id='road-907134681',published=[7012087.5,7838988],north=[7012087.5,7838706];
const curb=[7011980.960765438,7838700];
const wetOrTraffic=(tile,x,y)=>!!tile?.footwayRail?.some(f=>!f(x-tile.x,y-tile.y,8))||
 pedestrianRoadPlace(tile,x,y)==='road';

test('existing Songze pavement reaches the surveyed north doorstep by a legitimate elbow, not a north ray',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const map=expand(region(simulate(0)),0,()=>{}),tile=map.at(...published),lot=map.venues.get(id);
 assert.equal(lot?.name,'茶岭里');
 assert.equal(lot.use,'residential');
 assert.equal(map.at(...north),tile);
 assert.equal(map.at(...curb),tile);
 assert.deepEqual(tile.stops[id].slice(0,2),published);
 assert.ok(north[1]===tile.y+lot.v-lot.footprint-24);
 const bays=parkingBays(tile);
 const clear=(x,y)=>map.at(x,y)===tile&&!blocker('street',x,y,map,true)&&
  !wetOrTraffic(tile,x,y)&&!bays.some(q=>Math.abs(tile.x+q.x-x)<=q.length/2+8&&Math.abs(tile.y+q.y-y)<=30)&&y<=north[1];
 const edge=(x,y,u,v)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(x-u,y-v)/2));
  for(let k=0;k<=n;k++)if(!clear(x+(u-x)*k/n,y+(v-y)*k/n))return false;
  return true;
 };
 const [l,r]=localFootwaySpan(tile,'vertical',curb[1]-tile.y,1,bays);
 assert.ok(Math.abs(tile.x+(l+r)/2-curb[0])<1e-6,'use the actual marked footway span');
 for(let y=north[1];y>=tile.y+8;y-=2){
  const a=north[0]-tile.x;
  assert.ok(![-1,1].some(s=>{
   const v=localFootwaySpan(tile,'vertical',y-tile.y,s,bays);
   const h=localFootwaySpan(tile,'horizontal',a,s,bays);
   return v&&a>=v[0]&&a<=v[1]||h&&y-tile.y>=h[0]&&y-tile.y<=h[1]
  }),'strict normal ray does not meet a painted sidewalk in this block');
 }
 const elbow=[north[0],curb[1]];
 assert.ok(edge(...curb,...elbow)&&edge(...elbow,...north),'independent right-angle access');
 const path=[curb,...findFootPath(curb,north,{width:map.w,maxNodes:3200,cell:6,passable:clear,edgePassable:edge}),north];
 assert.ok(path.length>3, 'actual formal pathfinder returns multiple steps');
 for(let i=1;i<path.length;i++)assert.ok(edge(...path[i-1],...path[i]));
 const metres=path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0)/24;
 assert.ok(metres<6&&metres>=4.4);
 console.log(JSON.stringify({id,base:published,north,curb,gridNodes:path.length,gridMetres:+metres.toFixed(3),orthogonalMetres:+((Math.abs(curb[0]-north[0])+Math.abs(curb[1]-north[1]))/24).toFixed(3)}));

 // Simulate only a replaced stop projection after the geometry proof. Use
 // the real near()/venue branch + room key and exit code; no asset/render change.
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const near=source.match(/^const near=.+;?$/m)?.[0],key=source.match(/^const roomKey=.+;?$/m)?.[0];
 const choose=source.match(/^  if\(lot&&!lot\.site\)enterFloor\(lot,1\);$/m)?.[0];
 const assignment=source.match(/locationId=lot\.plotId;x=room\.seat\?161:420;y=490;/)?.[0];
 const leave=source.match(/\[x,y\]=street\[locationId\];locationId='street';/)?.[0];
 assert.ok(near&&key&&choose&&assignment&&leave,'use actual public map interaction code');
 const street={...tile.stops,[id]:[...north,...tile.stops[id].slice(2)]};
 const actions=vm.runInNewContext(`
  let [x,y]=point, locationId='street',floor=1;
  const room={},indoor=()=>locationId!=='street',inStore=()=>false;
  const local=()=>street,pois=()=>street;
  ${near}
  ${key}
  const target=near(),lot=venues.get(target);
  const enterFloor=(lot,n)=>{floor=n;${assignment}};
  ${choose}
  const inside=roomKey();
  ${leave}
  ;({target,inside,after:[x,y],space:roomKey()})
 `,{point:north,street,venues:map.venues});
 assert.equal(actions.target,id);
 assert.equal(actions.inside,id+':1');
 assert.deepEqual(Array.from(actions.after),north);
 assert.equal(actions.space,'street');
 assert.deepEqual(tile.stops[id].slice(0,2),published,'audit has not replaced a live or model door');
});
