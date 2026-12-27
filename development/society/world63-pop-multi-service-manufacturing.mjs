// Use actual #520 job, scene and manufacturing owners; only read the selected
// synthetic D1. Outer gateway authenticates real dedicated users and fixes role.
import {operator,inspector,manufacturingOwner} from './world63-pop-manufacturing-pilot.mjs';
import {manufacturingCareer} from './world63-pop-manufacturing-bootstrap.mjs';
const actors=Object.freeze({operator,inspector}),sceneOps={'start-commute':'startCommute','advance-commute':'advanceCommute','wait-for-shift':'waitForShift','check-in':'checkIn'},prior={mill:'receive',inspect:'mill',ship:'inspect'};
const fail=reason=>({ok:false,formal:false,reason});
export function createManufacturingServiceOwner(db){
 const service=manufacturingOwner(db),career=manufacturingCareer(db);
 async function get(role){
  if(!Object.hasOwn(actors,role))return fail('unknown-role');const view=await service.view();if(!view.ok)return fail('wrong-realm');
  const v=await career.scene.view(actors[role]),s=v.ok?v.scene:null;
  return {...view,role,scene:s?{phase:s.phase,room:s.room,walkedMetres:s.walkedMetres,confirmedOnDuty:s.confirmedOnDuty===true,waitingForShift:s.waitingForShift===true}:null};
 }
 async function action(q,role){
  if(!Object.hasOwn(actors,role)||!(await service.view()).ok)return fail('not-admitted');
  const {action:op,requestId}=q,selection=actors[role],input={requestId,selection};let r;
  if(op==='seek-work')r=await career.seek(input);
  else if(Object.hasOwn(sceneOps,op))r=await career.scene[sceneOps[op]](input);
  else{
   if(!(role==='inspector'?op==='inspect':['receive','mill','ship'].includes(op)))return fail('wrong-role');
   const old=await db.prepare('SELECT batch_id FROM pop_pilot_mfg_receipt WHERE request=?').bind(requestId).first();
   const batchId=old?.batch_id??(op==='receive'?'lot-'+(1+(await db.prepare("SELECT count(*) AS n FROM pop_pilot_mfg_receipt WHERE step='receive'").first()).n):(await db.prepare('SELECT p.batch_id FROM pop_pilot_mfg_receipt p WHERE p.step=? AND NOT EXISTS(SELECT 1 FROM pop_pilot_mfg_receipt n WHERE n.batch_id=p.batch_id AND n.step=?) ORDER BY p.before_rev LIMIT 1').bind(prior[op],op).first())?.batch_id);
   if(!batchId)return fail('no-eligible-batch');
   r=await service.perform({...input,step:op,batchId});
  }
  return r.ok?{...await get(role),replayed:r.replayed===true||r.replay===true}:fail(r.reason||r.code||'unavailable');
 }
 return {get,action};
}
