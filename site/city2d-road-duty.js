import {cameraAt,installation,instruction} from './city2d-junction.js';
import {width} from './city2d-region.js';

const finite=Number.isFinite;
const validKey=v=>typeof v==='string'&&v.length>0;
const dutyModes=new Set(['全向停止','东西放行','南北放行']);

// A local display of an existing municipal junction order. It consumes no
// submitted pose, creates no police case, and confers no driving entitlement.
export function roadDutyApproach({world,orders,events,worldMs,body,scope,title,mounted,speed}={}){
 if(!world?.at||!Array.isArray(orders)||!Number.isSafeInteger(worldMs)||worldMs<0||
    !validKey(title?.key)||mounted!==title.key||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||
    body?.level!=='surface'||![body.x,body.y,body.c,body.s,body.halfLength,body.halfWidth,speed].every(finite)||
    body.halfLength<=0||body.halfWidth<=0||Math.abs(Math.hypot(body.c,body.s)-1)>.01)return null;
 const axis=Math.abs(body.c)>=Math.abs(body.s)?0:1,c=axis?body.s:body.c;
 if(Math.abs(c)<.90)return null;
 const sign=Math.sign(c),direction=axis+(sign<0?2:0);
 const front=(axis?body.y:body.x)+sign*(Math.abs(c)*body.halfLength+
   Math.abs(axis?body.c:body.s)*body.halfWidth);
 const other=axis?body.x:body.y;
 const nodes=new Map(),current=world.at(body.x,body.y);
 if(!current)return null;
 for(const [x,y] of [[0,0],[width,0],[-width,0],[0,720],[0,-720]]){
  const node=installation(world.at(current.x+x,current.y+y+1));
  if(node?.signal)nodes.set(node.key,node)
 }
 let best=null;
 for(const o of orders){
  const node=nodes.get(o?.key);
  if(!node||!dutyModes.has(o.mode)||o.x!==node.x||o.y!==node.y||
     !Number.isSafeInteger(o.at)||!Number.isSafeInteger(o.until)||worldMs<o.at||worldMs>=o.until)continue;
  const bar=(axis?node.y:node.x)-node.bars[axis]*sign,gap=(bar-front)*sign;
  const side=(other-(axis?node.x:node.y))*sign*(axis?-1:1);
  if(gap<0||gap>330||side<Math.max(2,axis?2:node.median||0)||side>node.widths[axis]-2)continue;
  const phase=instruction(node,worldMs,[o],Array.isArray(events)?events:[]);
  if(phase.lights[axis]!==0||phase.mode==='自动')continue;
  const out={key:node.key,mode:phase.mode,scope,vehicleKey:title.key,at:o.at,until:o.until,frontRemaining:gap,
   direction,camera:cameraAt(node,direction).id,state:Math.abs(speed)<=1&&gap<=52?'stopped':'approach'};
  if(!best||out.frontRemaining<best.frontRemaining)best=out;
 }
 return best;
}

// Recheck on the interaction, not when the HUD button appeared. The result
// only acknowledges the player has stopped in the game scene.
export function roadDutyAcknowledgement(shown,fresh){
 if(!shown||!fresh||fresh.state!=='stopped'||shown.key!==fresh.key||shown.at!==fresh.at||
    shown.scope!==fresh.scope||shown.vehicleKey!==fresh.vehicleKey||shown.direction!==fresh.direction)return null;
 return {title:'路口勤务',detail:'车辆已停在停止线前。请继续按现场信号通行。查看固定机位记录请打开「交警」。',
  camera:fresh.camera};
}

// Quote only an existing server-issued game's penalty. This does not
// calculate a fine or manufacture a notice on a camera icon.
export function recordedRoadPenalty(ticket){
 if(!Number.isSafeInteger(ticket?.id)||ticket.id<1||!Number.isSafeInteger(ticket.fine)||ticket.fine<=0||
    !validKey(ticket.frame?.camera))return null;
 return `交警固定机位 · 闯红灯，待缴 ${ticket.fine} 元。城市生活 → 交警查看记录`;
}
