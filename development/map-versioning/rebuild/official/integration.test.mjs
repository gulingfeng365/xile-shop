import test from 'node:test';
import assert from 'node:assert/strict';
import {database} from './isolated.mjs';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {lifeScope} from './actor.mjs';
import {formerStreet,replacementFor} from './entry-point.mjs';
import {sameRecord} from '../json-equal.mjs';
import {relocateBrowserReferences} from './browser-delta.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex');
const origin='https://xn--fjqs1p.shop';
const base=resolve(process.env.MAP_REVIEW_ROOT??'.');
const read=k=>readFileSync(join(base,k.replace(/^worker-r912\//,(process.env.WORKER_ARTIFACT??'worker-r912')+'/')));
const run=process.env.MAP_REVIEW_ROOT?test:test.skip;
const epochId='national-initial-world.formal.v2',epochAt=10000;
const url='/open-world';
test('absolute module imports keep their cache key but cannot bypass the reviewed painter',()=>{
 const prefix='/world63-assets/national/xl-map-02-'+'3'.repeat(24)+'/';
 const original="import {blockArt} from '/world63-assets/city2d-art.js?v=r912';";
 const {code,count}=relocateBrowserReferences('/city2d.js',original,prefix);
 assert.equal(count,1);
 assert.equal(code,"import {blockArt} from '"+prefix+"city2d-art.js?v=r912';");
 assert.throws(()=>relocateBrowserReferences('/city2d.js',code,prefix),/mixed browser/);
 assert.throws(()=>relocateBrowserReferences('/city2d.js',original,'/world63-assets/'),/mixed browser/);
});
run('all original absolute paths resolve to the same reviewed modules as the offline bundle',()=>{
 const bundle=JSON.parse(read('worker-r912/handoff.json'));
 const prefix=bundle.browser.prefix;
 const assets=JSON.parse(read('worker-r912/owner-assets.json'));
 const unpack=k=>gunzipSync(Buffer.from(assets[prefix.slice('/world63-assets'.length)+k],'base64')).toString();
 for(const [file,expected] of [['city2d.js',1],['city2d-rural-shard-index.js',44],['city2d-rural-district-shard-loader.js',1]]){
  const approved=unpack(file);
  const original=approved.replaceAll(prefix,'/world63-assets/');
  const {code,count}=relocateBrowserReferences('/'+file,original,prefix);
  assert.equal(count,expected);
  assert.equal(code,approved);
 }
 assert(unpack('city2d.js').includes(prefix+'city2d-art.js'));
 assert(unpack('city2d-art.js').includes('block.rebuild.paint('));
});
async function setup(t){
 const {db,d1,set}=database(t),bundle=JSON.parse(read('worker-r912/handoff.json'));
 const {pin}=bundle,releaseDigest=sha('isolated-test-release');
 const bundleDigest=sha(read('worker-r912/handoff.json'));
 const {attachNational}=await import(pathToFileURL(join(base,'scene.mjs')));
 const files=JSON.parse(read('worker-r912/owner-assets.json'));
 const original=gunzipSync(Buffer.from(files[bundle.browser.prefix.slice('/world63-assets'.length)+'open-world.html'],'base64'))
  .toString().replaceAll(bundle.browser.prefix,'/world63-assets/');
 const clock={motionMs:1000,worldMs:15000,rate:50,paused:false,protocol:'world63-dual-phase-v1',revision:1};
 let active=releaseDigest,bad=false;
 const env={SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB:d1,
  WORLD_CLOCK:{fetch:async()=>Response.json(clock)},
  XL_MAP_296_ASSETS:{async fetch(req){
   const path=new URL(req.url).pathname.slice(bundle.prefix.length);
   if(!bundle.resources.find(r=>r.path===path))return new Response(null,{status:404});
   return new Response(bad?'changed':read('worker-r912/map/'+path));
  }}};
 const old={scheduled(){return 37},async fetch(req){
   const path=new URL(req.url).pathname;
   if(path!==url)return new Response('original '+path);
   if(!req.headers.get('Cookie'))return new Response(null,{status:302,headers:{location:origin+'/login'}});
   return new Response(original,{headers:{'Content-Type':'text/html; charset=utf-8',
    'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src "+origin+"/api/world/",'ETag':'old'}});
 }};
 const opts={bundle,bundleDigest,releaseDigest,names:read('places.b64').toString(),prior:['/city2d-grid.js'],
  patched:{'/city2d-rebuild-game.js':files[bundle.browser.prefix.slice('/world63-assets'.length)+'city2d-rebuild-game.js']},
  readRelease:()=>active};
 let app=attachNational(old,opts);
 const send=(path,{user='one',body,headers={}}={})=>{
  const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"'});
  if(user)h.set('Cookie','__Host-xile_session=isolated-'+user);
  const init={headers:h};
  if(body){init.method='POST';init.body=JSON.stringify(body);h.set('Content-Type','application/json');h.set('Origin',origin)}
  for(const [k,v] of Object.entries(headers))h.set(k,v);
  return app.fetch(new Request(origin+path,init),env,{});
 };
 const call=async(action,body,options={})=>{
  const r=await send(bundle.prefix+'scene/'+action,{body,...options});
  assert.equal(r.status,options.status??200,action+' HTTP '+r.status);
  if(r.ok)return r.json();
 };
 set('one');set('two');set('unborn',null);
 const appReset=()=>app=attachNational(old,opts);
 return {pin,db,set,appReset,clock,app,send,call,bundle,stop:()=>active=null,damage:()=>bad=true};
}

test('JSON equality rejects different shapes and projections never invent a room',()=>{
 assert(sameRecord({a:[1,2],b:null},{b:null,a:[1,2]}));
 assert(!sameRecord({a:[1,2]},{a:[1,'2']}));
 assert(!sameRecord([1,2],{0:1,1:2}));
 assert.equal(formerStreet('road-junk'),null);
 assert.equal(replacementFor({home:'other#101',door:'road-1',floor:1,room:'101'},[['a',[15]]]),null);
 const a={door:'road-1',home:'road-1#402',room:'402',floor:4};
 assert.equal(replacementFor(a,[['short',[15]],['tower',[15,15,0,15]]]),'tower');
});
test('scope separates account, epoch and life',async()=>{
 const subject={epochId,epochAt,cid:'person',generation:2};
 const first=await lifeScope('a',subject);
 assert.match(first,/^[a-f0-9]{64}$/);
 for(const alt of [{cid:'two'},{epochAt:epochAt+50},{generation:3}]){
  assert.notEqual(await lifeScope('a',{...subject,...alt}),first);
 }
 assert.notEqual(await lifeScope('b',subject),first);
});
run('original shell, cache, auth, origin, weak cache failures and rollback',async t=>{
 const {pin,send,app,bundle,call,db,damage,stop}=await setup(t);
 const res=await send(url);
 assert.equal(res.status,200);
 assert.equal(res.headers.get('X-World63-Map'),pin.revision);
 assert.equal(res.headers.has('ETag'),false);
 assert(res.headers.get('Content-Security-Policy').includes(origin+bundle.prefix));
 const html=await res.text();
 assert.equal(html.split('id="nationalMapBinding"').length,2);
 for(const link of bundle.browser.links)assert(html.includes(link));
 assert.equal((await send(url,{user:null})).status,302);
 assert.equal((await send(url,{user:'unborn'})).headers.has('X-World63-Map'),false);
 assert.equal(app.scheduled(),37);
 assert.equal(await (await send('/news')).text(),'original /news');
 assert.equal(await (await send(bundle.browser.prefix+'city2d-grid.js')).text(),'original /world63-assets/city2d-grid.js');
 assert((await (await send(bundle.browser.prefix+'city2d-rebuild-game.js')).text()).includes('prepareRebuildGame'));
 assert.equal((await send(bundle.browser.prefix+'open-world.html')).status,404);
 const file=bundle.prefix+'manifest.json';
 assert.equal((await send(file,{user:null})).status,401);
 assert.equal((await send(file+'?new')).status,404);
 assert.equal((await send(file)).headers.get('ETag'),'"'+pin.manifestDigest+'"');
 await call('pose',null,{user:'missing',status:401});
 await call('pose',null,{headers:{'If-Match':'invalid'},status:412});
 await call('pose',{action:'enter'},{headers:{Origin:'https://example.invalid'},status:403});
 damage();assert.equal((await send(file)).status,503);
 stop();assert.equal((await send(file)).status,404);
 assert.equal((await send(url)).headers.has('X-World63-Map'),false);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_map_journeys_v1').get().n,0);
});
run('official actor starts once, private rights and destination survive cold workers, old tables unchanged',async t=>{
 const {db,call,clock,appReset,pin}=await setup(t);
 const before=()=>db.prepare("SELECT * FROM society_entities ORDER BY entity_id").all();
 const original=before();
 const p=await call('pose');
 assert(p.ok&&p.scope&&p.journey.ok);assert.equal(p.pose.scene,'street');
 assert.equal(p.scope,sha(JSON.stringify(['xile-world63-visual-return:v1',epochId,epochAt,'one',1])));
 assert.equal(p.pose.seq,0);
 const key='xlb-yd-jc-01-village-0235-1s';
 const ref=await call('search',{term:key});
 assert.equal(ref.rows[0].id,key);
 assert.equal((await call('search',{term:ref.rows[0].name})).rows[0].id,key);
 assert.equal((await call('search',{term:'我的产权人'})).rows.length,0);
 assert.equal((await call('guide',{door:key})).door,key);
 const move={action:'move',pin,seq:0,points:[[p.pose.point[0]+30000,p.pose.point[1]+20000]]};
 const denied=await call('pose',move);
 assert(!denied.ok);
 assert.equal(denied.pose.seq,0);
 clock.motionMs+=100;
 appReset();
 const resumed=await call('pose');
 assert.equal(resumed.guide,key);
 assert.deepEqual(resumed.pose,p.pose);
 const q=await call('pose',null,{user:'two'});
 assert.notEqual(q.scope,p.scope);
 assert.equal(q.guide,null);
 const rows=db.prepare("SELECT * FROM world63_map_journeys_v1").all();
 assert.equal(rows.length,2);
 for(const row of rows){
  assert.notEqual(row.scope,p.scope);
  assert.equal(JSON.parse(row.state_json).subject,undefined);
  assert(!row.state_json.includes('person-one'));
 }
 assert.deepEqual(before(),original);
});
run('concurrent entry, life change and inactive stale commands stay isolated',async t=>{
 const {db,call,set,clock,appReset}=await setup(t);
 const [a,b]=await Promise.all([call('pose'),call('pose')]);
 assert.equal(a.scope,b.scope);
 assert.equal(db.prepare('SELECT seq FROM world63_map_journeys_v1').get().seq,1);
 const rows=await Promise.all(['shop','school'].map(door=>call('guide',{door}).catch(()=>null)));
 assert(rows.some(x=>x?.ok));
 const current=await call('pose');
 assert(['shop','school'].includes(current.guide));
 set('one',{generation:2});
 appReset();clock.motionMs+=30;
 const next=await call('pose');
 assert.notEqual(current.scope,next.scope);
 assert.equal(next.guide,null);
 set('one',{generation:2,lifeStatus:'deceased'});
 await call('pose',null,{status:503});
 assert.equal(db.prepare('SELECT COUNT(*) n FROM world63_map_journeys_v1').get().n,2);
});
run('old indoor key restores a real floor and expired rights never open a new home',async t=>{
 const {db,call,set,appReset,pin}=await setup(t);
 db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run('one','shop:1',40,80,0,1);
 const p=await call('pose');
 assert.equal(p.pose.scene,'indoor');assert.equal(p.pose.door,'shop');
 appReset();
 assert.deepEqual((await call('pose')).pose,p.pose);
 set('two',{lease:{until:1,door:'home',room:'101',home:'home#101',floor:1}});
 const other=await call('pose',null,{user:'two'});
 const denied=await call('pose',{pin,action:'enter',door:'home',seq:other.pose.seq,points:[]},{user:'two'});
 assert.equal(denied.ok,false);
 assert.equal(denied.pose.scene,'street');
});
