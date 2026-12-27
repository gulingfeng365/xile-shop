import test from 'node:test';
import assert from 'node:assert/strict';
import {localLane} from '../site/city2d-grid.js';
import {roadCenter} from '../site/city2d-streets.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {createRoadClearance,roadVehicleFootprint,stationaryRoadOverlap,roadVehicleContact} from '../site/city2d-traffic.js';

const footprint=v=>({...roadVehicleFootprint(v),kind:'car',level:'surface',route:v.route});
for(const fps of [15,30,60,120])for(const d of [-1,1]){
 test('curved surface approach, release and adjacent lane '+fps+' fps direction '+d,()=>{
  const tile={x:840,y:0,dy:0,place:{bend:45}},world={at:()=>tile};
  const x=y=>tile.x+roadCenter(tile,y)-d*localLane/2;
  const crossing=d>0?140:370;
  for(const adjacent of [false,true]){
   const foot={x:x(crossing)+(adjacent?d*localLane:0),y:crossing,c:1,s:0,halfLength:7,halfWidth:7,
    id:'walker',kind:'pedestrian',level:'surface',roadPlace:'zebra'};
   const resolve=createRoadClearance(),move=createAmbientMotion();
   let last,held=false;
   for(let i=0;i<=fps*6;i++){
    const t=i/fps,y=crossing+d*(70*t-130),now=t*1000;
    const car={x:x(y),y,d,axis:1,angle:Math.atan2(d*8,d*(x(y+4)-x(y-4))),route:'v1/1/'+d,shape:'sedan'};
    const solid=t<3?[foot]:[];
    const [p]=move(resolve([car],solid,now,footprint,null,world),now,{solid,world,footprint,isVisible:()=>true});
    assert.ok(p,'car remains visible');
    const body=footprint(p);
    if(t<3){
     assert.ok(!stationaryRoadOverlap(body,foot));
     if(last)assert.equal(roadVehicleContact(solid,last,body),null);
     if(p.brake)held=true;
     if(t>2.5)assert.equal(d*(p.y-crossing)<0,!adjacent);
    }
    last=body;
   }
   assert.equal(held,!adjacent);
   assert.ok(d*(last.y-crossing)>80,'resumes after pedestrian clears');
  }
 });
}
