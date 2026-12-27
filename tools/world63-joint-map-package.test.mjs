// Execute the real Python packer. No HTTP service, login or database.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {deskAnchor,deskInsert} from './world63-police-desk-exact-overlay.mjs';
import {ruralDistrictShards} from '../site/city2d-rural-shard-index.js';
import {createRuralDistrictShardLoader} from '../site/city2d-rural-district-shard-loader.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const source=file=>readFileSync(new URL('../site/'+file,import.meta.url));
const owner='--world63-owner-rollout',pilot='--world63-motion-pilot-assets';
const guarded=['confirmed-bus','private-motion-ui','isolated-login-ui','isolated-lake-ui'];
function build(args){
 const module=execFileSync('python3',['tools/build-city2d-worker.py',...args],
  {cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
 const files=JSON.parse(module.match(/^const files = (.+);$/m)[1]);
 const bytes=name=>{
  assert.ok(Object.hasOwn(files,name),name);
  return gunzipSync(Buffer.from(files[name],'base64'));
 };
 return {files,bytes,read:name=>bytes(name).toString('utf8')};
}
for(const [name,args,body,national,scoped] of [
 ['static',[],' data-static-map',false,false],
 ['integrated',['--integrated'],'',false,false],
 ['national candidate',['--integrated','--national-route-candidate'],'',true,false],
 ['read-only',['--world63-auth-readonly'],' data-world63-auth-readonly',true,true],
 ['local play',['--world63-play-fixture'],' data-world63-fixture-play',true,true],
 ['owner',[owner],' data-world63-owner-play data-world63-map-loading',true,true],
 ['motion pilot',[owner,pilot],' data-world63-owner-play data-world63-map-loading data-world63-private-motion-pilot',true,true]
]){
 test(name+' has one shell and the intended navigation, public dependencies and pilot boundary',async()=>{
  const {bytes,files,read}=build(args);
  const page=read('/open-world.html'),scene=read('/city2d.js'),society=read('/city2d-society.js');
  const isOwner=args.includes(owner);
  assert.deepEqual(page.match(/<body\b[^>]*>/g),['<body'+body+'>']);
  assert.equal(page.split('data-nation="63"').length-1,Number(national));
  assert.equal(page.split('data-nation=').length-1,Number(national));
  const prefix=scoped?'/world63-assets/':'/';
  assert.equal(page.split('src="'+prefix+'city2d.js?v=').length,2);
  assert.equal(page.split('href="'+prefix+'city2d.css?v=').length,2);
  for(const id of ['world63Loading','world63PhoneLink','world63HomeLink','world63NpcLink'])
   assert.equal(page.split('id="'+id+'"').length-1,Number(isOwner),id);
  for(const id of ['far','mobility'])assert.equal(page.split('id="'+id+'"').length-1,Number(!isOwner),id);
  for(const name of guarded)assert.equal(Object.hasOwn(files,'/city2d-'+name+'.js'),args.includes(pilot),name);
  assert.ok(!Object.keys(files).some(k=>/_labs|national-life|urban-apartment-catalogue/.test(k)));
  assert.doesNotMatch(scene,/urban-apartment-catalogue|mountUrbanApartmentCataloguePanel|_labs\/national-life/);
  assert.equal(scene.split("areaDetails.id='localLivingCosts'").length,2);
  assert.equal(scene.split(deskInsert+deskAnchor).length,2);
  assert.match(read('/city2d-formal-population-panel.js'),/feed=national-statistics/);
  assert.match(read('/city2d-urban-apartment-panel.js'),/city2d-area-prices\.js\?v=/);
  assert.deepEqual(bytes('/city2d-area-prices.js'),source('city2d-area-prices.js'));
  for(const part of ['credit-market','career-development','labor-relations','community-activities']){
   assert.ok(society.includes('./city2d-'+part+'.js?v='));
   assert.ok(bytes('/city2d-'+part+'.js').length>0);
  }
  const chunks=Object.keys(files).filter(k=>k.startsWith('/rural-parcel-shard-'));
  assert.equal(chunks.length,isOwner?ruralDistrictShards.length:0);
  if(!isOwner||args.includes(pilot))return;
  // Exercise each emitted chunk through the same integrity and ownership
  // checks as the browser, without using an actual HTTP endpoint.
  const origin='https://map.invalid';
  const loader=createRuralDistrictShardLoader(ruralDistrictShards,{origin,fetchImpl:async(url,options)=>{
   assert.equal(url.origin,origin);
   assert.equal(options.credentials,'same-origin');
   assert.equal(options.redirect,'error');
   const raw=bytes(url.pathname.replace('/world63-assets/','/'));
   assert.equal(url.searchParams.get('v'),hash(raw).slice(0,20));
   return new Response(raw);
  }});
  for(const row of ruralDistrictShards){
   const item=await loader.load(row.district);
   assert.equal(item.verifiedDigest,row.sha256);
   assert.equal(item.homes,row.homes);
  }
  assert.equal(loader.metrics().requests,chunks.length);
 });
}
test('the tracked shell pins the combined source and the normal build has no private flag',()=>{
 const html=source('open-world.html').toString();
 assert.deepEqual(html.match(/-life-[a-f0-9]{12}(?=")/g),['-life-'+hash(source('city2d.js')).slice(0,12)]);
 const {read}=build([owner]);
 assert.doesNotMatch(read('/open-world.html'),/data-world63-private-motion-pilot/);
});
