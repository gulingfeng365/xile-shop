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

const tail=" $('vehicle').hidden=true;";
const oldInsert=budgetInputs().insert
 .replace('Physical addresses are checked in the owner lab.','Never replace the physical lookup or its controls.')
 .replace('controls.after(areaDetails)','apartmentDetails.after(areaDetails)');
function withOldBudget(files){
 const city=decode(files[scene]).replace(tail,()=>oldInsert+tail);
 return {...files,[scene]:encode(city),[budget]:encode(source(budget)),[prices]:encode(source(prices))};
}

async function verify(files,dual=false){
 const original=registry(files),{candidate,report,rollback}=await apply(original);
 assert.equal(report.parentSHA,hash(original));
 assert.equal(report.candidateSHA,hash(candidate));
 assert.equal(report.rollbackSHA,report.parentSHA);
 assert.deepEqual(Object.keys(report.removed),[panel,catalogue]);
 assert.deepEqual(Object.keys(report.added),dual?[]:[budget,prices]);
 assert.deepEqual(Object.keys(report.retained),dual?[budget,prices]:[]);
 assert.deepEqual(Object.keys(report.changed),[scene,page]);
 const composed=parse(candidate);
 assert.equal(Object.keys(composed).length,Object.keys(files).length-(dual?2:0));
 const city=decode(composed[scene]),html=decode(composed[page]);
 const {insert}=budgetInputs();
 const prior=decode(files[scene]),begin=prior.indexOf(" const apartmentDetails=");
 assert.ok(begin>0);
 assert.equal(city,prior.slice(0,begin)+insert+prior.slice(prior.indexOf(tail,begin)));
 assert.doesNotMatch(city,/mountUrbanApartmentCataloguePanel|住宅实际房号查询|city2d-urban-apartment-|_labs/);
 assert.equal(city.split('localLivingCosts').length,2);
 assert.ok(html.includes('-life-'+hash(city).slice(0,12)+'"'));
 for(const key of Object.keys(files)){
  if(![scene,page,panel,catalogue].includes(key))assert.equal(composed[key],files[key],key);
 }
 for(const k of [panel,catalogue]){
  assert.equal(hash(decode(files[k])),report.removed[k]);
  assert.ok(!Object.hasOwn(composed,k));
 }
 for(const k of [budget,prices])assert.equal(decode(composed[k]),source(k));
 const direct=nationalMapAssets(files);
 assert.deepEqual(direct.changed,dual?[scene,page,panel,catalogue]:[scene,page,budget,prices,panel,catalogue]);
 for(const k of Object.keys(composed))assert.equal(hash(decode(direct.files[k])),hash(decode(composed[k])));
 assert.deepEqual(nationalMapAssets(composed).changed,[]);
 assert.equal(await rollback(candidate),original);
 await assert.rejects(rollback(candidate+' '),/Candidate changed/);
 await assert.rejects(apply(candidate),/already installed/);
 return report;
}
test('retire only reviewed address controls and modules, keep both interior modules, restore the exact parent',async()=>{
 assert.equal(rows.length,6);
 await verify({...base,'/nested/other.js':encode('export const flag=1')});
});
test('an existing #1118 budget remains byte-identical after retiring the adjacent #942 finder',async()=>{
 const dual=withOldBudget(base);
 await verify(dual,true);
 const drift=decode(dual[scene]).replace('let areaRequest','var areaRequest');
 for(const [key,text] of [[scene,drift],[budget,'changed'],[prices,'collision']]){
  const invalid={...dual,[key]:encode(text)};
  assert.throws(()=>nationalMapAssets(invalid));
  await assert.rejects(apply(registry(invalid)));
 }
});
test('the built-in finder, loader digest and budget sources agree without any public lookup slot',()=>{
 const city=previewBudgetScene(),html=source(page);
 assert.ok(html.includes('-life-'+hash(city).slice(0,12)+'"'));
 assert.doesNotMatch(city,/mountUrbanApartmentCataloguePanel|city2d-urban-apartment-|住宅实际房号查询/);
 const files=Object.fromEntries([scene,page,budget,prices].map(k=>[k,encode(source(k))]));
 assert.deepEqual(nationalMapAssets(files).changed,[]);
 for(const k of [panel,catalogue])assert.throws(()=>nationalMapAssets({...files,[k]:encode(source(k))}));
 for(const k of [budget,prices,page])assert.throws(()=>nationalMapAssets({...files,[k]:encode('changed')}));
 const oldControls=decode(base[scene]).split(" $('tripIntro').before(controls);\n")[1].split(tail)[0];
 const prior=city.replace(budgetInputs().insert,()=>oldControls);
 const migrated=nationalMapAssets({...base,[scene]:encode(prior),[page]:encode(html),
   [panel]:encode(source(panel)),[catalogue]:encode(source(catalogue))});
 assert.equal(decode(migrated.files[scene]),city);
 assert.equal(decode(migrated.files[page]),html);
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
  const bad={...base,[k]:encode(body)};
  assert.throws(()=>nationalMapAssets(bad));
  await assert.rejects(apply(registry(bad)));
 }
});
test('unrelated latest map changes survive in either order without private storage or automatic housing queries',async()=>{
 const script='// Later release\n'+decode(base[scene]);
 const html=decode(base[page]).replace(/(city2d\.js\?v=[\w.-]+)/,'$1-rail-rural-clinic-hud');
 const files={...base,[scene]:encode(script),[page]:encode(html)};
 await verify(files);
 assert.ok(decode(nationalMapAssets(files).files[page]).includes('-rail-rural-clinic-hud-life-'));
 const {insert,budgetPanel,priceTable}=budgetInputs();
 assert.doesNotMatch(insert+budgetPanel,/mountUrbanApartmentCataloguePanel|readUrbanApartment|urban-apartment|localStorage|sessionStorage|indexedDB|fetch\(|innerHTML/);
 assert.doesNotMatch(priceTable,/road-|homeId|householdTotal|occupant|initialHousing|modelSize|npc-cid/);
});
if(process.env.BUDGET_PUBLIC_ASSETS)test('optional anonymous browser snapshot with the retained fixture player shell',async t=>{
 const files={...base};
 for(const k of [scene,panel,catalogue,'/city2d-society.js','/city2d-formal-population-panel.js','/city2d-occupation-panel.js']){
  files[k]=encode(readFileSync(process.env.BUDGET_PUBLIC_ASSETS+k));
 }
 const dual=decode(files[scene]).includes('localLivingCosts');
 if(dual)for(const k of [budget,prices])files[k]=encode(readFileSync(process.env.BUDGET_PUBLIC_ASSETS+k));
 const report=await verify(files,dual);
 t.diagnostic(JSON.stringify({before:hash(decode(files[scene])),after:report.changed[scene],removed:report.removed}));
});

if(process.env.BUDGET_LOCAL_PLAYER)test('clean owner package needs no overlay and carries only the two public budget modules',()=>{
 const raw=readFileSync(process.env.BUDGET_LOCAL_PLAYER,'utf8');
 const end=raw.indexOf(';\n');
 assert.ok(raw.startsWith('const files = {')&&end>0);
 const files=JSON.parse(raw.slice('const files = '.length,end));
 assert.deepEqual(nationalMapAssets(files).changed,[]);
 for(const k of [panel,catalogue])assert.ok(!Object.hasOwn(files,k));
 for(const k of [budget,prices])assert.equal(decode(files[k]),source(k));
 assert.ok(decode(files[scene]).includes(budgetInputs().insert));
 assert.ok(decode(files[page]).includes('-life-'+hash(decode(files[scene])).slice(0,12)+'"'));
});
