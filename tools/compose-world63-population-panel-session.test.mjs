import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {composePopulationSession} from './compose-world63-population-panel-session.mjs';

const sha=s=>createHash('sha256').update(s).digest('hex');
const pack=s=>gzipSync(s).toString('base64'),unpack=s=>gunzipSync(Buffer.from(s,'base64')).toString('utf8');
const read=s=>readFileSync(new URL('../'+s,import.meta.url),'utf8');
const leaf='/city2d-formal-population-panel.js',panel=read('site'+leaf);
const imports=['/open-world.html','/city2d.js','/city2d-society.js','/city2d-occupation-panel.js'];
const prior=JSON.parse(read('development/society/evidence/world63-full25m-panel-r557-delta.json'));
// Reconstitute the #1032 parent from the tracked #755 delta. Shallow-clone
// tests need no git history, private Worker, deployment, network or login.
const bureau=panel.match(/^ const bureau=add\(doc,detail,'a'.*\n(?: bureau\..*\n){2}/m)[0];
const restored=unpack(prior.newPacked).replace(/^ const title=add\(doc,detail,'summary','全国人口与编号查询'\).*\n/m,line=>line+bureau);
assert.equal(sha(restored),'e2efe140b8d4b12f7f272c880bcfd298c03f830fb8f4c802208b0af47de43510');
function input(name){
 const dir=process.env.POPULATION_SESSION_PUBLIC_ASSETS;
 if(dir&&name.endsWith('.js'))return readFileSync(join(dir,name.slice(1)),'utf8');
 return name===leaf?restored:read('site'+name);
}
const extra='/unchanged.js',files=Object.fromEntries([...imports,leaf].map(name=>[name,pack(input(name))]));
files[extra]=pack('export const retained=true;');
const host=f=>'const files = '+JSON.stringify(f,null,1)+';\nexport default app(files);';
const run=(s,body=panel,expected=sha(s))=>composePopulationSession(s,{parentSHA:expected,panel:body});

test('only advance four import keys and the reviewed population panel, restoring the exact parent',async t=>{
 const parent=host(files),result=await run(parent);
 const {main,report,rollback}=result;
 assert.equal(rollback(main),parent);
 assert.throws(()=>rollback(main+' '),/newer/);
 assert.equal(report.rollbackSHA,sha(parent));
 assert.equal(report.candidateSHA,sha(main));
 const next=JSON.parse(main.slice(main.indexOf('{'),main.lastIndexOf('}')+1));
 assert.deepEqual(Object.keys(next),Object.keys(files));
 assert.equal(next[extra],files[extra]);
 assert.equal(unpack(next[leaf]),panel);
 assert.ok(unpack(next[leaf]).includes(bureau));
 assert.deepEqual(report.assets.map(a=>a.path),[...imports,leaf].reverse());
 for(const [i,name] of imports.entries()){
  const suffix='-popview-'+sha(unpack(next[imports[i+1]??leaf])).slice(0,12);
  const body=unpack(next[name]);
  assert.equal(body.split(suffix).length,2);
  assert.equal(body.replace(suffix,''),unpack(files[name]));
 }
 await assert.rejects(run(main),/reviewed #1032/);
 t.diagnostic(JSON.stringify(report));
});
test('reject stale parent, changed panel, missing, duplicated or damaged slots',async()=>{
 const src=host(files);
 await assert.rejects(run(src,panel,sha(src+' ')),/parent/);
 await assert.rejects(run(src,panel+' '),/unreviewed/);
 await assert.rejects(run(host({...files,[leaf]:pack(restored+' ')})),/reviewed #1032/);
 for(const name of [...imports,leaf]){
  await assert.rejects(run(src.replace(JSON.stringify(name),'"missing"')),/slot/);
  await assert.rejects(run(src+'\n'+JSON.stringify(name)+':"AQ=="'),/duplicate/);
  await assert.rejects(run(host({...files,[name]:'AA=='})));
 }
});
test('refuse a changed import boundary, an ambiguous dependency, or a non-player shell',async()=>{
 for(const name of imports){
  const text=unpack(files[name]);
  await assert.rejects(run(host({...files,[name]:pack(text+'\n'+text)})),/import chain/);
  await assert.rejects(run(host({...files,[name]:pack(text.replaceAll('?v=','?other='))})),/import chain/);
 }
 const html=imports[0];
 await assert.rejects(run(host({...files,[html]:pack(unpack(files[html]).replaceAll('data-world63-owner-play','data-static-map'))})),/player shell/);
});

test('routing uses of the player page are not entries in the asset table',async()=>{
 const route='const player=enabled?"/open-world.html":"/", client="/city2d.js";\n';
 const guard='\nif(url==="/open-world.html") serve(player);';
 const parent=route+host(files)+guard+'\n';
 const {main,rollback,report}=await run(parent);
 assert.ok(main.startsWith(route)&&main.endsWith(guard+'\n'));
 assert.equal(rollback(main),parent);
 assert.equal(report.assets.length,5);
 for(const bad of ['null','"not a gzip stream"','123']){
  await assert.rejects(run(parent+'\nconst duplicate={"/open-world.html" : '+bad+'};'),/duplicate/);
 }
 await assert.rejects(run(route+host({...files,'/open-world.html':undefined})),/missing/);
});
