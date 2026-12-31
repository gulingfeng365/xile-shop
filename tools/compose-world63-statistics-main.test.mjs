import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {buildStatisticsModule,composeStatisticsMain,dispatcherAnchor} from './compose-world63-statistics-main.mjs';

process.env.CITY_NATIONAL='1';
const {statisticsWebFixture,statisticsOrigin,statisticsPath,ownerId}=await import('../development/society/world63-statistics-fixture.mjs');
const sha=s=>createHash('sha256').update(s).digest('hex');
const pack=s=>gzipSync(s).toString('base64');
const unpack=v=>gunzipSync(Buffer.from(v,'base64')).toString('utf8');
const assets={};
for(const name of ['open-world.html','city2d.js','city2d-society.js','city2d-occupation-panel.js','city2d-formal-population-panel.js']) {
  const text=readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
  assets['/'+name]=pack(text.split('\n').filter(s=>!/^ (?:const bureau=|bureau\.)/.test(s)).join('\n'));
}
assets['/unchanged.js']=pack('untouched');
const guards=['WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE',
  'WORLD63_POP_FORMAL_NATIONAL_600K_SCOPE','WORLD63_POP_INITIAL_SIMULATION_SCOPE','WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE']
  .map(n=>('if(true||!o.'+n+'||o.'+n+'==="disabled"){}').repeat(2)).join('');
function host(files=assets) {
  return `export const files=${JSON.stringify(files)};
    async function A2(r,o){return o.authorizedUser}
    async function m2(o){return o.clock}
    async function XileFormalC38(){return {readFormalC38Bridge:()=>null}}
    const other=()=>import("./pop-formal-income-runtime.mjs");
    function closed(o){${guards}}
    export default async function fetch(r,o){
      const i=new URL(r.url),s=i.pathname==="/api/world/world63/society";
      ${dispatcherAnchor}return new Response("previous-control")}
      return new Response("prior-dispatch");
    }`;
}
test('strict closed-main composer preserves other routes, cache chain and unrelated assets',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'statistics-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const module=await buildStatisticsModule();
  assert.equal(module.sha,sha(module.source));
  assert.doesNotMatch(module.source,/statistics-fixture|test-review-|fixture-economic-player|__Host-xile_session|node:sqlite/);
  assert(module.gzipBytes<180000);
  t.diagnostic(JSON.stringify({name:module.name,bytes:module.bytes,gzipBytes:module.gzipBytes,sha:module.sha}));
  const old=host(),release=composeStatisticsMain(old,sha(old));
  assert.equal(release.assets.length,5);
  assert.equal(release.mainSha,sha(release.main));
  assert.equal(release.priorMainSha,sha(old));
  assert.equal(release.addedBindings,0);
  writeFileSync(join(dir,module.name),module.source);
  writeFileSync(join(dir,'router.mjs'),release.main);
  const {default:app,files}=await import(pathToFileURL(join(dir,'router.mjs')).href);
  assert.equal(files['/unchanged.js'],assets['/unchanged.js']);
  for(const asset of release.assets){
    const html=unpack(files[asset.name]);
    assert.equal(sha(html),asset.new);
    if(asset.name.endsWith('population-panel.js'))assert(html.includes(statisticsPath));
    else assert.match(html,/-stats-[a-f0-9]{12}/);
  }
  const {sqlite,clock,env}=await statisticsWebFixture();
  t.after(()=>sqlite.close());
  sqlite.exec('PRAGMA query_only=ON');
  const get=(url,headers={},method='GET')=>app(new Request(statisticsOrigin+url,
    {headers:{'X-Xile-Map-Mode':'national-63',...headers},method}),{...env,clock,authorizedUser:ownerId});
  assert.equal((await get(statisticsPath,{},'POST')).status,405);
  assert.equal((await get(statisticsPath+'&feed=x')).status,400);
  assert.equal(await (await get('/api/world/world63/society?feed=occupation-population-review-inspection&view=control')).text(),'previous-control');
  assert.equal(await (await get('/unrelated')).text(),'prior-dispatch');
  assert.equal((await (await get(statisticsPath)).json()).events.onDuty,1);
  assert.equal((await (await get(statisticsPath+'&section=economy')).json()).economy.income.total,12);
  assert.match(await (await get(statisticsPath,{Accept:'text/html'})).text(),/data-section="economy"/);
});

test('unverified base, active writer, panel drift, duplicate anchors or already edited main abort composition',()=>{
  const original=host();
  assert.throws(()=>composeStatisticsMain(original,'0'.repeat(64)),/SHA/);
  const drifts=[original.replace('if(true||','if(false||'),original+dispatcherAnchor,
    host({...assets,'/city2d-formal-population-panel.js':pack('unexpected panel')}),
    composeStatisticsMain(original,sha(original)).main];
  for(const text of drifts)assert.throws(()=>composeStatisticsMain(text,sha(text)));
});
