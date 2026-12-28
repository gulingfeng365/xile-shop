import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {createCandidatePlanReader} from './xl-map-02-d-plan-reader.mjs';
import {createCandidatePlanPreviewHandler} from './xl-map-02-d-plan-preview.mjs';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
const sha=s=>createHash('sha256').update(s).digest('hex');
test('real A/D pinned district, building and floor browser navigation', {skip:!process.env.XL_MAP_D_PREVIEW_FIXTURE},async()=>{
 const f=JSON.parse(process.env.XL_MAP_D_PREVIEW_FIXTURE),raw=readFileSync(f.archiveDir+'/manifest.json','utf8'),m=JSON.parse(raw),revision=m.mapRevision;
 assert.equal(sha(raw),f.archiveDigest);
 const {createMapManifest,createMapManifestReader}=await import('./xl-map-02-a-manifest.mjs');
 const {createCandidateBoundaryLocator}=await import('./xl-map-02-a-boundary.mjs');
 const read=p=>JSON.parse(readFileSync(new URL('../../design/world/'+p,import.meta.url)));
 const manifest=createMapManifest({regions:read('regions.json'),boundaries:read('administrative-boundaries.geojson'),spatialIndex:read('spatial-index.json'),ruralIndex:ruralDistrictShards,revision}),mapReader=createMapManifestReader(manifest),boundaryLocator=createCandidateBoundaryLocator(manifest),districtId='YD-XL-XLC-YX';
 const pin={world:'YD',revision,manifestDigest:boundaryLocator.manifestDigest,archiveManifestDigest:f.archiveDigest,mapShardDigest:manifest.shards.find(x=>x.districtId===districtId).digest,districtId};
 const reader=createCandidatePlanReader({archiveManifestJson:raw,archiveManifestDigest:f.archiveDigest,...mapReader,boundaryLocator,readArchive:q=>readFileSync(f.archiveDir+'/'+q.districtId+'.json','utf8')});
 let current=pin,authorized=true;
 const handler=createCandidatePlanPreviewHandler({authorize:(req,p)=>authorized&&p.districtId===districtId&&req.headers.get('Authorization')==='Bearer isolated',readCurrentPin:()=>current,reader});
 const server=createServer(async(req,res)=>{const r=await handler(new Request('http://localhost'+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const url='http://127.0.0.1:'+server.address().port+'/candidate-building-plan?',q=new URLSearchParams(pin),headers={Authorization:'Bearer isolated'};
  assert.equal((await fetch(url+q)).status,403);assert.equal(reader.stats().archiveReads,0);
  const stale=new URLSearchParams(q);stale.set('archiveManifestDigest','0'.repeat(64));assert.equal((await fetch(url+stale,{headers})).status,409);assert.equal(reader.stats().archiveReads,0);
  const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   const page=await browser.newPage({viewport,extraHTTPHeaders:headers});
   assert.equal((await page.goto(url+q)).status(),200);await page.getByRole('combobox').selectOption('road-964043736');await Promise.all([page.waitForURL(/buildingId=road-964043736/),page.getByRole('button',{name:'查看楼层'}).click()]);
   for(const n of [1,2]){
    await Promise.all([page.waitForURL(new RegExp('level='+n)),page.getByRole('link',{name:'未放置候选 '+n+'层'}).click()]);
    await page.locator('img').evaluate(img=>img.decode());
    const measure=await page.locator('img').evaluate(img=>({width:img.width,height:img.height,natural:img.naturalWidth,viewport:innerWidth,scroll:document.documentElement.scrollWidth}));
    assert.ok(measure.width<=viewport.width&&measure.height>100&&measure.natural>0&&measure.scroll<=viewport.width+1,JSON.stringify(measure));assert.match(await page.locator('body').textContent(),/正式运营容量均未知/);
   }
   if(f.screenshots)await page.screenshot({path:f.screenshots+'/d-preview-'+viewport.width+'.png',fullPage:true});await page.close();
  }}finally{await browser.close()}
  const after=reader.stats();assert.equal(after.archiveReads,1);assert.equal(after.mapShardReads,1);
  authorized=false;assert.equal((await fetch(url+q,{headers})).status,403);authorized=true;current={...pin,mapShardDigest:'0'.repeat(64)};assert.equal((await fetch(url+q,{headers})).status,409);
  console.log(JSON.stringify({districtId,actualBrowserViewports:[1280,390],floorSwitches:4,stats:after}));
 }finally{await new Promise(r=>server.close(r));}
});
test('preview requires owner callbacks',()=>assert.throws(()=>createCandidatePlanPreviewHandler({}),/owner/));
