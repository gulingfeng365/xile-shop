// CITY_NATIONAL=1 node tools/city2d-road-mixed-stress.mjs [seconds first end]
// Same 25 fps simulation as the player-facing replay. Report unsupported
// junctions separately so they cannot inflate the passing sample count.
import {streetReplay} from '../site/city2d-road-view.js';
import {wards} from '../site/city2d-atlas.js';
import {national} from '../site/city2d-grid.js';
const [seconds=300,first=0,end=wards.length]=process.argv.slice(2).map(Number);
if(!national||![seconds,first,end].every(Number.isSafeInteger)||first<0||first>=end||
 end>wards.length||seconds<1||seconds>300)throw Error('Invalid national replay range');
for(let ward=first;ward<end;ward++){
 const city=wards[ward].city;
 try{
  let last;
  for(const frame of streetReplay(city,ward%30,true)){
   last=frame;
   if(!frame.person||frame.elapsed>=seconds)break
  }
  const {stats:s,elapsed,person}=last;
  const incident=!!(s.contacts||s.red||s.busRed||s.lost||s.stall||s.insideSpawn);
  const idle=!!person&&seconds>=60&&(!s.exit||!s.crossed);
  console.log(JSON.stringify({ward,city,...s,elapsed,unsupported:!person,incident,idle,delay:s.maxWait>30}));
  if(incident||idle)process.exitCode=1
 }catch(error){
  console.log(JSON.stringify({ward,city,error:error.message}));
  process.exitCode=1
 }
}
