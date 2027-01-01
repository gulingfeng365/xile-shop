// #32 independent review, generated owner entry only. Never reads a
// deployment, identity secret, production module or external browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {composeFamilyVehicleRelease} from '../world63-family-mobility-release.mjs';
import {familyVehicleAssetPaths} from '../world63-family-mobility-compose.mjs';
import {sha,marker,run,ownerSource} from './world63-family-mobility-source.mjs';

const {source,pin,candidate,proof,rollback}=ownerSource();

test('compressed original national owner assets retain all signed bytes and reverse exactly',t=>{
 assert.equal(proof.signedHousing.count,66);
 assert.equal(proof.signedHousing.before,proof.signedHousing.after);
 assert.equal(proof.unchangedAssets,pin.assetCount-4);
 const clientPaths=familyVehicleAssetPaths(true);
 assert.equal(proof.candidateAssets,pin.assetCount+clientPaths.length);
 assert.equal(Object.keys(proof.changed).length,4+clientPaths.length);
 assert.equal(clientPaths.length,9);
 assert.ok(clientPaths.includes('/world63-family-mobility-consent-panel.mjs'));
 for(const path of clientPaths)assert.equal(proof.changed[path].before,null);
 assert.equal(rollback(candidate),source);
 assert.throws(()=>rollback(candidate+' '),/候选主模块/);
 assert.throws(()=>composeFamilyVehicleRelease(source+' ',pin),/主模块摘要/);
 assert.throws(()=>composeFamilyVehicleRelease(source,{...pin,assetCount:1}),/原始资源数量/);
 assert.throws(()=>composeFamilyVehicleRelease(source,{...pin,assets:{}}),/来源不一致/);
 const missing=source.replace('"/city2d-alignment.js"','"/unexpected.js"');
 assert.throws(()=>composeFamilyVehicleRelease(missing,{...pin,mainSha:sha(missing)}),/住宅签名资源/);
 const duplicate=source.replace('"/city2d-alignment.js"','"/city2d.js"');
 assert.throws(()=>composeFamilyVehicleRelease(duplicate,{...pin,mainSha:sha(duplicate)}),/重复资源/);
 const extra=source.replace('const files = {','const files = {"/x.js":"'+
  gzipSync("import './city2d-society.js?v=stale'").toString('base64')+'",');
 assert.throws(()=>composeFamilyVehicleRelease(extra,{mainSha:sha(extra),assetCount:pin.assetCount+1}),/资源引用/);
 t.diagnostic(JSON.stringify({source:proof.mainBefore,assembled:proof.mainAfter,signed:proof.signedHousing,
  tag:proof.tag,before:proof.originalAssets,after:proof.candidateAssets,inverse:true}));
});

