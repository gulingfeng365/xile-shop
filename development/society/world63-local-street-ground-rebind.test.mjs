import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {join} from 'node:path';
import {createRebuildWorld,districtWindow} from '../../site/city2d-rebuild-world.js';import {openDistrict} from '../../site/city2d-rebuild-district.js';import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';import {createRebuildWalkers} from '../../site/city2d-rebuild-walkers.js';import {npcSceneSample} from '../../site/city2d-routine.js';
const MAP=process.env.XILE_VERIFIED_GROUND_MAP,sha=b=>createHash('sha256').update(b).digest('hex');
const a=[7966296,8639119],b=[7966296,8639121],id='xl-walk-249904996-6-586364',slow=1.5/50;
const hour=ms=>Math.floor(((ms+576000)%1728000+1728000)%1728000/72000);
const same=(p,q)=>assert.deepEqual([p.id,p.x,p.y,p.progress,p.originDoor,p.destinationDoor,p.step],[q.id,q.x,q.y,q.progress,q.originDoor,q.destinationDoor,q.step]);
async function fixture(){
 const manifestBytes=readFileSync(join(MAP,'manifest.json')),manifest=JSON.parse(manifestBytes),pin=JSON.parse(readFileSync(join(MAP,'pin.json')));
 assert.equal(sha(manifestBytes),'83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee');assert.equal(pin.manifestDigest,sha(manifestBytes));
 // Actual measured public sidewalk crosses a tile boundary by two units;
 // the same signed district stays loaded but the neighbour joins the view.
 assert.deepEqual(districtWindow(...a),['YD-XL-XLC-YX']);assert.deepEqual(districtWindow(...b),['YD-XL-XLC-D06','YD-XL-XLC-YX']);
 const ids=[...new Set([...districtWindow(...a),...districtWindow(...b)])],dms=new Map();
 function freeze(o){if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))freeze(v)}return o}
 for(const id of ids){const bytes=readFileSync(join(MAP,'districts',id+'.json'));assert.equal(sha(bytes),manifest.districts.find(d=>d.id===id).digest);const raw=JSON.parse(bytes);dms.set(id,{dm:openDistrict(freeze(raw),{seal:freeze}),legacy:new Set(raw.legacy.map(r=>r[0]))})}
 const reads=[],map={pin:()=>pin,view:()=>({manifest:{directory:{digest:manifest.directory.digest}},isLegacy:id=>ids.some(d=>dms.get(d).legacy.has(id))}),district:async id=>{reads.push(id);return dms.get(id).dm},subscribe(){}};
 const world=createRebuildWorld(map),native=expand(region(simulate(0)),0,()=>{});world.install(native,()=>{});await world.ensure(...a);
 const before=world.ground();assert.ok(before.clear(a,b));assert.ok(world.at(...a).rebuild.onFootway(...a));
 const clock=npcSceneSample(1805046630409),ms=clock.artMs+318200;
 // Same on-camera tile set before and after identical public foot crossing.
 const tiles=()=>{const m=new Map();for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const t=world.at(a[0]+840*i,a[1]+720*j);if(t?.rebuild)m.set(t.key,t)}return [...m.values()]};
 const sample=(s,t=ms,scale=1,mode='start')=>tiles().flatMap(tile=>s.sample(tile,t,hour(t),scale,mode));
 const instrument=(ground,modify=()=>true)=>{let walks=0,clears=0;return {walk(...args){walks++;return ground.walk(...args)},clear(...args){clears++;return modify(...args)&&ground.clear(...args)},counts:()=>({walks,clears})}};
 return {world,pin,reads,before,ms,clock,tiles,sample,instrument};
}
test('genuine same-pin boundary adds a neighbour while an unchanged signed ordinary local model walks; exact original ID and footpoint survive rate and drain',{skip:!MAP,timeout:60000},async()=>{
 const f=await fixture(),ground=f.instrument(f.before),s=createRebuildWalkers({ground,pin:f.pin});
 const active=f.sample(s),first=active.find(q=>q.id===id);assert.ok(first&&first.progress>.1&&first.progress<.3);assert.equal(first.origin,'银杏区卫星城2独立住宅 570号');assert.equal(first.destination,'银杏区卫星城2独立住宅 571号');
 assert.ok(Math.hypot(first.x-a[0],first.y-a[1])<250);assert.ok(first.modelOnly&&!first.formalPresence&&!first.actualDuty);
 const slowed=f.sample(s,f.ms,slow,'drain').find(q=>q.id===id);assert.ok(slowed);same(first,slowed);
 await f.world.ensure(...b);const current=f.world.ground();assert.notEqual(current,f.before);assert.ok(current.clear(a,b));assert.ok(f.world.at(...b).rebuild.onFootway(...b));
 assert.equal(f.world.pin().manifestDigest,f.pin.manifestDigest);assert.ok(current.clear([first.x,first.y],[first.x,first.y]));
 // The released implementation created a new sampler every time (and thus
 // lost the admitted identity even though its original path was still legal).
 const cold=createRebuildWalkers({ground:current,pin:f.pin});assert.deepEqual(f.sample(cold,f.ms,slow,'drain'),[]);
 const next=f.instrument(current);assert.equal(s.rebindGround(next,f.pin),true);
 const returned=f.sample(s,f.ms,slow,'drain'),keep=returned.find(q=>q.id===id);assert.ok(keep,'same legal measured model must not vanish before arriving at its door');same(keep,slowed);
 assert.ok(next.counts().walks>0&&next.counts().clears>0,'new ground must rederive and sweep path, never transfer old geometry');
 const later=f.sample(s,f.ms+3,slow,'drain').find(q=>q.id===id);assert.ok(later&&later.progress>keep.progress);assert.ok(Math.hypot(later.x-keep.x,later.y-keep.y)<3.8);assert.ok(current.clear([keep.x,keep.y],[later.x,later.y]));
 await f.world.ensure(...a);assert.notEqual(f.world.ground(),current);assert.deepEqual(f.world.districtIds(),['YD-XL-XLC-YX']);
 const back=f.instrument(f.world.ground());assert.equal(s.rebindGround(back,f.pin),true);
 const again=f.sample(s,f.ms+3,slow,'drain').find(q=>q.id===id);assert.ok(again);same(again,later);assert.ok(back.counts().walks>0);
 assert.equal(f.reads.filter(x=>x==='YD-XL-XLC-D06').length,1);
 // Drain only the original admitted people, never fill with extra IDs.
 const members=new Set(active.map(q=>q.id));assert.ok(returned.every(q=>members.has(q.id)));
 const started=f.sample(s,f.ms+3,slow,'start');assert.ok(started.some(q=>q.id===id));
 for(const q of started)if(!members.has(q.id))assert.ok(q.progress<1e-7,'no unseen half-route arrival on same-pin rebind');
 console.log(JSON.stringify({samePin:f.pin.manifestDigest,sidewalk:[a,b],measuredOrigin:first.origin,measuredDestination:first.destination,oldColdAtSameInstant:0,keptSameID:true,footpoints:[[first.x,first.y],[keep.x,keep.y],[later.x,later.y],[again.x,again.y]],currentRouteRevalidated:next.counts(),formalPresence:false,formalWrites:0}));
});
test('same-pin replacement must never retain an invalid original route or seed unseen departures mid-route; changed pin/off/rollback clears',{skip:!MAP,timeout:60000},async()=>{
 const f=await fixture(),s=createRebuildWalkers({ground:f.instrument(f.before),pin:f.pin}),first=f.sample(s).find(q=>q.id===id);assert.ok(first);
 f.sample(s,f.ms,slow);await f.world.ensure(...b);const current=f.world.ground();
 // Isolated negative case: the actual original path becomes blocked on
 // the replacement ground. Keep all original map proof checks, only deny.
 const blocked=f.instrument(current,()=>false);assert.equal(s.rebindGround(blocked,f.pin),true);
 assert.ok(!f.sample(s,f.ms,slow,'drain').some(q=>q.id===id));assert.ok(blocked.counts().walks>0);
 // Later actual route availability cannot resurrect an admission whose
 // original current route proof was invalid at the replacement.
 const valid=f.instrument(current);assert.equal(s.rebindGround(valid,f.pin),true);assert.ok(!f.sample(s,f.ms+3,slow,'drain').some(q=>q.id===id));
 assert.ok(f.sample(s,f.ms+3,slow).every(q=>q.id!==id&&q.progress<1e-7),'no halfway admission after rebind');
 const bad={...f.pin,manifestDigest:'1'.repeat(64)};assert.equal(s.rebindGround(valid,bad),false);assert.deepEqual(f.sample(s,f.ms+3,slow,'drain'),[]);
 const again=createRebuildWalkers({ground:valid,pin:f.pin});assert.ok(f.sample(again,f.ms,1).some(q=>q.id===id));
 f.sample(again,f.ms,slow);assert.deepEqual(f.sample(again,f.ms-1,slow,'drain'),[]);
 f.sample(again,f.ms+10,slow,'off');assert.deepEqual(f.sample(again,f.ms+10,slow,'drain'),[]);
});

