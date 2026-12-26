// Optional exact host hook. All identities come from existing server sessions.
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {scope,operator,inspector,manufacturingOwner,desk} from './world63-pop-manufacturing-pilot.mjs';
import {manufacturingCareer} from './world63-pop-manufacturing-bootstrap.mjs';
export const manufacturingPath='/api/world/world63/pop-manufacturing-pilot';
const hide=()=>Response.json({error:'工业制造试点未开放'},{status:404,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
const fail=reason=>({ok:false,formal:false,reason});
export function protectedManufacturing({authorize}={}){
 const sceneOps={'start-commute':'startCommute','advance-commute':'advanceCommute','wait-for-shift':'waitForShift','check-in':'checkIn'};
 const prior={mill:'receive',inspect:'mill',ship:'inspect'};
 const read=async(db)=>{const v=await manufacturingOwner(db).view();if(!v.ok)return v;
  const c=manufacturingCareer(db),workers=[];for(const id of [operator,inspector]){const s=await c.scene.view(id);const p=s.ok?s.scene:null;
   workers.push({selection:id,role:id===operator?'操作工':'质检员',appointed:s.ok===true,scene:p?{phase:p.phase,room:p.room,walkedMetres:p.walkedMetres,crossedDoors:p.crossedDoors,atMachine:id===operator&&p.phase==='arrived'&&p.room===desk.room&&p.x===460&&p.y===250,scheduledNow:p.scheduledNow===true,waitingForShift:p.waitingForShift===true,confirmedOnDuty:p.confirmedOnDuty===true}:null});}
  return {...v,workers};};
 const actions=Object.create(null);
 for(const op of ['seek-work',...Object.keys(sceneOps),'receive','mill','inspect','ship'])actions[op]=async(db,_s,input)=>{
  if(![operator,inspector].includes(input.selection))return fail('unknown-worker');
  const svc=manufacturingOwner(db);if(!(await svc.view()).ok)return fail('wrong-realm');let r;
  if(op==='seek-work'||Object.hasOwn(sceneOps,op)){const c=manufacturingCareer(db);r=op==='seek-work'?await c.seek(input):await c.scene[sceneOps[op]](input);}
  else{const known=await db.prepare('SELECT batch_id FROM pop_pilot_mfg_receipt WHERE request=?').bind(input.requestId).first();
   const batchId=known?.batch_id??(op==='receive'?'lot-'+(1+(await db.prepare("SELECT count(*) AS n FROM pop_pilot_mfg_receipt WHERE step='receive'").first()).n):
    (await db.prepare('SELECT p.batch_id FROM pop_pilot_mfg_receipt p WHERE p.step=? AND NOT EXISTS(SELECT 1 FROM pop_pilot_mfg_receipt s WHERE s.batch_id=p.batch_id AND s.step=?) ORDER BY p.before_rev LIMIT 1').bind(prior[op],op).first())?.batch_id);
   if(!batchId)return fail('no-eligible-batch');
   r=await svc.perform({...input,batchId,step:op});}
  return r.ok?{...(await read(db)),replayed:r.replayed===true||r.replay===true}:fail(r.reason??r.code??'not-available');};
 return (req,env)=>{
  const url=new URL(req.url),db=env?.POP_MFG_PILOT_DB,uid=env?.WORLD63_POP_MFG_UID;
  if(url.pathname!==manufacturingPath||typeof authorize!=='function'||env?.SOCIETY!=='enabled'||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.WORLD63_POP_MFG_ACTIVE!==scope.mode||env.WORLD63_POP_MFG_ID!==scope.pilotId||env.WORLD63_POP_MFG_EPOCH!==scope.epoch||!uid||!env.XILE_DB?.prepare||!db?.batch||!db?.prepare||Object.entries(env).some(([k,v])=>k!=='POP_MFG_PILOT_DB'&&v===db))return hide();
  url.pathname=occupationPilotPath;return occupationPilotGateway({authorize:()=>authorize(req,env),readView:read,actions})(new Request(url,req),{XILE_DB:env.XILE_DB,POP_PILOT_DB:db,WORLD63_POP_PILOT_ID:scope.pilotId,WORLD63_POP_PILOT_EPOCH:scope.epoch,WORLD63_POP_PILOT_UID:uid,WORLD63_POP_PILOT_ACTIVE:scope.mode});};
}
