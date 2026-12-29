// Read the original owner's accepted journey only. These columns are meant
// for the already-authorized people row "p" in official/actor.mjs. No person,
// luggage, passenger, work roster or unrestricted receipt is copied here.
import {connections} from '../../../../site/city2d-hubs.js';
import {metro2JourneyDuration,metro2Run,metro2Name,metro2Sample} from '../../../../site/city2d-corridors.js';
import {railMotionProtocol,railwayRestorablePassage,railwayReceiptConfirms,legacyRailArrival,
  hasRailwayRoleBinding,sameRailwayRole} from '../../../../site/city2d-rail-resume.js';

const cols={
  linkRail:['railJourney','line from to id generation motionProtocol timing departMotion arriveMotion departedAt until cid worldScope'],
  linkRailReceipt:['railHistory[0]','id generation line from to departedAt arrivedAt confirmedMotion cid worldScope legacyBoardReceipt departMotion arriveMotion timing'],
  linkMetro:['metro2Journey','id from to depart until generation motionProtocol cid worldScope boardRequest'],
  linkMetroReceipt:['metro2History','id to at cid generation worldScope motionProtocol boardRequest boardedWorldMs boardedMotionMs arrivalRequest confirmedMotion from depart until']
};
// Omitted role bindings must remain omitted. A partial or null binding is
// not a pre-binding ticket. Keep private JSON out of both this projection
// and the public reply even if the surrounding schema later grows.
function project([alias,[path,list]]){
  const key="'$."+path+"'",columns=list.split(' ').map(s=>"'"+s+"'").join(',');
  return `CASE WHEN coalesce(json_type(p.body,${key}),'null')='null' THEN NULL
 WHEN json_type(p.body,${key})='object' THEN (
   SELECT json_group_object(j.key,CASE WHEN j.type IN ('integer','real','text') THEN j.value ELSE NULL END)
   FROM json_each(p.body,${key}) j WHERE j.key IN (${columns}))
 ELSE '{}' END AS ${alias}`;
}
export const legacyLinkColumns=Object.entries(cols).map(project).join(',\n');
export function legacyLinkOwner(row){
  const take=key=>row[key]==null?null:JSON.parse(row[key]);
  const railJourney=take('linkRail'),metro2Journey=take('linkMetro');
  return {railJourney,metro2Journey,railHistory:take('linkRailReceipt'),metro2History:take('linkMetroReceipt'),
    active:!!(railJourney||metro2Journey),blocked:!!(railJourney&&metro2Journey)};
}

const rail=new Map(connections.filter(l=>l.mode==='高铁'||l.mode==='普通铁路').map(l=>[l.name,l]));
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const text=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=256&&!/[\u0000-\u001f]/.test(s);
const identical=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]);
const validOwner=({scope,subject:s,clock:t})=>/^[0-9a-f]{64}$/.test(scope)&&text(s?.cid)&&nat(s.generation)&&
  s.generation>0&&nat(s.epochAt)&&t?.protocol===railMotionProtocol&&nat(t.motionMs)&&nat(t.worldMs)&&
  t.worldMs>=s.epochAt&&typeof t.paused==='boolean';
