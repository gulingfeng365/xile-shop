import test from 'node:test';
import assert from 'node:assert/strict';
import {clearDriveHull,driveSurface,driveSurfaceSpeed,vehicleDoor} from '../site/city2d-drive-ground.js';
const t={key:'test',x:0,y:0,dy:0,trees:[],boxes:[[645,160,85,90],[333,150,22,16],[630,439,12,52]]};
const w={top:0,w:840,h:720,at:(x,y)=>x>=0&&x<840&&y>=0&&y<720?t:null};
test('car can cross actual low curb to walkable shoulder and grass, at a lower speed',()=>{
 assert.equal(driveSurface(t,440,280),'paved');
 assert.equal(driveSurface(t,238,174),'sidewalk');
 assert.equal(driveSurface(t,250,125),'green');
 for(const y of [280,250,220,195,174,125])assert.ok(clearDriveHull(w,[58,24],235,y,-Math.PI/2),y);
 assert.ok(driveSurfaceSpeed('paved')>driveSurfaceSpeed('sidewalk'));
 assert.ok(driveSurfaceSpeed('sidewalk')>driveSurfaceSpeed('green'));
});
test('outer wall, tree trunk, bollard and lake surface still block the ground footprint',()=>{
 for(const [x,y] of [[685,216],[344,160],[638,464],[47,19]])assert.equal(clearDriveHull(w,[52,22],x,y,0),false,[x,y]);
 assert.equal(driveSurface({...t,lake:true},280,519),null);
 assert.equal(driveSurface({...t,avenue:{tram:true}},300,360),null);
});
test('no vehicle is summoned; only a reachable vehicle door and existing clear pose work',()=>{
 const p={x:200,y:175,heading:0},conditions={walkable:()=>true,clear:()=>true};
 assert.equal(vehicleDoor(null,200,210,conditions),null);
 assert.equal(vehicleDoor(p,350,210,conditions),null);
 assert.equal(vehicleDoor(p,200,210,{...conditions,clear:()=>false}),null);
 assert.equal(vehicleDoor(p,220,246,{...conditions,walkable:(u,v)=>v>220}),null);
 assert.deepEqual(vehicleDoor(p,220,210,conditions),p);
});

test('the full oriented hull catches a narrow post between the old probe points',()=>{
 const block={...t,boxes:[[225,276,6,8]]};
 const props={...w,at:(x,y)=>w.at(x,y)?block:null};
 assert.equal(clearDriveHull(props,[45,20],200,280,0),false);
 assert.equal(clearDriveHull(props,[45,20],170,280,0),true);
 assert.equal(clearDriveHull(props,[45,20],200,230,Math.PI/8),true);
});
