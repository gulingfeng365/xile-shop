// Client-side street NPC hits. Bloodless Shield-then-HP, 10s recovery.
export const STREET_HIT_RADIUS=18;
export const STREET_RECOVER_MS=10000;

const weaponDamage={
 pistol:32,rifle:38,smg:28,shotgun:42,sniper:55,lmg:34,
 airgun:8,launcher:48,explosive:46,melee:18,incendiary:16,flashbang:6,fist:10
};

export function streetWeaponDamage(model,weaponClass){
 return weaponDamage[weaponClass]||weaponDamage[model]||32;
}

export function hitPartAlongShot(from,to,target){
 const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy)||1;
 const px=target.x-from.x,py=target.y-from.y;
 const along=(px*dx+py*dy)/len;
 const hx=from.x+dx/len*along,hy=from.y+dy/len*along;
 const rise=target.y-hy;
 if(rise>18)return {id:'head',label:'头部'};
 if(Math.abs(target.x-hx)>10)return {id:'limb',label:'四肢'};
 return {id:'torso',label:'躯干'};
}

export function raycastStreetHit(from,dx,dy,targets,{radius=STREET_HIT_RADIUS}={}){
 if(!from||![from.x,from.y,dx,dy].every(Number.isFinite))return null;
 const len=Math.hypot(dx,dy);
 if(len<1)return null;
 const ux=dx/len,uy=dy/len;
 let best=null,bestAlong=len+radius;
 for(const target of targets||[]){
  if(!target||target.child||![target.x,target.y].every(Number.isFinite))continue;
  const px=target.x-from.x,py=target.y-from.y;
  const along=px*ux+py*uy;
  if(along<4||along>len+radius)continue;
  const dist=Math.hypot(px-ux*along,py-uy*along);
  if(dist>radius)continue;
  if(along<bestAlong){best=target;bestAlong=along}
 }
 return best;
}

export function createStreetCombatState(){
 const actors=new Map();
 const floats=[];
 return {
  actors,floats,
  get(id){return actors.get(id)||null},
  ensure(id){
   if(!actors.has(id))actors.set(id,{
    id,health:100,shield:30,maxShield:30,maxHp:100,
    downedAt:null,hitFlashAt:0,lastHitLabel:'',injury:null,recoverAt:null,panicUntil:0
   });
   return actors.get(id);
  },
  float(text,x,y,now){floats.push({text,x,y,at:now});if(floats.length>24)floats.shift()},
  recover(now){
   for(const actor of actors.values()){
    if(actor.recoverAt&&now>=actor.recoverAt){
     actor.health=100;actor.shield=actor.maxShield;actor.downedAt=null;
     actor.injury=null;actor.recoverAt=null;actor.lastHitLabel='';
    }
   }
   for(let i=floats.length-1;i>=0;i--)if(now-floats[i].at>1400)floats.splice(i,1);
  }
 };
}

export function applyStreetHit(state,target,strike,now=0){
 if(!state||!target?.id)return {applied:false};
 const actor=state.ensure(target.id);
 if(actor.recoverAt&&now<actor.recoverAt&&actor.health<=1)return {applied:false,actor,reason:'downed'};
 const part=strike?.part||{id:'torso',label:'躯干'};
 const damage=Math.max(1,Math.round(strike?.damage??streetWeaponDamage(strike?.model,strike?.weaponClass)));
 const beforeShield=actor.shield;
 const shieldLost=Math.min(actor.shield,damage);
 actor.shield-=shieldLost;
 const rest=damage-shieldLost;
 const healthLost=Math.min(Math.max(0,actor.health-1),rest);
 actor.health=Math.max(1,actor.health-healthLost);
 actor.hitFlashAt=now;
 actor.panicUntil=now+4000;
 const broke=beforeShield>0&&actor.shield<=0;
 let label=part.label+' -'+damage;
 if(broke)label='破盾';
 if(actor.health<=1||actor.shield<=0&&actor.health<=20){
  actor.health=1;actor.downedAt=now;actor.injury='requires-care';
  actor.recoverAt=now+STREET_RECOVER_MS;label='倒地';
 }else{
  actor.injury=actor.health<=40||rest>18?'major':'minor';
  actor.recoverAt=now+STREET_RECOVER_MS;
 }
 actor.lastHitLabel=label;
 state.float(label,target.x,target.y,now);
 return {
  applied:true,actor,part,damage,shieldLost,healthLost,broke,
  down:!!actor.downedAt,label,bloodless:true,
  bars:{health:{value:actor.health,max:100},shield:{value:actor.shield,max:actor.maxShield}}
 };
}

export function streetCombatView(actor){
 if(!actor)return null;
 if((actor.health??100)>=100&&(actor.shield??30)>=(actor.maxShield??30)&&!actor.downedAt)return null;
 return {
  health:actor.health,shield:actor.shield,shieldMax:actor.maxShield??30,
  injury:actor.injury,down:!!actor.downedAt,recoverAt:actor.recoverAt,
  label:actor.lastHitLabel
 };
}
