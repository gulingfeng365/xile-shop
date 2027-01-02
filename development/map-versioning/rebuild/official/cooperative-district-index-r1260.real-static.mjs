// Read-only static actual signed district index comparison. No game/DB/browser.
import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{join}from'node:path';import{pathToFileURL}from'node:url';
const [geometry,signedRoot]=process.argv.slice(2);assert(geometry&&signedRoot);assert.equal(process.env.CITY_NATIONAL,'1');
const proof=JSON.parse(readFileSync(new URL('./cooperative-district-index-r1260.proof.json',import.meta.url)));
const sha=b=>createHash('sha256').update(b).digest('hex'),actualPath=join(geometry,'city2d-rebuild-district.js');
const roster=readFileSync(join(geometry,'exact-asset-roster.json'));assert.equal(sha(roster),'cb1cf328635dc9a6089b164d5d24df4b285b3029ee67f5f17973100a87a719ec');
for(const row of JSON.parse(roster)){const raw=readFileSync(join(geometry,row.name));assert.equal(sha(raw),row.sha);assert.equal(raw.length,row.bytes)}
const original=await import(pathToFileURL(actualPath).href);
const grid=await import(pathToFileURL(join(geometry,'city2d-grid.js')).href),block=await import(pathToFileURL(join(geometry,'city2d-rebuild-block.js')).href),contract=await import(pathToFileURL(join(geometry,'city2d-map-contract.js')).href);
let source=readFileSync(actualPath,'utf8');assert.equal(sha(source),proof.actualStandalonePacked.district.before);
for(const[a,b]of proof.districtPairs){assert.equal(source.split(a).length,2);source=source.replace(a,b)}
assert.equal(sha(source),proof.actualStandalonePacked.district.after);
const dep={};for(const k of ['metre','across','deep','streetRow'])dep[k]=grid[k];
for(const k of ['layoutBlock','streetRect','contains','overlaps','directions','lane','parkingDepth','parkingLength','walkLine','verge'])dep[k]=block[k];
for(const k of ['mapFormat','buildingPrefix','requireId','verifySpec'])dep[k]=contract[k];
const code=source.replace(/^import[^\n]+\n/gm,'').replaceAll('export function','function').replaceAll('export async function','async function');
function candidate(clock=performance){return Function(...Object.keys(dep),'performance',code+';return {openDistrict,openDistrictAsync}')( ...Object.values(dep),clock)}
const next=candidate(),manifestRaw=readFileSync(join(signedRoot,'manifest.json'));assert.equal(sha(manifestRaw),'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const manifest=JSON.parse(manifestRaw),top=[...manifest.districts].sort((a,b)=>b.bytes-a.bytes).slice(0,12);
const actual=[],raws=[];let comparisons=0;
function same(a,b,c){assert.deepEqual(a,b);assert.deepEqual(a,c);comparisons++}
for(const row of top){
 const raw=readFileSync(join(signedRoot,'districts',row.id+'.json'));assert.equal(sha(raw),row.digest);assert.equal(raw.length,row.bytes);
 let t=performance.now();const shard=JSON.parse(raw),parseMs=performance.now()-t;raws.push(shard);
 const calls=[0,0,0],seal=i=>value=>{calls[i]++;return value};
 t=performance.now();const a=original.openDistrict(shard,{cacheLimit:48,seal:seal(0)}),oldSyncMs=performance.now()-t;
 t=performance.now();const b=next.openDistrict(shard,{cacheLimit:48,seal:seal(1)}),newSyncMs=performance.now()-t;
 let slices=[],last=performance.now();t=last;
 const c=await next.openDistrictAsync(shard,{cacheLimit:48,seal:seal(2),nextTurn:async()=>{slices.push(performance.now()-last);await new Promise(setImmediate);last=performance.now();}});
 slices.push(performance.now()-last);const asyncTotalMs=performance.now()-t;
 same(a.info(),b.info(),c.info());same(a.district,b.district,c.district);same(a.metro,b.metro,c.metro);same(a.footways,b.footways,c.footways);
 const places=[shard.places[0],shard.places[Math.floor(shard.places.length/2)],shard.places.at(-1)];
 const records=[];for(const place of places){if(!place?.blocks.length)continue;for(const r of [place.blocks[0],place.blocks[Math.floor(place.blocks.length/2)],place.blocks.at(-1)])if(!records.includes(r))records.push(r)}
 for(const r of records){
  const rect=block.streetRect(r[0],r[1],r[2],r[3]),[x,y,w,h]=rect;
  const aa=a.around(rect),bb=b.around(rect),cc=c.around(rect);same(aa,bb,cc);same(a.at(x+w/2,y+h/2),b.at(x+w/2,y+h/2),c.at(x+w/2,y+h/2));
  if(aa[0]?.lots[0]){const id=aa[0].lots[0].id;same(a.locate(id),b.locate(id),c.locate(id));same(a.blockSlot(aa[0]),b.blockSlot(bb[0]),c.blockSlot(cc[0]));}
 }
 for(const legacy of [shard.legacy[0],shard.legacy[Math.floor(shard.legacy.length/2)],shard.legacy.at(-1)].filter(Boolean))same(a.locate(legacy[0]),b.locate(legacy[0]),c.locate(legacy[0]));
 const ia=a.blocks(),ib=b.blocks(),ic=c.blocks();for(let i=0;i<3;i++)same(ia.next().value,ib.next().value,ic.next().value);
 same(a.info(),b.info(),c.info());same(calls[0],calls[1],calls[2]);
 actual.push({district:row.id,bytes:raw.length,blocks:shard.places.reduce((sum,p)=>sum+p.blocks.length,0),specs:shard.specs.length,parseMs,oldSyncMs,newSyncMs,asyncTotalMs,yields:slices.length-1,maxObservedSliceMs:Math.max(...slices),sampleRecords:records.length});
}
const seed=raws.at(-1);
const mutate=fn=>{const d=structuredClone(seed);fn(d);return d};
const codeRefs=d=>d.places.flatMap(p=>p.blocks.flatMap(r=>[r[5],r[6]]).flatMap(a=>a.map((v,k)=>({a,k,v}))));
const neg=[
 ['header',()=>mutate(d=>d.format[Object.keys(d.format)[0]]='wrong')],
 ['duplicate settlement',()=>mutate(d=>d.places.push(structuredClone(d.places[0])))],
 ['serial',()=>mutate(d=>d.places[0].blocks[0][7]++)],
 ['unknown design',()=>mutate(d=>{const x=codeRefs(d).find(x=>x.v>=0);x.a[x.k]=d.specs.length})],
 ['duplicate legacy',()=>mutate(d=>{const [x,y]=codeRefs(d).filter(x=>x.v<0);y.a[y.k]=x.v})],
 ['missing legacy',()=>mutate(d=>{const x=codeRefs(d).find(x=>x.v<0);x.a[x.k]=-d.legacy.length-1})],
 ['high water',()=>mutate(d=>d.places[0].highWater++)],
 ['unplaced legacy',()=>mutate(d=>d.legacy.push(structuredClone(d.legacy[0])))],
 ['cache limit',()=>seed,{cacheLimit:0}]
];
function failure(fn){try{fn();assert.fail('invalid input opened')}catch(e){return e.message}}
for(const [name,make,opts={}]of neg){const d=make(),old=failure(()=>original.openDistrict(d,opts)),sync=failure(()=>next.openDistrict(d,opts));assert(!old.includes('invalid input opened'),name);assert.equal(sync,old,name);await assert.rejects(next.openDistrictAsync(d,{...opts,nextTurn:()=>Promise.resolve()}),{message:old},name)}
await assert.rejects(next.openDistrictAsync(seed),/invalid district index scheduler/);
{
 let time=0,scheduled=0;const slow=candidate({now:()=>time+=7});
 await assert.rejects(slow.openDistrictAsync(seed,{nextTurn:()=>{scheduled++;throw Error('scheduler failure')}}),/scheduler failure/);
 assert.equal(scheduled,1);
 let release,completed=false,turns=0;const p=slow.openDistrictAsync(seed,{nextTurn:()=>++turns===1?new Promise(r=>release=r):Promise.resolve()}).then(v=>{completed=true;return v});
 await Promise.resolve();assert.equal(turns,1);assert.equal(completed,false);release();const v=await p;assert(completed);assert.equal(v.district,seed.district);
}
console.log(JSON.stringify({staticOnly:true,actualSignedManifest:sha(manifestRaw),districts:actual.length,comparisons,negativeCases:12,actual},null,0));
