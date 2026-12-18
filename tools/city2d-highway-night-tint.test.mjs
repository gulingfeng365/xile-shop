import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {nightLighting} from '../site/city2d-world-calendar.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const branch=source.match(/^  if\(roadTrip&&car&&!scene\)\{[\s\S]*?^  \}/m)?.[0];
assert.ok(branch);
const tint=source.match(/^const streetNightTint=.*;\nfunction paintHighwayNight\([\s\S]*?^\}/m)?.[0]??'';
const run=Function('nightLighting','hour','world63OwnerPlay','world63ReadOnly',tint+`
 const w=1140,h=690,roadTrip={},car=true,scene=null,zoom=1,yawAngle=0,x=0,y=0,t=0,wheelRoll=0;
 const garage={paint:0,selected:0},colors=['#fff'],cars=[[0,0,0,0,'sedan']],models={sedan:{10:8}};
 const transportTime=()=>0,liveryFor=()=>null,currentVehicleLights=()=>({}),localRegisteredPlate=()=>null;
 const lighting=()=>nightLighting(hour),drivingRegistered=null,treeStamp=null;
 const strokes=[],ctx={globalAlpha:.7,fillStyle:'original',save(){this.prior=[this.globalAlpha,this.fillStyle]},
  restore(){[this.globalAlpha,this.fillStyle]=this.prior},
  fillRect(...rect){strokes.push({rect,alpha:this.globalAlpha,color:this.fillStyle})}};
 const paintRoad=()=>{strokes.push('road')};
 function draw(){${branch}}
 draw();return {strokes,alpha:ctx.globalAlpha,color:ctx.fillStyle};
`);
test('formal highway applies the shared smooth night grade after the road scene',()=>{
 const day={strokes:['road'],alpha:.7,color:'original'};
 assert.deepEqual(run(nightLighting,12,true,false),day);
 assert.deepEqual(run(nightLighting,null,true,false),day);
 assert.deepEqual(run(nightLighting,23,false,false),day);
 for(const [hour,owner,readonly,alpha] of [[23,true,false,1],[23,false,true,1],[18.75,true,false,.5]]){
  const got=run(nightLighting,hour,owner,readonly);
  assert.deepEqual(got,{...day,strokes:['road',{rect:[0,0,1140,690],alpha,color:'#1523548c'}]});
 }
});
