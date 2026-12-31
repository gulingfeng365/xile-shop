// Tests the public #699 city capture on a synthetic router only.
// CITY2D_699_PUBLIC_FILE is an unmodified copy of public /world63-assets/city2d.js.
// Optional STATS_PUBLIC_CHAIN_DIR contains the other three public JS captures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {composeStatistics699,statistics699Parent,statistics699Aux} from './compose-world63-statistics-699-web.mjs';
import {buildStatisticsModule,composeStatisticsMain,dispatcherAnchor} from './compose-world63-statistics-main.mjs';

process.env.CITY_NATIONAL='1';
const sha=s=>createHash('sha256').update(s).digest('hex');
const zip=v=>gzipSync(v).toString('base64');
const unzip=v=>gunzipSync(Buffer.from(v,'base64')).toString('utf8');
const guards=['FORMAL_SIMULATION_ADMISSION_PILOT','FORMAL_BULK_SCHEDULER_PILOT','FORMAL_NATIONAL_600K',
  'INITIAL_SIMULATION','FORMAL_ACTIVITY_CONTROL'].map(name=>'WORLD63_POP_'+name+'_SCOPE')
  .map(n=>'if(true||!o.'+n+'||o.'+n+'==="disabled"){}');
const closed=guards.map(x=>x+x).join('');
function host(assets,gates=closed) {
  return `export const files=${JSON.stringify(assets)};
   async function A2(r,o){return o.authorize(r,o)}
   async function m2(o){return o.readClock(o)}
   async function XileFormalC38(){return {readFormalC38Bridge:()=>null}}
   const other=()=>import("./pop-formal-income-runtime.mjs");
   function off(o){${gates}}
   export default async function dispatch(r,o) {
    const i=new URL(r.url),s=i.pathname==="/api/world/world63/society";
    ${dispatcherAnchor}return new Response("previous-control")}
    return new Response("prior-dispatch");
   }`;
}
function publicAssets() {
  const files={'/unrelated.js':zip('retained')};
  for(const name of ['open-world.html','city2d.js','city2d-society.js','city2d-occupation-panel.js','city2d-formal-population-panel.js']) {
    const file=name==='city2d.js' ? process.env.CITY2D_699_PUBLIC_FILE :
      process.env.STATS_PUBLIC_CHAIN_DIR && name.endsWith('.js') ? join(process.env.STATS_PUBLIC_CHAIN_DIR,name) :
        new URL('../site/'+name,import.meta.url);
    const body=readFileSync(file,'utf8');
    files['/'+name]=zip(name==='city2d-formal-population-panel.js' ?
      body.replace(/^ const bureau=add\(doc,detail,'a'.*\n(?: bureau\..*\n){2}/m,'') : body);
  }
  return files;
}

test('only #699 can use the public API and the auxiliary is bit-identical to #1032',async()=>{
  const aux=await buildStatisticsModule();
  assert.equal(aux.sha,statistics699Aux);
  assert.equal(sha(aux.source),statistics699Aux);
  assert.equal(aux.bytes,402483);
  assert.equal(aux.gzipBytes,130054);
  assert.equal(statistics699Parent,'0e4fb0b3f1db1e554049cc0380db7992e0983bbf5cb48543edcbc9f9ed168cd1');
  await assert.rejects(composeStatistics699(host({}),aux.source),/exact verified #699/);
});

test('Workerd verifies the same five asset edits as Node on the public police asset, then exercises the packed GET-only module',
  {skip:!process.env.CITY2D_699_PUBLIC_FILE,timeout:120000},async t=>{
  const assets=publicAssets(),prior=host(assets),aux=await buildStatisticsModule();
  const canonical=composeStatisticsMain(prior,sha(prior));
  // No private host bytes or production session. Invoke the internal transformer
  // inside an isolated Worker so the public entry remains pinned to #699.
  const library=readFileSync(new URL('./compose-world63-statistics-699-web.mjs',import.meta.url),'utf8')+'\nexport {overlay};';
  const script=`import {overlay} from "./assembly.mjs";
    export default {async fetch(request){
      try{return Response.json(await overlay(await request.text()))}
      catch(e){return new Response(e.message,{status:400})}
    }}`;
  const opts={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:[
    {type:'ESModule',path:'adapter.mjs',contents:script},{type:'ESModule',path:'assembly.mjs',contents:library}]};
  const mf=new Miniflare(convertV4MiniflareOptions?.(opts)??opts);
  t.after(()=>mf.dispose());
  const check=body=>mf.dispatchFetch('http://localhost/',{method:'POST',body});
  const res=await check(prior);
  const raw=await res.text();
  assert.equal(res.status,200,raw.slice(0,140));
  const result=JSON.parse(raw);
  assert.equal(result.restoredSha,sha(prior));
  assert.deepEqual(result.assets.map(({name,old,new:next})=>({name,old,new:next})),canonical.assets);
  const decompose=source=>source.split(/export const files=([^;]+);/);
  const [start,json,router]=decompose(result.main),[nodeStart,nodeJSON,nodeRouter]=decompose(canonical.main);
  assert.equal(start,nodeStart);
  assert.equal(router,nodeRouter);
  const files=JSON.parse(json),nodeFiles=JSON.parse(nodeJSON);
  assert.deepEqual(Object.keys(files),Object.keys(assets));
  assert.equal(files['/unrelated.js'],assets['/unrelated.js']);
  for(const {name} of result.assets)assert.equal(unzip(files[name]),unzip(nodeFiles[name]));
  assert.match(unzip(files['/city2d.js']),/警局岗位与招聘/);
  assert.match(unzip(files['/city2d-formal-population-panel.js']),/feed=national-statistics/);
  for(const g of guards)for(const which of [0,1]) {
    const bad=g.replace('true','false');
    const wrong=closed.replace(g+g,which?g+bad:bad+g);
    const refusal=await check(host({},wrong));
    assert.equal(refusal.status,400);
    assert.match(await refusal.text(),/closed writer guards/);
  }
  for(const [body,pattern] of [
    [prior+dispatcherAnchor,/ambiguous/],[result.main,/already present/],
    [host({...assets,'/city2d.js':zip('foreign asset')}),/police-desk/],
    [host({...assets,'/city2d-formal-population-panel.js':zip('foreign panel')}),/panel drift/]
  ]) {
    const denial=await check(body);
    assert.equal(denial.status,400);
    assert.match(await denial.text(),pattern);
  }
  const dir=mkdtempSync(join(tmpdir(),'stats699-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  writeFileSync(join(dir,aux.name),aux.source);
  writeFileSync(join(dir,'router.mjs'),result.main);
  const {default:app}=await import(pathToFileURL(join(dir,'router.mjs')).href);
  const {authorizeWorld63:authorize}=await import('../development/society/world63-auth-entry.mjs');
  const {readClock}=await import('../development/society/worker.mjs');
  const {statisticsWebFixture,statisticsSession,statisticsOrigin,statisticsPath}=await import('../development/society/world63-statistics-fixture.mjs');
  const {sqlite,queries,env}=await statisticsWebFixture({partitions:1322});
  t.after(()=>sqlite.close());
  sqlite.exec('PRAGMA query_only=ON');
  const before=sqlite.prepare('SELECT total_changes() count').get().count;
  const call=(path=statisticsPath,method='GET',session='fixture-reader',headers={})=>app(
    new Request(statisticsOrigin+path,{method,headers:{Cookie:'__Host-xile_session='+session,'X-Xile-Map-Mode':'national-63',...headers}}),
    {...env,authorize,readClock});
  for(const method of ['POST','PUT','PATCH','DELETE','HEAD','OPTIONS']) {
    const blocked=await call(statisticsPath,method);
    assert.equal(blocked.status,405);
    assert.equal(blocked.headers.get('Allow'),'GET');
  }
  assert.equal((await call(statisticsPath+'&feed=other')).status,400);
  assert.equal(queries.length,0);
  assert.equal((await call(statisticsPath,'GET','')).status,401);
  assert.equal((await call(statisticsPath+'&section=economy')).status,403);
  assert.equal((await call(statisticsPath+'&batch=1')).status,403);
  const view=await call();
  assert.equal(view.status,200);
  assert.equal(view.headers.get('Cache-Control'),'private, no-store');
  const report=await view.json();
  assert.equal(report.cohort.admitted,600000);
  assert.equal(report.cohort.active,599995);
  assert.equal(report.events.onDuty,1);
  assert.doesNotMatch(JSON.stringify(report),/fixture-|user_id|ordinal|epochId|account|registration/);
  const owner=await call(statisticsPath+'&section=economy','GET',statisticsSession);
  assert.equal((await owner.json()).economy.income.total,12);
  const first=await call(statisticsPath+'&batch=1','GET',statisticsSession);
  assert.equal(first.status,200);
  assert.equal((await first.json()).total,5);
  assert.equal((await call(statisticsPath+'&batch=2','GET',statisticsSession)).status,428);
  assert.equal(await (await call('/api/world/world63/society?feed=occupation-population-review-inspection&view=control')).text(),'previous-control');
  assert.equal(await (await call('/unrelated')).text(),'prior-dispatch');
  assert.equal(sqlite.prepare('SELECT total_changes() count').get().count,before);
  assert.ok(queries.every(q=>/^\s*(?:SELECT|WITH)\b/i.test(q)));
  t.diagnostic(JSON.stringify({synthetic:true,publicCityOnly:!process.env.STATS_PUBLIC_CHAIN_DIR,syntheticMain:sha(result.main),
    syntheticParent:sha(prior),restoredSha:result.restoredSha,auxiliary:aux.sha,closedGuards:10,writeAttempts:6,
    changes:0,readOnlyQueries:queries.length,assets:result.assets}));
});
