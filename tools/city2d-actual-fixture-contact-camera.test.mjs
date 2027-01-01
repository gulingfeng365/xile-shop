import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {readBlock} from '../site/city2d-rebuild-district.js';
import {streetX,streetY,contains,overlaps} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {streetRow} from '../site/city2d-grid.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';

// Actual retained four-lane tile at the signed 9406·11562 western seam.
const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9406-11561-road-seam.json',import.meta.url)));
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,metro:{links:[],gates:new Map()}};
const original=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,original),tiles=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),key=i+','+j,q=ground.lookup(i,j);
 if(!q.changed)return q.tile;
 if(!tiles.has(key))tiles.set(key,measuredTile(ground,area,i,j));
 return tiles.get(key)
}});
import * as drivingGround from '../site/city2d-drive-ground.js';
import {models} from '../site/city2d-vehicles.js';
import {createDrivingLook} from '../site/city2d-projection.js';

const {clearDriveHull,approachDriveFixture,streetDriveBoxes}=drivingGround;
const model=models.sedan,from={x:7901047,y:8324928,heading:0},to={x:from.x+4,y:from.y,heading:0};
const tile=world.at(streetX(9406),streetY(11562));
const rawSource=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const code=rawSource.slice(rawSource.indexOf('       let movingContact=null'),rawSource.indexOf('       throttle=0;break',rawSource.indexOf('       let movingContact=null')));
function harness(){
 let x=from.x,y=from.y,hullAngle=0,nx=to.x,ny=to.y,now=0,driveCameraContactUntil=0,staticContactUntil=0,brakeUntil=0,wheelRoll=0,garage={distance:0};
 const world63OwnerPlay=true,direction=1,messages=[],performance={now:()=>now},tell=m=>messages.push(m),drivenStreetModel=()=>model;
 const fixedFixtureCue=drivingGround.createDriveFixtureCue();
 const clearRoad=(a,b,h)=>clearDriveHull(world,model,a,b,h),carContactAt=()=>null,stopOnVehicleContact=()=>assert.fail('no moving contact');
 return eval(`({probe(t,p=from,q=to){now=t;x=p.x;y=p.y;nx=q.x;ny=q.y;hullAngle=p.heading;fixedFixtureCue.observe(model,x,y,hullAngle);
`+code+`
return {x,y,staticContactUntil,driveCameraContactUntil,brakeUntil,travelled:garage.distance,prompts:messages.length}},observe(p){fixedFixtureCue.observe(model,p.x,p.y,p.heading)},contact(t){return t<driveCameraContactUntil}})`);
}
test('real measured retained street fixture repeats physical stop without renewing its impact camera or toast',()=>{
 assert.ok(streetDriveBoxes(tile).some(b=>b.slice(0,4).join()=== '51,284,6,8'));
 assert.ok(clearDriveHull(world,model,from.x,from.y,0));assert.equal(clearDriveHull(world,model,to.x,to.y,0),false);
 assert.deepEqual(approachDriveFixture(world,model,from,to,()=>true),from);
 const h=harness(),first=h.probe(100);
 assert.equal(first.x,from.x);assert.equal(first.y,from.y);assert.equal(first.travelled,0);assert.equal(first.brakeUntil,280);assert.equal(first.driveCameraContactUntil,650);
 const again=h.probe(700);assert.equal(again.x,from.x);assert.equal(again.y,from.y);
 assert.equal(again.brakeUntil,880);assert.equal(again.staticContactUntil,1250);
 assert.equal(again.prompts,1);assert.equal(again.driveCameraContactUntil,650);
 assert.equal(h.probe(1300).prompts,1);
 const escape={...from,x:from.x-20};
 assert.ok(clearDriveHull(world,model,escape.x,escape.y,0));
 h.observe(escape);
 const returned=h.probe(1400);assert.equal(returned.prompts,2);assert.equal(returned.driveCameraContactUntil,1950);
});
test('real camera projection does not pin again after the same fixed fixture is probed',()=>{
 const h=harness(),camera=createDrivingLook(),sample=(t,speed)=>camera.sample(t,{active:true,heading:0,speed,scale:1.5,contact:h.contact(t)});
 for(let t=-1000;t<=0;t+=16)sample(t,600);
 h.probe(16);
 let end;
 for(let t=16;t<=592;t+=16)end=sample(t,0);
 assert.ok(Math.hypot(...end)>.2);
 h.probe(608);
 assert.ok(Math.hypot(...sample(608,0))<Math.hypot(...end));
});
test('the original bounded prefix and zero false fixture authority on unproved ground remain',()=>{
 let boxes=null;
 assert.deepEqual(approachDriveFixture(world,model,from,to,()=>true,m=>boxes=m),from);
 assert.equal(boxes?.size,1);const [id]=boxes.keys();assert.equal(id,[tile.x+51,tile.y+284,6,8].join(':'));
 let wrong=null;const invalid={...from,x:from.x-12};
 assert.equal(approachDriveFixture(world,model,invalid,{...invalid,x:invalid.x-4},()=>true,m=>wrong=m),null);
 assert.equal(wrong,null);
 const oldOverlap=to;assert.equal(approachDriveFixture(world,model,oldOverlap,{...oldOverlap,x:oldOverlap.x+4},()=>true,m=>wrong=m),null);
 assert.equal(wrong,null);
});