test('same-pin independently legal but changed path proof cannot transfer an old admission or resurrect it after another reload',{skip:!MAP,timeout:60000},async()=>{
 const f=await fixture(),old=createRebuildWalkers({ground:f.instrument(f.before),pin:f.pin});assert.ok(f.sample(old).some(q=>q.id===id));
 await f.world.ensure(...b);const g=f.world.ground();let altered=0;
 // Isolated route-proof mutation: split one actual measured sidewalk
 // segment geometrically in half; endpoints and full route stay safe.
 // This is NOT a map change or invented route, only a proof-mismatch
 // test for the original measured path under a replaced implementation.
 const different={clear:(...args)=>g.clear(...args),walk(...args){
  const p=g.walk(...args);if(!p?.points||p.points.length<4)return p;
  const points=p.points.slice(),u=points[1],v=points[2],mid=[(u[0]+v[0])/2,(u[1]+v[1])/2];
  if(!g.clear(u,mid)||!g.clear(mid,v))return p;
  points.splice(2,0,mid);altered++;return {...p,points};
 }};
 const cold=createRebuildWalkers({ground:different,pin:f.pin});assert.ok(f.sample(cold).some(q=>q.id===id),'changed proof independently satisfies every original route guard');assert.ok(altered>0);
 assert.equal(old.rebindGround(different,f.pin),true);assert.ok(!f.sample(old,f.ms,1,'drain').some(q=>q.id===id));
 assert.equal(old.rebindGround(g,f.pin),true);assert.ok(!f.sample(old,f.ms+10,1,'drain').some(q=>q.id===id),'discarded admission does not resurrect halfway');
});

test('host rebinds only approved same valid map revision and otherwise clears original sampler',()=>{
 const src=readFileSync(new URL('../../site/city2d-rebuild-game.js',import.meta.url),'utf8');
 assert.match(src,/pin=binding\.mode==='approved'\?world\.pin\(\):null/);
 assert.match(src,/sampler&&samePin&&pin&&sampler\.rebindGround\(currentGround,pin\)/);
 assert.match(src,/if\(!retained\)\{sampler\?\.invalidate\(\);sampler=createRebuildWalkers/);
 assert.match(src,/if\(info\.mode!=='live-v1'\)sampler\?\.invalidate\(\)/);
});
