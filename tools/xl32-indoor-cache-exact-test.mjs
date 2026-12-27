import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [baseline,candidate,sha1,sha2]=process.argv.slice(2),hash=x=>createHash('sha256').update(x).digest('hex');
process.env.CITY_NATIONAL='1';
const origin='https://inside-proof.invalid',env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'};
async function exercise(file,expected,fixed) {
 assert.equal(hash(readFileSync(file)),expected);
 const {default:app}=await import(pathToFileURL(resolve(file)));
 const dir=mkdtempSync(join(tmpdir(),'indoor509-')),seen=new Set();
 try{
 writeFileSync(join(dir,'package.json'),'{"type":"module"}');
 async function fetchModule(name){
  if(seen.has(name))return;seen.add(name);
  const r=await app.fetch(new Request(origin+'/world63-assets/'+name),env);
  assert.equal(r.status,200,name);const source=await r.text();writeFileSync(join(dir,name),source);
  for(const m of source.matchAll(/(?:from\s+|import\s*)['"]\.\/([\w.-]+\.m?js)(?:\?v=[\w.-]+)?['"]/g))await fetchModule(m[1]);
 }
 for(const f of ['city2d-roam.js','city2d-region.js','city2d-grid.js','city2d-crowd.js','city2d-housing-return.js'])await fetchModule(f);
 const load=n=>import(pathToFileURL(join(dir,n)));
 const [{expand},{region,simulate,originY},{coreX,coreY},{indoorCrowd},{restoreResidentialLot}]=await Promise.all(['city2d-roam.js','city2d-region.js','city2d-grid.js','city2d-crowd.js','city2d-housing-return.js'].map(load));
 const cityResponse=await app.fetch(new Request(origin+'/world63-assets/city2d.js'),env);assert.equal(cityResponse.status,200);
 const source=await cityResponse.text(),pinCode=source.match(/const tile=(?:indoor\(\)\?null:)?world\.at\(x,y\);\n  \$\('pin'\)/)?.[0].split(';')[0];
 assert.ok(pinCode);
 assert.equal(source.includes('expand(world,0,register,false,cross?.fringe,()=>locationId);'),fixed);
 let locationId='street';
 const w=region(simulate(0)),street={},titles={};
 const register=(tile,add)=>{for(const [id,p] of Object.entries(tile.stops)){if(add){street[id]=p;titles[id]=p[2]}else{delete street[id];delete titles[id]}}};
 for(const tile of w.tiles.values())if(tile.key)register(tile,true);
 expand(w,0,register,false,null,()=>locationId);
 const id='road-965959733',known=[7842890,8347160],entry=w.at(...known),lot=w.venues.get(id);
 assert.ok(lot,JSON.stringify(entry.lots.map(x=>[x.plotId,x.name])));assert.equal(lot.name,'松庭公寓');
 assert.equal(entry.lots.find(q=>q.plotId===id),lot);assert.equal(street[id][2],'松庭公寓');
 const door=street[id].slice(0,2);
 // Simulate 255 background block reads after approaching the genuine exterior.
 for(let i=0;i<255;i++)w.at((100+i)*840+420,originY(500)+280);
 assert.equal(w.venues.get(id),lot);assert.equal(titles[id],'松庭公寓');
 locationId=id;
 // Execute actual refresh tile expression with the indoor coordinates.
 const doRefresh=Function('world','indoor','x','y',pinCode+';return tile');
 const tile=doRefresh(w,()=>true,420,490);
 if(fixed){
  assert.equal(tile,null);
  // Even if another same-frame background service scans new world blocks,
  // the actual indoor venue's owning block stays registered.
  for(let i=0;i<300;i++)w.at((500+i)*840+420,originY(500)+280);
  assert.equal(w.venues.get(id),lot);assert.equal(titles[id],'松庭公寓');assert.deepEqual(street[id].slice(0,2),door);
  assert.ok(indoorCrowd(w.venues.get(id),123,9,1).length>=2);
  assert.ok(indoorCrowd(w.venues.get(id),123,9,2).length>=2);
  // Exit uses the original map door, then the protection releases.
  const exit=street[locationId].slice(0,2);locationId='street';
  assert.deepEqual(exit,door);
  for(let i=0;i<270;i++)w.at((900+i)*840+420,originY(500)+280);
  assert.equal(w.venues.has(id),false);assert.equal(street[id],undefined);
  const restored=restoreResidentialLot(w,{scene:'indoor',locationId:id,floor:1});assert.equal(restored.name,'松庭公寓');assert.deepEqual(street[id].slice(0,2),door);
  locationId=id;assert.ok(indoorCrowd(w.venues.get(id),123,9,1).length>=2);
 }else{
  assert.ok(tile);assert.equal(w.venues.get(id),undefined);assert.equal(titles[id],undefined);assert.equal(street[id],undefined);
  assert.throws(()=>indoorCrowd(w.venues.get(id),123,9,1),/reading 'use'/);
  // Real cold cache reconstitution, reproducing the reported reload behavior.
  const restored=restoreResidentialLot(w,{scene:'indoor',locationId:id,floor:1});assert.equal(restored.name,'松庭公寓');assert.ok(indoorCrowd(restored,123,9,1).length>=2);
 }
 console.log(JSON.stringify({fixed,sha:expected,modules:seen.size,door,venue:id,firstEnter:fixed?'title,crowd,door survive':'exact use TypeError reproduced',exit:fixed?'same map door and cache eviction released':'original door lost',reload:'actual restoreResidentialLot recovered'}));
 }finally{rmSync(dir,{recursive:true,force:true})}
}
await exercise(baseline,sha1,false);await exercise(candidate,sha2,true);