const fingerprint=async(role,scope,kind,ticket)=>{
  const encoded=JSON.stringify(['links/prior-v1',scope,role.cid,role.generation,role.epochId,role.epochAt,kind,ticket]);
  const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(encoded));
  return Array.from(new Uint8Array(h),n=>n.toString(16).padStart(2,'0')).join('');
};
function readActive({legacy,subject,scope,clock}){
  if(!legacy||legacy.blocked||!legacy.active)return null;
  const {railJourney:j,metro2Journey:m}=legacy;
  if(!!j===!!m)return null;
  if(j){
    const service=rail.get(j.line);
    if(!service||!nat(j.departedAt)||j.departedAt<subject.epochAt||j.departedAt>clock.worldMs||
      !nat(j.until)||j.until<=j.departedAt)return null;
    const base={service:j.line,from:j.from,to:j.to,departedAt:j.departedAt,until:j.until};
    if(!j.motionProtocol){
      if(j.id!=null||j.departMotion!=null||j.arriveMotion!=null||
        j.generation!=null&&j.generation!==subject.generation||!legacyRailArrival(j,service,clock))return null;
      return {...base,kind:'calendar',ticket:[j.line,j.from,j.to,j.departedAt,j.until]};
    }
    if(!text(j.id)||!railwayRestorablePassage(j,service,subject,scope)||j.departMotion>clock.motionMs)return null;
    return {...base,kind:'train',ticket:j.id,bound:hasRailwayRoleBinding(j),
      departMs:j.departMotion,arriveMs:j.arriveMotion};
  }
  const duration=metro2JourneyDuration(m),bound=hasRailwayRoleBinding(m);
  if(!duration||!text(m.id)||m.generation!==subject.generation||
    m.motionProtocol!=null&&m.motionProtocol!==railMotionProtocol||m.boardRequest!=null&&!bound||bound&&(!sameRailwayRole(m,subject,scope)||!text(m.boardRequest)))return null;
  const sample=metro2Sample(m.depart);
  if(duration===metro2Run&&(!identical(m,sample,['id','from','to','depart','until'])||
    clock.motionMs*50<sample.due))return null;
  return {kind:'metro',service:metro2Name,from:m.from,to:m.to,ticket:bound?[m.id,m.boardRequest]:m.id,...(bound?{bound:true}:{}),
    departMs:Math.ceil(m.depart/50),arriveMs:Math.ceil(m.until/50)};
}
const fields=['kind','proof','service','from','to','departedAt','until','bound','departMs','arriveMs'];
export async function acceptedLegacyLink(options){
  if(!validOwner(options))return null;
  const active=readActive(options);
  if(!active)return null;
  const {ticket,...publicFields}=active;
  return {...publicFields,proof:await fingerprint(options.subject,options.scope,active.kind,ticket)};
}
function due(a,clock){
  return a.kind==='calendar'?clock.worldMs>=a.until:clock.motionMs>=a.arriveMs;
}
export async function deriveLegacyCommand(options){
  const {legacy,clock,record}=options;
  const a=record?.trip?.legacy;
  if(!a||clock?.paused!==false||!identical(a,await acceptedLegacyLink(options),fields)||!due(a,clock))return null;
  if(a.kind==='metro')return {type:'metro2',op:'arrive',service:legacy.metro2Journey.id};
  if(a.kind==='train')return {type:'railLife',op:'arrive',line:a.service,journey:legacy.railJourney.id};
  return {type:'railLife',op:'legacyArrive',line:a.service,from:a.from,to:a.to,departedAt:a.departedAt};
}

// A prior history alone can never summon a passenger. Compare only the
// newest matching receipt to a previously captured, authenticated passage.
async function originalReceipt(a,{legacy,subject,scope,clock}){
  if(legacy.active||legacy.blocked||legacy.railJourney||legacy.metro2Journey||!due(a,clock))return false;
  let ticket;
  if(a.kind==='metro'){
    const h=legacy.metro2History;
    if(!h||!text(h.id)||h.to!==a.to||!nat(h.at)||h.at<subject.epochAt||h.at>clock.worldMs)return false;
    if(hasRailwayRoleBinding(h)!==!!a.bound)return false;
    if(a.bound&&(!sameRailwayRole(h,subject,scope)||!text(h.boardRequest)||!text(h.arrivalRequest)||!nat(h.confirmedMotion)||h.confirmedMotion>clock.motionMs))return false;
    ticket=a.bound?[h.id,h.boardRequest]:h.id;
  }else{
    const h=legacy.railHistory;
    if(!h||h.generation!==subject.generation||h.line!==a.service||!identical(a,h,['from','to','departedAt'])||
      !nat(h.arrivedAt)||h.arrivedAt<=a.departedAt||h.arrivedAt>clock.worldMs)return false;
    if(a.kind==='calendar'){
      if(!text(h.legacyBoardReceipt)||h.arrivedAt!==a.until||h.id!=null||hasRailwayRoleBinding(h))return false;
      ticket=[h.line,h.from,h.to,h.departedAt,h.arrivedAt];
    }else if(a.kind==='train'){
      const bound=a.bound?{cid:subject.cid,worldScope:scope}:{};
      const held={...bound,generation:subject.generation,arriveMotion:a.arriveMs};
      if(!text(h.id)||!railwayReceiptConfirms(held,h)||a.bound&&h.confirmedMotion>clock.motionMs)return false;
      ticket=h.id;
    }else return false;
  }
  return a.proof===await fingerprint(subject,scope,a.kind,ticket);
}
export async function legacyLinkPhase(options){
  if(!validOwner(options)||!options.legacy)return null;
  const held=options.record?.trip?.legacy;
  // Only the private authenticated live actor can supply this receipt proof.
  // Historical recovery is never a new seat or receipt authorization.
  const historic=options.legacy.unclaimedArrival;
  if(historic?.historical===true&&!options.legacy.active){
    if(!held)return {phase:'resume',accepted:historic};
    if(held.historical===true&&identical(held,historic,['historical',...fields]))return {phase:'arrived',accepted:held};
  }
  if(held?.historical)return null;
  const active=await acceptedLegacyLink(options);
  if(!held)return active?{phase:'resume',accepted:active}:null;
  if(!active)return await originalReceipt(held,options)?{phase:'arrived',accepted:held}:null;
  if(!identical(held,active,fields))return null;
  const legacyCommand=await deriveLegacyCommand(options);
  return {phase:legacyCommand?'due':'ride',accepted:held,...(legacyCommand?{legacyCommand}:{})};
}
