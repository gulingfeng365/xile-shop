import {libraryQualified} from './world63-pop-library-qualification.mjs';
import {counters,cabinetVisit} from '../../site/city2d-jobs.js';
import {readDutySceneMemberAsync} from './world63-occupation-duty-scene.mjs';
import {roleWorkstation} from './world63-occupation-pilot-scene-v2.mjs';
import {createBoundServiceReaders} from './world63-pop-media-owner.mjs';
export const libraryScope=Object.freeze({pilotId:'trial-library-city1',epoch:'synthetic.pop.library.city1.v1',mode:'isolated-nonplayer-v1'});
export const libraryEmployer='pilot:trial-library-city1:catalog-office',libraryBootstrap=Symbol('operator approved isolated library copy');
const city=1,sector=5,site={city,sector,plotId:'district-1-5',floor:1},epoch=libraryScope.epoch,catalog=counters[sector];
const guard="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS(SELECT 1 FROM pop_pilot_meta WHERE pilot_id='trial-library-city1' AND epoch='synthetic.pop.library.city1.v1' AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND (lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions') OR lower(name) GLOB 'pop_pilot_academic_*' OR lower(name) GLOB 'pop_research_*' OR lower(name) GLOB 'pop_media_*'))";
const fence="EXISTS(SELECT 1 FROM pop_pilot_duty_head WHERE epoch_id=? AND world_version=? AND scene_rev=? AND world_ms=? AND scope='private-pop-duty-d1-v1')";
const read=(db,s,...a)=>db.prepare(s).bind(...a).first(),no=reason=>({ok:false,reason,formal:false});
const exercise=shift=>cabinetVisit({firm:city*12+sector,ticket:Math.floor(shift/86400000)%10000+1},Math.floor(shift/14400000));
export async function seedLibraryCopy(db,authority){
 if(authority!==libraryBootstrap||catalog?.[0]!=='图书角'||catalog?.[1]!=='植物图鉴')return no('library-bootstrap-not-approved');
 try{
 const r=await read(db,`INSERT INTO pop_library_copy SELECT ?,?,?,?,?,?,? WHERE ${guard} AND NOT EXISTS(SELECT 1 FROM pop_library_copy) RETURNING epoch`,epoch,catalog[1],'LIB-TEST-001',1,2,2,8);
 return {ok:!!r,formal:false};
 }catch{return no('library-seed-unavailable')}
}
export function openLibrary(db){
 async function view(role){
  try{
   const r=await read(db,`SELECT c.*,coalesce((SELECT max(stage) FROM pop_library_receipt WHERE epoch=c.epoch),0) n,
    (SELECT count(*) FROM pop_library_receipt WHERE epoch=c.epoch) receipts,
    (SELECT shift_start FROM pop_library_receipt WHERE epoch=c.epoch AND stage=1) start,
    EXISTS(SELECT 1 FROM pop_library_receipt WHERE epoch=c.epoch AND stage=3) noted FROM pop_library_copy c WHERE epoch=? AND ${guard}`,epoch);
   if(!r)return no('private-copy-unavailable');
   const cost=r.n===5?r.wrap_cost:0,ex=role==='teacher'&&[2,3].includes(r.n)?exercise(r.start):null;
   return {ok:true,formal:false,payable:false,place:catalog[0],title:r.title,copyNo:r.copy_no,stage:['available','requested','loaned','noted','awaiting-inspection','returned'][r.n],proofs:r.receipts,notesRecorded:r.noted===1,loanFee:0,
    inventory:{onShelf:r.n<=1||r.n===5?1:0,withTeacher:[2,3].includes(r.n)?1:0,inInspection:r.n===4?1:0,protectiveWraps:r.protective_wraps-(r.n===5?1:0)},
    syntheticMoney:{currency:'联邦币',budget:r.budget-cost,supplier:cost,income:0,cost,net:-cost},
    exercise:ex?{prompt:ex.prompt,options:ex.options}:null};
  }catch{return no('library-read-unavailable')}
 }
 async function action(input,role){
  const ops={request:['teacher',0,1],issue:['staff',3,2],note:['teacher',0,3],return:['teacher',0,4],inspect:['staff',3,5]},op=ops[input?.action];
  if(!op||op[0]!==role||(op[2]===3?Object.keys(input).length!==2||typeof input.answer!=='string':Object.keys(input).length!==1))return no('library-action-not-admitted');
  try{
   const b=await createBoundServiceReaders(db,libraryScope,libraryEmployer,[0,3]);if(!b)return no('private-duty-unavailable');
   const h=await b.readers.readHead(),d=await readDutySceneMemberAsync(b.map,{index:b.roleIndices[op[1]],epochId:h.epochId,expectedVersion:h.worldVersion,worldMs:h.worldMs},b.readers),desk=roleWorkstation(b.map,site,'base:'+op[1]);
   const qualified=await b.readers.readIdentity(b.roleIndices[op[1]]);if(!libraryQualified(qualified,role)||qualified.cid!==d.cid||qualified.generation!==d.generation)return no('current-library-qualification-unverified');
   if(!d?.confirmedOnDuty||d.intent!=='work'||d.room!==desk?.room||d.employerId!==libraryEmployer||d.roleKey!=='base:'+op[1]||d.sceneRevision!==h.sceneRevision||Math.hypot(d.x-desk.position[0],d.y-desk.position[1])>4)return no('at-workstation-required');
   const n=op[2];let prior='',extra=[];
   const sameTeacher="EXISTS(SELECT 1 FROM pop_library_receipt WHERE epoch=c.epoch AND stage=1 AND cid=? AND actor=? AND gen=? AND assignment_rev=? AND shift_start=? AND employer_rev=? AND performed_at<=?)";
   const sameStaff="EXISTS(SELECT 1 FROM pop_library_receipt WHERE epoch=c.epoch AND stage=2 AND cid=? AND actor=? AND gen=? AND assignment_rev=? AND shift_start=? AND employer_rev=? AND performed_at<=?)";
   const self=[d.cid,d.id,d.generation,d.assignmentRevision,d.shiftStart,d.employerRevision,h.worldMs];
   const earlier="EXISTS(SELECT 1 FROM pop_library_receipt WHERE epoch=c.epoch AND stage=? AND cid<>? AND actor<>? AND shift_start=? AND employer_rev=? AND performed_at<=?)";
   const other=k=>[k,d.cid,d.id,d.shiftStart,d.employerRevision,h.worldMs];
   if(n===2){prior=" AND "+earlier;extra=other(1)}
   if(n===3||n===4){
    if(n===3){const ex=exercise(d.shiftStart);if(input.answer!==ex.options[ex.index])return no('reading-answer-not-correct')}
    prior=" AND "+sameTeacher+" AND "+earlier+" AND NOT EXISTS(SELECT 1 FROM pop_library_receipt WHERE epoch=c.epoch AND stage>=4)";extra=[...self,...other(2)]
   }
   if(n===5){prior=" AND "+sameStaff+" AND "+earlier+" AND c.protective_wraps>0 AND c.budget>=c.wrap_cost";extra=[...self,...other(4)]}
   const r=await read(db,`INSERT INTO pop_library_receipt SELECT c.epoch,?,?,?,?,?,?,?,?,? FROM pop_library_copy c WHERE c.epoch=? AND ${guard} AND ${fence}${prior} ON CONFLICT(epoch,stage) DO NOTHING RETURNING stage`,n,d.id,d.cid,d.generation,d.assignmentRevision,d.employerRevision,d.shiftStart,h.worldMs,h.sceneRevision,epoch,epoch,h.worldVersion,h.sceneRevision,h.worldMs,...extra);
   return r?view(role):no('library-receipt-not-applied');
  }catch{return no('library-pilot-unavailable')}
 }
 return {view,action};
}
