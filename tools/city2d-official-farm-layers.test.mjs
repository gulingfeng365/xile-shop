// CITY_NATIONAL=1 node --test tools/city2d-official-farm-layers.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blockArt} from '../site/city2d-art.js';
import {outdoorFarmTrial,farmPresenceSite,inOutdoorFarmTrial} from '../site/city2d-farm-sites.js';
import {farmCropStage,drawFarmCrop} from '../site/city2d-farm-visual.js';
import {identity,locate,routinePhase,second} from '../site/city2d-routine.js';
import {create,view} from '../development/society/model.mjs';
import {readOfficialFarm} from '../development/society/world63-farm-read.mjs';
import {farmTrialConfig} from '../development/society/farm-trial.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const map=expand(region(simulate(0)),0,()=>{}),site=outdoorFarmTrial;
function record(){
 const commands=[];
 const ctx=new Proxy({},{
  get:(t,k)=>k in t?t[k]:
   k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):
   k==='measureText'?()=>({width:0}):(...args)=>commands.push([k,...args]),
  set:(t,k,val)=>{commands.push(['set',k,val]);t[k]=val;return true}
 });
 return {ctx,commands};
}
test('one actual mapped wheat plot has static farmland art and a separately growing recorded crop',()=>{
 const tile=map.at(site.x,site.y),lot=tile.lots.find(q=>q.plotId===site.id);
 assert.equal(lot?.terrain,'farmland');assert.equal(lot?.use,undefined);
 assert.equal(inOutdoorFarmTrial({room:'street',x:site.x,y:site.y}),true);
 assert.equal(farmPresenceSite({room:'street',x:site.x,y:site.y}),site.id);
 assert.equal(farmPresenceSite({room:'street',x:site.x+721,y:site.y}),null);
 const original=globalThis.document;
 function staticFrame(worldMs){
  const r=record();
  globalThis.document={createElement:()=>({getContext:()=>r.ctx})};
  blockArt({...tile,worldMs},false,1);
  // Six rows belonging specifically to the real plot, not other plantings.
  return {rows:r.commands.filter(([op,x,y,w,h])=>op==='roundRect'&&x===lot.u-105&&w===210&&h===16&&
   y>=lot.v-113&&y<=lot.v-113+5*19),commands:r.commands};
 }
 const at=50000000,duration=farmTrialConfig.cropMs;
 try{
  const before=staticFrame(at),after=staticFrame(at+duration);
  assert.equal(before.rows.length,6);
  assert.deepEqual(after.rows,before.rows);
  assert.deepEqual(after.commands,before.commands);
 }finally{
  if(original===undefined)delete globalThis.document;else globalThis.document=original;
 }
 const player='fixture-rural-grower',other='fixture-neighbor',recorded={startedAt:at,readyAt:at+duration,site:site.id};
 const seed={now:at,people:{[player]:{farmTrial:recorded},[other]:{}}},initial=structuredClone(seed);
 const stage=(worldMs,subject=player)=>farmCropStage(readOfficialFarm(seed,subject,
  {ok:true,uid:player,world:{processedMs:at},clock:{worldMs,paused:false}}));
 assert.equal(stage(at,other),null);
 const a=duration/3;
 for(const [since,expected,height,heads] of [[0,'sprout',5,0],[a-1,'sprout',5,0],[a,'green',10,0],[duration-1,'green',10,0],[duration,'ripe',15,21]]){
  const kind=stage(at+since),r=record();
  assert.equal(kind,expected);
  drawFarmCrop(r.ctx,kind,site);
  const stemHeights=r.commands.flatMap(([op,x,y],i)=>{
   const [prev,px,py]=r.commands[i-1]??[];
   return op==='lineTo'&&prev==='moveTo'&&x===px-1?[py-y]:[];
  });
  assert.equal(stemHeights.length,21);
  assert.equal(Math.min(...stemHeights),height);
  assert.equal(r.commands.filter(([op])=>op==='ellipse').length,heads);
 }
 assert.deepEqual(seed,initial,'read projection and drawing never commit crop or inventory state');
 console.log(site.id+' static six rows; managed 21 stems: 5/10/15 units with 21 wheat heads at maturity');
});

test('regular farm worker occupies the existing farm workplace, not the unrelated private crop bed',()=>{
 const p=identity('civic-50'),firms=view(create(0),'farm-crop-audit').firms;
 assert.equal(firms[p.firm].crew[p.slot].id,p.id);
 const phase=routinePhase(p,0).time;
 for(const k of [63.1,200,400,647.9]){
  const q=locate(map,p,Math.round((k-phase+1728)*second),firms);
  assert.equal(q.room,'district-0-10:1');
  assert.equal(inOutdoorFarmTrial(q),false);
 }
 console.log(p.id+' '+p.name+' '+p.job+' is visible in the farm unit during the roster window; no crop operator proof');
});
