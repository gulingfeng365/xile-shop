// Dedicated Workerd/D1 page acceptance; never mount production or run the old
// 174 university actions again. The original owner/bootstrap/API remain exact.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {resolve} from 'node:path';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';
const esbuild=await import(process.env.XILE_SCHOOL_ESBUILD_MODULE??'esbuild');
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
if(process.env.CITY_NATIONAL!=='1'||esbuild.version!=='0.28.2')throw Error('CITY_NATIONAL=1, esbuild 0.28.2 required');
const root=fileURLToPath(new URL('../',import.meta.url)), read=p=>readFileSync(root+p,'utf8');
const panel=read('development/society/world63-academic-service-panel.mjs');
assert.equal(createHash('sha256').update(panel).digest('hex'),'de67d23bd19707c50e02feca839597b8fa65b06305b13231ccd4f2370fd91f45');
const code=`import original from './tools/world63-g08-university-native-fixture.mjs';
import {protectedAcademicAcceptance,academicAcceptancePaths} from './development/society/world63-academic-acceptance-page.mjs';
const source=${JSON.stringify(panel)};
const auth=req=>req.headers.get('x-fixture-session');
const page=protectedAcademicAcceptance({enabled:true,authorize:auth,panelSource:source});
const off=protectedAcademicAcceptance({authorize:auth,panelSource:source});
const corrupt=protectedAcademicAcceptance({enabled:true,authorize:auth,panelSource:source+'\\n//corrupt'});
export default {fetch(req,env){
const url=new URL(req.url),path=url.pathname;
if(env.FIXTURE_ONLY!=='disposable-university-native-v1')return new Response(null,{status:404});
if(academicAcceptancePaths.includes(path)){
 const scenario=req.headers.get('x-fixture-scenario');
 return scenario==='off'?off(req,env):scenario==='corrupt'?corrupt(req,env):
 scenario==='wrong-scope'?page(req,{...env,WORLD63_POP_ACADEMIC_TEAM_ID:'invalid'}):
 scenario==='mixed-db'?page(req,{...env,XILE_DB:env.POP_ACADEMIC_TEAM_DB}):
 page(req,env)
}
return original.fetch(req,env)
}};`;
const b=await esbuild.build({absWorkingDir:root,stdin:{contents:code,resolveDir:root,sourcefile:'academic-acceptance-fixture.mjs'},bundle:true,write:false,plugins:[{name:'cache-suffix',setup(b){b.onResolve({filter:/^\..*\?v=/},a=>({path:resolve(a.resolveDir,a.path.split('?')[0])}))}}],platform:'browser',format:'esm',target:'es2022',define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
const id=crypto.randomUUID(),formalId=crypto.randomUUID(),esm=contents=>({type:'esm',contents}),text=value=>({type:'text',value}),d1=id=>({type:'d1',id,dev:{remote:false}});
const scope={pilotId:'trial-academic-city2',epoch:'synthetic.pop.academic.city2.v1',mode:'isolated-nonplayer-v1'};
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{name:'university',compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':esm(b.outputFiles[0].text)}},env:{FIXTURE_ONLY:text('disposable-university-native-v1'),SOCIETY:text('enabled'),WORLD63_OWNER_ROLLOUT:text('owner-approved-v1'),POP_ACADEMIC_TEAM_DB:d1(id),XILE_DB:d1(formalId),WORLD63_POP_ACADEMIC_TEAM_ID:text(scope.pilotId),WORLD63_POP_ACADEMIC_TEAM_EPOCH:text(scope.epoch),WORLD63_POP_ACADEMIC_TEAM_ACTIVE:text(scope.mode),WORLD63_POP_ACADEMIC_TEAM_UID:text('synthetic-owner'),WORLD_CLOCK:{type:'worker',worker:'fixture-clock',dev:{remote:false}}}}},{config:{name:'fixture-clock',compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':esm('export default {fetch(){return Response.json({synthetic:true})}}')}}}}]});
const files=['occupation-pilot-identity-d1','occupation-economy-pilot','occupation-duty-d1','occupation-pilot-scene','occupation-pilot-academic','occupation-work-pilot','occupation-work-academic-pilot','academic-service-schema'];
const schema=()=>{const p=new DatabaseSync(':memory:'),out=[];try{for(let s of ['CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL);',...files.map(f=>read('development/society/world63-'+f+'.sql'))])while((s=s.trim())){let q=p.prepare(s);out.push(q.sourceSQL);q.run();s=s.slice(q.sourceSQL.length)}return out}finally{p.close()}};
try{
 const origin=String(await mf.ready).replace(/\/$/,''),db=await mf.getD1Database('POP_ACADEMIC_TEAM_DB'),formal=await mf.getD1Database('XILE_DB');
 const api='/api/world/world63/pop-academic-team',page=api+'/page',script=api+'/panel.js';
 const headers={'X-Xile-Map-Mode':'national-63','x-fixture-session':'synthetic-owner','Sec-Fetch-Site':'same-origin'};
 const get=(path,ext={},method='GET')=>fetch(origin+path,{headers:{...headers,...ext},method});
 await formal.batch([formal.prepare('CREATE TABLE sentinel(x INTEGER)'),formal.prepare('INSERT INTO sentinel VALUES(9001)')]);
 assert.equal((await get(page)).status,404);
 assert.equal((await get(script)).status,404);
 const ddl=schema();await db.batch([...ddl.map(q=>db.prepare(q)),db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(scope.pilotId,scope.epoch,scope.mode)]);
 const init=await(await fetch(origin+'/fixture/bootstrap',{method:'POST',headers:{...headers,origin,'content-type':'application/json'},body:'{}'})).json();assert(init.ok,JSON.stringify(init));
 const snapshot=async()=>{const tables=(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name GLOB 'pop_pilot_*' ORDER BY name").all()).results;return Promise.all(tables.map(async({name})=>[name,(await db.prepare('SELECT * FROM '+name).all()).results.map(x=>JSON.stringify(x)).sort()]))};
 const before=await snapshot();
 for(const path of [page,script]){
  for(const ext of [{'x-fixture-session':'other'},{'x-fixture-scenario':'off'},{'x-fixture-scenario':'corrupt'},{'x-fixture-scenario':'wrong-scope'},{'x-fixture-scenario':'mixed-db'},{'Sec-Fetch-Site':'cross-site'},{'Sec-Fetch-Site':'same-site'}])assert.equal((await get(path,ext)).status,404,JSON.stringify({path,ext}));
  assert.equal((await get(path+'?uid=synthetic-owner')).status,404);assert.equal((await get(path,{},'POST')).status,404);
 }
 const html=await get(page,{'Sec-Fetch-Site':'none'});assert.equal(html.status,200);assert.match(html.headers.get('content-type'),/text\/html/);assert.match(html.headers.get('cache-control'),/no-store/);assert.match(html.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 const body=await html.text();assert.match(body,/独立试点/);assert.match(body,/不计入正式游戏/);assert(body.includes(script));assert(!body.includes('synthetic-owner'));
 const js=await get(script);assert.equal(js.status,200);assert.match(js.headers.get('content-type'),/text\/javascript/);assert((await js.text()).startsWith(panel));assert.equal((await get(script,{'Sec-Fetch-Site':'none'})).status,404);
 const v=await(await get(api)).json();assert.equal(v.pilot.formal,false);assert.equal(v.pilot.synthetic,true);assert.equal(v.pilot.clock,'private-discrete-test-clock');
 assert.deepEqual(await snapshot(),before);assert.equal((await formal.prepare('SELECT x FROM sentinel').first()).x,9001);
 console.log(JSON.stringify({actualWorkerd:true,privatePage:true,privateScript:true,deniedBoundaries:21,pilotTablesUnchanged:before.length,formalUnchanged:true,actions:0}));
}finally{await mf.dispose()}
