import {blocksOtherSimulationMotion} from './world63-isolated-simulation-intent.mjs';
import {lakePath} from './world63-regional-lake-owner.mjs';
// Prevent asynchronous intent parsing in separate mixins from overlapping
// their physical mutations. Only the already authenticated isolated owner
// uses this dispatch. No ordinary routing or account authorization changes.
export function independentOwnerDispatch(owner){
 let busy=false;
 return {async fetch(req){
  if(busy)return Response.json({ok:false,code:'isolated-owner-in-use'},{status:409,headers:{'Cache-Control':'private, no-store'}});
  busy=true;
  try{if(req.method!=='GET'&&new URL(req.url).pathname!==lakePath&&await blocksOtherSimulationMotion(owner.outer))return Response.json({ok:false,code:'simulation-command-active'},{status:409,headers:{'Cache-Control':'private, no-store'}});return await owner.fetch(req)}finally{busy=false}
 },async alarm(){if(!busy&&!await blocksOtherSimulationMotion(owner.outer))return owner.alarm()}}
}
