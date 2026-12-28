import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {manifest} from './xl-map-02-a-object-delta-fixture.mjs';
import {openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
import {createSpatialReviewSource} from './xl-map-02-a-spatial-review.mjs';
import {createShadowMapHttpHandler} from './xl-map-02-a-http.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
import {createCandidateConsole} from './xl-map-02-a-console.mjs';
import {startCandidateConsoleWeb} from './xl-map-02-a-console-web.mjs';
const require=createRequire(import.meta.url);
const fixture=process.env.XL_MAP_A_EXACT_PAGE_TOUCH_FIXTURE?JSON.parse(process.env.XL_MAP_A_EXACT_PAGE_TOUCH_FIXTURE):null;
test('actual dense source stop markers at 390/320 touch: exact loaded-page selector, no blind neighbouring hit/no extra request',{skip:!fixture},async t=>{
 const {chromium}=require('playwright'),executablePath=process.env.CHROMIUM_PATH??(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':chromium.executablePath());
 if(!fs.existsSync(executablePath)){t.skip('Chromium unavailable');return}
 const archive=openPublicRegistryArchive({directory:fixture.directory,expectedArchiveDigest:fixture.archiveDigest}),pin=archive.pin();
 assert.equal(fixture.archiveDigest,'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772');
 const districtId='YD-XL-XLC-YX',target='stop241385845',neighbour='stop241469164',source=archive.readObject({...pin,kind:'bus-stop',id:target}),other=archive.readObject({...pin,kind:'bus-stop',id:neighbour});
 assert.ok(source&&other);assert.notDeepEqual(source.geometry.coordinates,other.geometry.coordinates); // actual points differ; rendered glyphs overlap
 const first=archive.readDistrict({...pin,districtId,kind:'bus-stop',offset:0,limit:100}),second=archive.readDistrict({...pin,districtId,kind:'bus-stop',offset:first.nextOffset,limit:100});
 assert.equal(first.total,320);assert.ok(!first.records.some(r=>r.id===target));assert.ok(second.records.some(r=>r.id===target)&&second.records.some(r=>r.id===neighbour));assert.equal(second.records.length,100);
 let browser,web,allow=true,hold=null,release=null,requestEntered=null;
 const m=createMapManifestReader(manifest),auth=()=>allow;
 const spatial=createSpatialReviewSource({readRegistry:()=>archive,readMapManifest:m.readMapManifest,readMapShard:m.readMapShard,
   authorize:async q=>{if(hold&&q.action==='district'&&q.phase==='before-read'){requestEntered();await hold}return allow}});
 const maps=createShadowMapHttpHandler(manifest,{authorize:auth}),reg=createPublicRegistryHttpHandler(archive,{authorize:auth});
 const results=[];
 try{
   browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});
   for(const width of [390,320]){
     const ctrl=createCandidateConsole({currentVersion:'original',versions:[{key:'original',pin,baseSnapshotDigest:'a'.repeat(64)}],
       call:(_,q)=>(q.path.startsWith('/shadow-map/')?maps:reg)(new Request('http://127.0.0.1'+q.path+'?'+new URLSearchParams(q.query))),authorizeOwner:()=>allow,listOwnerCandidates:()=>[],loadOwnerCandidate:()=>null,spatialReview:spatial});
     web=await startCandidateConsoleWeb({controller:ctrl,authorize:()=>true});
     const context=await browser.newContext({viewport:{width,height:850},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await context.newPage();let commands=0;
     const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).pathname==='/api/command')commands++});
     await page.goto(web.origin);assert.ok(await page.evaluate(()=>navigator.maxTouchPoints>0));await page.locator('#token').fill(web.token);
     const tap=async id=>{await page.locator('#'+id).tap();await page.waitForFunction(id=>document.querySelector('#status').textContent==='完成：'+id,id)};
     await tap('connect');await tap('spatialIndex');await page.locator('#districtFilter').fill(districtId);await page.locator('#district').selectOption(districtId);await tap('districtSelect');
     await page.locator('#spatialKind').selectOption('bus-stop');await page.locator('#spatialLimit').fill('100');await tap('spatialLoad');
     assert.equal(await page.locator('#spatialGraph .spatial-feature').count(),100);
     const beforeSearch=commands;
     // Real first-page stop1 and stop120 share a text prefix. Exact match must
     // override a still-matching previous selection; partial filter alone
     // does not choose a different ID implicitly.
     await page.locator('#spatialFilter').tap();await page.locator('#spatialFilter').fill('stop12');
     await page.locator('#spatialChoice').selectOption('stop120');await tap('spatialChoose');
     assert.equal(JSON.parse(await page.locator('#spatialObject').textContent()).id,'stop120');
     await page.locator('#spatialFilter').fill('stop1');assert.equal(await page.locator('#spatialChoice').inputValue(),'stop1');await tap('spatialChoose');
     assert.equal(JSON.parse(await page.locator('#spatialObject').textContent()).id,'stop1');assert.equal(commands,beforeSearch);
     await page.locator('#spatialFilter').tap();await page.locator('#spatialFilter').fill(target);
     assert.equal(await page.locator('#spatialChoose').isDisabled(),true);assert.equal(await page.locator('#spatialChoice').isDisabled(),true);
     assert.match(await page.locator('#spatialChoiceInfo').textContent(),/本页未找到该原ID；未读页未知/);
     assert.equal(await page.locator('#spatialGraph .spatial-feature').count(),100);assert.equal(commands,beforeSearch);
     await tap('spatialNext');assert.equal(commands,beforeSearch+1);assert.equal(await page.locator('#spatialChoice').inputValue(),target);
     assert.equal(await page.locator('#spatialChoose').isDisabled(),false);assert.equal(await page.locator('#spatialGraph .spatial-feature').count(),100);
     const overlap=await page.evaluate(({target,neighbour})=>{
       const get=id=>document.querySelector('[data-object-id="'+id+'"] circle'),a=get(target),b=get(neighbour);
       const n=(el,k)=>Number(el.getAttribute(k));
       return Math.hypot(n(a,'cx')-n(b,'cx'),n(a,'cy')-n(b,'cy'))<n(a,'r')+n(b,'r');
     },{target,neighbour});assert.equal(overlap,true);
     const selectRequests=commands,fullBox=await page.locator('#spatialGraph').getAttribute('viewBox');
     await tap('spatialChoose');
     const shown=JSON.parse(await page.locator('#spatialObject').textContent());assert.equal(shown.id,target);assert.equal(shown.recordDigest,source.recordDigest);assert.deepEqual(shown.geometryKm.coordinates,source.geometry.coordinates.map(x=>x/24000));
     assert.equal(shown.operatingStatus,null);assert.equal(await page.locator('#spatialGraph [data-selected=true]').getAttribute('data-object-id'),target);
     assert.equal(await page.locator('#spatialGraph [data-selected=true]').getAttribute('aria-pressed'),'true');
     await tap('spatialZoomObject');assert.notEqual(await page.locator('#spatialGraph').getAttribute('viewBox'),fullBox);assert.equal(commands,selectRequests);
     if(process.env.XL_MAP_A_EXACT_TOUCH_SCREENSHOTS==='1'){
       await page.locator('#spatialExactControls').screenshot({path:'/tmp/ho-map-a-exact-touch-picker-'+width+'.png'});
       await page.locator('#spatialGraph').screenshot({path:'/tmp/ho-map-a-exact-touch-zoom-'+width+'.png'});
     }
     await tap('spatialReset');assert.equal(await page.locator('#spatialGraph').getAttribute('viewBox'),fullBox);
     await page.locator('#spatialFilter').fill(neighbour);await tap('spatialChoose');
     assert.equal(JSON.parse(await page.locator('#spatialObject').textContent()).id,neighbour);assert.equal(commands,selectRequests);
     // Retain existing real SVG keyboard behaviour. No pointer hit-testing
     // needed for dense glyphs; selection and list remain synchronized.
     const group=page.locator('#spatialGraph [data-object-id="'+target+'"]');await group.focus();await page.keyboard.press('Enter');
     assert.equal(JSON.parse(await page.locator('#spatialObject').textContent()).id,target);assert.equal(await page.locator('#spatialChoice').inputValue(),target);
     assert.equal(await page.locator('#spatialGraph .spatial-feature').count(),100);assert.equal(commands,selectRequests);
     // Selecting a known source ID on another page must not query it or leave
     // the previous object's geometry selected.
     await page.locator('#spatialFilter').fill(first.records[0].id);assert.equal(await page.locator('#spatialChoose').isDisabled(),true);
     assert.equal(await page.locator('#spatialGraph [data-selected=true]').count(),0);assert.equal(commands,selectRequests);
     await page.locator('#spatialZoomObject').tap();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('先选择原几何对象'));
     assert.equal(commands,selectRequests);
     allow=false;await page.locator('#spatialLoad').tap();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('拒绝'));
     assert.equal(await page.locator('#spatialGraph .spatial-feature').count(),0);assert.equal(await page.locator('#spatialChoose').isDisabled(),true);assert.equal(await page.locator('#spatialChoice').isDisabled(),true);
     assert.match(await page.locator('#spatialChoiceInfo').textContent(),/尚未读取/);allow=true;
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.deepEqual(errors,[]);
     if(width===390){
       // Real in-flight response from old kind must not populate the new
       // selected kind's local selector. Controlled owner delay, not fake map.
       let entered;const started=new Promise(r=>{entered=r});requestEntered=entered;hold=new Promise(r=>{release=r});
       await page.locator('#spatialLoad').tap();await started;await page.locator('#spatialKind').selectOption('building');release();hold=null;
       await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('原地图选择已变'));
       assert.equal(await page.locator('#spatialGraph .spatial-feature').count(),0);assert.equal(await page.locator('#spatialChoice').isDisabled(),true);
       assert.equal(await page.locator('#spatialFilter').inputValue(),'');
     }
     results.push({width,loadedFeatures:100,sourceTotal:first.total,target,neighbour,glyphOverlap:true,exactTouchSelection:true,noExtraSelectionRequests:true,offPageUnknown:true,permissionCleared:true});
     await context.close();await web.close();web=null;
   }
   console.log(JSON.stringify({archiveDigest:fixture.archiveDigest,pin,results,actualSourcePointsIdentical:false,formalOperatingTransit:null}));
 }finally{if(release)release();await web?.close();await browser?.close()}
});
