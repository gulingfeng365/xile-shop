// Future invitation path: the read proves both the old committed motion and
// the same current native foot/coverage. It never commands the existing shore
// assist, never asks the practice service, and never returns coordinates.
import {isolatedPracticeShoreRead} from './world63-lake-practice-shore.mjs';
import {isolatedLakeSceneCoverage} from './world63-lake-scene-operations.mjs';
const pad=7;
const clear=(p,b)=>!(p.x>=b.left-pad&&p.x<=b.right+pad&&p.y>=b.top-pad&&p.y<=b.bottom+pad);
export function isolatedScenePracticeShoreRead({enabled=false,env,owner,localScene,readLifeHead,...sources}={}){
 const check=isolatedLakeSceneCoverage({owner,localScene,readHead:readLifeHead});
 const on=enabled===true&&env?.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1'&&
  env.WORLD63_LAKE_PRACTICE==='isolated-v1'&&typeof localScene?.read==='function';
 return isolatedPracticeShoreRead({...sources,enabled:on,env,owner,readLifeHead,checkCurrentShore:async(head,receipt,near)=>{
  if(!near||head.blockerRevision!==receipt.blockerRevision||!Number.isSafeInteger(receipt.sceneFrameRevision)||
     head.frameRevision!==receipt.sceneFrameRevision||head.controlRevision!==receipt.sceneControlRevision)return false;
  // Needs coverage of the actual candidate bank and its approach, not a
  // footprint clipped to a single point.
  const {x,y,bank}=near;
  const bounds={left:Math.min(x,bank.x)-pad,right:Math.max(x,bank.x)+pad,
   top:Math.min(y,bank.y)-pad,bottom:Math.max(y,bank.y)+pad};
  const scene=await check({...head,clock:receipt.clock},bounds,{x,y});
  if(!scene||scene.blockerRevision!==receipt.blockerRevision)return false;
  const samples=Math.max(1,Math.ceil(Math.hypot(bank.x-x,bank.y-y)));
  for(let i=0;i<=samples;i++){
   const f=i/samples;
   if(!scene.boxes.every(b=>clear({x:x+(bank.x-x)*f,y:y+(bank.y-y)*f},b)))return false;
  }
  return true;
 }});
}
