// Temporary consequences of committed game events. Damage is a visual and
// movement overlay: the cadastral objects, business accounts and door IDs
// remain the source of truth throughout repairs.
import {catalogItem,weaponClassOf} from './city2d-gear-catalog.js';
export const maxSurfaceDamage=96;
export const maxShotMarks=128;
const human=new Set(['npc','player','protected','police']);
const surfaces=new Set(['ground','stone','wood','metal','glass','water','brick','bridge','road']);
const validPos=n=>Number.isFinite(n)&&Math.abs(n)<100_000_000;
const finitePair=q=>Array.isArray(q)&&q.length===2&&q.every(validPos);
const legalId=s=>typeof s==='string'&&s.length>0&&s.length<=240;
const worldHour=3600000;
export const effectSeed=s=>{
 let x=17;
 for(const ch of String(s).slice(0,128))x=Math.imul(x^ch.charCodeAt(0),16777619);
 return x>>>0;
};
export const noise=(seed,i=0)=>{
 let z=seed+Math.imul(i+1,0x9e3779b1);
 z=Math.imul(z^z>>>16,0x7feb352d);
 z=Math.imul(z^z>>>15,0x846ca68b);
 return ((z^z>>>16)>>>0)/4294967296;
};
export function classifyImpact(model,eventKind='shot'){
 const q=catalogItem(model);
 if(eventKind==='wreck')return q?.kind==='vehicle'?{kind:'wreck',radius:q.cannon?52:39,strength:2}:null;
 if(!q)return eventKind==='shot'&&['pistol','shotgun','sniper','rifle','smg','lmg','airgun'].includes(weaponClassOf(model))?{kind:'chip',radius:2.8,strength:0}:null;
 if(q.kind==='throwable'&&eventKind==='throw'){
  if(model==='smoke')return {kind:'smoke',radius:54,strength:0};
  if(model==='flashbang')return {kind:'flashbang',radius:48,strength:0};
  if(model==='molotov')return {kind:'burn',radius:38,strength:1};
  if(q.explosive)return {kind:'blast',radius:44,strength:1};
 }
 if(eventKind!=='shot')return null;
 if(q.kind==='vehicle'&&q.cannon)return {kind:'blast',radius:74,strength:3};
 if(q.kind!=='firearm')return null;
 if(q.explosive)return {kind:'blast',radius:['at4','rpg7'].includes(model)?56:43,strength:2};
 return {kind:'chip',radius:q.class==='airgun'?1.6:q.class==='shotgun'?4.6:q.class==='pistol'?2.4:3.1,strength:0};
}