function pack(t){
 assert.equal(run(process.env.ESBUILD_BIN,['--version']).trim(),'0.25.5');
 const dir=mkdtempSync(join(tmpdir(),'family-owner-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const entry=join(dir,'entry.mjs'),out=join(dir,'worker.mjs');
 // Deliberately fixed to the disposable manifest used by runtimeFixture.
 // No request option and no source of authority for a production manifest.
 const wrapper=`import {world63OwnerEntry} from './development/society/world63-owner-entry.mjs';
 import {world63CutoverRouter} from './development/society/world63-cutover-router.mjs';
 import {createFamilyVehicleRuntime,familyRuntimeAuthority} from './development/society/world63-family-mobility-runtime.mjs';
 import bank from './site/_worker.js';
 const runtime=createFamilyVehicleRuntime({site:world63OwnerEntry(files),bank,manifestId:'test',mapLink:true},familyRuntimeAuthority);
 export default world63CutoverRouter(runtime.worker);`;
 writeFileSync(entry,candidate.replace(marker,()=>wrapper));
 run('python3',['tools/bundle-world63.py',entry,out]);
 const bytes=readFileSync(out);
 t.diagnostic(JSON.stringify({bundle:sha(bytes),plain:bytes.length,compressed:gzipSync(bytes).length}));
 return out;
}
if(process.env.ESBUILD_BIN&&process.env.MINIFLARE_MODULE)test('compiled owner Worker checks a signed loan purchase, replay, parking and repayment',async t=>{
 const scriptPath=pack(t);
 assert.equal(process.env.CITY_NATIONAL,'1');
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE));
 const {runtimeFixture}=await import('../../development/society/world63-family-mobility-runtime-fixture.mjs');
 const {origin}=await import('../../development/society/world63-family-mobility-gateway-fixture.mjs');
 const {initializeFamilyD1}=await import('../world63-family-mobility-d1-fixture.mjs');
 let clock;
 const mf=new Miniflare({scriptPath,modulesRoot:dirname(scriptPath),modules:true,host:'127.0.0.1',port:0,telemetry:{enabled:false},
  compatibilityDate:'2025-04-01',d1Databases:['XILE_DB'],bindings:{SOCIETY:'enabled',
   WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'},
  serviceBindings:{WORLD_CLOCK:()=>Response.json(clock)},outboundService:()=>new Response(null,{status:403})});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('XILE_DB');
 const s=await runtimeFixture({d1:db,initialize:initializeFamilyD1});t.after(s.close);
 clock=s.clock;
 const base='/api/world/world63/society',path=base+'/family-vehicles',finance=path+'/finance';
 const call=(url,body,cookie=s.cookie)=>mf.dispatchFetch(origin+url,{
  headers:{cookie,origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
  ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 async function view(p){
  const r=await call(p);
  assert.equal(r.status,200,p);
  return r.json();
 }
 const confirm=ref=>call(finance,{actionRef:ref});
 const page=await call('/open-world');
 assert.equal(page.status,200);
 assert.ok((await page.text()).includes(proof.tag));
 const csp=page.headers.get('Content-Security-Policy');
 for(const p of [path,finance,path+'/use'])assert.ok(csp.includes(origin+p));
 for(const [k,{after}] of Object.entries(proof.changed)){
  if(k==='/open-world.html')continue;
  const r=await call('/world63-assets'+k+'?v='+proof.tag);
  assert.equal(r.status,200,k);
  assert.match(r.headers.get('content-type'),/javascript/);
  assert.equal(sha(await r.text()),after,k);
 }
 assert.equal((await call(path,null,'')).status,401);
 assert.equal((await call(path+'/dispatch')).status,404);
 assert.equal((await call(path+'/grant')).status,404);
 const signed=(await view(path)).summary;
 assert.equal(signed.registered,0);assert.equal(signed.licenceRemainingMs,86400000);
 assert.deepEqual(signed.modes,['walk']);
 for(const k of ['playerOrder','withdrawal'])assert.equal((await call(path+'/'+k,{})).status,404);
 const unspent=await view(finance),before=await s.read();
 const withdraw=unspent.withdrawal.actionRef;
 assert.notEqual(withdraw,unspent.offer.actionRef);
 assert.equal((await confirm(withdraw)).status,200);
 assert.deepEqual(await view(finance),{bill:null,offer:null});
 assert.deepEqual(await s.read(),before);
 Object.assign(s.files.playerOrder,{approval:'replacement-application',receipt:'replacement-application'});
 assert.equal((await s.publish()).status,'recorded');
 assert.deepEqual(await (await confirm(withdraw)).json(),{ok:true,replayed:true});
 assert.equal((await confirm(unspent.offer.actionRef)).status,409);
 assert.deepEqual(await s.read(),before);
 await s.atDealer();
 const {offer,withdrawal}=await view(finance);
 assert.notEqual(offer.actionRef,unspent.offer.actionRef);assert.notEqual(withdrawal.actionRef,withdraw);
 assert.ok(offer.footing);
 const {x,y}=await db.prepare('SELECT x,y FROM world63_formal_motion_heads WHERE subject_key=?').bind(s.uid).first();
 const beat=async()=>{assert.equal((await call(base+'/presence',{room:'street',x,y,vehicle:false})).status,200)};
 await new Promise(resolve=>setTimeout(resolve,2100));
 await beat();
 assert.equal((await confirm(offer.actionRef)).status,409);
 assert.equal((await s.read()).loans,0);
 await beat();
 assert.equal((await confirm(offer.footing)).status,200);
 await beat();
 assert.equal((await confirm(offer.actionRef)).status,200);
 assert.equal((await (await confirm(offer.actionRef)).json()).replayed,true);
 const first=await s.read();
 assert.equal(first.stock,1);assert.equal(first.loans,1);assert.equal(first.liens,1);
 assert.equal((await confirm(withdrawal.actionRef)).status,409);
 assert.deepEqual(await s.read(),first);
 assert.equal((await view(path)).summary.parked,1);
 const {quotePlayerSpace}=await import('../../development/society/world63-family-mobility-parking-fixture.mjs');
 await quotePlayerSpace(s);
 const {bill,parking}=await view(finance),pay=bill.options.find(p=>p.kind==='advance').actionRef;
 const fee=parking[0];
 assert.equal(fee.amount,40);
 assert.equal((await confirm(fee.actionRef)).status,200);
 assert.equal((await (await confirm(fee.actionRef)).json()).replayed,true);
 assert.equal((await view(finance)).parking,undefined);
 assert.equal((await confirm(pay)).status,200);assert.equal((await confirm(pay)).status,200);
 const final=await s.read();
 assert.equal(final.car,first.car);assert.equal(final.stock,1);assert.equal(final.paid,51);assert.equal(final.payments,1);
 assert.equal(final.deposit,first.deposit-fee.amount-final.paid);
 assert.deepEqual((await db.prepare('PRAGMA foreign_key_check').all()).results,[]);
 t.diagnostic(JSON.stringify({loaded:12,licence:true,oneWithdrawal:true,staleRefused:true,oneLoan:true,oneParked:true,parkingFee:fee.amount,periods:final.payments,
  sameTitle:final.car===first.car,privateDispatcher:true}));
});
