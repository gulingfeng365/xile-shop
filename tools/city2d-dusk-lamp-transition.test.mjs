import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {drawStreetLight}=await import('../site/city2d-streets.js');
const {createWorldSceneClock,nightLighting}=await import('../site/city2d-world-calendar.js');
const world=expand(region(simulate(0)),0,()=>{});
const tile=world.at(8932356.5,7697160);
assert.equal(tile.key,222682643);
const p=tile.streetLights[0];
assert.deepEqual([p.x,p.y,p.height,p.reach],[216,337,54,110]);
const rgb=v=>v[0]==='#'?v.slice(1).match(/../g).map(n=>parseInt(n,16)):v.match(/\d+/g).map(Number);
const paint=mix=>{
 const calls=[],noop=()=>{},ctx={save:noop,restore:noop,translate:noop,beginPath:noop,
  moveTo:noop,quadraticCurveTo:noop,lineTo:noop,stroke:noop,fillRect(...rect){calls.push([rect,this.fillStyle]);}};
 drawStreetLight(ctx,p,tile.x+p.x,tile.y+p.y,mix);
 return {fixtures:calls.slice(0,-1),rect:calls.at(-1)[0],color:rgb(calls.at(-1)[1])};
};
const distance=(a,b)=>a.reduce((max,c,j)=>Math.max(max,Math.abs(c-b[j])),0);
test('real street lamp keeps its position and shape at dusk, sunrise and midnight',()=>{
 const lit=paint(true),unlit=paint(false);
 assert.deepEqual(lit.color,[255,217,132]);assert.deepEqual(unlit.color,[232,215,170]);
 for(const [h,goDark] of [[18.75,true],[5.75,false],[24,true]]){
  const hh=t=>((t%24)+24)%24;
  const left=nightLighting(hh(h-1/3600)),right=nightLighting(hh(h+1/3600));
  const oldA=paint(left>=.5),oldB=paint(right>=.5),newA=paint(left),newB=paint(right);
  assert.equal(distance(oldA.color,oldB.color),h===24?0:38);
  assert.ok(distance(newA.color,newB.color)<=1);
  assert.equal(newA.color[2]===newB.color[2]||(newA.color[2]>newB.color[2])===goDark,true);
  assert.deepEqual(newA.rect,lit.rect);assert.deepEqual(newB.fixtures,lit.fixtures);
 }
 const stops=[18,18.25,18.5,18.75,19,19.25,19.5];
 assert.deepEqual(stops.map(h=>paint(nightLighting(h)).color[2]),[170,167,160,151,142,135,132]);
});
test('official 1.5× projection and pause remain inputs, not part of the painter',()=>{
 const clock=createWorldSceneClock(),phase='world63-dual-phase-v1';
 assert.equal(clock.observe({worldMs:0,paused:false,rate:1.5,protocol:phase,motionMs:0,revision:1},
  {displayInstantMs:38700000,localIso:'1970-01-01T18:45:00.000+08:00',revision:'fixture'},1000),true);
 assert.equal(clock.worldMs(3000),3000);
 assert.equal(clock.preciseHour(3000),18.75+3/3600);
 assert.equal(clock.observe({worldMs:3000,paused:true,rate:0,protocol:phase,motionMs:2000,revision:2},null,3000),true);
 assert.equal(clock.worldMs(10000),3000);
 assert.deepEqual(paint(nightLighting(clock.preciseHour(3000))),paint(nightLighting(clock.preciseHour(10000))));
});
