// Private simulation adapter only. No HTTP/heartbeat entry point. The host owns
// the authenticated tick reader and the one-use checkpoint from its foot loop.
// If no authoritative foot simulation is running there is no valid bootstrap.
import {beginTrialLakeMotion} from './world63-lake-motion.mjs';
import {settleTrialLake} from './world63-lake-trial.mjs';
import {classifyLakeSample,readWaterExposure} from './world63-water-hazard.mjs';

const same=(life,t)=>life?.uid===t.uid&&life.cid===t.cid&&life.generation===t.generation;
const reject=()=>({applied:false,reason:'uncertified-motion'});
const motion=c=>c.motionMs??c.worldMs/50;
export function createLakeStreamHost({trial,officialWorld,readTick,db}={}){
 if(!trial?.cid||!trial.uid||!Number.isSafeInteger(trial.generation)||trial.generation<1||
    typeof readTick!=='function'||!officialWorld?.at||!db?.prepare)return null;
 const scope=Object.freeze({uid:trial.uid,cid:trial.cid,generation:trial.generation});
 const read=()=>{
  const f=readTick();
  if(!same(f,scope)||!Array.isArray(f.foot)||f.foot.length!==2||
     !Number.isFinite(f.foot[0])||!Number.isFinite(f.foot[1])||f.room!=='street'||f.mode!=='foot'||!f.clock||
     !Number.isSafeInteger(f.tick)||f.tick<0)return null;
  return {...f,foot:[...f.foot],clock:{...f.clock}};
 };
 let active=null,high=-1,epoch=0;
 const stop=()=>{epoch++;active?.path.cancel();active=null;return false};
 return Object.freeze({
  begin(){
   if(active)return false;
   try{
    const f=read();
    if(!f||f.tick<=high||!f.player||f.player.generation!==scope.generation||
       classifyLakeSample(officialWorld.at(...f.foot),...f.foot)!=='deep-lake')return false;
    const last=readWaterExposure(f.player);
    if(last.conflict||last.rescue||last.at>f.clock.worldMs)return false;
    const exposureId=crypto.randomUUID(),sequence=last.sequence+1;
    const path=beginTrialLakeMotion({trial:scope,officialWorld,clock:f.clock,anchor:f.foot,
     player:f.player,version:f.version,exposureId,sequence});
    if(!path)return false;
    high=f.tick;
    active={path,exposureId,clock:f.clock,body:JSON.stringify(f.player),version:f.version,count:0};
    return true;
   }catch{return stop()}
  },
  // One input per consecutive server tick. Never backfill missed frames.
  steer(input){
   try{
    if(!active||!Array.isArray(input)||input.length!==2||Object.keys(input).length!==2||
       !Number.isFinite(input[0])||!Number.isFinite(input[1]))return stop();
    const f=read();
    if(!f||f.tick!==high+1||f.version!==active.version||
       JSON.stringify(f.player)!==active.body||!active.path.step(f.clock,[input[0],input[1]])||
       !active.path.matchesFoot(f.foot))return stop();
    high=f.tick;active.clock=f.clock;active.foot=f.foot;active.tick=f.tick;active.count++;
    return true;
   }catch{return stop()}
  },
  cancel:stop,
  async settle(){
   const s=active,issued=epoch;active=null;
   if(!s||s.count<3)return reject();
   try{
    const authority=s.path.seal();
    // Pin the exact player used for pace/training, including changes made
    // between simulation and SQLite read. The transaction checks it again.
    const stillCurrent=()=>{
     const f=read();
     return !!f&&epoch===issued&&f.tick===high&&f.tick===s.tick&&f.foot.every((v,i)=>v===s.foot[i])&&
      f.version===s.version&&JSON.stringify(f.player)===s.body&&f.clock.paused===false&&
      f.clock.revision===s.clock.revision&&f.clock.rate===s.clock.rate&&f.clock.protocol===s.clock.protocol&&
      f.clock.worldMs===s.clock.worldMs&&motion(f.clock)===motion(s.clock);
    };
    const guard={...authority,lookup:ref=>stillCurrent()?authority.lookup(ref):null};
    return await settleTrialLake(db,scope.uid,s.exposureId,{trial:scope,clock:s.clock,authority:guard,expectedBody:s.body,stillCurrent});
   }catch{return reject()}
  }
 });
}
