// Formal-world non-graphic fictional contests. State and the origin come
// from the existing world transaction; never accept them from the request.
import {participantsNear,selectNpcReporter} from './armory-impact.mjs';
import {residentProfile} from '../../site/city2d-avatar.js';
import {protectedConflictParticipant} from '../../site/city2d-body.js';
import {sceneInjury,sceneVitals} from './player-scene-condition.mjs';
import {observeCase,statute} from './statutes.mjs';

const kinds=new Set(['scuffle','seize']);
const valid=n=>Number.isSafeInteger(n)&&n>=0;
export function formalConflictKind(command){return command?.type==='compete'&&kinds.has(command.kind)}

export function formalConflictTarget(s,spot,i,epoch){
 if(!valid(epoch)||!valid(s.now)||epoch>s.now||!valid(i)||i>=180||
    (spot?.room!=='street'&&!(typeof spot?.room==='string'&&/^district-[0-9]{1,2}-[0-9]{1,2}:1$/.test(spot.room)))||
    !Number.isFinite(spot.x)||!Number.isFinite(spot.y))return null;
 const npc=s.npcs[i],id='civic-'+i;
 if(!npc||npc.lifeStatus==='deceased'||npc.deceased===true||npc.health===0)return null;
 const visible=participantsNear(s,spot).find(q=>q.id===id);
 if(!visible)return null;
 const age=residentProfile(id,s.now-epoch,visible.child,visible.schoolStage).age;
 return protectedConflictParticipant({...visible,pregnant:npc.pregnant===true||visible.pregnant,age})?null:{npc,id};
}

// Reuse the game's two meters. The small internal pressure values only
// express existing contest outcomes; this never triggers fatality or FX.
export function applyContestPressure(actor,pressure){
 const {health,natural,protection}=sceneVitals(actor);
 if(![5,18].includes(pressure)||health===null||health===0||natural===null||
    (actor.vitals?.protection!=null&&!protection))return null;
 const gear=Math.min(protection?.durability??0,pressure);
 const shield=Math.min(natural,pressure-gear);
 const hp=Math.max(1,health-pressure+gear+shield);
 return {health:hp,vitals:{...actor.vitals,natural:natural-shield,
  ...(protection?{protection:{...protection,durability:protection.durability-gear}}:{})},injury:sceneInjury(hp)};
}

// Only NPC-operated shop stock counts in the existing parcel model. A job
// or ambient displayed prop is not proof the NPC can pass an item.
export function eligibleNpcParcel(s,p,i){
 if(!valid(i)||i>=180)return false;
 const firm=s.firms[Math.floor(i/5)],npc=s.npcs[i];
 return !!npc&&!!firm&&firm.owner==null&&!firm.privateOwner&&!firm.publicOffice&&
  firm.open===true&&!firm.sealed&&[6,7,8,10].includes(firm.sector)&&
  Number.isSafeInteger(firm.stock)&&firm.stock>0&&npc.parcelAt!==s.tick&&!p.disputed;
}
export function noteFormalConflict(s,actor,spot,subject,kind){
 const rule=kind==='scuffle'?'streetScuffle':'theft';
 const detail=kind==='scuffle'?'街区发生肢体冲突':'街区发生游戏物品纠纷';
 const number=observeCase(s,actor,spot,rule,detail);
 const item=s.legalEvents?.at(-1);
 if(number&&item?.number===number&&statute(s,rule)?.enabled){
  item.witness=selectNpcReporter(s,spot,subject.id);
  if(item.witness)item.after=s.now+250000;
 }
 return number;
}
