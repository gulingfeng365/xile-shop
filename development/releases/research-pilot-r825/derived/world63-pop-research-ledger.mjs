import {services} from '../../site/city2d-associations.js';
import {readDutySceneMemberAsync} from './world63-occupation-duty-scene.mjs';
import {roleWorkstation} from './world63-occupation-pilot-scene-v2.mjs';
import {createBoundServiceReaders} from './world63-pop-research-service-readers.mjs';
export const researchScope=Object.freeze({pilotId:'trial-research-city1',epoch:'synthetic.pop.research.city1.v1',mode:'isolated-nonplayer-v1'});
export const researchEmployer='pilot:trial-research-city1:commission',researchBootstrap=Symbol('operator approved independent synthetic research commission');
const city=1,sector=5,site={city,sector,plotId:'district-1-5',floor:1},epoch=researchScope.epoch;
const service=services.find(s=>s.name==='科研机构'&&s.item==='研究报告'&&s.sector===sector);
const guard="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-research-city1' AND epoch='synthetic.pop.research.city1.v1' AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND (lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions') OR lower(name) GLOB 'pop_pilot_academic_*' OR lower(name) GLOB 'pop_hospitality_*' OR lower(name) GLOB 'pop_media_*'))";
const fence="EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=? AND world_version=? AND scene_rev=? AND world_ms=? AND scope='private-pop-duty-d1-v1')";
const read=(db,s,...a)=>db.prepare(s).bind(...a).first(),no=reason=>({ok:false,reason,formal:false});
export async function seedResearchOrder(db,authority){
 if(authority!==researchBootstrap||!service||service.price!==8||!db?.batch)return no('research-bootstrap-not-approved');
 try{
  const order=db.prepare(`INSERT INTO pop_research_order SELECT ?,?,?,?,?,?,? WHERE ${guard} AND NOT EXISTS(SELECT 1 FROM pop_research_order) RETURNING epoch`).bind(epoch,city,service.item,service.price,4,2,8);
  const samples=[6,10,8].map((v,i)=>db.prepare(`INSERT INTO pop_research_sample SELECT ?,?,? WHERE ${guard} AND EXISTS(SELECT 1 FROM pop_research_order WHERE epoch=?)`).bind(epoch,i+1,v,epoch));
  const out=await db.batch([order,...samples]);return {ok:out[0]?.results?.length===1,formal:false};
 }catch{return no('research-order-unavailable')}
}
export function openResearch(db){
 async function view(role){
  try{
   const r=await read(db,`SELECT o.*,coalesce((SELECT max(stage) FROM pop_research_receipt WHERE epoch=o.epoch),0) n,
    (SELECT claim FROM pop_research_receipt WHERE epoch=o.epoch AND stage=2) claim,
    (SELECT approved FROM pop_research_receipt WHERE epoch=o.epoch AND stage=3) approved FROM pop_research_order o WHERE epoch=? AND ${guard}`,epoch);
   if(!r)return no('research-order-unavailable');
   const mat=r.n>=1?3:0,expense=r.unit_cost*mat,revenue=r.approved===1?r.price:0,refund=r.approved===0?r.price:0;
   let samples=null;if(r.n>=1&&(role==='researcher'||role==='reviewer'&&r.n>=2)){
    const rows=await db.prepare(`SELECT ordinal,count FROM pop_research_sample WHERE epoch=? AND ${guard} ORDER BY ordinal`).bind(epoch).all();if(rows.results.length!==3)return no('incomplete-research-data');samples=rows.results;
   }
   return {ok:true,formal:false,payable:false,label:'合成资料核算服务（并非现实统计）',product:r.product,stage:['waiting','collected','submitted',r.approved?'approved':'rejected'][r.n],receipts:r.n,remainingCards:r.material-mat,samples,claim:r.n>=2?r.claim:null,
    syntheticMoney:{currency:'联邦币',escrow:r.price-revenue-refund,enterprise:r.opening_float-expense+revenue,materials:expense,customerRefund:refund,revenue,cost:expense,net:revenue-expense}};
  }catch{return no('research-order-unavailable')}
 }
 async function action(input,role){
  const ops={collect:['researcher',2,1],submit:['researcher',2,2],review:['reviewer',3,3]},op=ops[input?.action];
  if(!op||op[0]!==role||(op[2]===2?Object.keys(input).length!==2||!Number.isInteger(input.answer)||input.answer<0||input.answer>100000:Object.keys(input).length!==1))return no('research-action-not-admitted');
  try{
   const b=await createBoundServiceReaders(db,researchScope,researchEmployer,[2,3]);if(!b)return no('private-duty-unavailable');
   const h=await b.readers.readHead(),d=await readDutySceneMemberAsync(b.map,{index:b.roleIndices[op[1]],epochId:h.epochId,expectedVersion:h.worldVersion,worldMs:h.worldMs},b.readers);
   const desk=roleWorkstation(b.map,site,'base:'+op[1]);
   if(!d?.confirmedOnDuty||d.intent!=='work'||d.room!==desk?.room||d.employerId!==researchEmployer||d.roleKey!=='base:'+op[1]||d.sceneRevision!==h.sceneRevision||Math.hypot(d.x-desk.position[0],d.y-desk.position[1])>4)return no('at-workstation-required');
   const n=op[2];let prior='',extra=[],claim=null,approved=null;
   if(n===1)prior=" AND o.material>=3 AND (SELECT count(*) FROM pop_research_sample WHERE epoch=o.epoch)=3";
   if(n===2){claim=input.answer;prior=" AND EXISTS(SELECT 1 FROM pop_research_receipt WHERE epoch=o.epoch AND stage=1 AND cid=? AND actor=? AND gen=? AND assignment_rev=? AND shift_start=? AND employer_rev=? AND performed_at<=?)";extra=[d.cid,d.id,d.generation,d.assignmentRevision,d.shiftStart,d.employerRevision,h.worldMs]}
   if(n===3){
    const report=await read(db,`SELECT claim FROM pop_research_receipt WHERE epoch=? AND stage=2 AND ${guard}`,epoch);
    if(!report)return no('no-submitted-report');
    const tally=await read(db,`SELECT count(*) n,sum(count) total FROM pop_research_sample WHERE epoch=? AND ${guard}`,epoch);if(tally?.n!==3)return no('incomplete-research-data');
    claim=report.claim;approved=Number(claim*tally.n===tally.total);
    prior=" AND EXISTS(SELECT 1 FROM pop_research_receipt WHERE epoch=o.epoch AND stage=2 AND cid<>? AND actor<>? AND shift_start=? AND employer_rev=? AND claim=? AND performed_at<=?) AND (SELECT count(*) FROM pop_research_sample WHERE epoch=o.epoch)=3 AND (SELECT sum(count) FROM pop_research_sample WHERE epoch=o.epoch)=?";
    extra=[d.cid,d.id,d.shiftStart,d.employerRevision,claim,h.worldMs,tally.total];
   }
   const r=await read(db,`INSERT INTO pop_research_receipt SELECT o.epoch,?,?,?,?,?,?,?,?,?,?,? FROM pop_research_order o WHERE o.epoch=? AND ${guard} AND ${fence}${prior} ON CONFLICT(epoch,stage) DO NOTHING RETURNING stage`,n,d.cid,d.id,d.generation,d.assignmentRevision,d.employerRevision,d.shiftStart,h.worldMs,h.sceneRevision,claim,approved,epoch,epoch,h.worldVersion,h.sceneRevision,h.worldMs,...extra);
   return r?view(role):no('research-receipt-not-applied');
  }catch{return no('research-pilot-unavailable')}
 }
 return {view,action};
}
