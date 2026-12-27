import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {budgetFiles,composeBudgetOverlay} from './compose-world63-area-budget.mjs';
import {nationalMapAssets,budgetInputs,composeNationalMapWorker,previewBudgetScene} from './national-map-assets.mjs';

// #942's original release fixture contains the separate physical layout UI,
// its catalogue, two interior modules, the map and the player shell.
const delta=JSON.parse(readFileSync('development/society/urban-stock/r634-apartment-address-release/delta.json','utf8'));
const rows=delta.flatMap(([, ,s])=>[...s.matchAll(/"(\/[^"]+)":"([A-Za-z0-9+/=]+)"/g)].map(([,k,b])=>[k,b]));
const decode=b=>gunzipSync(Buffer.from(b,'base64')).toString('utf8');
const encode=s=>gzipSync(s).toString('base64');
const base=Object.fromEntries(rows);
const {scene,page,panel,catalogue,budget,prices}=budgetFiles;
const hash=x=>createHash('sha256').update(x).digest('hex');
const source=x=>readFileSync('site'+x,'utf8');
const registry=files=>'const files='+JSON.stringify(files)+';const route=loggedIn?"/open-world.html":"/";';
const parse=s=>JSON.parse(s.split('const files=')[1].split(';const route=')[0]);
const apply=worker=>composeNationalMapWorker(worker,{parentSHA:hash(worker)});

async function verify(files){
 const original=registry(files),{candidate,report,rollback}=await apply(original);
 assert.equal(report.parentSHA,hash(original));
 assert.equal(report.candidateSHA,hash(candidate));
 assert.equal(report.rollbackSHA,report.parentSHA);
 assert.deepEqual(Object.keys(report.added),[budget,prices]);
 assert.deepEqual(Object.keys(report.changed),[scene,page]);
 const composed=parse(candidate);
 assert.equal(Object.keys(composed).length,Object.keys(files).length+2);
 const city=decode(composed[scene]),html=decode(composed[page]);
 const {insert}=budgetInputs();
 assert.equal(city.replace(insert,''),decode(files[scene]));
 assert.match(city,/mountUrbanApartmentCataloguePanel/);
 assert.equal(city.split('localLivingCosts').length,2);
 assert.ok(city.indexOf('mountUrbanApartmentCataloguePanel')<city.indexOf('localLivingCosts'));
 assert.ok(html.includes('-life-'+hash(city).slice(0,12)+'"'));
 for(const key of Object.keys(files)){
  if(key!==scene&&key!==page)assert.ok(files[key]===composed[key],key);
 }
 for(const k of [panel,catalogue])assert.equal(hash(decode(composed[k])),report.retained[k]);
 for(const k of [budget,prices])assert.equal(decode(composed[k]),source(k));
 const direct=nationalMapAssets(files);
 assert.deepEqual(direct.changed,[scene,page,budget,prices]);
 for(const k of direct.changed)assert.equal(hash(decode(direct.files[k])),hash(decode(composed[k])));
 assert.deepEqual(nationalMapAssets(composed).changed,[]);
 assert.equal(await rollback(candidate),original);
 await assert.rejects(rollback(candidate+' '),/Candidate changed/);
 await assert.rejects(apply(candidate),/collision/);
 return report;
}
test('the physical address lookup and both interior modules stay byte-identical beside the lazy budget',async()=>{
 assert.equal(rows.length,6);
 await verify({...base,'/nested/other.js':encode('export const flag=1')});
});
test('the built-in finder and registered source files agree, and only two entries are added',async()=>{
 const s=previewBudgetScene(),insert=budgetInputs().insert;
 const files={...base,[scene]:encode(s.replace(insert,'')),[panel]:encode(source(panel)),[catalogue]:encode(source(catalogue))};
 await verify(files);
 const shell={...files,[page]:encode(source(page))};
 const already=nationalMapAssets(shell).files;
 assert.equal(hash(decode(already[scene])),hash(s));
 assert.equal(encode(decode(shell[panel])),already[panel]);
 assert.deepEqual(nationalMapAssets(already).changed,[]);
 assert.throws(()=>nationalMapAssets({...already,[budget]:encode('changed')}),/Inconsistent/);
});
test('reject changed controls, unknown assets, duplicate entries, wrong inputs and a stale parent',async()=>{
 const w=registry(base);
 await assert.rejects(composeNationalMapWorker(w,{parentSHA:'0'.repeat(64)}),/parent/);
 await assert.rejects(composeNationalMapWorker(w),/parent/);
 for(const key of ['insert','budgetPanel','priceTable']){
  const data=budgetInputs();data[key]+=' ';
  await assert.rejects(composeBudgetOverlay(w,{parentSHA:hash(w),...data}),/Unreviewed/);
 }
 for(const [k,bad] of [
  [scene,decode(base[scene]).replace('let apartmentCatalogueMounted','var apartmentCatalogueMounted')],
  [scene,decode(base[scene])+'\n// localLivingCosts'],
  [page,'<html>'],[prices,'colliding data'],[budget,'collision'],[panel,'changed'],[catalogue,'changed']
 ]){
  const input={...base,[k]:encode(bad)};
  assert.throws(()=>nationalMapAssets(input));
  await assert.rejects(apply(registry(input)));
 }
 for(const v of [null,'not-compressed',1,base[scene]]){
  const x=w.replace('files={','files={"/city2d.js":'+JSON.stringify(v)+',');
  await assert.rejects(apply(x),/Invalid asset|Duplicate asset/);
 }
 await assert.rejects(apply(registry({...base,'/_labs/national-life.html':encode('private')})),/Private/);
 for(const [k,body] of [['/nested/lab.js','x'],['/nested/theme.css',"@import '../_labs/private.css'"],
  ['/other.mjs',"import './city2d-urban-apartment-catalogue.js'"],['/other.js',"import './city2d-area-budget.js'"]]){
  assert.throws(()=>nationalMapAssets({...base,[k]:encode(body)}));
 }
});
test('unrelated latest map changes survive in either order without private storage or automatic housing queries',async()=>{
 const script='// Later release\n'+decode(base[scene]);
 await verify({...base,[scene]:encode(script)});
 const {insert,budgetPanel,priceTable}=budgetInputs();
 assert.doesNotMatch(insert+budgetPanel,/mountUrbanApartmentCataloguePanel|readUrbanApartment|urban-apartment|localStorage|sessionStorage|indexedDB|fetch\(|innerHTML/);
 assert.doesNotMatch(priceTable,/road-|homeId|householdTotal|occupant|initialHousing|modelSize|npc-cid/);
});
if(process.env.BUDGET_PUBLIC_ASSETS)test('optional anonymous browser snapshot with the retained fixture player shell',async t=>{
 const files={...base};
 for(const k of [scene,panel,catalogue,'/city2d-society.js','/city2d-formal-population-panel.js','/city2d-occupation-panel.js']){
  files[k]=encode(readFileSync(process.env.BUDGET_PUBLIC_ASSETS+k));
 }
 const report=await verify(files);
 t.diagnostic(JSON.stringify({before:hash(decode(files[scene])),after:report.changed[scene],retained:report.retained}));
});

if(process.env.BUDGET_LOCAL_PLAYER)test('overlay the untouched local player package and restore it byte for byte',async()=>{
 const raw=readFileSync(process.env.BUDGET_LOCAL_PLAYER,'utf8');
 const end=raw.indexOf(';\n');
 const parseFiles=x=>JSON.parse(x.slice('const files = '.length,x.indexOf(';\n')));
 assert.ok(raw.startsWith('const files = {')&&end>0);
 const {candidate,report,rollback}=await apply(raw);
 const initial=parseFiles(raw),after=parseFiles(candidate);
 assert.equal(Object.keys(after).length,Object.keys(initial).length+2);
 for(const k of Object.keys(initial))if(k!==scene&&k!==page)assert.ok(initial[k]===after[k],k);
 const city=decode(after[scene]);
 assert.ok(city.includes(budgetInputs().insert));
 assert.ok(city.replace(budgetInputs().insert,'')===decode(initial[scene]));
 assert.equal(hash(city),report.changed[scene]);
 assert.ok(candidate.slice(candidate.indexOf(';\n'))===raw.slice(end));
 assert.ok(await rollback(candidate)===raw);
});
