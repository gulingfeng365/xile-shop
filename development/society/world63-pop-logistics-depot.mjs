// Event-sourced private freight ledger. One unique stamp transfers every cargo/cash leg.
import {readDutySceneMemberAsync} from './world63-occupation-duty-scene.mjs';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {address,industries} from '../../site/city2d-jobs.js';
export const logisticsScope=Object.freeze({pilotId:'trial-logistics-city1',epoch:'synthetic.pop.logistics.city1.v1',mode:'isolated-nonplayer-v1'});
export const logisticsEmployer='pilot:trial-logistics-city1:depot',logisticsBootstrap=Symbol('operator authorizes synthetic manifest only');
const {epoch}=logisticsScope,city=1,sector=8,bill='LOG-TEST-001',room=address(city,sector).id+':1',sku=industries[sector].product;
const guard="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-logistics-city1' AND epoch='synthetic.pop.logistics.city1.v1' AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND (lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions') OR lower(name) GLOB 'pop_pilot_retail_*' OR lower(name) GLOB 'pop_pilot_academic_*' OR lower(name) GLOB 'pop_pilot_clinic_*' OR lower(name) GLOB 'pop_pilot_cleaning_*' OR lower(name) GLOB 'pop_media_*'))";
const timeGuard="EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=? AND world_version=? AND scene_rev=? AND world_ms=? AND scope='private-pop-duty-d1-v1')";
const read=(db,s,...v)=>db.prepare(s).bind(...v).first(),no=reason=>({ok:false,reason,formal:false});
const roles={receive:[4],sort:[4],handoff:[4,2],sign:[2,3]},ops=Object.keys(roles);
export async function initLogisticsManifest(db,approval){
 if(approval!==logisticsBootstrap)return no('private-bootstrap-required');
 try{const r=await read(db,`INSERT INTO pop_logistics_manifest SELECT ?,?,?,?,?,?,?,? WHERE ${guard} ON CONFLICT DO NOTHING RETURNING bill`,bill,epoch,city,sku,4,12,4,8);return {ok:!!r,formal:false}}catch{return no('private-manifest-unavailable')}
}
export function openLogistics({db,scope,readers,roleIndices,map=pilotSceneMap()}={}){
 const bounds=[2,3,4];
 if(!db?.prepare||!readers?.readHead||!scope||!Object.keys(logisticsScope).every(k=>scope[k]===logisticsScope[k])||!bounds.every(i=>Number.isSafeInteger(roleIndices?.[i])&&roleIndices[i]>=0)||new Set(bounds.map(i=>roleIndices[i])).size!==3)throw Error('private freight owner required');
 const indices={...roleIndices};
 async function view(){
  const r=await read(db,`SELECT m.*,coalesce((SELECT max(step) FROM pop_logistics_stamp s WHERE s.bill=m.bill),0) AS n FROM pop_logistics_manifest m WHERE bill=? AND epoch=? AND city=? AND ${guard}`,bill,epoch,city);
  if(!r)return no('private-manifest-unavailable');
  const n=r.n,q=r.units,expense=n>=2?r.cost:0,revenue=n===4?r.fee:0;
  return {ok:true,formal:false,payable:false,bill:r.bill,product:r.sku,stage:['manifest','received','sorted','in-custody','signed'][n],stamps:n,units:q,
   cargo:{inbound:n===0?q:0,unsorted:n===1?q:0,rack:n===2?q:0,courier:n===3?q:0,recipient:n===4?q:0},
   syntheticMoney:{currency:'联邦币',escrow:r.fee-revenue,station:r.opening_float-expense+revenue,handling:expense,recognizedRevenue:revenue,recognizedCost:expense,net:revenue-expense}};
 }
 async function execute(op,scan){
  if(!Object.hasOwn(roles,op)||!scan||Object.keys(scan).length!==2||scan.bill!==bill||scan.units!==4)return no('wrong-bill-or-count');
  try{
   const h=await readers.readHead();if(!h||h.epochId!==epoch)return no('clock-unavailable');
   const people=await Promise.all(roles[op].map(i=>readDutySceneMemberAsync(map,{index:indices[i],epochId:epoch,expectedVersion:h.worldVersion,worldMs:h.worldMs},readers)));
   const target=op==='sign'?[520,250]:[420,250];
   if(!people.every((d,k)=>d?.ok&&d.confirmedOnDuty&&d.state==='working'&&d.room===room&&d.city===city&&d.sector===sector&&d.employerId===logisticsEmployer&&d.roleKey==='base:'+roles[op][k]&&d.cid.startsWith('npc-pilot:')&&d.sceneRevision===h.sceneRevision&&Math.hypot(d.x-target[0],d.y-target[1])<=30))return no('mapped-on-duty-workers-required');
   const [p,b]=people;if(b&&(b.cid===p.cid||p.id===b.id||p.employerRevision!==b.employerRevision||p.shiftStart!==b.shiftStart))return no('distinct-on-duty-signatories-required');
   const stage=ops.indexOf(op)+1;
   let prior='',extra=[];
   if(stage>1){const c=stage===4?'partner':'cid',g=stage===4?'partner_gen':'gen',id=stage===4?'partner_id':'worker',ar=stage===4?'partner_rev':'assignment_rev';
    prior=` AND EXISTS(SELECT 1 FROM pop_logistics_stamp WHERE bill=m.bill AND step=? AND ${c}=? AND ${g}=? AND ${id}=? AND ${ar}=? AND shift_start=? AND employer_rev=? AND at_ms<=?)`;
    extra=[stage-1,p.cid,p.generation,p.id,p.assignmentRevision,p.shiftStart,p.employerRevision,h.worldMs];}
   const s=await read(db,`INSERT INTO pop_logistics_stamp SELECT m.bill,?,?,?,?,?,?,?,?,?,?,?,?,? FROM pop_logistics_manifest m WHERE m.bill=? AND m.epoch=? AND m.city=? AND m.units=? AND ${guard} AND ${timeGuard}${prior} ON CONFLICT(bill,step) DO NOTHING RETURNING step`,stage,p.cid,p.generation,p.id,p.assignmentRevision,b?.cid??null,b?.generation??null,b?.id??null,b?.assignmentRevision??null,p.shiftStart,p.employerRevision,h.worldMs,h.sceneRevision,bill,epoch,city,scan.units,epoch,h.worldVersion,h.sceneRevision,h.worldMs,...extra);
   return s?await view():no('stamp-not-applied');
  }catch{return no('private-service-unavailable')}
 }
 return {view,execute};
}

