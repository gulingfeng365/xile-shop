import {services} from '../../site/city2d-associations.js';
import {readDutySceneMemberAsync} from './world63-occupation-duty-scene.mjs';
import {roleWorkstation} from './world63-occupation-pilot-scene-v2.mjs';
import {createBoundServiceReaders} from './world63-pop-media-owner.mjs';
export const hospitalityScope=Object.freeze({pilotId:'trial-meals-city1',epoch:'synthetic.pop.meals.city1.v1',mode:'isolated-nonplayer-v1'});
export const hospitalityEmployer='pilot:trial-meals-city1:meal-counter',hospitalityBootstrap=Symbol('operator approved independent meal order');
const city=1,sector=6,site={city,sector,plotId:'district-1-6',floor:1},epoch=hospitalityScope.epoch;
const menu=services.find(s=>s.name==='餐饮服务'&&s.effect==='meal'&&s.sector===sector);
const guard="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-meals-city1' AND epoch='synthetic.pop.meals.city1.v1' AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND (lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions') OR lower(name) GLOB 'pop_pilot_retail_*' OR lower(name) GLOB 'pop_media_*' OR lower(name) GLOB 'pop_logistics_*'))";
const fence="EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=? AND world_version=? AND scene_rev=? AND world_ms=? AND scope='private-pop-duty-d1-v1')";
const read=(db,s,...a)=>db.prepare(s).bind(...a).first(),no=reason=>({ok:false,reason,formal:false});
export async function seedHospitalityOrder(db,approval){
 if(approval!==hospitalityBootstrap||!menu||menu.price!==10)return no('meal-bootstrap-not-approved');
 try{const r=await read(db,`INSERT INTO pop_hospitality_order SELECT ?,?,?,?,?,?,?,? WHERE ${guard} ON CONFLICT DO NOTHING RETURNING epoch`,epoch,city,menu.item,2,menu.price,4,3,8);return {ok:!!r,formal:false}}catch{return no('meal-pilot-unavailable')}
}
export function openHospitality(db){
 async function view(){
  try{
   const r=await read(db,`SELECT o.*,coalesce((SELECT max(stage) FROM pop_hospitality_receipt WHERE epoch=o.epoch),0) n FROM pop_hospitality_order o WHERE epoch=? AND ${guard}`,epoch);
   if(!r)return no('private-order-unavailable');
   const expense=r.n>=2?r.ingredient_cost*r.portions:0,revenue=r.n===3?r.price*r.portions:0;
   return {ok:true,formal:false,payable:false,product:r.product,portions:r.portions,unitPrice:r.price,stage:['awaiting-order','accepted','prepared','delivered'][r.n],receipts:r.n,
    stock:{ingredients:r.ingredients-(r.n>=2?r.portions:0),inKitchen:r.n===2?r.portions:0,served:r.n===3?r.portions:0},
    syntheticMoney:{currency:'联邦币',escrow:r.price*r.portions-revenue,enterprise:r.opening_float-expense+revenue,supplier:expense,revenue,cost:expense,net:revenue-expense}};
  }catch{return no('meal-order-unavailable')}
 }
 async function action(input,role){
  const mapping={accept:['cashier',1,1],prepare:['baker',0,2],deliver:['cashier',1,3]},op=mapping[input?.action];
  if(!op||op[0]!==role||Object.keys(input).length!==1)return no('meal-action-not-admitted');
  try{
   const b=await createBoundServiceReaders(db,hospitalityScope,hospitalityEmployer,[0,1]);if(!b)return no('private-duty-unavailable');
   const h=await b.readers.readHead(),d=await readDutySceneMemberAsync(b.map,{index:b.roleIndices[op[1]],epochId:h.epochId,expectedVersion:h.worldVersion,worldMs:h.worldMs},b.readers);
   const desk=roleWorkstation(b.map,site,'base:'+op[1]);
   if(!d?.confirmedOnDuty||d.intent!=='work'||d.room!==desk?.room||d.employerId!==hospitalityEmployer||d.roleKey!=='base:'+op[1]||d.sceneRevision!==h.sceneRevision||Math.hypot(d.x-desk.position[0],d.y-desk.position[1])>4)return no('at-workstation-required');
   const stage=op[2];let prior='',extra=[];
   if(stage===2){prior=" AND EXISTS(SELECT 1 FROM pop_hospitality_receipt WHERE epoch=o.epoch AND stage=1 AND cid<>? AND actor<>? AND shift_start=? AND employer_rev=? AND performed_at<=?) AND o.ingredients>=o.portions";extra=[d.cid,d.id,d.shiftStart,d.employerRevision,h.worldMs]}
   if(stage===3){prior=" AND EXISTS(SELECT 1 FROM pop_hospitality_receipt WHERE epoch=o.epoch AND stage=1 AND cid=? AND actor=? AND gen=? AND assignment_rev=? AND shift_start=? AND employer_rev=? AND performed_at<=?) AND EXISTS(SELECT 1 FROM pop_hospitality_receipt WHERE epoch=o.epoch AND stage=2 AND cid<>? AND actor<>? AND shift_start=? AND employer_rev=? AND performed_at<=?)";extra=[d.cid,d.id,d.generation,d.assignmentRevision,d.shiftStart,d.employerRevision,h.worldMs,d.cid,d.id,d.shiftStart,d.employerRevision,h.worldMs]}
   const r=await read(db,`INSERT INTO pop_hospitality_receipt SELECT o.epoch,?,?,?,?,?,?,?,?,? FROM pop_hospitality_order o WHERE o.epoch=? AND ${guard} AND ${fence}${prior} ON CONFLICT(epoch,stage) DO NOTHING RETURNING stage`,stage,d.cid,d.id,d.generation,d.assignmentRevision,d.employerRevision,d.shiftStart,h.worldMs,h.sceneRevision,epoch,epoch,h.worldVersion,h.sceneRevision,h.worldMs,...extra);
   return r?view():no('meal-receipt-not-applied');
  }catch{return no('private-meal-unavailable')}
 }
 return {view,action};
}
