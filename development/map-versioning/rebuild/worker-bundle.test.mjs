// All requests are in memory. No web server, user accounts or credentials.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appendFileSync,cpSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {world63AuthEntry} from '../../society/world63-auth-entry.mjs';
import {openMapSnapshot} from '../../../site/city2d-map-reader.js';
import {openRebuildSession} from '../../../site/city2d-rebuild-session.js';
import {railMotionProtocol} from '../../../site/city2d-rail-resume.js';
import {housingSlots} from '../../../site/city2d-rebuild-housing.js';
import {createOwnerScene} from './owner-scene.mjs';
import {hash,sha} from './artifact.mjs';
import {createReviewedMapAssets} from './worker-bundle-map.mjs';
import {buildOwnerAssets,verifyWorkerBundle} from './worker-bundle.mjs';

const origin='https://isolated.invalid';
const request=(path,options)=>new Request(origin+path,options);
const options=()=>({headers:{'Content-Type':'text/html; charset=utf-8','X-Original':'retained',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src "+origin+"/api/world/world63/society; frame-src 'none'"}});
const html=()=>new Response('<html data-nation="63"><head><link href="/world63-assets/city2d.css?v=prior">'+
  '<link href="/world63-assets/city2d-build.css?v=prior"><script src="/world63-assets/city2d.js?v=prior"></script>'+
  '</head><body data-world63-owner-play data-current-user-controls></body></html>',options());
const fixture=()=>{
  const pin={...mapFormat,revision:'xl-map-02-'+'b'.repeat(24),manifestDigest:sha('isolated')};
  const districtIds=Array.from({length:296},(_,n)=>'YD-AB-CD-'+n);
  const resources=['manifest.json','directory.json',...districtIds.map(id=>'districts/'+id+'.json')]
    .map(path=>({path,digest:sha('isolated'),bytes:8}));
  const prefix='/world63-assets/national/'+pin.revision+'/';
  return {pin,resources,districtIds,status:'candidate',releaseApproved:false,authorizesWrite:false,
    format:'xl-map-02-owner-handoff-v1',directoryDigest:sha('isolated'),prefix:'/world63-map/'+pin.revision+'/',
    browser:{prefix,links:['city2d.css','city2d-build.css','city2d.js'].map(x=>prefix+x+'?v=isolated')}};
};

async function runtime(bundle=fixture(),extra={}) {
  let auth=true,active=true,record;
  const bundleDigest=hash(bundle);
  const source={status:'verified-active',pin:bundle.pin,bundleDigest,releaseDigest:sha('isolated-only')};
  const deps={bundle,bundleDigest,origin,authorize:()=>auth?'in-memory-guest':null,
    readActive:()=>active?source:null,readAsset:()=>Buffer.from('isolated'),
    scene:(req,env,ctx)=>{record=ctx;return Response.json({ok:true})},...extra};
  const host=await createReviewedMapAssets(deps);
  const get=(path,params)=>host.map(request(bundle.prefix+path,params));
  const open=()=>host.page(request('/open-world'),html());
  return {host,get,open,deps,source,setAuth:v=>auth=v,setActive:v=>active=v,seen:()=>record};
}

test('only an active authorized response switches the original startup URLs and exact connect policy',async()=>{
  const {host,open,deps,setActive,setAuth}=await runtime();
  const {bundle}=deps;
  const response=await open();
  const text=await response.text();
  assert.equal(response.headers.get('x-original'),'retained');
  assert(text.includes('data-current-user-controls'));
  for(const link of bundle.browser.links)assert(text.includes(link));
  assert(!text.includes('?v=prior'));
  assert.equal(response.headers.get('content-security-policy'),options().headers['Content-Security-Policy']
    .replace('; frame-src',' '+origin+bundle.prefix+'; frame-src'));
  const config=JSON.parse(text.match(/<script id="nationalMapBinding" type="application\/json">([^<]+)/)[1]);
  assert.deepEqual(config,{mode:'approved',pin:bundle.pin,reviewedManifestDigest:bundle.pin.manifestDigest});
  const redirect=new Response(null,{status:303,headers:{location:'/account#desk'}});
  assert.equal(await host.page(request('/open-world'),redirect),redirect);
  assert.equal((await host.page(request('/open-world'),new Response('other',options()))).status,503);
  setAuth(false);
  assert.equal((await open()).status,401);
  setActive(false);
  assert.equal(await (await open()).text(),await html().text());
  await assert.rejects(createReviewedMapAssets({...deps,bundleDigest:'1'.repeat(64)}));
});

test('untrusted paths, unauthenticated reads, changed bytes, cross-origin scenes and stale releases fail closed',async()=>{
  const {host,get,setAuth,setActive,seen,source}=await runtime();
  assert.equal(await host.map(request('/open-world')),null);
  for(const path of ['pin.json','manifest.json?overlay','scene/other','../other','districts/private.json'])
    assert.equal((await get(path)).status,404);
  assert.equal((await get('manifest.json',{method:'POST'})).status,405);
  assert.equal((await get('manifest.json',{method:'HEAD'})).body,null);
  setAuth(false);
  assert.equal((await get('manifest.json')).status,401);
  setAuth(true);
  assert.equal((await get('manifest.json')).status,200);
  const headers={'If-Match':'"'+source.pin.manifestDigest+'"','Content-Type':'application/json'};
  assert.equal((await get('scene/pose')).status,412);
  assert.equal((await get('scene/metro',{method:'POST',headers})).status,403);
  assert(!seen());
  assert.equal((await get('scene/pose',{method:'POST',headers:{...headers,Origin:origin}})).status,200);
  assert.equal(seen().user,'in-memory-guest');
  assert.equal(seen().action,'pose');
  setActive(false);
  assert.equal((await get('manifest.json')).status,404);
  const changed=await runtime(fixture(),{readAsset:()=>Buffer.from('changed!')});
  assert.equal((await changed.get('manifest.json')).status,503);
  const lost=await runtime(fixture(),{readAsset:()=>{lost.setActive(false);return Buffer.from('isolated')}});
  assert.equal((await lost.get('manifest.json')).status,503);
});

const root=process.env.WORKER_BUNDLE;
test('real owner resolver serves every versioned static file and verified 296-district snapshot',{skip:!root},async t=>{
  const expected=JSON.parse(readFileSync(process.env.WORKER_PIN)),bundleDigest=process.env.WORKER_DIGEST;
  const bundle=await verifyWorkerBundle({root,expected,bundleDigest});
  const files=JSON.parse(readFileSync(join(root,'owner-assets.json')));
  // A stale package may have the correct map pin and the very same
  // Python builder. Compare fresh source bytes, including lazy UI modules
  // and vendor dependencies, before handing this checkout to the owner.
  const fresh=await buildOwnerAssets(expected);
  assert.equal(fresh.builderDigest,bundle.browser.builderDigest);
  assert.equal(fresh.assetTreeDigest,bundle.browser.assetTreeDigest);
  assert.equal(fresh.count,bundle.browser.count);
  assert.deepEqual(Object.keys(fresh.files).sort(),Object.keys(files).sort());
  for(const name of Object.keys(files))
    assert(sha(fresh.files[name])===sha(files[name]),'staged browser source changed '+name);
  const assets=world63AuthEntry(files);
  let count=0;
  for(const [key,zipped] of Object.entries(files)){
    assert(key.startsWith('/national/'+expected.revision+'/'));
    const res=await assets.fetch(request('/world63-assets'+key),{});
    if(key.endsWith('.html')){assert.equal(res.status,404);continue}
    assert.equal(res.status,200,key);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),gunzipSync(Buffer.from(zipped,'base64')),key);
    count++;
  }
  assert.equal(count,bundle.browser.count-1);
  const {get,open}=await runtime(bundle,{readAsset:path=>readFileSync(join(root,'map',path.slice(bundle.prefix.length)))});
  const response=await open(),shell=await response.text();
  for(const url of bundle.browser.links)assert(shell.includes(url));
  assert.equal(response.status,200);
  const view=await openMapSnapshot({pin:expected,read:async path=>(await get(path)).arrayBuffer(),acceptCandidate:true,limit:1});
  assert.equal(view.manifest.districts.length,296);
  for(const row of view.manifest.districts)assert.equal((await view.district(row.id)).district,row.id);
  await assert.rejects(verifyWorkerBundle({root,expected,bundleDigest:'f'.repeat(64)}));
  const temp=mkdtempSync(join(tmpdir(),'xl-map-copy-test-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const copy=join(temp,'copy');
  cpSync(root,copy,{recursive:true});
  appendFileSync(join(copy,'map',bundle.resources.at(-1).path),' ');
  await assert.rejects(verifyWorkerBundle({root:copy,expected,bundleDigest}),/resource changed/);
  appendFileSync(join(copy,'owner-assets.json'),' ');
  await assert.rejects(verifyWorkerBundle({root:copy,expected,bundleDigest}),/browser resources changed/);
});

test('the packaged map and private owner restore one committed scene through the original authenticated page',
  {skip:!root},async t=>{
  const expected=JSON.parse(readFileSync(process.env.WORKER_PIN)),bundleDigest=process.env.WORKER_DIGEST;
  const bundle=await verifyWorkerBundle({root,expected,bundleDigest});
  const read=path=>readFileSync(join(root,'map',path));
  const view=await openMapSnapshot({pin:expected,read,acceptCandidate:true,limit:3});
  const doorway='road-597308753',house=await view.locate(doorway);
  assert.equal(house.spec.kind,'housing');
  const grant=housingSlots(house.spec,1)[0].room??'home';
  const scope=sha('isolated'),subject={epochId:'test',epochAt:1,cid:'guest',generation:7};
  const clock={motionMs:72000,worldMs:3600001,rate:50,revision:1,paused:false,protocol:railMotionProtocol};
  let record=null,version=0,rejected=false;
  const actions=[];
  function openActor(_,context){
    assert.equal(context.user,'in-memory-guest');
    assert.equal(context.bundleDigest,bundleDigest);
    assert.deepEqual(context.pin,expected);
    actions.push(context.action);
    return {verified:true,user:context.user,scope,subject,pin:expected,version,clock,
      bundleDigest,releaseDigest:sha('isolated-only'),record:structuredClone(record),initialDoor:doorway,
      visibleUnits:lot=>lot.id===doorway?[grant]:[],
      finish:async replacement=>{
        if(rejected||version!==replacement.version||replacement.scope!==scope)return false;
        if(replacement.record){record=structuredClone(replacement.record);version++}
        return true;
      }};
  }
  const {open,host,get,setAuth,setActive}=await runtime(bundle,{
    readAsset:path=>read(path.slice(bundle.prefix.length)),
    scene:(...args)=>createOwnerScene({view,openActor})(...args)
  });
  const shell=await (await open()).text();
  const binding=JSON.parse(shell.match(/<script id="nationalMapBinding" type="application\/json">([^<]+)/)[1]);
  t.mock.method(globalThis,'fetch',(url,options)=>{
    assert(url.startsWith(bundle.prefix));
    assert.equal(options.credentials,'same-origin');
    const headers=new Headers(options.headers);
    if(options.method==='POST')headers.set('Origin',origin);
    return host.map(request(url,{...options,headers}));
  });
  const game=()=>openRebuildSession(binding);
  const start=await game();
  assert.deepEqual(actions,['pose']);
  assert.equal(version,1);
  assert.deepEqual(start.street(),house.point);
  assert(await start.transition('enter',{door:doorway}));
  const inside=await game();
  assert.equal(inside.scene(),'floor');
  assert.equal(inside.lot().id,doorway);
  assert.deepEqual((await inside.confirm()).units,[grant]);
  assert.equal(version,2);
  assert(!actions.includes('metro'));
  rejected=true;
  assert.equal(await inside.transition('exit'),false);
  assert.equal(version,2);
  rejected=false;
  const resumed=await game();
  assert.equal(resumed.scene(),'floor');
  assert(await resumed.transition('exit'));
  assert.deepEqual((await game()).street(),house.point);
  assert.equal(version,3);
  const headers={'If-Match':'"'+expected.manifestDigest+'"'};
  setAuth(false);
  assert.equal((await get('scene/pose',{headers})).status,401);
  setAuth(true);setActive(false);
  assert.equal((await get('scene/pose',{headers})).status,404);
  assert.equal(version,3);
});
