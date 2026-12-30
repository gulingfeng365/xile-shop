// Static proof for a first unplaced character in the exclusive closed test
// domain only. Never establishes collision coverage, a scene frame or a
// standing permission for walking, boarding or lake movement.
import {national,localLane,streetInset,streetRow} from '../../site/city2d-grid.js';
import {models,transitSize} from '../../site/city2d-vehicles.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
const enabled=new WeakMap();
export function registerIsolatedFirstPlacement(env,verify){
 if(!env||typeof verify!=='function')throw TypeError('private first-placement capability required');
 enabled.set(env,verify);
}
export const isolatedFirstPlacement=env=>enabled.get(env)??null;

const foot=8.25;
const segmentDistance=(p,a,b)=>{
 const dx=b.x-a.x,dy=b.y-a.y,n=dx*dx+dy*dy;
 const k=n?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/n)):0;
 return Math.hypot(p.x-a.x-k*dx,p.y-a.y-k*dy)
};
function outerEnvelope(){
 // The published four-lane section is smoothstep(f) with |slope|=6f(1-f)/span.
 // Both axes have span >=210. For the actual eligible outer models,
 // |sin(atan(L*slope))| <= L*|slope| and |cos| <=1.
 const outer=Object.values(models).filter(m=>m[0]<=54);
 const length=Math.max(...outer.map(m=>m[0])),width=Math.max(...outer.map(m=>m[1]));
 const L=localLane,K=length*L*6/210;
 const g=f=>L/2+width+L*f*f*(3-2*f)+K*f*(1-f);
 const A=-6*L,B=6*L-2*K,C=K,D=B*B-4*A*C;
 const roots=[(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)].filter(f=>f>0&&f<1);
 return Math.ceil(Math.max(g(0),g(1),...roots.map(g)))
}
export function isolatedFirstGroundClear(world,table,point){
 if(!national||!world||!table?.runs?.length||![point?.x,point?.y].every(Number.isFinite))return false;
 const {x,y}=point,tile=world.at(x,y);
 if(!tile||tile.lake||tile.network?.tunnel||blocker('street',x,y,world,true)||pedestrianRoadPlace(tile,x,y)!=null)return false;
 // Full oriented bus hull always lies inside its diagonal-radius disc.
 const radius=Math.hypot(...transitSize['公交'].slice(0,2).map(n=>n/2))+Math.SQRT2*foot;
 for(const run of table.runs){
  const p=run.leg?.poses;
  if(!Array.isArray(p)||p.length<2||p.some(a=>![a.x,a.y].every(Number.isFinite)))return false;
  for(let i=1;i<p.length;i++)if(segmentDistance(point,p[i-1],p[i])<=radius)return false;
 }
 // Audit every nearby standard tile which could emit a nominal lane
 // vehicle. No corridor, road closure, bends or user-driving deflection
 // admitted here. Neighboring grid tiles are examined too, not just the
 // birth tile. Existing control ownership provides no extra agents.
 const tiles=new Map(),outer=outerEnvelope(),inner=localLane/2+Math.max(...Object.values(models).map(m=>m[1]));
 const busRadius=Math.hypot(...transitSize['公交'].slice(0,2).map(n=>n/2));
 // Ordinary flows() emits n===0 buses only westbound, y=streetY-36-[0,9].
 const north=Math.max(outer,inner,localLane/2+9+busRadius);
 const south=Math.max(outer,inner,busRadius-localLane/2);
 const side=Math.max(outer,inner);
 for(const dx of [-400,0,400])for(const dy of [-400,0,400]){
  const q=world.at(x+dx,y+dy);if(!q)return false;tiles.set(q.key,q);
 }
 for(const q of tiles.values()){
  if(!q.fourLane||q.avenue||q.network||q.lake||q.harbor||q.place?.bend!==0||!q.streetSection)return false;
  const cy=q.y+streetInset(streetRow(q.y))+280,dy=y-cy,dx=x-(q.x+420);
  if(dy>=-north-foot&&dy<=south+foot||Math.abs(dx)<=side+foot)return false;
 }
 return true
}

export async function verifyIsolatedFirstPlacement(env,actor,origin,catalog,approved,readDomain){
 if(!actor?.ok||actor.uid!==approved.uid||actor.cid!==approved.cid||actor.generation!==1||
    actor.generation!==approved.generation||!catalog||catalog.signature!=='[]'||!isolatedFirstGroundClear(catalog.world,catalog.table,origin))
  return false;
 const db=env.XILE_DB,reg=env.WORLD63_ISOLATED_SCENE_DB;
 if(!reg?.prepare||reg===db)return false;
 const key={epoch:actor.worldEpoch,worldVersion:actor.expectedVersion,...actor.clock};
 const current=await readDomain();
 if(current?.domain!==approved.domain||current.uid!==actor.uid||current.cid!==actor.cid||current.generation!==actor.generation)return false;
 const [ground,head,manifest]=await Promise.all([
  readMunicipalRoadGround(db,key),
  db.prepare(`SELECT version FROM society_world w WHERE singleton=1 AND version=?
    AND COALESCE(json_type(w.body,'$.assemblies'),'array')='array'
    AND COALESCE(json_array_length(w.body,'$.assemblies'),0)=0
    AND COALESCE(json_type(w.body,'$.couriers'),'array')='array'
    AND COALESCE(json_array_length(w.body,'$.couriers'),0)=0
    AND NOT EXISTS(SELECT 1 FROM world63_bus_motion)
    AND NOT EXISTS(SELECT 1 FROM world63_confirmed_bus_rides)
    AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=?)`).bind(actor.expectedVersion,actor.uid).first(),
  reg.prepare(`SELECT m.roster,h.version,h.frame FROM isolated_scene_manifest m
    CROSS JOIN isolated_scene_head h WHERE m.singleton=1 AND h.singleton=1
    AND m.domain=? AND m.owner_id='apricot-north-exclusive-v1'
    AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table'
      AND name IN ('society_world','society_entities','world63_bus_motion','sessions'))
    AND (SELECT count(*) FROM sqlite_master WHERE type='trigger'
      AND name IN ('isolated_scene_manifest_update','isolated_scene_manifest_delete'))=2`).bind(approved.domain).first()
 ]);
 return !!ground&&ground.signature==='[]'&&head?.version===actor.expectedVersion&&
  manifest?.version===0&&manifest.frame===null&&manifest.roster===JSON.stringify(catalog.roster)
}
