import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createRuralCompoundContext,createRuralCompoundContextHandler} from './xl-map-02-e-rural-compound-context.mjs';
const fixture=JSON.parse(process.env.XL_MAP_E_RURAL_COMPOUND_FIXTURE??'null'),sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('exact C source map rural households vs historical lazy shard are distinct geometry cohorts',{skip:!fixture},async()=>{
 const {verifyRuralCompoundDistrictSummary}=await import(fixture.cDir?pathToFileURL(fixture.cDir+'/xl-map-02-c-rural-compound.mjs').href:new URL('./xl-map-02-c-rural-compound.mjs',import.meta.url).href);
 const source=JSON.parse(readFileSync(fixture.export,'utf8')),revision=source.sourcePins.mapRevision,pin={revision,ruralExportDigest:fixture.digest};
 const p=createRuralCompoundContext({revision,expectedCCommit:fixture.cCommit,verifyRuralExport:verifyRuralCompoundDistrictSummary});
 const first=p.refresh(source,fixture.digest);assert.equal(first.changedDistricts.length,296);assert.equal(first.touchedScopes.length,372);
 const n=p.readScope('YD',pin).group,m=n.currentSourceMapMainHouseObservations,s=n.historicalLazyShardObservedSubtotal;
 assert.equal(m.mainHouses,491);assert.equal(m.mainFloors,544);assert.equal(m.sourceIndependentWholeHouses,476);assert.equal(m.sourceMultiAddressBuildings,15);assert.equal(m.sourceAddressCount,596);assert.equal(m.mainLayoutFloors,514);assert.equal(m.unknownMainFloors,30);assert.equal(Math.round(m.districtModelAgriculturalKm2),140000);
 assert.equal(s.sourceCandidateHouses,43106);assert.equal(s.sourceCandidateFloors,50108);assert.equal(s.sourceOverlappingExistingPublicIds,0);assert.equal(n.historicalLazyShardSourceDistricts,44);assert.equal(n.historicalLazyShardUnknownDistricts,252);assert.equal(n.historicalLazyShardCompleteTotal,null);assert.equal(n.actualAvailable,null);assert.equal(n.actualAgriculturalParcelM2,null);assert.ok(n.mainAndShardNotCombined);
 const same=p.refresh(source,fixture.digest);assert.equal(same.changedDistricts.length,0);assert.equal(same.touchedScopes.length,0);
 const d=source.rows.find(r=>r.mainHouses>0),empty=source.rows.find(r=>r.historicalShard===null&&r.district!==d.district);
 assert.equal(p.readScope(empty.district,pin).group.historicalLazyShardObservedSubtotal.sourceCandidateHouses,null);
 await assert.rejects(async()=>p.refresh(source,'0'.repeat(64)),/pin/);
 const modified=structuredClone(source);modified.rows[0].actualTenure='unverified';delete modified.exportDigest;modified.exportDigest=sha(modified);
 assert.throws(()=>p.refresh(modified,modified.exportDigest),/pin|mismatch/);assert.equal(p.readScope('YD',pin).group.digest,n.digest);
 let current=pin,stale=false;const old=p.readScope('YD',pin),handler=createRuralCompoundContextHandler({authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:()=>current,readScope:(id,q)=>stale?old:p.readScope(id,q),verifyScope:p.verifyScope});
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/candidate-rural-compound-context',q='?'+new URLSearchParams({scopeId:'YD',...pin}),headers={authorization:'Bearer isolated'};
  assert.equal((await fetch(path+q)).status,403);const resp=await fetch(path+q,{headers});assert.equal(resp.status,200);assert.equal((await resp.json()).group.digest,n.digest);assert.match((await fetch(path+'/export'+q,{headers})).headers.get('content-disposition'),/attachment/);
  current={...pin,ruralExportDigest:'0'.repeat(64)};stale=true;assert.equal((await fetch(path+q,{headers})).status,409);assert.equal((await fetch(path+'?'+new URLSearchParams({scopeId:'YD',...current}),{headers})).status,503);current=pin;stale=false;
  if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});assert.equal((await page.goto(path+'/preview'+q)).status(),200);assert.match(await page.locator('body').textContent(),/44\/296 区有历史源，252 区未知/);await page.getByRole('combobox').selectOption(empty.district);await Promise.all([page.waitForURL(new RegExp('scopeId='+empty.district)),page.getByRole('button',{name:'读取证据'}).click()]);assert.match(await page.locator('body').textContent(),/sourceCandidateHouses：未知/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close()}}finally{await browser.close()}}
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({digest:n.digest,main:m,historical:s,unknownDistricts:n.historicalLazyShardUnknownDistricts}));
});
