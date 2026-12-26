// Private simulation step for the single-life lake trial. Only the server's
// movement loop may create a window from a known authoritative deep-water
// pose. Neither an HTTP position nor a pair of presence records is a seed.
import {physique} from '../../site/city2d-body.js';
import {footGait} from '../../site/city2d-journey-guide.js';
import {lakePace} from '../../site/city2d-geometry.js';
import {sceneCondition} from './player-scene-condition.mjs';
import {waterClockRunning,world63WaterHazardRules} from './world63-water-hazard.mjs';

const positive=v=>Number.isSafeInteger(v)&&v>0;
const running=c=>waterClockRunning(c)&&Number.isSafeInteger(c.revision)&&c.revision>=0;
const phase=c=>c.motionMs??c.worldMs/50;
const pair=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);

export function beginTrialLakeMotion({trial,player,officialWorld,clock,anchor,version,exposureId,sequence}={}){
 if(!running(clock)||!positive(version)||!positive(sequence)||!trial?.uid||!trial.cid||
    typeof trial.uid!=='string'||typeof trial.cid!=='string'||!positive(trial.generation)||
    !player||trial.cid!==player.cid||trial.generation!==(player.generation??1)||
    player.incident||player.tram||player.railJourney||!positive(player.health)||player.health>100||
    !pair(anchor)||!officialWorld?.at||typeof exposureId!=='string'||!/^[-a-zA-Z0-9_:]{8,80}$/.test(exposureId))return null;
 const {uid:actor,cid,generation}=trial,from=clock.worldMs,origin=phase(clock);
 const {revision,protocol,rate}=clock;
 const trained=sceneCondition(player,from).swimTrained;
 const pace=footGait({stride:physique(player,from)}).walking*lakePace({kind:'deep'},trained);
 let last=from,motion=origin,start=Object.freeze([...anchor]),closed=false;
 const segments=[];
 const abort=()=>{closed=true;return false};
 return Object.freeze({
  // Each callback is a contiguous server simulation tick. The input steers,
  // but cannot supply an endpoint, elapsed time, depth, or character stats.
  step(next,axis){
   if(closed||!running(next)||next.revision!==revision||next.protocol!==protocol||next.rate!==rate||
      next.worldMs<=last||next.worldMs-from>world63WaterHazardRules.maxSampleMs||
      !pair(axis)||axis.some(v=>Math.abs(v)>1)||segments.length>=64)return abort();
   const dt=phase(next)-motion;
   // Reject missing simulation ticks. Calendar time and physical time can
   // differ, with at most one clock sample's integer rounding at either end.
   if(!(dt>0&&dt<=250)||Math.abs(next.worldMs-from-(phase(next)-origin)*rate)>rate+1)return abort();
   const scale=pace*dt/1000/Math.max(1,Math.hypot(...axis));
   const end=Object.freeze([start[0]+axis[0]*scale,start[1]+axis[1]*scale]);
   segments.push(Object.freeze({motion:axis[0]||axis[1]?'linear':'held',from:last,to:next.worldMs,start,end}));
   last=next.worldMs;motion=phase(next);start=end;
   return true;
  },
  // Compare with the host's post-integration tick. Never steer toward it.
  matchesFoot(foot){
   return !closed&&pair(foot)&&foot.every((v,i)=>Math.abs(v-start[i])<=1e-7);
  },
  cancel(){abort()},
  // The consumer must still check the full official lake geometry, every
  // segment, current clock, saved life, sequence and version in the trial.
  seal(){
   if(closed||!segments.length)return null;
   closed=true;
   const record=Object.freeze({actor,cid,generation,exposureId,sequence,worldVersion:version,
    clockRevision:revision,kind:'continuous-foot-immersion',room:'street',from,at:last,segments:Object.freeze(segments)});
   return Object.freeze({officialWorld,lookup:ref=>ref?.exposureId===exposureId&&
    ref.worldVersion===version&&ref.clockRevision===revision?record:null});
  }
 });
}
