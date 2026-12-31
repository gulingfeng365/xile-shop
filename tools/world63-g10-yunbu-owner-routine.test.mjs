import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import * as serverRoutine from '../site/city2d-routine.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {address} from '../site/city2d-jobs.js';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';

const hash=s=>createHash('sha256').update(s).digest('hex');
const site=new URL('../site/',import.meta.url),root=fileURLToPath(new URL('../',import.meta.url));
const routineURL=new URL('city2d-routine.js',site),clientKey='g10-yunbu-served-fixture';
const normalized=s=>s.replace(/(\bfrom\s+['"]\.\/[a-zA-Z0-9._-]+\.m?js)\?v=[A-Za-z0-9._-]+(?=['"])/g,'$1');
const map=()=>expand(region(simulate(0)),0,()=>{});
const digest=db=>hash(JSON.stringify(['society_world','society_entities','bank_accounts','society_receipts','society_presence'].map(
 table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all())));
const projection=q=>q&&{id:q.id,room:q.room,x:q.x,y:q.y,door:q.door,activity:q.activity,patrol:q.patrol};

test('one existing Yunbu patrol, same signed Owner roster and exact served routine, full pavement return with no writes',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const built=execFileSync('python3',['tools/build-city2d-worker.py','--world63-owner-rollout'],
  {cwd:root,encoding:'utf8',maxBuffer:32<<20});
 const assets=JSON.parse(/^const files = (.+);$/m.exec(built)[1]);
 const owner=world63OwnerEntry(assets),env=sandbox();
 t.after(()=>env.db.close());
 assert.equal(env.db.prepare('PRAGMA database_list').get().file,'');
 const qa=await guest(env.db,100),p=serverRoutine.identity('civic-66'),base=1700000000000;
 const start=Math.round(base+(180-serverRoutine.routinePhase(p,base).time+1728)%1728*serverRoutine.second);
 const initial=start-1000,clock={worldMs:initial,rate:1.5,paused:false,revision:3,offsetMinutes:480,
  protocol:'world63-dual-phase-v1',motionMs:33000000000};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const s=create(initial);
 s.people[qa.id]={...newBlankPlayer(),cid:'synthetic-yunbu-read',generation:2};
 // The existing fixed city workforce is the sole patrol source. Only a
 // synthetic viewer is created; no extra police NPC, assignment or case.
 env.XILE_DB.batch([env.XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(initial),
  ...writeState(env.XILE_DB,s,7)]);
 const unchanged=digest(env.db),origin='https://yunbu-owner-source.invalid',head=()=>({'X-Xile-Map-Mode':'national-63',
  Origin:origin,Cookie:'__Host-xile_session='+qa.token});
 const req=path=>owner.fetch(new Request(origin+path,{headers:head()}),env);
 const page=await req('/open-world');assert.equal(page.status,200);
 const html=await page.text(),hostPath=/src="(\/world63-assets\/city2d\.js\?v=[^"]+)"/.exec(html)?.[1];
 assert.ok(hostPath,'official-shaped page must name its actual map loader');
 const host=await req(hostPath);assert.equal(host.status,200);
 const hostSource=await host.text(),routineRef=/from ['"]\.\/(city2d-routine\.js\?v=[A-Za-z0-9._-]+)['"]/.exec(hostSource)?.[1];
 assert.ok(routineRef,'packaged map must name the current routine source');
 const fetched=await req('/world63-assets/'+routineRef);assert.equal(fetched.status,200);
 const served=await fetched.text(),source=readFileSync(routineURL,'utf8');
 assert.equal(served,gunzipSync(Buffer.from(assets['/city2d-routine.js'],'base64')).toString('utf8'));
 assert.ok(normalized(source)===normalized(served),'only the builder cache query strings may differ from server source');

 // A distinct ESM graph loads the actual returned script, plus browser
 // dependencies from the same generated manifest. Never fetch a live host.
 const hook=registerHooks({
  resolve(spec,ctx,next){
   if(ctx.parentURL?.includes('?')&&new URL(ctx.parentURL).searchParams.has(clientKey)&&spec.startsWith('./')){
    const u=new URL(spec,ctx.parentURL);
    if(u.href.startsWith(site.href)&&typeof assets['/'+u.pathname.slice(site.pathname.length)]==='string'){
     u.searchParams.set(clientKey,'1');return {url:u.href,shortCircuit:true}
    }
   }
   return next(spec,ctx)
  },
  load(url,ctx,next){
   if(!url.startsWith(site.href))return next(url,ctx);
   const u=new URL(url);
   if(!u.searchParams.has(clientKey))return next(url,ctx);
   const path='/'+u.pathname.slice(site.pathname.length),encoded=assets[path];
   if(typeof encoded!=='string')throw Error('not in the same browser manifest: '+path);
   return {format:'module',source:path==='/city2d-routine.js'?served:gunzipSync(Buffer.from(encoded,'base64')).toString('utf8'),shortCircuit:true}
  }
 });
 t.after(()=>hook.deregister());
 const clientModule=name=>{const url=new URL(name,site);url.searchParams.set(clientKey,'1');return import(url.href)};
 const [client,clientRegion,clientRoam]=await Promise.all([clientModule('city2d-routine.js'),
  clientModule('city2d-region.js'),clientModule('city2d-roam.js')]);
 assert.notEqual(client.locate,serverRoutine.locate);
 const serverMap=map(),clientMap=clientRoam.expand(clientRegion.region(clientRegion.simulate(0)),0,()=>{}),
  room='district-1-1:1',a=address(1,1);
 const tile=clientMap.at(a.i*width,originY(a.j));
 const stages=new Set(),seen=new Set(),observations=[];
 for(const elapsed of [-1,2000,150000,307500,308500]){
  const sample=start+elapsed;
  clock.worldMs=sample;clock.motionMs=33000000000+Math.floor((sample-initial)/1.5);
  const response=await req('/api/world/world63/society?crew=1');
  assert.equal(response.status,200);
  const read=await response.json();
  assert.equal(read.worldVersion,7);assert.ok(read.readOnly);
  const raw=read.firms[p.firm].crew[p.slot];
  assert.deepEqual(Object.keys(raw).sort(),['activity','index','name']);
  assert.equal(raw.index,p.index);assert.equal(raw.name,p.name);
  const left=serverRoutine.sceneCompaniesFromCrew(read.firms),right=client.sceneCompaniesFromCrew(read.firms);
  assert.deepEqual(right[p.firm].crew,left[p.firm].crew);
  assert.equal(right[p.firm].crew[p.slot].id,p.id);
  const server=serverRoutine.locate(serverMap,p,sample,left);
  const local=client.locate(clientMap,client.identity(p.id),sample,right);
  assert.deepEqual(projection(local),projection(server));
  seen.add(local.id);
  if(elapsed===-1||elapsed===308500){
   assert.equal(local.room,room);assert.equal(local.patrol,undefined);
  }else{
   assert.equal(local.room,'street');assert.equal(local.patrol.frontage,true);
   assert.equal(local.patrol.dispatched,false);assert.equal(local.patrol.station,room);
   assert.equal(client.routineScene(clientMap,[tile],'street',right,sample).filter(n=>n.id===p.id).length,1);
   assert.equal(client.routineScene(clientMap,[client.roomTile(clientMap,room)],room,right,sample).filter(n=>n.id===p.id).length,0);
   stages.add(local.patrol.stage);
  }
  observations.push(projection(local));
 }
 assert.deepEqual([...stages],['outbound','checkpoint','return']);
 assert.equal(seen.size,1);assert.equal(digest(env.db),unchanged);
 t.diagnostic(JSON.stringify({normalizedSharedSource:hash(normalized(source)),servedScript:hash(served),
  rosterSamples:observations.length,stages:[...stages],oneExistingOfficer:true,readOnly:true}));
});
