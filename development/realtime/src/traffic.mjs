// Mirror the same authorized traffic snapshot used by the original street.
// There is deliberately no crowd-size input. A stopped ambient bus is not
// a passenger receipt, a new line or a routing decision.
import {instruction} from '../../../site/city2d-junction.js';
import {assemblyBounds} from '../../../site/city2d-associations.js';
import {responseTraffic} from '../../../site/city2d-traffic.js';
import {natural,positive,label} from './protocol.mjs';
import {scopedFeed} from './scoped-feed.mjs';

const modes=new Set(['人群过街','自动','清空路口','南北放行','东西放行','全向停止']);
const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export function streetTraffic(region,c,opts){
 const {node,room}=opts.grant;
 if(!label(node)||room!=='street')throw Error('road scope');
 let motion=-1,revision=0;
 return scopedFeed(region,c,{...opts,kind:'road',project:(q,p,g)=>{
  const {revision:rev,motionMs,at,orders,events,scenes,vehicles}=q;
  if(!positive(rev)||rev<revision||!natural(motionMs)||motionMs<motion||
    !point(q.node)||q.node.key!==node||![orders,events,scenes,vehicles].every(Array.isArray)||
    vehicles.length>512||!vehicles.every(v=>label(v.id)&&point(v)&&Number.isFinite(v.angle))||
    new Set(vehicles.map(v=>v.id)).size!==vehicles.length)return null;
  const {mode,lights}=instruction(q.node,at,orders,events,motionMs);
  if(!modes.has(mode)||lights.length!==2||!lights.every(v=>[0,1,2].includes(v)))return null;
  const boxes=events.map(e=>assemblyBounds(e,at)).filter(Boolean);
  const visible=responseTraffic(vehicles,scenes,boxes),poses=[];
  for(const v of visible){
   if(!point(v)||opts.visible(p,g,v)!==true)continue;
   const {id,x,y,angle}=v;
   poses.push({id,x,y,angle,brake:!!v.brake,bus:!!v.bus});
  }
  motion=motionMs;revision=rev;
  return {node,revision,mode,lights,motionMs,poses};
 }});
}
