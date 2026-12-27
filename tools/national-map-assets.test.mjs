import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {nationalMapAssets,composeNationalMapWorker} from './national-map-assets.mjs';

// Use the actual released asset slots recorded in the repository. No
// credentials and no remote fetch are necessary, even on shallow clones.
const delta=JSON.parse(readFileSync('development/society/urban-stock/r634-apartment-address-release/delta.json','utf8'));
const rows=delta.flatMap(([, ,s])=>[...s.matchAll(/"(\/[^"]+)":"([A-Za-z0-9+/=]+)"/g)].map(([,k,b])=>[k,b]));
const decode=b=>gunzipSync(Buffer.from(b,'base64')).toString('utf8');
const encode=s=>gzipSync(s).toString('base64');
const base=Object.fromEntries(rows);
const hash=x=>createHash('sha256').update(x).digest('hex');
test('Replace only the reviewed game slots and prove exact rollback',()=>{
 assert.equal(rows.length,6);
 const worker='const files='+JSON.stringify(base)+'; export default world63OwnerEntry(files);';
 const {candidate,report}=composeNationalMapWorker(worker);
 assert.equal(report.baseline,hash(worker));
 assert.equal(report.candidate,hash(candidate));
 assert.equal(report.rollback,report.baseline);
 assert.equal(report.unchanged,2);
 assert.ok(!candidate.includes('city2d-urban-apartment-catalogue.js'));
 const {files}=nationalMapAssets(base);
 const scene=decode(files['/city2d.js']);
 assert.match(scene,/localLivingCosts/);
 assert.doesNotMatch(scene,/mountUrbanApartmentCataloguePanel|住宅实际房号查询|_labs/);
 assert.ok(decode(files['/open-world.html']).includes('-life-'+hash(scene).slice(0,12)+'"'));
 assert.deepEqual(nationalMapAssets(files).changed,[]);
 for(const key of ['/city2d-urban-independent-interiors.js','/city2d-urban-family-interiors.js'])
   assert.ok(files[key]===base[key],key);
});
test('Preserve unrelated slots and scene changes, reject collisions and stale layouts',()=>{
 const scene='/city2d.js',updated='// separate change\n'+decode(base[scene]);
 const input={...base,[scene]:encode(updated),'/city2d-other.js':encode('export const ok=true')};
 const {files}=nationalMapAssets(input);
 assert.ok(decode(files[scene]).startsWith('// separate change\n'));
 assert.ok(input['/city2d-other.js']===files['/city2d-other.js']);
 for(const [path,value] of [[scene,updated.replace('let apartmentCatalogueMounted','var apartmentCatalogueMounted')],
   ['/city2d-area-prices.js','export const conflict=1'],['/city2d-urban-apartment-panel.js','// edited panel'],
   ['/city2d-urban-apartment-catalogue.js','// edited catalogue'],['/_labs/national-life.html','private'],
   ['/city2d-another.js',"import './city2d-urban-apartment-catalogue.js'"]])
   assert.throws(()=>nationalMapAssets({...input,[path]:encode(value)}));
 assert.throws(()=>composeNationalMapWorker(JSON.stringify(base)+JSON.stringify(base)),/Duplicate asset/);
});
test('Composition inspects nested slots and excludes the owner-only lab from the map',()=>{
 for(const [name,content] of [
   ['/_labs/national-life.html','admin'],
   ['/_labs/national-life','admin'],
   ['/nested/lab.js','admin'],
   ['/nested/theme.css',"@import '../_labs/private.css'"],
   ['/nested/view.js',"import './city2d-urban-apartment-catalogue.js'"],
   ['/nested/view.js',"import '../_labs/national-life'"]
 ]){
   const worker='const files='+JSON.stringify({...base,[name]:encode(content)})+';';
   assert.throws(()=>composeNationalMapWorker(worker),/private/i,name);
 }
 const key='/nested/public.js',value=encode('export const ok=true');
 const worker='const files='+JSON.stringify({...base,[key]:value})+';';
 const {candidate,report}=composeNationalMapWorker(worker);
 assert.ok(candidate.includes(JSON.stringify(key)+':'+JSON.stringify(value)));
 assert.equal(report.unchanged,3);
 assert.equal(report.rollback,hash(worker));
});
