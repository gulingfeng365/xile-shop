// Local adapter to owner-projected police and incident states. Dispatch,
// interventions, pursuit, injury and treatment stay in the original service.
// Keep private numbers on the server. Renew a scope on a move or role change.
import {scopedFeed} from './scoped-feed.mjs';
import {natural,positive} from './protocol.mjs';

const phases={
 caller:['awaiting-review','review-assigned','review-completed','dispatch-assigned',
  'dispatch-departed','dispatch-arrived','dispatch-completed','dispatch-interrupted'],
 officer:['assigned','departed','arrived'],
 affected:['warning','intercept','driving','lastCall','hospital','custody','dead'],
 witness:['driving','lastCall']
};
function select(row,g){
 const {role,number,started}=g;
 if(row.number!==number||row.started!==started||row.role!==role||row.at<started)return null;
 let phase,help;
 if(role==='caller'){
  if(row.call?.at!==started)return null;
  phase=row.call.status;
 }else if(role==='officer'){
  const field=row.fieldAssignment;
  if(field?.at!==started||field.number!==number)return null;
  phase=field.stage;
 }else{
  if(role==='affected'&&row.subject?.generation!==g.subjectLife)return null;
  const e=role==='affected'?row.subject?.report:row.streetAlerts?.find(x=>x.number===number&&!x.mine);
  if(e?.number!==number)return null;
  if(role==='witness'&&(g.room!=='street'||g.city!==e.city||e.start!==started||e.mine!==false))return null;
  phase=e.stage;
  if(role==='witness')help={aid:e.aid===true,team:e.team===true};
 }
 if(!phases[role].includes(phase))return null;
 // Neither the location of the caller nor medical details are peer data.
 return {phase,...help};
}
export function responseFeed(region,c,opts){
 const {role,number,started,city}=opts.grant;
 if(!Object.hasOwn(phases,role)||!positive(number)||!natural(started)||
    role==='affected'&&(!positive(opts.grant.subjectLife)||opts.grant.subjectLife!==c.actor.life)||
    role==='witness'&&(!natural(city)||city>62))throw Error('event grant');
 return scopedFeed(region,c,{...opts,kind:'response',project:(row,p,g)=>select(row,g)});
}

// A short-lived, directed pair supplied by the current service. The interest
// filter still checks physical distance, floor and visibility first. A high
// frequency view is not authority to move, render a medical event or act.
export function responsePriority(read,now){
 if(typeof read!=='function'||typeof now!=='function')throw Error('priority owner');
 return (a,b)=>{
  try{
   const q=read(a,b),at=now();
   return !!q&&q.active===true&&positive(q.number)&&natural(q.at)&&natural(at)&&q.at<=at&&
    natural(q.until)&&q.until>at&&q.until-q.at<=3000&&
    q.world===a.world&&q.epoch===a.epoch&&q.room===a.room&&a.world===b.world&&
    a.epoch===b.epoch&&a.room===b.room&&a.alias!==b.alias&&
    q.from===a.alias&&q.to===b.alias&&q.fromLife===a.life&&q.toLife===b.life&&
    q.fromOwner===a.owner&&q.toOwner===b.owner;
  }catch{return false}
 };
}
