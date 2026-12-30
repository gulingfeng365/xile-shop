// CITY_NATIONAL=1 XILE_LEGACY_CORRIDOR_PUBLIC_ROOT=/absolute/captured-legacy-copy node --test tools/city2d-legacy-corridor-common-clock.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
assert.equal(process.env.CITY_NATIONAL,'1');assert.ok(process.env.XILE_LEGACY_CORRIDOR_PUBLIC_ROOT);
const root=resolve(process.env.XILE_LEGACY_CORRIDOR_PUBLIC_ROOT),path=n=>resolve(root,'site',n);
const sig=b=>createHash('sha256').update(b).digest('hex'),m=JSON.parse(readFileSync(new URL('../development/world63-legacy-corridor-common-clock-packed-patch.json',import.meta.url),'utf8'));
for(const [p,h]of Object.entries(m.publicLegacyDependencies))assert.equal(sig(readFileSync(resolve(root,p))),h,'exact old public source '+p);
const old=m.originalLegacyBoulevard;assert.equal(sig(old),m.variants[0].before);let fresh=old;
for(const [a,b]of m.legacyBoulevard){assert.equal(fresh.split(a).length,2);fresh=fresh.replace(a,()=>b);}
assert.equal(sig(fresh),m.variants[0].after);
let inverse=fresh;for(const [a,b]of [...m.legacyBoulevard].reverse()){assert.equal(inverse.split(b).length,2);inverse=inverse.replace(b,()=>a);}assert.equal(inverse,old);
const ambient=readFileSync(path('city2d-ambient-motion.js'),'utf8');assert.ok(m.acceptableLegacyAmbient.includes(sig(ambient)),'exact captured older physical queue owner before or after the separate independently verified coastal patch');
const link=async(src,name)=>import('data:text/javascript;base64,'+Buffer.from(src.replace(/from '(\.\/[^']+)'/g,(_m,s)=>"from '"+new URL(s,pathToFileURL(path(name))).href+"'")).toString('base64'));
const {corridorFlow:oldFlow}=await link(old,'city2d-boulevard.js'),{corridorFlow:newFlow}=await link(fresh,'city2d-boulevard.js');
const {createAmbientMotion}=await link(ambient,'city2d-ambient-motion.js');
const local=async n=>import(pathToFileURL(path(n)).href);
const {region,simulate}=await local('city2d-region.js'),{expand}=await local('city2d-roam.js');
const {streetTop,streetInset}=await local('city2d-grid.js');
const {roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,junctionTraffic,createRoadClearance}=await local('city2d-traffic.js');
const {crossing,instruction}=await local('city2d-junction.js');
const world=expand(region(simulate(0)),0,()=>{});
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const row=11583;
for(const i of [9405,9429,9456])test('real older 文昌快速路 '+i+' grade separation uses one original corridor clock and physical passages in both directions',t=>{
 const tiles=[i-1,i,i+1].map(u=>world.at(u*840+420,streetTop(row)+streetInset(row)+280));
 assert.ok(tiles.every(q=>q.avenue?.road==='文昌快速路'&&q.avenue.j===row));assert.ok(tiles[1].network?.tunnel&&!tiles[0].network?.tunnel&&!tiles[2].network?.tunnel);
 assert.deepEqual(tiles.map(q=>q.avenue.n),[tiles[1].avenue.n-1,tiles[1].avenue.n,tiles[1].avenue.n+1]);
 let oldDuplicate=0,oldMaxDelta=0,newDuplicate=0,oldBack=0,newBack=0,firstOld=null,priorOld=new Map(),priorNew=new Map();
 for(let ms=-12000;ms<=16000;ms+=50){
  // The non-free adjacent real signal/vehicle rows are byte-for-byte unchanged, at the same original clock.
  for(const tile of [tiles[0],tiles[2]])assert.deepEqual(newFlow(tile,ms),oldFlow(tile,ms));
  const prior=[priorOld,priorNew],next=[new Map(),new Map()];
  for(const [n,flow]of [oldFlow,newFlow].entries()){
   for(const tile of tiles)for(const v of flow(tile,ms)){
    const p=next[n].get(v.route);if(p){const dist=Math.hypot(v.x-p.x,v.y-p.y);
     if(n===0){oldDuplicate++;oldMaxDelta=Math.max(oldMaxDelta,dist);if(!firstOld)firstOld={route:v.route,t:ms,a:[p.x,p.y],b:[v.x,v.y]};}else newDuplicate++;
    }
    next[n].set(v.route,v);
   }
   for(const [id,v]of next[n]){const p=prior[n].get(id);if(p&&(v.x-p.x)*v.d<-1){if(n===0)oldBack++;else newBack++;}}
  }
  [priorOld,priorNew]=next;
 }
 assert.ok(oldDuplicate>100&&oldMaxDelta>800&&oldBack>0,'real old same nominal slot spans multiple adjacent tiles');
 assert.equal(newDuplicate,0);assert.equal(newBack,0);
 const view={left:(i-1)*840-100,right:(i+2)*840+100,y:tiles[1].y+280},visible=v=>v.x>view.left&&v.x<view.right&&Math.abs(v.y-view.y)<480;
 function physical(flow){
  const mq=junctionTraffic(),clear=createRoadClearance(),move=createAmbientMotion(),history=new Map(),crossed=new Set(),moved=new Set(),paths=new Map();
  let maxStep=0,back=0,duplicate=0,samples=0;
  for(let ms=-12000;ms<=16000;ms+=50){
   const rules=new Map(tiles.map(tile=>{const node=crossing(tile);return[tile,node&&{node,...instruction(node,ms*50,[],[],ms)}]}).filter(([,r])=>r));
   const nominal=tiles.flatMap(q=>flow(q,ms)),out=move(clear(mq(nominal,rules,ms,world,visible),[],ms,fp,null,world),ms,{world,footprint:fp,canAdvance:ordinaryApproachGuard(rules),isVisible:visible});
   const seen=new Set();
   for(const v of out){if(v.bus||!/^a[0-9]/.test(v.route)||!visible(v))continue;samples++;if(seen.has(v.route))duplicate++;seen.add(v.route);
    const prev=history.get(v.route);if(prev&&prev.ms===ms-50){const d=Math.hypot(v.x-prev.x,v.y-prev.y);maxStep=Math.max(maxStep,d);if(d>.1)moved.add(v.route);if((v.x-prev.x)*v.d<-.01)back++;
     const c=Math.floor(v.x/840),p=Math.floor(prev.x/840);if(c!==p){crossed.add(v.route+':'+p+'>'+c);const h=paths.get(v.route)||new Set();h.add(p);h.add(c);paths.set(v.route,h);}
    }
    history.set(v.route,{x:v.x,y:v.y,ms});
   }
  }
  const full=[...paths.entries()].filter(([,p])=>p.has(i-1)&&p.has(i)&&p.has(i+1)).map(([id])=>id);
  return {maxStep,back,duplicate,samples,moved:moved.size,crossed:crossed.size,full};
 }
 const prior=physical(oldFlow),next=physical(newFlow);
 assert.equal(next.back,0);assert.equal(next.duplicate,0);assert.ok(next.maxStep<=31,'existing original physical step cap');
 assert.ok(next.full.length>=20&&next.full.some(id=>id.endsWith('/1'))&&next.full.some(id=>id.endsWith('/-1')),'same actual vehicle traverses both real seams in either direction');
 assert.ok(next.full.length>prior.full.length&&next.crossed>prior.crossed,'not merely suppressing the original physical traffic');
 t.diagnostic(JSON.stringify({oldNominal:{duplicates:oldDuplicate,maxDelta:oldMaxDelta,back:oldBack,firstOld},newNominal:{duplicates:newDuplicate,back:newBack},oldPhysical:{...prior,full:prior.full.length},newPhysical:{...next,full:next.full.length}}));
});
