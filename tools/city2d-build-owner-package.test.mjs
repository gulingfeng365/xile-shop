import {homeLeaseTiming} from '../site/city2d-world-calendar.js';
import {activeHousing as verifiedHousing,matchesHomeAddress} from '../site/city2d-housing-return.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';

const build=()=>execFileSync('python3',[
 fileURLToPath(new URL('./build-city2d-worker.py',import.meta.url)),'--world63-owner-rollout'
],{encoding:'utf8',maxBuffer:32*1024*1024});

test('official bundle keeps the old map usable without a lease or home endpoint',async()=>{
 const bundle=build();
 const manifest=JSON.parse(bundle.match(/^const files = (.+);$/m)?.[1]??'null');
 assert.ok(manifest,'must read actual owner Worker assets');
 const asset=name=>{
  assert.ok(manifest['/'+name],name+' absent from owner asset map');
  return gunzipSync(Buffer.from(manifest['/'+name],'base64')).toString('utf8');
 };
 const page=asset('open-world.html'),main=asset('city2d.js'),interior=asset('city2d-home-interior.js');
 assert.match(page,/data-world63-owner-play\b/);
 assert.doesNotMatch(page,/data-build\s*=\s*["']sandbox["']|trial_id|TRIAL_DEPOSIT/i);
 assert.match(page,/\/world63-assets\/city2d\.js\?v=/);
 assert.match(main,/findMapDestination/);
 assert.match(main,/const lookup=line\?destinationSearchTerm\(cityNames\[line.city\]\+line.query\):normalized;/);
 assert.match(main,/regionalBus\.requestFinder\(world,lookup\);requestCampusFinder\(lookup\)/);
 assert.match(main,/findOwnedVehicle/);
 assert.doesNotMatch(main,/^\s*import\s+[^()\n]+['"][^'"]*\/city2d-home-interior\.js/m,
  'the home editor may not become a required initial map module');
 for(const [name,pattern] of [
  ['city2d-build-model.js',/export function validate/],
  ['city2d-build-access.js',/export function homeFootPoints/],
  ['city2d-build-art.js',/export function paintHome/],
  ['city2d-build-editor.js',/export function editHome/],
  ['city2d-build-draft.js',/export function combine/],
  ['city2d-build.css',/#[\w-]+/],
 ])assert.match(asset(name),pattern);
 assert.match(interior,/\/api\/world\/world63\/home-build/);

 const span=(start,end)=>{
  const a=main.indexOf(start),b=main.indexOf(end,a+1);
  assert.ok(a>=0&&b>a,'expected packaged function '+start);
  return main.slice(a,b);
 };
 const lazy=span('async function loadOfficialHomeBuild(','function editOfficialHome(')
  .replace(/\bimport\((['"][^'"]*city2d-home-interior\.js\?[^'"]*['"])\)/,'loadAsset($1)');
 assert.match(lazy,/await loadAsset\(/);
 const code=span('function officialHomeBinding(','function sameOfficialHome(')+lazy+'\nreturn loadOfficialHomeBuild;';
 const ordinary={exit:[420,490],service:[420,250]},ordinaryArt={kind:'existing'};
 const roomId='door-acceptance',unit=7,city=2;
 const apartment=u=>{assert.equal(u,unit);return {id:roomId,city}};
 let requestCount=0,imports=0,changes=0;
 const state={tick:19,paused:false,trafficClock:{worldMs:19*14400000,paused:false},me:{}};
 const society={live:()=>true,sessionRejected:()=>false,tradeSnapshot:()=>state,visualReturnScope:()=>'b'.repeat(64)};
 const ctx={
  x:ordinary.exit[0],y:ordinary.exit[1],verifiedHousing,matchesHomeAddress,
  world63OwnerPlay:true,indoor:()=>true,floor:1,inStore:()=>false,inMetro:()=>false,inDetention:()=>false,
  society,wards:{[unit]:true},apartment,homeLeaseTiming,here:()=>roomId,roomKey:()=>roomId+':1',room:ordinary,document:{hidden:false},
  path:[],paused:()=>false,officialHomeRead:null,
  sameOfficialHome:()=>true,applyOfficialHome:()=>{changes++;return true},
  loadAsset:async spec=>{imports++;assert.match(spec,/^\.\/city2d-home-interior\.js\?v=/);
   return {fetchHomeInterior:async()=>{requestCount++;throw Object.assign(new Error('not yet deployed'),{status:404})}};
  }
 };
 const run=(...args)=>new Function(...Object.keys(ctx),code)(...Object.values(ctx))(...args);
 const lot={name:'原住宅',use:'residential'};
 assert.equal(await run(lot,1,ordinary,ordinaryArt),false);
 assert.deepEqual({imports,requestCount,changes},{imports:0,requestCount:0,changes:0});
 state.me.lease={unit,city,until:19};
 assert.equal(await run(lot,1,ordinary,ordinaryArt),false);
 assert.deepEqual({imports,requestCount,changes},{imports:0,requestCount:0,changes:0});
 state.me.lease.until=800;
 // A stale title must not fall back to the still active legacy lease.
 state.me.homeTitle={unit,city,serial:5};state.me.homeRevision=6;
 assert.equal(await run(lot,1,ordinary,ordinaryArt),false);
 assert.deepEqual({imports,requestCount,changes},{imports:0,requestCount:0,changes:0});
 delete state.me.homeTitle;
 assert.equal(await run(lot,1,ordinary,ordinaryArt),false);
 assert.deepEqual({imports,requestCount,changes},{imports:1,requestCount:1,changes:0});
});
