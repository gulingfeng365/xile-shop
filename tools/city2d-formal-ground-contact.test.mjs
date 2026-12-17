import assert from 'node:assert/strict';
import {test} from 'node:test';
import {driveSurface,clearDriveHull,vehicleDoor,pickupDoorPoint,streetDriveBoxes} from '../site/city2d-drive-ground.js';
import {section} from '../site/city2d-corridors.js';
import {createRoadClearance,stationaryRoadOverlap,roadVehicleFootprint} from '../site/city2d-traffic.js';

const tile={x:0,y:0,dy:0,key:1,boxes:[[100,150,48,43,'bus-sign'],[280,140,11,8]]};
const world={w:840,h:720,top:0,at:(x,y)=>x>=0&&x<=840&&y>=0&&y<=720?tile:null};
test('an overhead sign is not a vehicle wall; its physical support and the lamp foot still collide',()=>{
 assert.deepEqual(streetDriveBoxes(tile),[[120,190,6,4],[280,140,11,8]]);
 assert.equal(clearDriveHull(world,[42,18],105,159,0),true);
 assert.equal(clearDriveHull(world,[42,18],105,187,0),false);
 assert.equal(clearDriveHull(world,[42,18],256,144,0),false);
 for (const y of [280,245,200,165,125])
  assert.equal(clearDriveHull(world,[42,18],200,y,Math.PI/2),true,y);
});
test('road-side greens remain passable while the actual offset and width of the taper reservation are protected',()=>{
 const avenue={tram:true,edge:-1};
 const road={...tile,avenue};
 const taper=section(avenue,50);
 assert.ok(taper.mid>425&&taper.mix>0);
 assert.equal(driveSurface(road,22,350),'sidewalk');
 assert.equal(driveSurface(road,50,taper.mid),null);
 assert.equal(driveSurface(road,50,taper.mid+19),'paved');
 assert.equal(driveSurface(road,700,360),null);
 assert.equal(driveSurface(road,430,360),'paved','actual crossing remains passable');
});
test('mounted pose requires reachable exterior side, never from the bonnet, center or opposite body side',()=>{
 const parked={x:200,y:190,heading:0},info={halfWidth:23,walkable:()=>true,clear:()=>true};
 for(const [x,y] of [[250,200],[200,190],[200,211],[200,253],[247,225]])assert.equal(vehicleDoor(parked,x,y,info),null);
 const visibleDoor=pickupDoorPoint(parked,200,240,info);
 assert.ok(visibleDoor.side===1);
 assert.deepEqual(vehicleDoor(parked,visibleDoor.x,visibleDoor.y,info),parked)
});
test('a newly clipped queue holds a previously seen vehicle where it was; resumption cannot jump backwards',()=>{
 const observe=createRoadClearance();
 const car=(x,brake=false)=>({route:'visible-compact',shape:'compact',x,y:20,angle:0,brake});
 assert.equal(observe([car(200)],[],1000)[0].x,200);
 const shifted=observe([car(70,true)],[],1033)[0];
 assert.equal(shifted.x,200);assert.equal(shifted.y,20);assert.equal(shifted.brake,true);
 assert.equal(observe([car(130)],[],1066)[0].x,200);
 const ahead=observe([car(280)],[],1100)[0];
 assert.ok(ahead.x>=200&&ahead.x<210,JSON.stringify(ahead));
 const ego=roadVehicleFootprint({x:320,y:20,angle:0,shape:'compact'});
 let stopped;
 for(let t=1133;t<2000;t+=33)stopped=observe([car(430)],[ego],t)[0];
 assert.ok(stopped.brake);
 assert.equal(stationaryRoadOverlap(roadVehicleFootprint(stopped),ego),false);
});
