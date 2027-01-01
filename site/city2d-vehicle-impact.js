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
 // Both face clearances are in world units. Dividing by the two unequal
 // half-extents instead labels the corners of a long bumper as the flank.
 const along=Math.abs(p)-(body.halfLength||0),across=Math.abs(q)-(body.halfWidth||0);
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
 // The two legacy components are the existing total game contact budget,
 // not independent bars. Local bloodless feedback must never spend HP
 // while natural shield remains. This is not an authoritative damage receipt.
 const amount=hit.shield+hit.health;
 const shieldHit=Math.min(shield,amount);
 const healthHit=Math.min(health-1,amount-shieldHit);
 next.vitals.natural=shield-shieldHit;
 next.health=Math.max(1,health-healthHit);
 next.combatInjuredAt=now;
 next.combatRecoverAt=now+IMPACT_RECOVER_MS;
 next.injury=hit.injury;
 const down=hit.down||next.health<=1;
 if(down){
  // Keep the development life floor and knockdown, without spending
  // additional HP beyond this collision's original contact budget.
  next.combatKnockdown={at:now,until:now+IMPACT_RECOVER_MS,reason:'vehicle-impact'};
  next.injury='requires-care';
 }
 return {applied:true,actor:next,hit:{...hit,injury:next.injury,down,shieldLost:shieldHit,healthLost:health-next.health,bloodless:true}};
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
   const key=String(vehicleId)+'|'+String(personId);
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

