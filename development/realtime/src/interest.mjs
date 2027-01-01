import {PublicFloor} from './public-floor.mjs';
import {Plaza} from './plaza.mjs';
import {validPoint,regionKey,inScope,basic} from './access.mjs';
import {label,natural,positive} from './protocol.mjs';

const period=[50,100,250,750],limits=[10,30,80,200];
const densityPrefix='rt-density.';
export function band(m,previous){
 if(!(m>=0)||m>limits[3])return 4;
 const base=m<=10?0:m<=30?1:m<=80?2:3;
 if(previous===undefined||previous===base||previous>3)return base;
 // Hysteresis never widens the outer privacy boundary.
 const edge=limits[Math.min(previous,base)];
 return Math.abs(base-previous)===1&&Math.abs(m-edge)<=Math.min(2,.05*edge)?previous:base;
}
export function subscriptions(p,bounds,previous=new Set()){
 const home=regionKey(p,bounds);
 if(p.room!=='street')return new Set([home]);
 const {cell,metre}=bounds,gx=Math.floor(p.x/cell),gy=Math.floor(p.y/cell);
 const next=new Set();
 for(let y=gy-1;y<=gy+1;y++)for(let x=gx-1;x<=gx+1;x++){
  if(x<0||x*cell>=bounds.width||(y+1)*cell<=bounds.minY||y*cell>=bounds.maxY)continue;
  const key=p.world+'@'+p.epoch+'|'+x+','+y;
  const dx=Math.max(0,x*cell-p.x,p.x-(x+1)*cell);
  const dy=Math.max(0,y*cell-p.y,p.y-(y+1)*cell);
  const range=(previous.has(key)?224:212)*metre;
  if(dx*dx+dy*dy<=range*range)next.add(key);
 }
 return next;
}
// Read-only mirror for a single subscribing area. Drop older versions and
// evict an entire unneeded neighbour, including its replay cursor. The
// subscriber issues a new handle before re-subscribing (no stale resurrection).
export class Neighbours{
 constructor(bounds,{maxScopes=9,maxMembers=4096}={}){
  this.bounds=bounds;this.sources=new Map();this.watermark=new Map();this.maxScopes=maxScopes;this.maxMembers=maxMembers;
 }
 watch(p){
  const wanted=subscriptions(p,this.bounds,new Set(this.sources.keys()));
  if(wanted.size>this.maxScopes)throw Error('subscription limit');
  const open=[],close=[];
  for(const [key,s] of this.sources)if(!wanted.has(key)){
   close.push(s);this.sources.delete(key);
  }
  for(const key of wanted)if(!this.sources.has(key)){
   const source={key,number:0,members:new Map(),until:0};
   this.sources.set(key,source);open.push(source);
  }
  return {open,close};
 }
 // Called by the binding for the exact watched scope, never from a browser.
 apply(source,{number,base,full,up,remove,expires},now){
  if(this.sources.get(source.key)!==source||!positive(number)||number<=source.number||
    !Number.isFinite(expires)||expires<=now||expires>now+12000||!Array.isArray(up)||!Array.isArray(remove)||
    up.length>this.maxMembers||remove.length>this.maxMembers)return false;
  if(!full&&(!source.number||base!==source.number||now>=source.until)){
   source.members.clear();source.until=0;return false;
  }
  if(full&&(base!==0||remove.length))return false;
  const seen=new Set(),next=full?new Map():new Map(source.members);
  for(const key of remove){
   if(!label(key)||!next.delete(key))return false;
   seen.add(key);
  }
  for(const p of up){
   if(!label(p?.alias)||p.alias.startsWith(densityPrefix)||seen.has(p.alias)||!positive(p.owner)||typeof p.vehicle!=='boolean'||
    !label(p.world)||!label(p.epoch)||!validPoint(p,this.bounds)||regionKey(p,this.bounds)!==source.key||
    (next.get(p.alias)?.owner??0)>p.owner)return false;
   seen.add(p.alias);next.set(p.alias,p);
  }
  if(next.size>this.maxMembers)return false;
  const limit=this.maxMembers*this.maxScopes*2;
  if(this.watermark.size+next.size>limit){
   this.read(now);
   if(this.watermark.size+next.size>limit)return false;
  }
  for(const p of next.values()){
   const max=this.watermark.get(p.alias);
   if(!max||max.owner<p.owner)this.watermark.set(p.alias,{owner:p.owner,until:now+12000});
  }
  source.number=number;source.members=next;source.until=expires;
  return true;
 }
 read(now){
  const members=new Map(),alive=new Set();
  for(const source of this.sources.values()){
   if(source.until<=now){source.members.clear();continue}
   for(const [key,p] of source.members){
    alive.add(key);
    if(this.watermark.get(key)?.owner>p.owner)continue;
    const old=members.get(key);
    if(!old||p.owner>old.owner)members.set(key,p);
    else if(p.owner===old.owner)throw Error('owner conflict');
   }
  }
  for(const [key,h] of this.watermark)if(!alive.has(key)&&now>=h.until)this.watermark.delete(key);
  return members;
 }
 clear(){this.sources.clear();this.watermark.clear()}
}

