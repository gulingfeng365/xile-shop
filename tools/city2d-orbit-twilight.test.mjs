import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate,originY,width}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {camera,footprint,hitFace,streetscape}=await import('../site/city2d-orbit.js');
const {groundPitch}=await import('../site/city2d-projection.js');
const {createWorldSceneClock,nightLighting}=await import('../site/city2d-world-calendar.js');
const world=expand(region(simulate(0)),0,()=>{});
const tile=world.at(7896194,8345850);
const lot=tile.towers.find(l=>l.plotId==='road-965793356');
const onlyTower={...tile,lots:[lot],trees:[],center:false};
const a=Math.PI/4,w=390,h=720;
const hour=3_600_000;
function canvas(label){
 const operations=[],storage={globalAlpha:1,globalCompositeOperation:'source-over'},stack=[];
 const c=new Proxy({
  save(){stack.push({...storage})},restore(){Object.assign(storage,stack.pop())},
  drawImage(image,...args){operations.push(['paint',image.id,storage.globalAlpha,storage.globalCompositeOperation,...args])},
  fillRect(...args){operations.push(['fill',storage.fillStyle,storage.globalCompositeOperation,...args])},
  createRadialGradient(...args){operations.push(['reveal',...args]);return {addColorStop(){}}}
 },{get(t,k){return t[k]??storage[k]??(()=>{})},set(_t,k,v){storage[k]=v;return true}});
 return {id:label,getContext:()=>c,operations};
}
function phase(start,delta){
 const c=createWorldSceneClock();
 assert.ok(c.observe({worldMs:(start-8)*hour,paused:false,rate:1.5,revision:1,protocol:'world63-dual-phase-v1',motionMs:1500},null,0));
 return nightLighting(c.preciseHour((.75*hour+delta)/1.5));
}
test('the actual angled city tower keeps its hit faces and blends its two cached window atlases',()=>{
 assert.equal(lot.name,'杏花商街金融中心17号楼');assert.equal(lot.tower.floors,14);
 const all=[];
 globalThis.document={createElement(tag){assert.equal(tag,'canvas');const page=canvas('cache-'+all.length);all.push(page);return page}};
 const tree=canvas('tree');const output=canvas('street');
 let fade=false;
 const paint=streetscape({treeStamp:()=>tree,frontStamp:()=>tree,trees:[],original:tree,fade:()=>fade});
 const x=tile.x+lot.u,y=tile.y+lot.v-footprint(lot)*.6;
 const cam=camera(a,x,y,w,h,1,0,0);
 const actors=[{x,y,focus:[[x,y]],draw(){}}];
 const render=(mix,rail=null)=>paint(output.getContext(),[onlyTower],cam,x,y,mix,w,h,actors,100,rail);
 const day=render(0),night=render(1);
 assert.deepEqual(night,day);
 const face=day.find(q=>q.id===lot.plotId),[m,n]=face.points.reduce(([i,j],[u,v])=>[i+u/face.points.length,j+v/face.points.length],[0,0]);
 assert.equal(hitFace(day,m,n),lot.plotId);
 assert.equal(all[0].operations.some(p=>p[0]==='fill'&&p[1]==='#ffe19c'),false);
 assert.equal(all[2].operations.some(p=>p[0]==='fill'&&p[1]==='#ffe19c'),true);
 const sourceCount=all.length;
 fade=true;
 for(const start of [18,29])for(const delta of [-1000,1000]){
  const mix=phase(start,delta);
  assert.deepEqual(render(mix),day);
  assert.equal(all.length,sourceCount+1,'only one new composite buffer, not an atlas for each frame');
  const scratch=all.at(-1).operations;
  assert.deepEqual(scratch.filter(op=>op[0]==='paint').slice(-2).map(op=>op.slice(1,4)),[
   ['cache-1',1-mix,'source-over'],['cache-3',mix,'lighter']
  ]);
  assert.ok(scratch.some(op=>op[0]==='reveal'),'obscured nearby user is still revealed');
 }
 let rails=0;
 const mix=phase(18,1000);
 assert.deepEqual(render(mix,{alignment:{project:()=>({axis:0,cross:1})},draw(){rails++}}),day);
 assert.equal(rails,1,'train canvas still draws the physical track separately');
});
test('both the angled world and the train landscape receive the precise shared visual light',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(source,/orbitDraw\(ctx,blocks,cam,x,y,lighting\(\),size.w,size.h\+2\*deckHeight,coaches,t/);
 assert.match(source,/orbitDraw\(ctx,extra,cam,x,y,nightMix,w,h,actors,t\)/);
});
