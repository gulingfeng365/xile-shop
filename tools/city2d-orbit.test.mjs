import test from 'node:test';
import assert from 'node:assert/strict';
import {wrap,radians,rotate,camera,hitFace} from '../site/city2d-orbit.js';
test('Sixteen bearings are exact, reversible and independent of map size and zoom',()=>{
 assert.equal(wrap(-1),15);
 assert.equal(new Set(Array.from({length:16},(_,n)=>radians(n))).size,16);
 for(let i=0;i<16;i++){
  const a=radians(i);
  assert.equal(a,radians(i+16*999));
  for(const scale of [.68,1,1.55,3.1])for(const [x,y] of [[160,200],[2822300,1871000],[1500,-943000]]){
   const cam=camera(a,x,y,1200,700,scale,200-x*scale,120-y*scale);
   for(const [u,v] of [[600,0],[0,700],[1200,700],[1200,0],[cam.sx,cam.sy]]){
    const [m,n]=cam.point(u,v),[dx,dy]=rotate(m-x,n-y,a);
    assert.ok(Math.abs(dx*scale+cam.sx-u)<1e-6);
    assert.ok(Math.abs(dy*cam.pitch*scale+cam.sy-v)<1e-6);
    assert.ok(m>=cam.left&&m<=cam.right&&n>=cam.top&&n<=cam.bottom)
   }
  }
 }
});
test('Screen-relative controls and facade picks match the nearest drawn polygon',()=>{
 assert.deepEqual(rotate(1,0,-radians(4)),[0,-1]);
 assert.deepEqual(rotate(0,1,-radians(12)),[-1,0]);
 const faces=[{id:'rear',points:[[0,0],[50,0],[50,50],[0,50]]},
  {id:'near',points:[[20,-50],[45,0],[45,50],[20,10]]}];
 assert.equal(hitFace(faces,24,4),'near');assert.equal(hitFace(faces,1,1),'rear');
 assert.equal(hitFace(faces,1,-1),undefined)
});
