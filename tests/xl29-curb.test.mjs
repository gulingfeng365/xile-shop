import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nextProvenWalkingChunk} from '../site/city2d-traffic-clock.js';
import {occupiedLanding,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {nextFootSegment,outwardFootSegment,roadsideWalkingPath,findFootPath} from '../site/city2d-journey-guide.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const section=(a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('));
const start=Function('ctx','target','with(ctx){'+section('route','plan')+section('startFootSegment','updateBridgeApproach')+';return startFootSegment(target)}');
function scene(){
 const proof={points:[[160,100],[200,100]]};
 const point={name:'杏花商街',x:200,y:100,exactBusPoint:true,walkingProof:proof};
 const marker={x:200,y:100,name:point.name,station:{point},mode:'步行'};
 const ctx={x:100,y:100,watching:false,world63OwnerPlay:true,world:{w:1600,at:()=>({})},nav:'',path:[],refresh(){},
  occupiedLanding,pedestrianVehicleBlocked,nextFootSegment,outwardFootSegment,roadsideWalkingPath,findFootPath,nextProvenWalkingChunk,
  roadBodies:[{x:160,y:100,halfLength:12,halfWidth:10,c:1,s:0}],pedestrianRoadPlace:()=> 'road',
  walkable:(x,y)=>x>0&&y>0&&x<1600&&y<1600,silverRightSurvey:{relevant:()=>false},UI_PATH_SLICE_MS:100,
  autoTrip:{scope:'a',leg:{from:marker.name},state:'approach'},society:{visualReturnScope:()=>'a',sessionRejected:()=>false}};
 return {ctx,marker,point,proof};
}
test('blocked last bend can replan to the same real curb',()=>{
 const {ctx,marker,point,proof}=scene();
 proof.points.pop();
 const path=start(ctx,marker);
 assert.ok(path?.length);
 assert.equal(point.walkingProof,undefined);
 let prev=[100,100];
 for(const p of path){assert.equal(pedestrianVehicleBlocked(ctx.roadBodies,...prev,...p),false);prev=p}
 assert.deepEqual(prev,[200,100]);
 assert.equal(ctx.autoTrip.state,'approach');
 assert.equal(ctx.x,100);
});
for(const [name,edit] of Object.entries({
 sealed:({ctx})=>ctx.walkable=(x,y)=>Math.abs(y-100)<3,
 changed:({ctx})=>ctx.autoTrip.scope='b',
 rejected:({ctx})=>ctx.society.sessionRejected=()=>true,
 waiting:({ctx})=>ctx.autoTrip.state='wait',
 other:({marker})=>marker.name='other',
 ordinary:({point})=>point.exactBusPoint=false,
 differentCurb:({point})=>point.x++,
 initial:({marker})=>Object.assign(marker,marker.station.point,{station:null}),
 authored:({ctx,proof})=>Object.assign(ctx,{silverRightSurvey:{relevant:()=>true},silverRightWalkFor:()=>proof,silverRightPlatform:()=>null,silverRightBus:{stops:[{}]}})
}))test(name+' keeps proof and refuses fallback',()=>{
 const s=scene();s.proof.points.pop();edit(s);
 assert.equal(start(s.ctx,s.marker),null);assert.equal(s.point.walkingProof,s.proof);
});
test('actual 8.25 pixel footprint escapes edge overlap without crossing vehicle',()=>{
 const {ctx,marker}=scene();ctx.x=140;
 const path=start(ctx,marker);
 assert.ok(path[0][0]<140);
 assert.equal(occupiedLanding(ctx.roadBodies,...path[0]),false);
 assert.equal(pedestrianVehicleBlocked(ctx.roadBodies,140,100,...path[0]),false);
});
