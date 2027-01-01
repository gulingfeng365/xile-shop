// Same-room cabinet, shift and handover projection. Neither the client
// nor this channel decides ownership, attendance, inventory or wages.
import {baseFirms} from '../../../site/city2d-jobs.js';
import {natural,positive} from './protocol.mjs';
import {scopedFeed} from './scoped-feed.mjs';

export function workSnapshot({state:s,version},uid,actor,grant){
 const {firm:i,room,world,epoch}=grant,f=s.firms[i],me=s.people[uid];
 if(!me||!f||!natural(i)||i>=baseFirms||f.city!==Math.floor(i/12)||f.sector!==i%12||
   room!=='district-'+f.city+'-'+f.sector+':1'||actor.room!==room)return null;
 const loan=f.loanTool,held=me.carried?.firm===i&&!!me.carried.tool;
 if(held!==!!(loan&&loan.actor===uid)||loan&&!positive(loan.ticket)||
    held&&loan.ticket!==me.carried.ticket)return null;
 const staff=me.firm===i&&f.staff.includes(uid);
 const duty=!staff?'visitor':me.work?me.work.done?'completed':'working':
  me.lastShift?.covered&&me.lastShift.at===s.now?'relieved':'off';
 return {world,epoch,room,life:actor.life,alias:actor.alias,version,at:s.now,
  firm:i,occupied:!!loan,mine:held,duty};
}

export function workplace(region,c,opts){
 return scopedFeed(region,c,{...opts,kind:'work',project:({firm,mine,occupied,duty},p,g)=>{
  if(firm!==g.firm||!natural(firm)||firm>=baseFirms||typeof mine!=='boolean'||
   typeof occupied!=='boolean'||mine&&!occupied||!['visitor','working','completed','relieved','off'].includes(duty))return null;
  return {firm,occupied,mine,duty};
 }});
}
