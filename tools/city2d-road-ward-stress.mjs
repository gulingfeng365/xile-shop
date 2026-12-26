// CITY_NATIONAL=1 node tools/city2d-road-ward-stress.mjs [fps seconds first end]
// Choose one reproducible junction per ward, preserving the city replay
// start and phase for the original 63 comparison runs.
import {run} from './city2d-road-junction.mjs';
import {wards} from '../site/city2d-atlas.js';
const [fps=15,seconds=120,first=0,end=wards.length]=process.argv.slice(2).map(Number);
if(![fps,seconds,first,end].every(Number.isSafeInteger)||first<0||first>=end||
 end>wards.length||fps<1||seconds<1)throw Error('Invalid replay range');
for(let ward=first;ward<end;ward++){
 const {city,i,j}=wards[ward];
 const sample=ward%30===0?city:ward+63;
 try{
  const r=run(i+1,j+2,fps,seconds,1800000000000+sample*127,sample%4*45);
  const incident=!!(r.red||r.busRed||r.lost||r.stall||r.insideSpawn);
  console.log(JSON.stringify({ward,city,...r,incident,idle:!r.exit,delay:r.maxWait>30}));
  if(incident)process.exitCode=1
 }catch(error){
  console.log(JSON.stringify({ward,city,i:i+1,j:j+2,error:error.message}));
  process.exitCode=1
 }
}
