// Vehicle-vs-character street impacts. Bloodless, Shield-first, 10s recovery.
export const IMPACT_COOLDOWN_MS=800;
export const IMPACT_RECOVER_MS=10000;
export const IMPACT_CRAWL_SPEED=28;

export function vehiclePersonOverlap(body,person,radius=8){
 if(!body||!person||![body.x,body.y,person.x,person.y].every(Number.isFinite))return false;
 const dx=person.x-body.x,dy=person.y-body.y;
 const p=dx*body.c+dy*body.s,q=dy*body.c-dx*body.s;
 return Math.abs(p)<=(body.halfLength||0)+radius&&Math.abs(q)<=(body.halfWidth||0)+radius;
}

export function impactNormal(body,person){
 const dx=person.x-body.x,dy=person.y-body.y;
 const p=dx*(body.c??1)+dy*(body.s??0),q=dy*(body.c??1)-dx*(body.s??0);
 const absP=Math.abs(p),absQ=Math.abs(q);
 const along=absP/(body.halfLength||1),across=absQ/(body.halfWidth||1);
 if(across>=along){
  const sign=q===0?(body.s??0)>=0?1:-1:Math.sign(q);
  return {x:-(body.s??0)*sign,y:(body.c??1)*sign};
 }
 const sign=p===0?1:Math.sign(p);
 return {x:(body.c??1)*sign,y:(body.s??0)*sign};
}

export function knockbackPerson(body,person,{speed=80,walkable=()=>true}={}){
 const normal=impactNormal(body,person);
 const push=Math.max(14,Math.min(42,10+Math.abs(speed)*0.08));
 const reach=(body.halfWidth||12)+(body.halfLength||20)*0.15+10;
 // A clear endpoint may be beyond a wall. Stop at the first obstruction
 // without reversing through the vehicle or inventing an unchecked escape.
 const distance=Math.max(push,reach*0.35);
 const steps=Math.ceil(distance);
 let x=person.x,y=person.y;
 for(let i=1;i<=steps;i++){
  const d=distance*i/steps;
  const u=person.x+normal.x*d,v=person.y+normal.y*d;
  if(!walkable(u,v))break;
  x=u;y=v;
 }
 return {x,y,nx:normal.x,ny:normal.y,push};
}

export function impactDamage(speed){
 const pace=Math.abs(Number(speed)||0);
 if(pace<=IMPACT_CRAWL_SPEED)return {shield:0,health:0,label:'',injury:null,down:false};
 if(pace<90)return {shield:12,health:0,label:'轻伤 · 碰撞',injury:'minor',down:false};
 if(pace<180)return {shield:22,health:18,label:'重伤 · 碰撞',injury:'major',down:false};
 return {shield:30,health:100,label:'倒地 · 碰撞',injury:'requires-care',down:true};
}

export function applyImpactVitals(actor,speed,now=0){
 const hit=impactDamage(speed);
 if(!hit.label)return {applied:false,actor,hit};
 const next={...actor,vitals:{...(actor?.vitals||{})}};
 const shield=Math.max(0,Number(next.vitals.natural??next.shield??30));
 const health=Math.max(1,Number(next.health??100));
 const shieldHit=Math.min(shield,hit.shield);
 let rest=hit.shield-shieldHit;
 const healthHit=Math.min(health-1,hit.health+rest);
 next.vitals.natural=shield-shieldHit;
 next.health=Math.max(1,health-healthHit);
 next.combatInjuredAt=now;
 next.combatRecoverAt=now+IMPACT_RECOVER_MS;
 next.injury=hit.injury;
 if(hit.down||next.health<=1){
  next.health=1;
  next.combatKnockdown={at:now,until:now+IMPACT_RECOVER_MS,reason:'vehicle-impact'};
  next.injury='requires-care';
 }
 return {applied:true,actor:next,hit:{...hit,shieldLost:shieldHit,healthLost:health-next.health,bloodless:true}};
}

export function recoverImpactActor(actor,now){
 if(!actor)return {applied:false,actor};
 const due=actor.combatRecoverAt??actor.combatKnockdown?.until;
 if(!Number.isFinite(due)||now<due)return {applied:false,actor};
 const next={...actor,health:100,vitals:{...(actor.vitals||{}),natural:30}};
 delete next.combatKnockdown;delete next.combatInjuredAt;delete next.combatRecoverAt;delete next.injury;
 return {applied:true,actor:next};
}

export function createImpactTracker({cooldownMs=IMPACT_COOLDOWN_MS}={}){
 const last=new Map();
 return {
  allow(vehicleId,personId,now){
   if(!Number.isFinite(now))return false;
   // Frame timestamps are monotonic. Discard expired pairs from the
   // front, retaining only the cooldown window even across many trips.
   for(const [pair,at] of last){
    if(now-at<cooldownMs)break;
    last.delete(pair);
   }
   const key=JSON.stringify([String(vehicleId),String(personId)]);
   const prev=last.get(key)??-Infinity;
   if(now-prev<cooldownMs)return false;
   last.set(key,now);
   return true;
  },
  clear(){last.clear()}
 };
}

export function impactCaption(hit){
 if(!hit?.label)return '';
 if(hit.down||hit.injury==='requires-care')return '车辆撞击 · 倒地';
 if(hit.injury==='major')return '车辆撞击 · 重伤';
 return '车辆撞击 · 轻伤';
}
