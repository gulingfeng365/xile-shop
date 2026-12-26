import test from 'node:test';
import assert from 'node:assert/strict';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {walkingConnectionDistance,longWalkingConnection} from '../site/city2d-traffic-clock.js';

// A narrow entrance opens on to a horizontal sidewalk. The start cannot
// move sideways until it has actually reached the sidewalk.
function corner({closed=false,vertical=false}={}){
 const passable=(x,y)=>{
  if(vertical)[x,y]=[y,x];
  return (x===13&&y>=10&&y<=13&&(!closed||y!==11))||
   (y===10&&x>=10&&x<=80)
 };
 function edgePassable(x,y,u,v){
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)*4));
  for(let i=1;i<=n;i++)if(!passable(x+(u-x)*i/n,y+(v-y)*i/n))return false;
  return true
 }
 return {passable,edgePassable,width:100,cell:10,maxNodes:200};
}
function validate(start,path,end,options){
 assert.ok(path.length);
 let prev=start;
 for(const p of [...path,end]){
  assert.ok(options.edgePassable(...prev,...p),'blocked '+prev+' -> '+p);
  prev=p
 }
}
test('leaving a doorway follows the vertical leg before moving sideways',()=>{
 const opts=corner(),a=[13,13],b=[80,10];
 const path=findFootPath(a,b,opts);
 validate(a,path,b,opts);
 assert.deepEqual(path[0],[13,10]);
});
test('walking into the doorway preserves the last turn',()=>{
 const opts=corner(),a=[80,10],b=[13,13];
 const path=findFootPath(a,b,opts);
 validate(a,path,b,opts);
 assert.deepEqual(path.at(-1),[13,10]);
});
test('original horizontal-first path remains usable',()=>{
 const opts=corner({vertical:true}),a=[13,13],b=[10,80];
 validate(a,findFootPath(a,b,opts),b,opts);
});
test('closing the narrow entrance rejects both directions',()=>{
 const opts=corner({closed:true}),a=[13,13],b=[80,10];
 for(const [x,y] of [[a,b],[b,a]])assert.deepEqual(findFootPath(x,y,opts),[]);
});
test('deferred lazy search also returns only traversable edges',()=>{
 const opts=corner(),a=[13,13],b=[80,10];
 const search=findFootPath(a,b,{...opts,sliceMs:.001,lazySweep:true});
 let result;
 do result=search.next();while(!result.done);
 validate(a,result.value,b,opts);
});
test('the short connector counts the actual turn without grid backtracking',()=>{
 const a={x:13,y:13},b={x:80,y:10},opts={width:100,walkable:corner().passable};
 assert.equal(walkingConnectionDistance(a,b,opts),70);
 assert.equal(walkingConnectionDistance(b,a,opts),70);
});
test('both directions keep a real corner in the long connector proof',()=>{
 const a={x:51,y:51},b={x:384,y:48};
 const opts={width:500,walkable:(x,y)=>x===51&&y>=48&&y<=51||y===48&&x>=48&&x<=384};
 for(const [start,end] of [[a,b],[b,a]]){
  const proof=longWalkingConnection(start,end,opts);
  assert.equal(proof?.distance,336);
  assert.ok(proof.points.some(([x,y])=>x===51&&y===48));
  assert.deepEqual(proof.points.at(-1),[end.x,end.y]);
 }
});
test('no extra path is granted after the search deadline or with a closed exit',()=>{
 const a=[13,13],b=[80,10];
 assert.deepEqual(findFootPath(a,b,{...corner(),deadline:0}),[]);
 assert.deepEqual(findFootPath(a,b,{...corner(),maxNodes:0}),[]);
 assert.deepEqual(findFootPath(a,b,{...corner(),edgePassable:()=>false}),[]);
});