// Local injury requires a continuous same-world street approach, not the
// apparent displacement of a rendering sample after spawn, route correction,
// portal transition or a hidden/restored viewport. Model-only pedestrians
// retain ordinary collision/yield silhouettes but are never injury subjects.
export const STREET_IMPACT_MAX_FRAME_MS=250;
const validXY=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const shapeOk=b=>validXY(b)&&[b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
 b.halfLength>0&&b.halfWidth>0&&Math.abs(Math.hypot(b.c,b.s)-1)<.02;
const bodyKey=b=>b?.depotKey||b?.route||b?.id;
export function streetImpactIdentity(p,companies=[]){
 if(!p||p.modelOnly||p.formalPresence===false)return null;
 if(p.player===true)return {kind:'player',key:String(p.scopeKey??'local-player')};
 if(!p.worker||!Number.isSafeInteger(p.firm)||typeof p.id!=='string'||!/^civic-[0-9]+$/.test(p.id))return null;
 const firm=companies[p.firm];if(!Array.isArray(firm?.crew))return null;
 const q=firm.crew.find(q=>q?.id===p.id&&q.name===p.name);
 if(!q||!firm.open||firm.sealed||q.detained||q.resting||
   !Number.isSafeInteger(q.index)||q.id!=='civic-'+q.index||
   p.index!==undefined&&p.index!==q.index)return null;
 // This only verifies the older economic identity for local feedback; the
 // projected walk still isn't an authoritative arrival or injury receipt.
 return {kind:'legacy-roster',key:q.id+':'+String(q.cid??'')+':'+String(q.generation??'')};
}
function uniqueSamples(rows,key,validate){
 const map=new Map(),seen=new Set();
 for(const r of rows){
  const id=key(r);if(!id)continue;
  if(seen.has(id)){map.delete(id);continue}
  seen.add(id);
  if(validate(r))map.set(id,{...r});
 }
 return map
}
function angleChange(a,b){return Math.atan2(a.c*b.s-a.s*b.c,a.c*b.c+a.s*b.s)}
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
function sameVehicle(a,b){
 return a&&b&&shapeOk(a)&&shapeOk(b)&&a.level==='surface'&&b.level==='surface'&&
  a.kind===b.kind&&Math.abs(a.halfLength-b.halfLength)<.001&&Math.abs(a.halfWidth-b.halfWidth)<.001&&
  !!a.ordinary===!!b.ordinary&&!a.parked&&!b.parked&&!a.selfParked&&!b.selfParked;
}
function candidateContact(oldBody,body,oldPerson,person,dt,placeAt){
 if(!sameVehicle(oldBody,body)||body.stopped||!oldPerson||oldPerson.identity!==person.identity||
  !validXY(oldPerson)||!validXY(person))return null;
 const vd=distance(oldBody,body),pd=distance(oldPerson,person),seconds=dt/1000,rotation=angleChange(oldBody,body);
 // The ordinary street solver limits motion to 245u/s. The broad 360
 // guard accommodates continuous turns and rendering tolerance; buses/
 // nonordinary road vehicles have a separate conservative upper bound.
 const max=body.ordinary?360:780;
 if(vd>max*seconds+3||pd>200*seconds+4||Math.abs(rotation)>7*seconds+.10)return null;
 const vehicleSpeed=vd/seconds;
 if(vehicleSpeed<=IMPACT_CRAWL_SPEED||vehiclePersonOverlap(oldBody,oldPerson,8))return null;
 const vx=(body.x-oldBody.x)/seconds,vy=(body.y-oldBody.y)/seconds;
 const px=(person.x-oldPerson.x)/seconds,py=(person.y-oldPerson.y)/seconds;
 const steps=Math.max(1,Math.min(96,Math.ceil((vd+pd+Math.abs(rotation)*body.halfLength)/3)));
 const startAngle=Math.atan2(oldBody.s,oldBody.c);
 const at=f=>{
  const a=startAngle+rotation*f;
  return [{...body,x:oldBody.x+(body.x-oldBody.x)*f,y:oldBody.y+(body.y-oldBody.y)*f,c:Math.cos(a),s:Math.sin(a)},
   {...person,x:oldPerson.x+(person.x-oldPerson.x)*f,y:oldPerson.y+(person.y-oldPerson.y)*f}];
 };
 // A wholly tangential contact may hold a physical step, but is not an
 // impact. Only refine a bracket where the moving hull entered the feet.
 // Twelve bisections on an existing small sample interval keep the first
 // contact normal, rather than the nearest side later in the same frame.
 const enters=(b,p)=>vehiclePersonOverlap(b,p,8-1e-6);
 for(let i=1;i<=steps;i++){
  let f=i/steps,[b,p]=at(f);
  if(!enters(b,p))continue;
  let outside=(i-1)/steps;
  for(let k=0;k<12;k++){
   const mid=(outside+f)/2,[mb,mp]=at(mid);
   if(enters(mb,mp)){f=mid;b=mb;p=mp}else outside=mid;
  }
  // A protected or non-closing first contact cannot become an injury by
  // reclassifying an already overlapping pose later in the same frame.
  if(placeAt(p.x,p.y)!=='road')return null;
  const n=impactNormal(b,p),vehicleToward=vx*n.x+vy*n.y,closing=(vx-px)*n.x+(vy-py)*n.y;
  // Actual moving approach only. A pedestrian approaching the rear of a
  // moving-away vehicle, or a tangential brush, is not a full-speed strike.
  const speed=Math.min(vehicleSpeed,vehicleToward,closing);
  if(speed<=IMPACT_CRAWL_SPEED)return null;
  return {body:b,person:p,speed,atFraction:f};
 }
 return null;
}
export function createStreetImpactContinuity(){
 let prior=null;
 return {
  clear(){prior=null},
  sample({scope,topology=null,now,bodies=[],people=[],placeAt,enabled=true}={}){
   if(!enabled||scope==null||!Number.isFinite(now)||typeof placeAt!=='function'){prior=null;return []}
   const vehicle=uniqueSamples(bodies,bodyKey,shapeOk),subjects=uniqueSamples(people,p=>p?.id,p=>validXY(p)&&typeof p.identity==='string'&&p.identity.length>0&&!p.modelOnly);
   const before=prior;prior={scope,topology,now,vehicle,subjects};
   const dt=before?now-before.now:0;
   if(!before||before.scope!==scope||before.topology!==topology||!(dt>0&&dt<=STREET_IMPACT_MAX_FRAME_MS))return [];
   const events=[];
   for(const [id,b] of vehicle){
    const old=before.vehicle.get(id);if(!old)continue;
    for(const [personId,p] of subjects){
     const oldPerson=before.subjects.get(personId);if(!oldPerson)continue;
     // Cheap swept bounding box excludes distant pedestrians. No national
     // scan: only the local rendered frame's bodies and valid subjects.
     const margin=b.halfLength+b.halfWidth+16;
     if(Math.max(old.x,b.x)+margin<Math.min(oldPerson.x,p.x)||Math.min(old.x,b.x)-margin>Math.max(oldPerson.x,p.x)||
        Math.max(old.y,b.y)+margin<Math.min(oldPerson.y,p.y)||Math.min(old.y,b.y)-margin>Math.max(oldPerson.y,p.y))continue;
     const hit=candidateContact(old,b,oldPerson,p,dt,placeAt);
     if(hit)events.push({vehicleId:id,personId,...hit})
    }
   }
   // Multiple bodies may enter one subject in the same paint. Resolve the
   // earliest continuous contact, not several injuries from one frame.
   events.sort((a,b)=>a.atFraction-b.atFraction||b.speed-a.speed);
   const resolved=new Set();return events.filter(e=>!resolved.has(e.personId)&&!!resolved.add(e.personId));
  }
 }
}

// The caller has already selected the first solid in the road sweep. Use
// the entering face of the actual square feet, not the car's total speed.
export function driverClosingSpeed(from,to,feet,prior,ms,speed){
 if(!shapeOk(from)||!shapeOk(to)||!shapeOk(feet)||!validXY(prior)||
    ![ms,speed].every(Number.isFinite)||ms<=0||ms>STREET_IMPACT_MAX_FRAME_MS||
    speed<=IMPACT_CRAWL_SPEED||!sameVehicle(from,to)||Math.abs(angleChange(from,to))>1e-6||
    feet.kind!=='pedestrian'||feet.level!=='surface'||distance(feet,prior)>200*ms/1000+4)return 0;
 const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy);
 if(len<=0||len>4.00001)return 0;
 const extent=(b,x,y)=>b.halfLength*Math.abs(b.c*x+b.s*y)+b.halfWidth*Math.abs(b.s*x-b.c*y);
 let first=-1,result=0;
 for(const [u,v] of [[from.c,from.s],[-from.s,from.c],[feet.c,feet.s],[-feet.s,feet.c]]){
  const p=(feet.x-from.x)*u+(feet.y-from.y)*v,sign=Math.sign(p);
  const gap=Math.abs(p)-extent(from,u,v)-extent(feet,u,v),advance=(dx*u+dy*v)*sign;
  if(gap-advance>1e-7)return 0;
  if(gap<=1e-7||advance<=0)continue;
  const t=gap/advance,approach=speed*advance/len;
  const retreat=((feet.x-prior.x)*u+(feet.y-prior.y)*v)*sign*1000/ms;
  const closing=Math.min(speed,approach,approach-retreat);
  if(t>first+1e-7){first=t;result=closing}
  else if(Math.abs(t-first)<=1e-7)result=Math.min(result,closing);
 }
 return result>IMPACT_CRAWL_SPEED?result:0
}
