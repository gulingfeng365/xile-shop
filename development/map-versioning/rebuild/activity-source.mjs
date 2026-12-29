// Server-side read capability for createRebuildActivity. readOwner is an
// authenticated, same-world snapshot adapter, scoped before being passed here.
// It supplies the private venue bindings, plan and optionally a committed
// movement sample. No public endpoint, generated identity or write authority.
import {sameRevision} from '../../../site/city2d-map-contract.js';
import {schools} from '../../../site/city2d-schools.js';
import {planHouseholdShopping} from '../../commerce/household-shopping.mjs';
import {readFormalPopMember,formalPopDurableAuthority} from '../../society/world63-pop-formal-durable.mjs';
import {createActualCommuteEvidence,actualCommuteEvidenceAuthority} from '../../society/world63-actual-commute-evidence.mjs';
import {formalPopulationActivityAuthority,activityNames} from '../../society/world63-pop-national-daily-activity.mjs';

const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const subject=['epochId','epochAt','cid','generation','uid','ordinal'];
const clock=['worldMs','worldVersion'];
const matches=(record,q,pin)=>record?.verified===true && same(record,q,[...subject,...clock]) &&
  sameRevision(record.pin,pin);

function residence(record) {
  if(typeof record?.homeId!=='string'||!record.district)return null;
  const {homeId,district}=record;
  const door=homeId.split('#')[0];
  if(record.door!=null&&record.door!==door)return null;
  return {district,door,homeId};
}

function workplace(site,member,commute) {
  if(!site?.door||site.verified!==true)return null;
  if(member) {
    const job=member.current.occupation;
    if(!job?.assignmentId||job.assignmentId!==site.assignmentId||job.employerId!==site.employerId)
      return null;
  } else {
    const checkIn=commute.workplace;
    if(!checkIn||checkIn.firm!==site.firm||checkIn.worksite!==site.door)return null;
  }
  return {district:site.district,door:site.door,floor:site.floor};
}

function school(enrollment) {
  if(enrollment?.verified!==true||enrollment.status!=='enrolled')return null;
  const {district,door,floor,schoolIndex}=enrollment;
  // Old student books use the original nationwide school index. New school
  // IDs can be supplied directly by the same active enrollment owner.
  if(schoolIndex!=null&&(!Number.isSafeInteger(schoolIndex)||schools[schoolIndex]?.id!==door))
    return null;
  return {district,door,floor};
}

// Only use the selected store from the original quote, verified travel and
// opening hours. Never expose income, budget, stock, prices or the basket.
function shopping(input,q) {
  if(input?.verified!==true||!same(input,q,clock))return null;
  const choice=planHouseholdShopping(input);
  if(choice.status!=='proposed')return null;
  const store=input.stores.find(s=>s.doorId===choice.doorId);
  return {district:store.district,door:store.doorId,floor:store.floor};
}

// An initialized, unmaterialized person can have an authentic committed
// daily schedule. Its owner rejects canonical overlays. It does not prove a
// particular residence, job, enrollment, visit, trip, or physical position.
async function compactSchedule(env,scheduler,request,q,pin) {
  if(!q.ordinal||!scheduler?.readIndividualActivity||
     !same(request,q,['epochId','epochAt','ordinal','worldMs']))return null;
  const record=await scheduler.readIndividualActivity(env,request,formalPopulationActivityAuthority);
  if(record?.ok!==true||record.contract!=='formal-population-committed-daily-activity-v1'||
     !same(record,q,[...subject,'worldMs'])||record.simulationOnly!==true||
     record.formalPresence!==false||record.rightsAuthority!==false||
     !Number.isSafeInteger(record.committedThroughWorldMs)||record.committedThroughWorldMs<q.worldMs||
     !activityNames.includes(record.activity))return null;
  return {...q,pin,verified:true,plan:{intent:record.activity}};
}

export function createActivitySource({env,readClock,readOwner,scheduler}={}) {
  const db=env?.XILE_DB;
  const authority=actualCommuteEvidenceAuthority;
  const evidence=createActualCommuteEvidence({readClock},authority);
  if(!db?.prepare||!evidence||typeof readOwner!=='function')throw Error('missing population owner');
  return async function readPerson(query,pin) {
    const q=Object.fromEntries([...subject,...clock].filter(k=>query[k]!=null).map(k=>[k,query[k]]));
    const owner=structuredClone(await readOwner(Object.freeze(q),pin));
    if(!matches(owner,q,pin))return null;
    if(owner.compactRequest!=null)return compactSchedule(env,scheduler,owner.compactRequest,q,pin);

    const member=q.ordinal!=null ? await readFormalPopMember(db,q,formalPopDurableAuthority) : null;
    if(q.ordinal!=null&&(!member?.materialized||member.registeredCid!==q.cid||
       member.registeredGeneration!==q.generation||owner.overlayRevision!==member.overlayRevision))
      return null;
    const commute=await (member?evidence.readMember:evidence.readPlayer)(db,q,authority);
    if(!commute||!same(commute,q,clock))return null;
    if(member) {
      const current=await readFormalPopMember(db,q,formalPopDurableAuthority);
      if(!same(current,member,['registeredCid','registeredGeneration','overlayRevision']))return null;
    }

    const motion=matches(owner.motion,q,pin)?owner.motion:null;
    const addresses={
      home:residence(member?member.current:owner.residence?.verified===true?owner.residence:null),
      work:workplace(owner.worksite,member,commute),
      school:school(owner.enrollment),
      shop:shopping(owner.shopping,q)
    };
    return {...q,pin,verified:true,addresses,plan:owner.plan,
      actual:{target:motion?.target,position:motion?.position,walk:motion?.walk,crossing:motion?.crossing,commute}};
  };
}
