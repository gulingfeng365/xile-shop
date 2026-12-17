import assert from 'node:assert/strict';
import {test} from 'node:test';
import {busOcclusionBounds,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {coversPerson} from '../site/city2d-projection.js';
import {transitSize} from '../site/city2d-vehicles.js';
test('the bus occlusion bounds follow the actual full body length and rotate with the traffic pose',()=>{
 for(const mode of ['公交','大巴'])for(const angle of [0,Math.PI/2,Math.PI/4,Math.PI]){
  const actor={bus:true,x:0,y:0,angle,mode},ob=busOcclusionBounds(actor),hull=roadVehicleFootprint(actor);
  assert.equal(ob.occlusionHeight,transitSize[mode][2]+3);
  for(const l of [-1,1])for(const w of [-1,1]){
   const x=l*hull.c*hull.halfLength-w*hull.s*hull.halfWidth;
   const y=l*hull.s*hull.halfLength+w*hull.c*hull.halfWidth;
   assert.ok(Math.abs(x)<=ob.rx&&Math.abs(y)<=ob.ry);
  }
 }
 assert.equal(busOcclusionBounds({shape:'compact',x:0,y:0,angle:0}),null);
});
test('person behind the end of a horizontal bus is correctly occluded; same position beside vertical bus is not',()=>{
 const old={rx:102,ry:21,occlusionHeight:62},actor={bus:true,x:0,y:0,angle:0};
 const trueBounds=busOcclusionBounds(actor);
 assert.equal(coversPerson(111,45,0,old.rx,old.ry,old.occlusionHeight),false);
 assert.equal(coversPerson(111,45,0,trueBounds.rx,trueBounds.ry,trueBounds.occlusionHeight),true);
 const turned=busOcclusionBounds({...actor,angle:Math.PI/2});
 assert.equal(coversPerson(111,45,0,turned.rx,turned.ry,turned.occlusionHeight),false);
});
