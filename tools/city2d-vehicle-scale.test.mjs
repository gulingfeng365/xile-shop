import test from 'node:test';
import assert from 'node:assert/strict';
import {groundPitch,heightFactor} from '../site/city2d-projection.js';
import {localLane,metre} from '../site/city2d-grid.js';
import {streetBearing} from '../site/city2d-orbit.js';
import {automobile,models,transitSize} from '../site/city2d-vehicles.js';
import {consist} from '../site/city2d-terminal.js';

function recorder(orbit){
 const points=[],stack=[];
 let tx=0,ty=0;
 const point=(x,y)=>points.push([tx+x,ty+y]);
 const gradient={addColorStop(){}};
 // The envelope is measured in the upright painter's local units.
 // Keep the wheel hub translations, before the camera scale and yaw.
 const target={orbit,save(){stack.push([tx,ty])},restore(){[tx,ty]=stack.pop()},
  translate(x,y){tx+=x;ty+=y},rotate(){},scale(){},
  beginPath(){},closePath(){},fill(){},stroke(){},rect(){},roundRect(){},arc(){},
  moveTo:point,lineTo:point,
  bezierCurveTo(x1,y1,x2,y2,x3,y3){point(x1,y1);point(x2,y2);point(x3,y3)},
  fillRect(x,y,w,h){point(x,y);point(x+w,y+h)},
  createLinearGradient(){return gradient},createRadialGradient(){return gradient}};
 return {balanced(){assert.deepEqual([stack.length,tx,ty],[0,0,0])},ctx:new Proxy(target,{get(object,key){return key in object?object[key]:()=>{}}}),points}
}

test('Vehicle, bus and train dimensions stay in the shared road and rail units',()=>{
 const lane=localLane;
 assert.equal(lane,3*metre);
 const sedanWidth=2*models.sedan[1];
 const ladderWidth=2*models['v-ladder'][1];
 const busWidth=transitSize['公交'][1];
 assert.ok(sedanWidth/lane>.45&&sedanWidth/lane<.56);
 assert.ok(ladderWidth/lane>.5&&ladderWidth/lane<.65);
 assert.ok(busWidth/lane>.5&&busWidth/lane<.7);
 assert.ok(Math.abs(consist.gauge/metre-1.435)<1e-9);
 assert.ok(Math.abs(consist.width/metre-3.35)<1e-9);
 assert.ok(consist.width>lane);
 console.log({laneMetres:lane/metre,sedanMetres:sedanWidth/metre,
  ladderMetres:ladderWidth/metre,busMetres:busWidth/metre,
  railGaugeMetres:consist.gauge/metre,trainWidthMetres:consist.width/metre});
});

test('Roof and work equipment stay attached through all sixteen street bearings',()=>{
 const frameStyles=['sedan','v-ladder','v-rescue'];
 for(const style of frameStyles){
  const [length,width,,height]=models[style];
  const envelope=Math.hypot(length+48,width+48)+height+160;
  for(let frame=0;frame<16;frame++){
   const {ctx,points,balanced}=recorder(streetBearing(frame));
   automobile(ctx,0,0,.37,'#327895',false,style,
    {working:frame%2===0,steer:frame%2?-.46:.46,time:frame*350});
   balanced();
   assert.ok(points.length>120,style+' frame '+frame+' should draw its body and fittings');
   for(const [x,y] of points){
    assert.ok(Number.isFinite(x)&&Number.isFinite(y),style+' frame '+frame+' has a non-finite point');
    assert.ok(Math.hypot(x,y)<envelope,style+' frame '+frame+' fitting escaped its chassis envelope');
   }
  }
 }
 // Camera wrap is a full turn; its vehicle heading must match north exactly.
 assert.deepEqual(streetBearing(0),2*Math.PI);
});

test('Steered front wheel geometry stays within the swept vehicle footprint',()=>{
 const [length,width,,height,,front]=models.sedan;
 for(let frame=0;frame<16;frame++){
  const {ctx,points,balanced}=recorder(streetBearing(frame));
  automobile(ctx,0,0,.37,'#b54e3a',false,'sedan',
   {steer:frame%2?-.46:.46,time:frame*300});
  balanced();
  const projectedRadius=Math.max(...points.map(([x,y])=>Math.hypot(x,y)));
  const bodyRadius=Math.hypot(length+8,width+8)+height+35;
  assert.ok(projectedRadius<bodyRadius,`frame ${frame}: front axle ${front}, half-width ${width}`);
 }
});

test('Wheel ellipses reuse cached paths while the vehicle moves',()=>{
 const PreviousPath2D=globalThis.Path2D;
 let constructed=0,commands=0;
 class RecordedPath2D{
  constructor(){constructed++}
  moveTo(){commands++}
  bezierCurveTo(){commands++}
  closePath(){commands++}
 }
 globalThis.Path2D=RecordedPath2D;
 try{
  const {ctx}=recorder(streetBearing(4));
  automobile(ctx,0,0,.37,'#b54e3a',false,'sedan');
  const first=constructed;
  assert.ok(first>0,'browser-capable path support builds reusable wheel ellipses');
  assert.ok(commands>=first*5,'each cached wheel ellipse contains its curved outline');
  automobile(ctx,140,70,.37,'#b54e3a',false,'sedan');
  assert.equal(constructed,first,'moving the car does not rebuild its local wheel paths');
 }finally{
  if(PreviousPath2D===undefined)delete globalThis.Path2D;
  else globalThis.Path2D=PreviousPath2D;
 }
});