const bounded=(n,max)=>natural(n)&&n<=max?n:0;
const tag=x=>label(x)?x:undefined;
// Detail cadence is cosmetic, never permission to retain the prior owner or
// old vehicle state after the same public alias is rebound. These fields
// remain server-local cache metadata, not part of basic()/public output.
const detailContext=p=>({world:p.world,epoch:p.epoch,room:p.room,owner:p.owner,life:p.life,
 handle:p.handle,vehicle:p.vehicle,trip:p.trip,seat:p.seat});
const sameDetailContext=(known,p)=>!!known&&known.world===p.world&&known.epoch===p.epoch&&
 known.room===p.room&&known.owner===p.owner&&known.life===p.life&&known.handle===p.handle&&
 known.vehicle===p.vehicle&&known.trip===p.trip&&known.seat===p.seat;
function detail(p,tier,showActivity){
 const q=basic(p);q.tier=tier;
 // The source supplies only already-public, already-authorized identifiers.
 // Messages and placard text arrive via the original activity projection.
 q.action=tag(p.action);
 if(showActivity){q.flag=tag(p.flag);q.placard=tag(p.placard)}
 if(tier<=1){
  q.outfit=bounded(p.avatar?.outfit,255);
  if(p.vehicle){
   q.style=tag(p.style);q.paint=bounded(p.paint,255);
   q.angle=Number.isFinite(p.angle)?p.angle:0;q.brake=p.brake===true;
  }
 }
 if(tier===0){
  q.equipment=tag(p.sidearm?.model);q.item=tag(p.item);
  if(p.avatar){
   const {height,gender,build,hair}=p.avatar;
   q.height=bounded(height,220);q.gender=['男','女'].includes(gender)?gender:undefined;
   q.build=bounded(build,10);q.hair=bounded(hair,32);
  }
 }
 return q;
}
export function sameView(a,b){
 if(a===b)return true;
 if(!a||!b||a.tier!==b.tier||a.x!==b.x||a.y!==b.y)return false;
 for(const k in b)if(a[k]!==b[k])return false;
 for(const k in a)if(!Object.hasOwn(b,k))return false;
 return true;
}
function group(groups,p,metre){
 const side=10*metre,gx=Math.floor(p.x/side),gy=Math.floor(p.y/side);
 const id=densityPrefix+gx+'.'+gy;
 let g=groups.get(id);
 if(!g){
  g={alias:id,kind:'density',tier:3,x:(gx+.5)*side,y:(gy+.5)*side,count:0,vx:0,vy:0};
  groups.set(id,g);
 }
 g.count++;g.vx+=Math.sign(p.vx||0);g.vy+=Math.sign(p.vy||0);
}
const byDistance=(a,b)=>a.rank-b.rank||(a.p.alias<b.p.alias?-1:a.p.alias===b.p.alias?0:1);
export function validView(p){
 if(!label(p?.alias)||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;
 return p.alias.startsWith(densityPrefix)?
  p.kind==='density'&&p.tier===3&&positive(p.count)&&Number.isFinite(p.vx)&&Number.isFinite(p.vy)&&
   Math.abs(p.vx)<=1&&Math.abs(p.vy)<=1:!p.kind&&natural(p.tier)&&p.tier<=2&&typeof p.vehicle==='boolean';
}
export const countVisible=view=>{
 let n=0;for(const p of view.values())n+=p.tier===3?p.count:1;
 return n;
};

// One viewer, no global scan. Resolve scope, visibility and authorization
// before ranking. Direct interactions do not compete for the decorative
// budget. Excess decorative detail becomes counted silhouettes, not a cut.
export class Interest{
 constructor({metre,visible,priority,activityVisible=()=>false,maxDetail=192}){
  if(!positive(metre)||typeof visible!=='function'||typeof priority!=='function'||!natural(maxDetail))throw Error('missing visibility');
  Object.assign(this,{metre,visible,priority,activityVisible,maxDetail});
  this.cache=new Map();this.aggregates=new Map();this.degraded=false;
 }
 reset(){this.bands=this.roster=null;this.cache.clear();this.aggregates.clear();this.degraded=false}
 project(viewer,peers,at,{detailBudget=this.maxDetail,slow=false}={},batch=null){
  const candidates=[],out=new Map(),groups=new Map(),next=new Map();
  const m=this.metre;
  const install=(p,tier,known,high)=>{
   const showActivity=!!(p.flag||p.placard)&&this.activityVisible(viewer,p)===true;
   const urgent=!sameDetailContext(known?.context,p)||high&&!known?.high||known?.showActivity!==showActivity||
    showActivity&&(known?.item?.flag!==tag(p.flag)||known?.item?.placard!==tag(p.placard));
   const reuse=!urgent&&tier===known?.tier&&at<known.next;
   const item=reuse?known.item:detail(p,tier,showActivity);
   const cadence=period[tier]*(slow&&!high&&tier>0?2:1);
   next.set(p.alias,reuse?known:{tier,high,showActivity,context:detailContext(p),next:at+cadence,item});
   out.set(p.alias,item);
  };
  const cap=Math.min(this.maxDetail,Math.max(0,Math.floor(detailBudget)));
  if(batch)batch.pick(viewer,this,cap,install,groups,band);
  else{
   for(const [alias,p] of peers){
    if(alias!==p.alias||!inScope(viewer,p)||!label(p.alias)||p.alias.startsWith(densityPrefix))continue;
    const dx=p.x-viewer.x,dy=p.y-viewer.y,d2=dx*dx+dy*dy;
    if(!(d2<=40000*m*m)||this.visible(viewer,p)!==true)continue;
    const known=this.cache.get(p.alias),high=this.priority(viewer,p)===true;
    const prior=this.roster&&this.bands[this.roster.slots.get(p.alias)];
    const tier=high?0:band(Math.sqrt(d2)/m,known?.tier??(prior?(prior&7)-1:undefined));
    if(high){install(p,0,known,true);continue}
    if(tier===3){
     group(groups,p,m);next.set(p.alias,{tier:3});continue;
    }
    // A short retention bias avoids swapping neighbours on tiny distance changes.
    candidates.push({p,tier,known,rank:d2*(known?.item?.tier<=2&&sameDetailContext(known.context,p) ? .95 : 1)});
   }
   this.roster=this.bands=null;
   this.degraded=candidates.length>cap;
   if(this.degraded)candidates.sort(byDistance);
   for(let i=0;i<candidates.length;i++){
    const {p,tier,known}=candidates[i];
    if(i<cap)install(p,tier,known,false);
    else{group(groups,p,m);next.set(p.alias,{tier})}
   }
  }
  const aggregates=new Map();
  for(const [id,g] of groups){
   // Public tiles are shared and already normalized. A private cell
   // may carry an unnormalized sum until all of its members are known.
   if(Math.abs(g.vx)>1)g.vx=Math.sign(g.vx);
   if(Math.abs(g.vy)>1)g.vy=Math.sign(g.vy);
   const prior=this.aggregates.get(id);
   // A count change bypasses the cosmetic cadence, so promotions, removals
   // and access revocation can never leave an extra member in the old cell.
   const entry=prior&&prior.item.count===g.count&&at<prior.next?prior:
    {item:g,next:at+period[3]*(slow?2:1)};
   out.set(id,entry.item);aggregates.set(id,entry);
  }
  this.cache=next;this.aggregates=aggregates;
  return out;
 }
}

// Adapt an existing Region's active connections to the same projection as
// external area subscriptions. The host owns all membership and permissions.
export function regionalView({bounds,visible,priority,publicStreet,maxDetail,activityVisible,feed,neighbours,localActors,batched=true,budget=c=>({slow:c.number-c.seen>=18,detailBudget:c.number-c.seen>=18?96:undefined})}){
 if(publicStreet){
  const {admit,contacts}=publicStreet;
  if(visible||priority||typeof admit!=='function'||typeof contacts!=='function')throw Error('ambiguous audience');
  visible=(a,b)=>admit(a)===true&&admit(b)===true;
  priority=(a,b)=>{for(const id of contacts(a))if(id===b.alias)return true;return false};
 }
 const project=(c,members,at,full,batch)=>{
  const view=c.interest??=new Interest({metre:bounds.metre,visible,priority,activityVisible,maxDetail});
  if(full)view.reset();
  if(batch)return view.project(c.actor,null,at,budget(c),batch);
  const actors=new Map(neighbours?neighbours(c,at):feed?.peers(c,at));
  if(localActors)for(const [key,v] of localActors())if(!v.closed&&!actors.has(key))actors.set(key,v.actor);
  for(const [key,v] of members){
   const other=actors.get(key);
   if(!other||v.actor.owner>=other.owner)actors.set(key,v.actor);
  }
  return view.project(c.actor,actors,at,budget(c));
 };
 let coarse=false;
 if(batched&&!neighbours&&!feed)project.prepare=members=>{
  // Opt-in per-area hysteresis. Never widen the observer scope or any
  // interaction radius. Losing the common audience forces per-view filtering.
  coarse=publicStreet?.mergeTiles===true&&members.size>=(coarse?192:320);
  if(members.size<96)return null;
  const combined=localActors?new Map(members):members;
  if(localActors)for(const [k,v] of localActors())if(!v.closed&&!combined.has(k))combined.set(k,v);
  if(publicStreet&&members.size>=192)return new PublicFloor(combined,bounds.metre,members,
   publicStreet.admit,publicStreet.contacts,coarse);
  return new Plaza(combined,bounds.metre);
 };
 return {project,same:sameView,release:c=>feed?.forget(c)};
}
