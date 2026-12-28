import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {blockCoords} from '../../site/city2d-grid.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
import {groupCompactBuildingCandidates,createResidentialCandidateArchive} from './xl-map-02-c-candidate-archive.mjs';
import {publicResidentialBuildingDirectory} from './xl-map-02-c-public-directory.mjs';
import {createARegistryDistrictReader,createCandidateDemoIndex,createCandidateDemoHandler,readCandidateFloorSvg} from './xl-map-02-c-candidate-demo.mjs';
import {settleHome,homeQuote} from '../society/home-market.mjs';
import {wards} from '../../site/city2d-atlas.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {createOwnNativeHousingQualification} from './xl-map-02-c-owner-qualification.mjs';
import {readExactCandidateRoomPlan} from './xl-map-02-c-candidate-room-journey.mjs';
import {installCandidateDemoUI} from './xl-map-02-c-candidate-demo-client.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',building='road-947021813',district='YD-SY-02-D01',prefix='/xl-map-02-c-demo';
function actual(){
 const map=expand(region(simulate(0)),0,()=>{}),c=blockCoords(Math.floor(Number(building.slice(5))/4)),t=map.at(c.i*width+420,originY(c.j)+220),review=reviewResidentialLot(t.lots.find(l=>l.plotId===building));
 const group=groupCompactBuildingCandidates(review,review.floors.map(f=>compareDoubleBankPlacement(map,review,f.floor)).filter(Boolean));
 const publicRow=publicResidentialBuildingDirectory(map,[{district,review}]).rows[0];
 assert.equal(publicRow.id,building);return {map,review,group,publicRow};
}
async function listen(handler){
 const server=createServer(async(req,res)=>{
  try{let body='';for await(const chunk of req){body+=chunk;if(body.length>18000){res.writeHead(413);res.end();return;}}
   const request=new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,...(req.method==='GET'?{}:{body})});
   const r=await handler(request);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());
  }catch{res.writeHead(500);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {base:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);})};
}
// A DOM-port fixture executes the actual browser client module against real
// loopback HTTP. No claim this shim is a browser or physical Android.
function documentFixture(){
 const nodes=new Map();
 function make(){return {value:'',textContent:'',src:'',style:{},children:[],listeners:new Map(),replaceChildren(...v){this.children=v;},addEventListener(k,f){this.listeners.set(k,f)},fire(k){return this.listeners.get(k)?.()}};}
 return {body:{dataset:{revision}},createElement:()=>make(),getElementById(id){if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);}};
}
const storageFixture=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),raw:m}};
test('A registry pagination adapter reads only public building identities',async()=>{
 const all=Array.from({length:205},(_,i)=>({kind:'building',status:i===9?'ambiguous-owner-geometry-or-district':'source-record',id:'fixture-building-'+i,privateRoom:'not-public'}));
 const read=createARegistryDistrictReader({pin:()=>({revision,registryDigest:'fixture-registry'}),readDistrict:async(q)=>({records:all.slice(q.offset,q.offset+100),total:all.length,nextOffset:q.offset+100<all.length?q.offset+100:null,activationEligible:false,registryDigest:'fixture-registry',districtId:q.districtId,offset:q.offset})});
 const r=await read(district,revision);assert.equal(r.rows.length,204);assert.ok(!r.rows.some(x=>x.id==='fixture-building-9'));assert.deepEqual(Object.keys(r.rows[0]),['id']);assert.equal(await read(district,'stale'),null);
});
test('real loopback HTTP + DOM-port candidate demo, auth, 2F door, refresh and same original marker return',async t=>{
 const {map,review,group,publicRow}=actual(),authScopes=new Set(['isolated-A','isolated-B']);
 const regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
 const archive=createResidentialCandidateArchive(map,regions,[{district,review}],{sourcePins:{mapRevision:revision,scope:'isolated-source-demo'}});
 let registryDigest='isolated-registry-generation-one',publicReads=0,svgReads=0;
 const index=createCandidateDemoIndex(archive,(d,v)=>{publicReads++;return d===district&&v===revision?{district,revision,registryDigest,rows:[{...publicRow,privateRoom:'never-serialize'}]}:null;});

 const u=12,city=wards[u].city,isolatedWorld={tick:4,people:{own:{cid:'test-own',generation:1}},firms:[]};
 isolatedWorld.firms[city*12+9]={open:true,cash:100000};
 settleHome(isolatedWorld,'own',{type:'homeMarket',op:'rent',unit:u,revision:0,price:homeQuote(u,new Map()).rent});
 let ownerReads=0;
 const readOwnRentalQualification=createOwnNativeHousingQualification({readCurrentOwnHousingFrame:(_q,c)=>{ownerReads++;return {scope:'own-native-housing-read-v1',worldId:'YD',epochId:'isolated-epoch',epochAt:1,worldVersion:1,tick:isolatedWorld.tick,clockWorldMs:isolatedWorld.tick*shiftMs,sourceDigest:'a'.repeat(64),candidateScopeDigest:c.candidateScopeDigest,authorityVerified:true,ownPrincipalVerified:true,roleEligibleVerified:true,person:isolatedWorld.people.own};},verifyOwnerFrame:f=>f.person===isolatedWorld.people.own});
 const handler=createCandidateDemoHandler({revision,secret:Buffer.alloc(32,7),clientSource:readFileSync(new URL('./xl-map-02-c-candidate-demo-client.mjs',import.meta.url),'utf8'),
  readPublicDistrict:index.readPublicDistrict,
  readCandidateGroup:index.readCandidateGroup,
  authorizeCandidate:(r,q)=>({allowed:authScopes.has(r.headers.get('x-isolated-scope'))&&q.building===building,scope:r.headers.get('x-isolated-scope')}),
  readOwnRentalQualification,readExactRoomPlan:(g,f)=>readExactCandidateRoomPlan(map,review,g,f),readFloorSvg:(g,f)=>{svgReads++;return readCandidateFloorSvg(map,review,g,f)}});
 const http=await listen(handler);t.after(http.close);
 const send=(path,body,scope='isolated-A')=>fetch(http.base+prefix+path,{method:'POST',headers:{'content-type':'application/json','x-isolated-scope':scope},body:JSON.stringify({revision,district,building,...body})});
 const doc=await fetch(http.base+prefix);assert.match(await doc.text(),/住宅候选隔离演示/);
 const publicUrl=http.base+prefix+'/district?revision='+revision+'&district='+district;
 const coldStart=performance.now(),publicList=await (await fetch(publicUrl)).json(),coldMs=performance.now()-coldStart;
 const hot=[];for(let i=0;i<20;i++){const start=performance.now(),r=await (await fetch(publicUrl)).json();assert.equal(r.sourcePinDigest,publicList.sourcePinDigest);hot.push(performance.now()-start);}
 const ordered=hot.sort((a,b)=>a-b);
 assert.equal(index.metrics().misses,1);assert.equal(index.metrics().hits,20);assert.equal(index.metrics().residentDistricts,1);assert.equal(publicReads,21);
 assert.equal(publicList.rows[0].id,building);assert.ok(!JSON.stringify(publicList).includes('privateRoom')&&!JSON.stringify(publicList).includes('#101'));
 assert.equal((await send('/candidate',{},'unauthorized')).status,403);
 const privateContext=await (await send('/candidate',{})).json();assert.equal(privateContext.floors.length,2);assert.equal(privateContext.floors[1].doorCount,4);assert.ok(privateContext.floors.every(f=>!Object.hasOwn(f,'doors')));
 const pin={graphDigest:privateContext.graphDigest,sourcePinDigest:privateContext.sourcePinDigest};
 const selected=await (await send('/floor',{...pin,floor:2,showSvg:false})).json();
 assert.equal(selected.doors[3].roomNumber,'204');assert.equal(selected.doors.length,4);assert.equal(selected.svg,null);assert.equal(svgReads,0);
 let delayFloor1=false,releaseFloor1=null;
 const clientFetch=async(url,opts={})=>{
  const response=await fetch(http.base+url,{...opts,headers:{...opts.headers,'x-isolated-scope':'isolated-A'}});
  if(delayFloor1&&url.endsWith('/floor')&&JSON.parse(opts.body).floor===1){delayFloor1=false;await new Promise(resolve=>{releaseFloor1=resolve;});}
  return response;
 };
 const storage=storageFixture(),d1=documentFixture(),ui=installCandidateDemoUI(d1,{fetchImpl:clientFetch,storage});
 d1.getElementById('districtId').value=district;
 await d1.getElementById('loadBuildings').fire('click');assert.equal(d1.getElementById('buildingSelect').value,building);
 await d1.getElementById('openCandidate').fire('click');assert.equal(d1.getElementById('floorSelect').children.length,2);
 delayFloor1=true;d1.getElementById('floorSelect').value='1';const oldFloor=d1.getElementById('floorSelect').fire('change');
 while(!releaseFloor1)await new Promise(resolve=>setImmediate(resolve));
 d1.getElementById('floorSelect').value='2';await d1.getElementById('floorSelect').fire('change');releaseFloor1();await oldFloor;
 assert.ok(d1.getElementById('roomSelect').children.every(o=>o.textContent.startsWith('2')));
 await d1.getElementById('floorPreview').fire('click');assert.match(d1.getElementById('preview').src,/^data:image\/svg\+xml/);
 const coldAsset=await (await send('/floor',{...pin,floor:2,showSvg:true})).text(),cold=JSON.parse(coldAsset);
 const hotStart=performance.now(),hotAsset=await (await send('/floor',{...pin,floor:2,showSvg:true,ifAssetDigest:cold.assetDigest})).text(),hotAssetMs=performance.now()-hotStart;
 assert.equal(JSON.parse(hotAsset).notModified,true);assert.equal(JSON.parse(hotAsset).svg,null);assert.ok(hotAsset.length<coldAsset.length);
 const oldPreview=d1.getElementById('preview').src;
 await d1.getElementById('floorPreview').fire('click');assert.equal(d1.getElementById('preview').src,oldPreview);assert.equal(svgReads,1);
 d1.getElementById('floorSelect').value='1';await d1.getElementById('floorSelect').fire('change');await d1.getElementById('floorPreview').fire('click');
 assert.equal(svgReads,2);assert.ok(d1.getElementById('doorOverlay').children.every(b=>b.textContent.startsWith('1')));
 d1.getElementById('floorSelect').value='2';await d1.getElementById('floorSelect').fire('change');await d1.getElementById('floorPreview').fire('click');
 assert.equal(svgReads,2);assert.equal(d1.getElementById('preview').src,oldPreview);
 const scopeOther=await (await send('/floor',{...pin,floor:2,showSvg:true,ifAssetDigest:cold.assetDigest},'isolated-B')).json();
 assert.equal(scopeOther.notModified,false);assert.equal(svgReads,3);
 const doorButtons=d1.getElementById('doorOverlay').children;assert.equal(doorButtons.length,4);assert.ok(doorButtons.every(b=>b.style.left.endsWith('%')&&b.style.top.endsWith('%')));
 await doorButtons.find(b=>b.textContent==='204').fire('click');assert.equal(d1.getElementById('roomSelect').value,selected.doors[3].selector);
 await d1.getElementById('qualification').fire('click');assert.match(d1.getElementById('status').textContent,/不匹配/);assert.equal(ownerReads,2);
 const q=await (await send('/qualification',{...pin,selector:selected.doors[3].selector})).json();
 assert.equal(q.rentalQualification.status,'own-native-binding-not-selected-address');assert.equal(q.rentalQualification.formalEntryEligible,null);assert.ok(!JSON.stringify(q).includes('test-own')&&!JSON.stringify(q).includes('lease'));
 assert.equal(ownerReads,4);
 await d1.getElementById('startRoute').fire('click');assert.equal(ui.getState().cursor.cursor,0);
 await d1.getElementById('advanceRoute').fire('click');await d1.getElementById('advanceRoute').fire('click');
 const st=ui.getState(),receipt=st.cursor.receipt;assert.equal(st.cursor.cursor,2);assert.equal(storage.raw.size,1);
 assert.equal((await send('/resume',{...pin,receipt},'isolated-B')).status,409);
 assert.equal((await send('/resume',{...pin,receipt:receipt+'x'})).status,409);
 assert.equal((await send('/resume',{...pin,graphDigest:'wrong',receipt})).status,409);
 assert.equal((await send('/advance',{...pin,receipt,expectedCursor:3})).status,409);
 assert.equal((await send('/route',{...pin,to:'forged-selector'})).status,400);
 const d2=documentFixture(),fresh=installCandidateDemoUI(d2,{fetchImpl:clientFetch,storage});
 assert.equal(await fresh.resume(),true);assert.equal(fresh.getState().cursor.cursor,2);assert.equal(fresh.getState().cursor.receipt,receipt);
 for(let i=0;i<6&&!fresh.getState().cursor.complete;i++)await d2.getElementById('advanceRoute').fire('click');
 assert.equal(fresh.getState().cursor.complete,true,d2.getElementById('status').textContent);
 assert.equal(fresh.getState().cursor.candidateFloor,2);assert.equal(fresh.getState().cursor.currentLabel,'204室门');
 // Candidate indoor access is only after the exact selected door arrival.
 const hallReceipt=fresh.getState().cursor.receipt;
 const furnish={...pin,receipt:hallReceipt,selector:selected.doors[3].selector,relative:[44,8,12,12]};
 assert.equal((await send('/furniture-plan',{...furnish,relative:[8,8,12,12]})).status,400);
 const floorEdit={...furnish,floor:2,expectedRevision:0,requestId:'isolated-floor-r1',operation:'set'};
 const floorShadow=await (await send('/floor-furniture-edit',floorEdit)).json();assert.equal(floorShadow.editedUnitCount,1);
 const same=await (await send('/floor-furniture-edit',{...floorEdit,sessionReceipt:floorShadow.sessionReceipt})).json();
 assert.equal(same.sessionReceipt,floorShadow.sessionReceipt);
 assert.equal((await send('/floor-furniture-edit',{...floorEdit,sessionReceipt:floorShadow.sessionReceipt,relative:[48,8,12,12]})).status,409);
 assert.equal((await send('/floor-furniture-read',{...pin,floor:2,sessionReceipt:floorShadow.sessionReceipt},'isolated-B')).status,409);
 assert.equal((await send('/floor-furniture-read',{...pin,floor:1,sessionReceipt:floorShadow.sessionReceipt})).status,409);
 const floorRead=await (await send('/floor-furniture-read',{...pin,floor:2,sessionReceipt:floorShadow.sessionReceipt})).json();
 assert.equal(floorRead.editedUnitCount,1);assert.equal(floorRead.selected,null);
 const furniture=await (await send('/furniture-plan',furnish)).json();assert.equal(furniture.ok,true);assert.equal(furniture.actualFireEgressVerified,null);assert.ok(furniture.shadowReceipt);
 assert.equal((await send('/furniture-revert',{...furnish,shadowReceipt:furniture.shadowReceipt},'isolated-B')).status,409);
 assert.equal((await send('/furniture-revert',{...furnish,selector:selected.doors[2].selector,shadowReceipt:furniture.shadowReceipt})).status,409);
 assert.equal((await (await send('/furniture-revert',{...furnish,shadowReceipt:furniture.shadowReceipt})).json()).reverted,true);
 assert.equal((await send('/room-start',{...pin,receipt:hallReceipt,selector:selected.doors[2].selector})).status,409);
 d2.getElementById('floorSelect').value='2';await d2.getElementById('floorSelect').fire('change');d2.getElementById('roomSelect').value=selected.doors[3].selector;
 await d2.getElementById('roomStart').fire('click');assert.equal(fresh.getState().cursor.roomCursor,true);
 await d2.getElementById('roomAdvance').fire('click');assert.equal(fresh.getState().cursor.cursor,1);
 await d2.getElementById('returnOutside').fire('click');assert.equal(fresh.getState().cursor.cursor,1);
 const roomReceipt=fresh.getState().cursor.receipt;
 assert.equal((await send('/route',{...pin,to:privateContext.originalOutsideSelector,receipt:roomReceipt})).status,409);
 assert.equal((await send('/room-resume',{...pin,receipt:roomReceipt},'isolated-B')).status,409);
 assert.equal((await send('/room-advance',{...pin,receipt:roomReceipt,expectedCursor:0})).status,409);
 const dRoom=documentFixture(),roomUi=installCandidateDemoUI(dRoom,{fetchImpl:clientFetch,storage});
 assert.equal(await roomUi.resume(),true);assert.equal(roomUi.getState().cursor.cursor,1);
 for(let i=0;i<6&&!roomUi.getState().cursor.complete;i++)await dRoom.getElementById('roomAdvance').fire('click');
 assert.equal(roomUi.getState().cursor.complete,true,dRoom.getElementById('status').textContent);
 assert.equal(roomUi.getState().cursor.currentLabel,'candidate-exit-same-room-opening');
 assert.equal(roomUi.getState().cursor.formalRestoreAuthorized,false);
 await dRoom.getElementById('returnOutside').fire('click');
 for(let i=0;i<6&&!roomUi.getState().cursor.complete;i++)await dRoom.getElementById('advanceRoute').fire('click');
 assert.equal(roomUi.getState().cursor.complete,true,dRoom.getElementById('status').textContent);
 assert.deepEqual(roomUi.getState().cursor.candidateOriginalDoorPoint,[2553425.5,8183856]);
 const done=roomUi.getState().cursor;assert.deepEqual(done.candidateOriginalDoorPoint,[2553425.5,8183856]);assert.equal(done.mayEnter,false);assert.equal(done.formalRestoreAuthorized,false);assert.equal(done.formalArrivalVerified,false);
 // Receipt and client storage do not carry actual room coordinates or formal state.
 const persisted=JSON.parse([...storage.raw.values()][0]);assert.deepEqual(Object.keys(persisted),['revision','district','building','receipt']);
 const signedBody=JSON.parse(Buffer.from(persisted.receipt.split('.')[0],'base64url').toString());assert.ok(!Object.hasOwn(signedBody,'position')&&!Object.hasOwn(signedBody,'homeId'));
 assert.ok(handler.metrics().graphHits>0);assert.equal(handler.metrics().graphMisses,2);
 const oldReceipt=done.receipt;registryDigest='isolated-registry-generation-two';
 const newContext=await (await send('/candidate',{})).json();assert.notEqual(newContext.sourcePinDigest,pin.sourcePinDigest);
 assert.equal((await send('/floor-furniture-read',{graphDigest:newContext.graphDigest,sourcePinDigest:newContext.sourcePinDigest,floor:2,sessionReceipt:floorShadow.sessionReceipt})).status,409);
 assert.equal((await send('/furniture-revert',{...furnish,graphDigest:newContext.graphDigest,sourcePinDigest:newContext.sourcePinDigest,shadowReceipt:furniture.shadowReceipt})).status,409);
 assert.equal((await send('/room-resume',{graphDigest:newContext.graphDigest,sourcePinDigest:newContext.sourcePinDigest,receipt:roomReceipt})).status,409);
 assert.equal((await send('/resume',{graphDigest:newContext.graphDigest,sourcePinDigest:newContext.sourcePinDigest,receipt:oldReceipt})).status,409);
 assert.equal(handler.metrics().graphMisses,3);assert.equal(handler.metrics().residentGraphs,1);
 assert.equal((await send('/floor',{...pin,floor:2,showSvg:true})).status,409);
 const newAsset=await (await send('/floor',{graphDigest:newContext.graphDigest,sourcePinDigest:newContext.sourcePinDigest,floor:2,showSvg:true,ifAssetDigest:cold.assetDigest})).json();
 assert.equal(newAsset.notModified,false);assert.equal(svgReads,4);assert.equal(handler.metrics().assets.residentFloorAssets,1);
 const newUi=installCandidateDemoUI(documentFixture(),{fetchImpl:clientFetch,storage});
 assert.equal(await newUi.resume(),false);assert.equal(storage.raw.size,0);
 // Reopen a fresh candidate at its original marker only, never at old 204.
 const restart=await (await send('/route',{graphDigest:newContext.graphDigest,sourcePinDigest:newContext.sourcePinDigest,to:newContext.originalOutsideSelector})).json();
 assert.deepEqual(restart.candidateOriginalDoorPoint,[2553425.5,8183856]);
 storage.setItem('xl_map_02_c_isolated_candidate_cursor_v1',JSON.stringify({revision,district,building,receipt:restart.receipt}));
 const revoked=authScopes.delete('isolated-A');assert.equal(revoked,true);
 const journalBefore=handler.metrics().furnitureJournal.reads;
 assert.equal((await send('/floor-furniture-read',{graphDigest:newContext.graphDigest,sourcePinDigest:newContext.sourcePinDigest,floor:2,sessionReceipt:floorShadow.sessionReceipt})).status,403);
 assert.equal(handler.metrics().furnitureJournal.reads,journalBefore);
 const d3=documentFixture(),rejected=installCandidateDemoUI(d3,{fetchImpl:clientFetch,storage});
 assert.equal(await rejected.resume(),false);assert.equal(storage.raw.size,0);
 console.log({realHttp:true,domPortFixture:true,actualSourceBuilding:building,forwardFloor:2,roomDoor:'204',refreshCursor:2,originalMarker:done.candidateOriginalDoorPoint,formalWrites:0,publicColdMs:coldMs,publicHotP50Ms:ordered[9],publicHotP95Ms:ordered[18],graphCache:handler.metrics(),publicCache:index.metrics(),sourceVersionInvalidated:true,roomDetailsOnlySelectedFloor:true,coldAssetBytes:Buffer.byteLength(coldAsset),hotAssetBytes:Buffer.byteLength(hotAsset),hotAssetMs});
});
test('real Chromium desktop/narrow candidate room marker, exact door and refresh',async t=>{
 const {createRequire}=await import('node:module'),require=createRequire(import.meta.url);
 let chromium;try{({chromium}=require('playwright'));}catch{t.skip('Playwright unavailable');return;}
 const {existsSync}=await import('node:fs'),executablePath=process.env.CHROMIUM_PATH||chromium.executablePath();
 if(!existsSync(executablePath)){t.skip('Chromium executable unavailable');return;}
 const {map,review,group,publicRow}=actual(),regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
 const archive=createResidentialCandidateArchive(map,regions,[{district,review}],{sourcePins:{mapRevision:revision,scope:'isolated-browser-demo'}});
 let registryDigest='browser-registry-one';
 const index=createCandidateDemoIndex(archive,(d,v)=>d===district&&v===revision?{district,revision,registryDigest,rows:[publicRow]}:null);
 const handler=createCandidateDemoHandler({revision,secret:Buffer.alloc(32,7),clientSource:readFileSync(new URL('./xl-map-02-c-candidate-demo-client.mjs',import.meta.url),'utf8'),readPublicDistrict:index.readPublicDistrict,readCandidateGroup:index.readCandidateGroup,
  authorizeCandidate:r=>({allowed:r.headers.get('x-isolated-scope')==='browser-candidate',scope:'browser-candidate'}),readExactRoomPlan:(g,f)=>readExactCandidateRoomPlan(map,review,g,f),readFloorSvg:(g,f)=>readCandidateFloorSvg(map,review,g,f)});
 const http=await listen(handler);t.after(http.close);
 const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});t.after(()=>browser.close());
 for(const viewport of [{width:1100,height:850},{width:390,height:700}]){
  const page=await browser.newPage({viewport,extraHTTPHeaders:{'x-isolated-scope':'browser-candidate'}}),errors=[];page.setDefaultTimeout(7000);page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(http.base+prefix);
   const click=async(id,pattern)=>{await page.locator('#'+id).click();await page.waitForFunction(p=>document.querySelector('#status').textContent.includes(p),pattern);};
   await page.locator('#districtId').fill(district);await click('loadBuildings','公开来源楼栋');await click('openCandidate','隔离候选已打开');
   await page.locator('#floorSelect').selectOption('2');await page.waitForFunction(()=>[...document.querySelector('#roomSelect').options].every(x=>x.textContent.startsWith('2'))&&document.querySelector('#roomSelect').options.length===4);
   await click('floorPreview','仅候选几何预览');await page.waitForFunction(()=>document.querySelector('#preview').naturalWidth>0);
   await page.locator('#doorOverlay').getByText('204',{exact:true}).click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('已选择候选 204'));
   await click('startRoute','步 0');for(let i=1;i<=5;i++)await click('advanceRoute','步 '+i);
   await page.locator('#furnitureRect').fill('8,8,12,12');
   await click('furniturePlan','候选拒绝：');
   await page.locator('#furnitureRect').fill('44,8,12,12');
   await click('furniturePlan','1室编辑');assert.equal(await page.locator('#furnitureMarker').isVisible(),true);
   assert.equal(await page.locator('#doorOverlay button').evaluateAll(bs=>new Set(bs.map(b=>{const r=b.getBoundingClientRect();return r.x+','+r.y;})).size),4);
   await page.locator('#doorOverlay').getByText('203',{exact:true}).click();await click('startRoute','步 0');await click('advanceRoute','步 1');await click('advanceRoute','步 2');
   assert.match(await page.locator('#status').textContent(),/203室门/);
   await click('furniturePlan','2室编辑');assert.equal(await page.locator('#furnitureMarker').isVisible(),true);
   await page.reload();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('候选家具已恢复 · 2室编辑')&&!document.querySelector('#furnitureMarker').hidden);
   await click('furnitureRevert','1室编辑');assert.equal(await page.locator('#furnitureMarker').isVisible(),false);
   await page.locator('#doorOverlay').getByText('204',{exact:true}).click();await click('startRoute','步 0');await click('advanceRoute','步 1');await click('advanceRoute','步 2');
   await click('furnitureRevert','0室编辑');assert.equal(await page.locator('#furnitureMarker').isVisible(),false);
   await click('roomStart','candidate-room-door');await click('roomAdvance','candidate-room-opening');
   assert.equal(await page.locator('#walkMarker').isVisible(),true);
   await click('roomAdvance','candidate-bed-approach');
   await page.reload();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('candidate-bed-approach')&&!document.querySelector('#walkMarker').hidden);
   await click('roomAdvance','candidate-sanitary-approach');await click('roomAdvance','candidate-return-same-room-entry');await click('roomAdvance','candidate-exit-same-room-opening');
   await click('returnOutside','步 0');for(let i=1;i<=5;i++)await click('advanceRoute','步 '+i);
   assert.match(await page.locator('#status').textContent(),/original-outdoor-marker.*完成/);
   assert.equal(await page.locator('#walkMarker').isVisible(),false);
   assert.deepEqual(errors,[]);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   console.log({realBrowser:true,viewport,actualBuilding:building,room:'204',candidateMarker:true,twoAdjacentRoomsEditedAndReverted:true,roomRefresh:true,returnOriginalMarker:true,formalWrites:0});
  }catch(e){console.log('BROWSER_FAILURE',await page.locator('#status').textContent(),await page.locator('#floorSelect').inputValue(),await page.locator('#roomSelect').inputValue());throw e;}finally{await page.close();}
 }
});
test('real Chromium concurrent private two-room floor edits, scope/floor separation and encrypted temporary journal reopen',async t=>{
 const {createRequire}=await import('node:module'),require=createRequire(import.meta.url);
 let chromium;try{({chromium}=require('playwright'));}catch{t.skip('Playwright unavailable');return;}
 const {existsSync,mkdtempSync,rmSync,readFileSync:readBytes}=await import('node:fs'),{tmpdir}=await import('node:os'),{join}=await import('node:path'),executablePath=process.env.CHROMIUM_PATH||chromium.executablePath();
 if(!existsSync(executablePath)){t.skip('Chromium executable unavailable');return;}
 const {openPrivateCandidateFurnitureJournal}=await import('./xl-map-02-c-candidate-furniture-sqlite.mjs');
 const directory=mkdtempSync(join(tmpdir(),'c-private-browser-journal-')),secret=Buffer.alloc(32,33);
 let journal=openPrivateCandidateFurnitureJournal({directory,secret});const journalPin=journal.journalPin;
 const injected={scope:'private-candidate-furniture-journal-v1',read:(...a)=>journal.read(...a),compareAndSwap:(...a)=>journal.compareAndSwap(...a),metrics:()=>journal.metrics()};
 t.after(()=>{journal.close();rmSync(directory,{recursive:true,force:true});});
 const {map,review,publicRow}=actual(),regions=JSON.parse(readFileSync(new URL('../../design/world/regions.json',import.meta.url)));
 const archive=createResidentialCandidateArchive(map,regions,[{district,review}],{sourcePins:{mapRevision:revision,scope:'isolated-browser-concurrency'}});
 const index=createCandidateDemoIndex(archive,(d,v)=>d===district&&v===revision?{district,revision,registryDigest:'private-concurrency-registry',rows:[publicRow]}:null);
 const handler=createCandidateDemoHandler({revision,secret:Buffer.alloc(32,7),clientSource:readFileSync(new URL('./xl-map-02-c-candidate-demo-client.mjs',import.meta.url),'utf8'),readPublicDistrict:index.readPublicDistrict,readCandidateGroup:index.readCandidateGroup,furnitureJournal:injected,
  authorizeCandidate:r=>({allowed:['same-actor','other-actor'].includes(r.headers.get('x-isolated-scope')),scope:r.headers.get('x-isolated-scope')}),readExactRoomPlan:(g,f)=>readExactCandidateRoomPlan(map,review,g,f),readFloorSvg:(g,f)=>readCandidateFloorSvg(map,review,g,f)});
 const http=await listen(handler);t.after(http.close);const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox']});t.after(()=>browser.close());
 const click=async(page,id,pattern)=>{await page.locator('#'+id).click();await page.waitForFunction(p=>document.querySelector('#status').textContent.includes(p),pattern);};
 async function atRoom(scope,floor,room){
  const page=await browser.newPage({viewport:{width:1100,height:850},extraHTTPHeaders:{'x-isolated-scope':scope}});page.setDefaultTimeout(10000);
  await page.goto(http.base+prefix);await page.locator('#districtId').fill(district);await click(page,'loadBuildings','公开来源楼栋');await click(page,'openCandidate','隔离候选已打开');
  await page.locator('#floorSelect').selectOption(String(floor));await page.waitForFunction(f=>[...document.querySelector('#roomSelect').options].every(x=>x.textContent.startsWith(f))&&document.querySelector('#roomSelect').options.length===4,String(floor));
  await click(page,'floorPreview','仅候选几何预览');await page.waitForFunction(()=>document.querySelector('#preview').naturalWidth>0);
  await page.locator('#doorOverlay').getByText(room,{exact:true}).click();await click(page,'startRoute','步 0');
  for(let i=1;i<=(floor===2?5:2);i++)await click(page,'advanceRoute','步 '+i);
  assert.match(await page.locator('#status').textContent(),new RegExp(room+'室门.*完成'));
  await page.locator('#furnitureRect').fill('44,8,12,12');return page;
 }
 const a=await atRoom('same-actor',2,'203'),b=await atRoom('same-actor',2,'204');
 const releases=[];for(const p of [a,b])await p.route('**/floor-furniture-edit',async route=>{await new Promise(resolve=>{releases.push(resolve);});await route.continue();});
 await Promise.all([a.locator('#furniturePlan').click(),b.locator('#furniturePlan').click()]);
 for(let i=0;releases.length<2&&i<100;i++)await new Promise(resolve=>setTimeout(resolve,30));
 assert.equal(releases.length,2);releases.splice(0).forEach(r=>r());
 await Promise.all([a,b].map(p=>p.waitForFunction(()=>document.querySelector('#status').textContent.includes('1室编辑'))));
 const texts=await Promise.all([a,b].map(p=>p.locator('#status').textContent()));
 assert.equal(texts.filter(x=>x.includes('未自动提交')).length,1);
 const loser=texts[0].includes('未自动提交')?a:b;
 for(const p of [a,b])await p.unroute('**/floor-furniture-edit');
 await click(loser,'furniturePlan','2室编辑');
 const other=await atRoom('other-actor',2,'204');await click(other,'furniturePlan','1室编辑');
 const lower=await atRoom('same-actor',1,'104');await click(lower,'furniturePlan','1室编辑');
 const before=journal.metrics();assert.equal(before.residentSessions,3);assert.equal(before.applied,4);
 journal.close();journal=openPrivateCandidateFurnitureJournal({directory,secret,expectedJournalPin:journalPin});
 await a.reload();await a.waitForFunction(()=>document.querySelector('#status').textContent.includes('候选家具已恢复 · 2室编辑'));
 await b.reload();await b.waitForFunction(()=>document.querySelector('#status').textContent.includes('候选家具已恢复 · 2室编辑'));
 await other.reload();await other.waitForFunction(()=>document.querySelector('#status').textContent.includes('候选家具已恢复 · 1室编辑'));
 await lower.reload();await lower.waitForFunction(()=>document.querySelector('#status').textContent.includes('候选家具已恢复 · 1室编辑'));
 await click(a,'furnitureRevert','1室编辑');await b.reload();await b.waitForFunction(()=>document.querySelector('#status').textContent.includes('候选家具已恢复 · 1室编辑'));
 assert.equal(await b.locator('#furnitureMarker').isVisible(),true);
 await click(b,'furnitureRevert','0室编辑');
 assert.equal(readBytes(join(directory,'candidate-furniture.sqlite')).includes('road-947021813#204'),false);
 console.log({realBrowser:true,simultaneousSameScopeEdits:2,rejectedStale:1,explicitRetry:true,distinctScopeAndFloor:true,tempJournalReopened:true,originalRoomReverted:true,formalWrites:0,beforeJournal:before});
});
