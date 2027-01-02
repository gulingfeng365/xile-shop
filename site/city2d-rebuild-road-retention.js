// Original-road preservation is an explicitly supplied source-only policy.
// It never enables itself from a shard, browser input, or missing owner data.
// The static caller must obtain originalGround from the exact signed parent
// artifact, and beforeGround from this exact immutable candidate view.
// No new authority is inferred by creating or compiling a policy.
import {across,deep,blockKey,metre} from './city2d-grid.js';
import {streetId} from './city2d-rebuild-streets.js';
import {streetX,streetY,lane} from './city2d-rebuild-block.js';
import {requirePin,routeMetres} from './city2d-map-contract.js';
const brands=new WeakMap(),dirs=[[1,0],[0,1],[-1,0],[0,-1]];
const checked=(x,m)=>{if(!x)throw Error(m)},int=Number.isSafeInteger;
const inside=(i,j)=>int(i)&&int(j)&&i>=0&&j>=0&&i<across&&j<deep;
const ends=([i,j,a])=>[[i,j],[i+1-a,j+a]],pointKey=(i,j)=>i+'/'+j;
const edgeAt=(i,j,k)=>[i-(k===2?1:0),j-(k===3?1:0),k%2];
const edgeID=e=>streetId(...e),valid=e=>Array.isArray(e)&&e.length===3&&[0,1].includes(e[2])&&ends(e).every(p=>inside(...p));
const turnKey=(to,turn,direction)=>JSON.stringify([to,turn,direction]);
const crossingKey=r=>JSON.stringify(r),nodeKey=n=>[n.i,n.j,n.x,n.y].join('/');
const stepKey=(a,b,id)=>JSON.stringify([nodeKey(a),nodeKey(b),id]);
const pointValid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rectValid=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const segmentData=(ground,e)=>{const s=ground.segment(...e);if(!s)return null;
 checked(s.id===edgeID(e)&&Array.isArray(s.crossings)&&s.crossings.every(rectValid)&&Array.isArray(s.turns)&&s.turns.every(t=>typeof t.to==='string'&&['straight','left','right'].includes(t.turn)&&['forward','reverse'].includes(t.direction))&&Array.isArray(s.restrictions)&&s.restrictions.every(x=>typeof x==='string'),'invalid measured street source');
 return {id:s.id,crossings:s.crossings.map(r=>[...r]),turns:s.turns.map(t=>({to:t.to,turn:t.turn,direction:t.direction})),restrictions:[...s.restrictions]};};
