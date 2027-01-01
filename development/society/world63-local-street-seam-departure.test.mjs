import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {join} from 'node:path';
import {createRebuildWorld,districtWindow} from '../../site/city2d-rebuild-world.js';import {openDistrict} from '../../site/city2d-rebuild-district.js';import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';import {createRebuildWalkers} from '../../site/city2d-rebuild-walkers.js';import {npcSceneSample} from '../../site/city2d-routine.js';
const MAP=process.env.XILE_VERIFIED_GROUND_MAP,sha=b=>createHash('sha256').update(b).digest('hex');
test('current signed street preserves only a previously viewed exact new door departure across a short same-pin neighbour rebind',{skip:!MAP,timeout:60000},async()=>{
const a=[7966296,8639119],b=[7966296,8639121];
const hour=ms=>Math.floor(((ms+576000)%1728000+1728000)%1728000/72000);
const manifestBytes=readFileSync(join(MAP,'manifest.json')),manifest=JSON.parse(manifestBytes),pin=JSON.parse(readFileSync(join(MAP,'pin.json')));
assert.equal(sha(manifestBytes),'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');assert.equal(pin.manifestDigest,sha(manifestBytes));
assert.deepEqual(districtWindow(...a),['YD-XL-XLC-YX']);assert.deepEqual(districtWindow(...b),['YD-XL-XLC-D06','YD-XL-XLC-YX']);
const ids=[...new Set([...districtWindow(...a),...districtWindow(...b)])],dms=new Map();
function freeze(o){if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))freeze(v)}return o}
for(const id of ids){const bytes=readFileSync(join(MAP,'districts',id+'.json'));assert.equal(sha(bytes),manifest.districts.find(d=>d.id===id).digest);const raw=JSON.parse(bytes);dms.set(id,{dm:openDistrict(freeze(raw),{seal:freeze}),legacy:new Set(raw.legacy.map(r=>r[0]))})}
const reads=[],map={pin:()=>pin,view:()=>({manifest:{directory:{digest:manifest.directory.digest}},isLegacy:id=>ids.some(d=>dms.get(d).legacy.has(id))}),district:async id=>{reads.push(id);return dms.get(id).dm},subscribe(){}};
const world=createRebuildWorld(map),native=expand(region(simulate(0)),0,()=>{});world.install(native,()=>{});await world.ensure(...a);
const g=world.ground();assert.ok(g.clear(a,b));assert.ok(world.at(...a).rebuild.onFootway(...a));
const ms=npcSceneSample(1805046630409).artMs+318200;
const tiles=()=>{const m=new Map();for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const t=world.at(a[0]+840*i,a[1]+720*j);if(t?.rebuild)m.set(t.key,t)}return [...m.values()]};
const oldTiles=tiles(),sampler=()=>createRebuildWalkers({ground:g,pin}),r=sampler();
const sample=(sampler,time,ts=oldTiles)=>ts.flatMap(t=>sampler.sample(t,time,hour(time),1,'start'));
const result={t:36101326807.18,prev:36101326774.18,id:'xl-walk-249904996-6-586365'};
const before=sample(r,result.prev),ref=sample(r,result.t).find(q=>q.id===result.id);assert.ok(ref&&!before.some(q=>q.id===result.id));
const old=sampler();sample(old,result.prev);
await world.ensure(...b);const newGround=world.ground();assert.notEqual(newGround,g);assert.ok(newGround.clear(a,b));assert.ok(world.at(...b).rebuild.onFootway(...b));
assert.equal(old.rebindGround(newGround,pin),true);
const actual=sample(old,result.t,tiles()).find(q=>q.id===result.id);
const next=sample(old,result.t+33,tiles()).find(q=>q.id===result.id);
console.log(JSON.stringify({actual:actual??null,next:next??null,ref,result,loaded:reads}));
assert.ok(actual&&next,"an already visible signed block must not miss natural door departure during same-revision neighbour load");


assert.deepEqual(actual,ref);
const expectedNext=sample(r,result.t+33).find(q=>q.id===result.id);assert.deepEqual(next,expectedNext);
assert.equal(actual.originDoor,'xlb-yd-xl-xlc-satellite-0001-fu');assert.equal(actual.destinationDoor,'xlb-yd-xl-xlc-satellite-0001-fv');
assert.ok(actual.progress<.002&&actual.modelOnly&&!actual.formalPresence&&!actual.actualDuty);
const newTiles=tiles();
const run=(prepare,at=result.t,mode='start',scale=1,ground=newGround)=>{
 const s=sampler();prepare(s);assert.equal(s.rebindGround(ground,pin),true);
 return newTiles.flatMap(tile=>s.sample(tile,at,hour(at),scale,mode)).find(q=>q.id===result.id);
};
// These negatives change only the isolated sampler's viewing conditions.
assert.equal(run(s=>{sample(s,result.prev);s.suspend()}),undefined,'hidden scene cannot donate a departure');
assert.equal(run(s=>sample(s,result.prev),result.t+300),undefined,'long motion gap cannot donate a mid-route model');
assert.equal(run(s=>sample(s,result.prev),result.t,'drain'),undefined,'drain shows only already admitted models');
assert.equal(run(s=>sample(s,result.prev),result.t,'start',.03),undefined,'clock rate change retains original no-new admission');
const noOrigin=oldTiles.filter(t=>{const p=[7966332,8638849],[x,y,w,h]=t.rebuild.bounds;return p[0]<x||p[0]>=x+w||p[1]<y||p[1]>=y+h});
assert.ok(noOrigin.length<oldTiles.length);assert.equal(run(s=>sample(s,result.prev,noOrigin)),undefined,'newly exposed old-map door is not witnessed');
const changed={clear:(...args)=>newGround.clear(...args),walk(...args){
 const p=newGround.walk(...args);if(!p?.points||p.points.length<4)return p;
 const points=p.points.slice(),u=points[1],v=points[2];points.splice(2,0,[(u[0]+v[0])/2,(u[1]+v[1])/2]);return {...p,points}
}};
assert.equal(run(s=>sample(s,result.prev),result.t,'start',1,changed),undefined,'changed path proof cannot inherit the previous departure');
const off=sampler();sample(off,result.prev);assert.equal(off.rebindGround(newGround,{...pin,manifestDigest:'a'.repeat(64)}),false);
assert.ok(!newTiles.flatMap(t=>off.sample(t,result.t,hour(result.t),1,'drain')).some(q=>q.id===result.id));
console.log('negative cases passed: hidden, large gap, drain, rate, nonvisible origin, changed legal route proof, different map');

});
