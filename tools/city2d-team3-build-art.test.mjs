import test from 'node:test';
import assert from 'node:assert/strict';
import {generate,validate,rect,rooms,delta,restore} from '../site/city2d-build-model.js';
import {paintHome} from '../site/city2d-build-art.js';

function render(plan,off){
 const labels=[],lights=[],fills=[];
 let depth=0;
 const ctx=new Proxy({
  save(){depth++},restore(){assert.ok(depth>0);depth--},
  fill(){fills.push(this.fillStyle)},
  fillText(name,x,y,max){if(name!=='出 门 ↓')labels.push({name,x,y,width:max+12})},
  createRadialGradient(...args){lights.push(args);return {addColorStop(){}}}
 },{get:(o,k)=>o[k]??(()=>{})});
 const before=structuredClone(plan);
 paintHome(ctx,plan,off);
 assert.deepEqual(plan,before);
 assert.equal(depth,0);
 return {labels,lights,fills};
}

function checkLabels(plan,labels){
 const obstacles=plan.items.filter(i=>!i.stored).map(rect);
 for(const {x,y,vertical,length} of plan.walls)obstacles.push([x,y,vertical?8:length,vertical?length:8]);
 obstacles.push([371,475,98,53]);
 assert.deepEqual(labels.map(l=>l.name),rooms(plan).map(q=>plan.labels[q.id]).filter(Boolean));
 for(const {name,x,y,width} of labels){
  assert.ok(x-width/2>=30&&x+width/2<=810&&y-12>=90&&y+12<=525&&width>=28,name);
  for(const [u,v,w,h] of obstacles)
   assert.ok(x+width/2<=u||x-width/2>=u+w||y+12<=v||y-12>=v+h,name);
  obstacles.push([x-width/2,y-12,width,24]);
 }
}

test('restored labels stay in the correct rooms without obscuring furniture, partitions or exit',()=>{
 for(let i=0;i<9;i++){
  const unit='art-'+i,plan=generate(unit);
  assert.deepEqual(render(plan).labels,[]);
  plan.labels={'30_90':'卧室','288_90':'会客与用餐','30_308':'阅读角'};
  assert.equal(validate(plan),'');
  const copy=restore(unit,delta(unit,plan)),{labels}=render(copy);
  checkLabels(plan,labels);
  const [bed,main,reading]=labels;
  assert.ok(bed.x<280&&bed.y<300&&main.x>288&&reading.x<280&&reading.y>308);
 }
});

test('a long title in a narrow room stays on its own side of an open doorway',()=>{
 const plan=generate('narrow');
 plan.items=[];
 plan.walls=[{id:'w',x:98,y:90,length:435,vertical:true,door:217}];
 plan.labels={'30_90':'沿窗布置的储物走廊','106_90':'客厅'};
 assert.equal(validate(plan),'');
 const {labels}=render(plan);
 checkLabels(plan,labels);
 assert.ok(labels[0].x+labels[0].width/2<=98);
});

test('the lamp halo follows the head through all four rotations and disappears on switch-off or storage',()=>{
 const plan=generate('lamp'),lamp=plan.items.find(i=>i.kind==='lamp');
 for(const [r,[dx,dy]] of [[8,0],[16,8],[8,16],[0,8]].entries()){
  lamp.r=r;
  const x=lamp.x+dx,y=lamp.y+dy,on=render(plan),off=render(plan,new Set([lamp.id]));
  assert.deepEqual(on.lights,[[x,y,2,x,y,66]]);
  assert.deepEqual(off.lights,[]);
  assert.ok(on.fills.includes('#ffdb66')&&!off.fills.includes('#ffdb66'));
 }
 lamp.stored=true;
 assert.deepEqual(render(plan).lights,[]);
});