// The policy may restore only a currently provable original street. A
// signed ID with a missing/closed original route is not enough to mint
// permission. This is a source-only bounded edge proof, not a runtime
// simulation or a replacement for the full original road owner survey.
function originalStreetProof(ground,e){
 const s=ground.segment(...e),id=edgeID(e);if(!s||s.id!==id||s.lanes?.length!==2||s.sidewalks?.length!==2)return false;
 const [i,j,a]=e,u=[i,j],v=[i+1-a,j+a];
 const samePoint=(p,q)=>pointValid(p)&&pointValid(q)&&p[0]===q[0]&&p[1]===q[1];
 const path=(q,radius,limit)=>q&&q.streets?.length===1&&q.streets[0]===id&&Array.isArray(q.points)&&q.points.length>=2&&q.points.every(pointValid)&&Number.isFinite(q.distanceM)&&q.distanceM<=limit&&Math.abs(routeMetres(q.points)-q.distanceM)<1e-6&&q.points.every((p,k)=>!k||ground.clear(q.points[k-1],p,radius)&&ground.clear(p,q.points[k-1],radius));
 for(const [p,q]of [[u,v],[v,u]])if(!path(ground.drive(p,q,{limit:6000}),metre,800))return false;
 for(const r of s.sidewalks){if(!rectValid(r))return false;const [x,y,w,h]=r,ends=w>h?[[x+8,y+h/2],[x+w-8,y+h/2]]:[[x+w/2,y+8],[x+w/2,y+h-8]];
  for(const [p,q]of [ends,[...ends].reverse()]){const result=ground.walk(p,q,{limit:6000});if(!path(result,8,800)||!samePoint(result.points[0],p)||!samePoint(result.points.at(-1),q))return false;}
 }return true;
}
function captureSteps(ground,scope,touched,output,paths=null) {
 for(const [i,j]of scope.values())for(const x of [-1,1])for(const y of [-1,1]){
  const p=ground.footCorner(i,j,x,y);if(!p)continue;checked(pointValid(p),'invalid source corner');
  const a={i,j,x,y,p,key:blockKey(i,j)*4+(x>0?1:0)+(y>0?2:0)};
  for(const q of ground.neighbours(a)){
   const b=q?.node;
   checked(b&&inside(b.i,b.j)&&[-1,1].includes(b.x)&&[-1,1].includes(b.y)&&typeof q.id==='string','invalid directed source walkway');
   if(touched.has(pointKey(a.i,a.j))||touched.has(pointKey(b.i,b.j))){const key=stepKey(a,b,q.id);output.add(key);
    if(paths){checked(Array.isArray(q.path)&&q.path.length>=2&&q.path.length<=4096&&q.path.every(pointValid)&&q.path[0][0]===p[0]&&q.path[0][1]===p[1]&&q.path.at(-1)[0]===b.p[0]&&q.path.at(-1)[1]===b.p[1],'invalid exact prior directed walkway');paths.set(key,q.path.map(v=>[...v]));}
   }
  }
 }
}
export function buildOriginalStreetRetention({parentPin,nativeSource,originalGround,beforeGround,view,edges,mode}={}){
 checked(mode==='source-only-original-signed-edge-retention','explicit source-only retention required');
 const pin=Object.freeze({...requirePin(parentPin)});
 checked(nativeSource&&typeof nativeSource.at==='function'&&Object.isFrozen(originalGround)&&Object.isFrozen(beforeGround)&&Object.isFrozen(view)&&originalGround&&beforeGround&&originalGround!==beforeGround&&view&&typeof view.at==='function'&&typeof view.around==='function'&&Array.isArray(edges)&&edges.length>0,'missing original or candidate street authority');
 for(const g of [originalGround,beforeGround])checked(['segment','footCorner','neighbours','drive','walk','clear'].every(k=>typeof g[k]==='function'),'missing original native street graph');
 const wanted=new Map(),affected=new Map(),touched=new Map(),scope=new Map(),existing=new Set((view.footways?.roads??[]).map(e=>{checked(valid(e),'invalid native connector');return edgeID(e);}));
 for(const e of edges){checked(valid(e),'invalid original edge grid');const id=edgeID(e);checked(!wanted.has(id)&&!existing.has(id),'duplicate or existing certified connector');
  const old=segmentData(originalGround,e);checked(old&&originalStreetProof(originalGround,e),'original street edge missing original native clearance or both-direction path');wanted.set(id,{e:[...e],old});
  for(const p of ends(e)){const k=pointKey(...p);touched.set(k,p);}
 }
 for(const [i,j]of touched.values())for(let k=0;k<dirs.length;k++){
  const e=edgeAt(i,j,k);if(!valid(e))continue;affected.set(edgeID(e),e);
  for(const p of ends(e))scope.set(pointKey(...p),p);
 }
 const rows=new Map(),turns=new Map(),crossings=new Map(),oldSteps=new Set(),beforeSteps=new Set(),beforePaths=new Map();
 for(const [id,e]of affected){
  const old=segmentData(originalGround,e),before=segmentData(beforeGround,e),target=wanted.has(id),allow=target||!!before;
  const source=target?old:before,cr=new Set((source?.crossings??[]).map(crossingKey));
  const permitted=new Set((source?.turns??[]).map(t=>turnKey(t.to,t.turn,t.direction)));
  // Only exact historic movements INTO a specifically restored original
  // edge may be added to an existing adjacent candidate road. A proposed
  // road into some other absent neighbour is never implicitly certified.
  if(!target&&before&&old)for(const t of old.turns)if(wanted.has(t.to))permitted.add(turnKey(t.to,t.turn,t.direction));
  if(!allow){cr.clear();permitted.clear();}
  rows.set(id,{id,edge:[...e],target,allow,old,before});
  crossings.set(id,cr);turns.set(id,permitted);
 }
 captureSteps(originalGround,scope,touched,oldSteps);captureSteps(beforeGround,scope,touched,beforeSteps,beforePaths);
 const edgesFrozen=Object.freeze([...wanted.values()].map(x=>Object.freeze([...x.e])));
 const result=Object.freeze({mode,sourceOnly:true,actualRoadAuthority:null,parentPin:pin,edges:edgesFrozen,
  edgeAllowed(id,i,j,axis){const row=rows.get(id);return row?row.allow:!touched.has(pointKey(i,j))&&!touched.has(pointKey(i+1-axis,j+axis));},
  crossingAllowed(id,endpoint,rect){return !rows.has(id)||crossings.get(id).has(crossingKey(rect));},
  turnAllowed(from,to,turn,direction,i,j){if(!touched.has(pointKey(i,j)))return true;
   if(!rows.has(from)&&!rows.has(to))return false;
   if(rows.has(from)&&!rows.get(from).allow||rows.has(to)&&!rows.get(to).allow)return false;
   // A from-edge outside the scoped arms cannot touch a restored endpoint;
   // therefore deny new transitions instead of inferring permission.
   return rows.has(from)&&turns.get(from).has(turnKey(to,turn,direction));},
  walkTransitionAllowed(a,b,id){if(!touched.has(pointKey(a.i,a.j))&&!touched.has(pointKey(b.i,b.j)))return true;
   const key=stepKey(a,b,id);return beforeSteps.has(key)||oldSteps.has(key);},
  walkTransitionPath(a,b,id){
   // Restore only a previously verified same-side adjacent sidewalk. No
   // cross-junction, through-gap or new street/turn is synthesized here.
   const path=beforePaths.get(stepKey(a,b,id));if(!path||!pointValid(a.p)||!pointValid(b.p))return null;
   const dx=b.i-a.i,dy=b.j-a.j;if(Math.abs(dx)+Math.abs(dy)!==1)return null;
   const axis=dx?0:1,side=axis?a.x:a.y;
   if(side!==(axis?b.x:b.y)||edgeID([Math.min(a.i,b.i),Math.min(a.j,b.j),axis])!==id)return null;
   const length=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
   if(length(a.p,path[0])>2.5*metre||length(path.at(-1),b.p)>2.5*metre)return null;
   const center=axis?streetX(a.i):streetY(a.j),points=[a.p,...path,b.p];
   if(points.some(p=>(p[1-axis]-center)*side<lane))return null;
   const out=[];for(const p of points)if(!out.length||length(out.at(-1),p)>0)out.push([...p]);
   return out;
  },
  rules(id,base=[]){checked(Array.isArray(base)&&base.every(x=>typeof x==='string'),'invalid candidate road rules');
   // A retention never relaxes an existing restriction or manufactures an
   // unrestricted original edge. Contradictory restrictions stay closed.
   const old=wanted.get(id)?.old.restrictions;if(!old)return base;
   return [...new Set([...old,...base])];},
  inspect(){return {affected:[...rows.values()].map(r=>({...r,edge:[...r.edge],before:r.before&&JSON.parse(JSON.stringify(r.before)),old:r.old&&JSON.parse(JSON.stringify(r.old)),allowedCrossingKeys:[...crossings.get(r.id)],allowedTurnKeys:[...turns.get(r.id)]})),junctions:[...touched.values()].map(x=>[...x]),beforeWalkKeys:[...beforeSteps],originalWalkKeys:[...oldSteps]};}
 });
 brands.set(result,{view,nativeSource});return result;
}
export function requireOriginalStreetRetention(policy,view,nativeSource){
 const owner=policy&&brands.get(policy);checked(owner&&owner.view===view&&owner.nativeSource===nativeSource&&policy.sourceOnly===true&&policy.actualRoadAuthority===null,'unbound or unsigned original street retention policy');
 return policy;
}