// Exact intersection in the same signed exterior plane as the doorway.
// No client or command can nominate a parcel. The server passes an array
// of lots from the currently open map snapshot.
function edge(a,d,rect){
 let low=0,high=1,face=-1;
 for(let axis=0;axis<2;axis++){
  const x=a[axis],v=d[axis],left=rect[axis],right=left+rect[axis+2];
  if(Math.abs(v)<1e-10){if(x<left||x>right)return null;continue}
  const first=(left-x)/v,last=(right-x)/v,s=Math.min(first,last);
  if(s>=low){low=s;face=axis*2+Number(v<0)}
  high=Math.min(high,Math.max(first,last));
  if(high<low)return null;
 }
 return face>=0&&high>0?{along:low,face}:null;
}
function skin(lot){
 const q=lot.spec;
 if(['office','bank','airport','commercial','mall'].includes(q?.type))return 'glass';
 if(['warehouse','factory','manufacturing-workshop','workshop'].includes(q?.type))return 'metal';
 if(q?.type==='detached')return 'wood';
 return q?.kind==='housing'?'brick':'stone';
}
export function surfaceTrace(lots,from,delta){
 if(!finitePair(from)||!finitePair(delta))return null;
 let result=null;
 for(const lot of lots){
  const r=lot?.rect;
  if(!legalId(lot?.id)||r?.length!==4||!r.every(validPos)||r[2]<=0||r[3]<=0)continue;
  const hit=edge(from,delta,r);
  if(!hit||result&&hit.along>=result.along)continue;
  result={...hit,kind:skin(lot),door:lot.id};
 }
 return result;
}
export function nearbyFacades(lots,point,radius){
 if(!finitePair(point)||!(radius>0&&radius<=90))return [];
 const found=new Map();
 for(const lot of lots){
  const r=lot?.rect;
  if(!legalId(lot?.id)||r?.length!==4||!r.every(validPos)||r[2]<=0||r[3]<=0||found.has(lot.id))continue;
  const [x,y]=point,X=Math.max(r[0],Math.min(x,r[0]+r[2])),Y=Math.max(r[1],Math.min(y,r[1]+r[3]));
  const distance=Math.hypot(x-X,y-Y);
  if(distance>radius)continue;
  const ds=[Math.abs(x-r[0]),Math.abs(x-r[0]-r[2]),Math.abs(y-r[1]),Math.abs(y-r[1]-r[3])];
  const face=ds.indexOf(Math.min(...ds));
  found.set(lot.id,{door:lot.id,face,kind:skin(lot),x:face<2?r[0]+face*r[2]:X,
   y:face>1?r[1]+(face-2)*r[3]:Y,distance:Math.round(distance*10)/10});
 }
 return [...found.values()].sort((a,b)=>a.distance-b.distance||a.door.localeCompare(b.door)).slice(0,4);
}
export function surfaceConsequence(event,{lots=[],terrain='ground'}={}){
 if(!event||!legalId(event.key)||!legalId(event.room)||!Number.isSafeInteger(event.at)||event.at<0)return null;
 const model=event.item?.model??event.model,q=classifyImpact(model,event.kind);
 if(!q||!validPos(event.x)||!validPos(event.y)||![event.dx,event.dy].every(n=>Number.isFinite(n)&&Math.abs(n)<=512))return null;
 const hit=event.impact,landing=event.kind==='throw'?event.landing:null;
 const [x,y]=landing?[landing.x,landing.y]:[event.x+event.dx,event.y+event.dy];
 if(!finitePair([x,y]))return null;
 // No decals on people. Area effects belong to the ground under a burst.
 if(q.kind==='chip'&&(human.has(hit?.kind)||hit?.police))return null;
 const outdoor=event.room==='street';
 const material=terrain==='water'?'water':surfaces.has(hit?.kind)?hit.kind:surfaces.has(terrain)?terrain:'ground';
 const facades=outdoor&&material!=='water'&&(q.strength||q.kind==='chip')?
  nearbyFacades(lots,[x,y],q.strength?q.radius:.8):[];
 const crater=!!q.strength&&outdoor&&q.kind!=='burn'&&material!=='water'&&material!=='bridge';
 const life=q.kind==='chip'?worldHour/4:!q.strength||material==='water'?300000:worldHour*(1+q.strength);
 return {id:event.key,room:event.room,at:event.at,until:event.at+life,x,y,model,...q,
  material:facades[0]?.distance<.9?facades[0].kind:material,crater,
  radius:material==='water'?Math.min(40,q.radius):q.radius,
  seed:effectSeed(event.key),facades};
}
export function validDamage(p){
 if(!p||!legalId(p.id)||!legalId(p.room)||!validPos(p.x)||!validPos(p.y)||!surfaces.has(p.material)||
    !Number.isSafeInteger(p.at)||!Number.isSafeInteger(p.until)||p.at<0||p.until<=p.at||p.until-p.at>4*worldHour||
    !Number.isInteger(p.seed)||!Array.isArray(p.facades)||p.facades.length>4||typeof p.crater!=='boolean')return false;
 const type=p.kind==='wreck'?'wreck':catalogItem(p.model)?.kind==='throwable'?'throw':'shot';
 const q=classifyImpact(p.model,type);
 if(!q||q.kind!==p.kind||q.strength!==p.strength||p.radius!==(p.material==='water'?Math.min(40,q.radius):q.radius))return false;
 if(p.crater&&(!q.strength||p.room!=='street'||p.kind==='burn'||p.material==='water'||p.material==='bridge'))return false;
 return p.facades.every(f=>legalId(f?.door)&&validPos(f.x)&&validPos(f.y)&&Number.isInteger(f.face)&&f.face>=0&&f.face<4&&
  surfaces.has(f.kind)&&f.distance>=0&&f.distance<=q.radius+.1);
}
export function activeDamage(rows,now,room=null){
 if(!Number.isSafeInteger(now)||now<0||!Array.isArray(rows))return [];
 const out=[],ids=new Set();
 for(const p of rows.slice(-maxSurfaceDamage-maxShotMarks)){
  if(p?.until<=now||p?.at>now||room!==null&&p?.room!==room||ids.has(p?.id)||!validDamage(p))continue;
  ids.add(p.id);out.push(p);
 }
 return out;
}
export function effectAt(damage,x,y){
 let speed=1,depth=0;
 for(const p of damage){
  if(!p.crater)continue;
  const dx=x-p.x,dy=y-p.y,r=p.radius*.66;
  if(dx*dx+dy*dy>=r*r)continue;
  const f=1-(dx*dx+dy*dy)/(r*r);
  depth=Math.max(depth,(2.5+p.strength*2.6)*f);
  speed=Math.min(speed,1-(.23+p.strength*.125)*f);
 }
 return {speed,depth};
}
export function facadeCondition(damage,door){
 let severity=0,until=0,point;
 for(const p of damage){
  if(!p.strength)continue;
  for(const f of p.facades){
   if(f.door!==door)continue;
   severity+=Math.max(1,Math.round(p.strength*(1-f.distance/p.radius)));
   until=Math.max(until,p.until);point=f;
  }
 }
 const stage=Math.min(3,severity);
 return {stage,until,point,label:['完好','外墙开裂','立面破损','立面严重受损'][stage]};
}
