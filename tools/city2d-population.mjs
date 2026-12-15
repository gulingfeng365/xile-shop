// Population audit and hot neighborhood samples. Run without a browser workload.
import assert from 'node:assert/strict';
import {wards,villages} from '../site/city2d-atlas.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {routineScene,identity,populationPerBlock,routinePhase} from '../site/city2d-routine.js';

const map=expand(region(simulate(0)),0,()=>{});
const addresses=new Set();
const sample=area=>{
 const r=area.village?2:6,size=area.village?5:12;
 for(let x=0;x<size;x++)for(let y=0;y<size;y++){
  const i=area.i-r+x,j=area.j-r+y,t=map.at(i*width,originY(j));
  if(t.place?.area&&t.stops[t.lots[1]?.plotId]&&t.stops[t.lots[0]?.plotId])addresses.add(i+'-'+j);
 }
};
for(const a of [...wards,...villages])sample(a);
const times=[0,3200000,34000000,68500000];
const tiles=[[69,4],[70,4],[69,5],[70,5]].map(([i,j])=>map.at(i*width,originY(j)));
for(const size of [9,populationPerBlock]){
 const started=performance.now(),phases=Array(8).fill(0);
 let count=0;
 for(const address of addresses){
  for(let k=0;k<size;k++){
   const person=identity('local-'+address+'-'+k);
   assert.ok(person);
   phases[routinePhase(person,3600000).index]++;
   count++;
  }
 }
 const enumeration=performance.now()-started;
 if(size===populationPerBlock)assert.ok(count>=300000);
 const samples=[];let peak=0;
 for(let i=0;i<1040;i++){
  const stamp=performance.now(),now=times[i%4]+i*1500;
  const scene=routineScene(map,tiles,'street',[],now,{},size);
  if(i>=40)samples.push(performance.now()-stamp);
  peak=Math.max(peak,scene.length);
 }
 samples.sort((a,b)=>a-b);
 console.log(JSON.stringify({blocks:addresses.size,count,at9am:phases,enumerateMs:+enumeration.toFixed(2),visibleTiles:4,peakPedestrians:peak,
  sampleCount:samples.length,medianMs:+samples[499].toFixed(3),p95Ms:+samples[949].toFixed(3)}));
}
