import assert from 'node:assert/strict';
import {test} from 'node:test';
import {automobile} from '../site/city2d-vehicles.js';
import {createRoadClearance,drawTraffic,roadVehicleFootprint} from '../site/city2d-traffic.js';

const amber='#ffcf36',brake='#ff432b',reverse='#fff';
function CANVAS(){
 const colors=[];
 const gradients=()=>({addColorStop(){}});
 const ctx=new Proxy({orbit:0,fill(){colors.push(this.fillStyle)},createLinearGradient:gradients,createRadialGradient:gradients},
  {get:(o,k)=>k in o?o[k]:()=>{}});
 return {ctx,colors};
}
const count=(frame,ink)=>frame.colors.filter(c=>c===ink).length;
test('a physically held street car uses both hazard sides on the existing lamp cadence',()=>{
 const car={route:'h0/0/1',x:100,y:200,angle:-Math.PI/2,shape:'sedan',color:'#405584',brake:false};
 const step=createRoadClearance();
 step([car],[],0,roadVehicleFootprint);
 const held=step([car],[],150,roadVehicleFootprint,car.route)[0];
 assert.equal(held.hazard,true);assert.equal(held.brake,true);
 assert.deepEqual([held.x,held.y,held.angle],[car.x,car.y,car.angle]);
 const flash=CANVAS();drawTraffic(flash.ctx,[held],350);
 assert.equal(count(flash,amber),4);assert.ok(count(flash,brake)>0);
 const dark=CANVAS();drawTraffic(dark.ctx,[held],650);
 assert.equal(count(dark,amber),0);assert.equal(count(dark,brake),count(flash,brake));
 const plain=CANVAS();drawTraffic(plain.ctx,[car],350);
 assert.equal(count(plain,amber),0);
});
test('turning alone keeps one side; reversing lamps keep their white fill',()=>{
 const alone=CANVAS();
 automobile(alone.ctx,0,0,-Math.PI/2,'#405584',true,'sedan',{time:350,steer:1,reversing:true,beam:'off'});
 assert.equal(count(alone,amber),2);assert.equal(count(alone,reverse),2);assert.ok(count(alone,brake)>0);
 const both=CANVAS();
 automobile(both.ctx,0,0,-Math.PI/2,'#405584',true,'sedan',{time:350,steer:1,hazard:true,reversing:true,beam:'off'});
 assert.equal(count(both,amber),4);assert.equal(count(both,reverse),count(alone,reverse));assert.equal(count(both,brake),count(alone,brake));
});