import assert from 'node:assert/strict';import {test} from 'node:test';import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
import {buildShiftRuntime,initializeShiftTestStore} from './xl32-g07-shift-runtime.mjs';
import {commandApproval} from './xl32-g07-command-store.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
test('exact active original A2 admission, protected standalone page/API/JS and local 11-role seed',async t=>{
const {Miniflare}=await import(process.env.MINIFLARE_PACKAGE??'miniflare');
const d=process.env.SAFETY_EXACT_DIR, dir=mkdtempSync(join(tmpdir(),'safety585-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
const operator=await buildShiftRuntime({command:true,operator:true});const file=join(dir,'seed.mjs');writeFileSync(file,operator.code);const seed=await import(pathToFileURL(file));
const scope=seed.shiftScope, prefix='WORLD63_POP_SAFETY_COMMAND_',uid='local-safety-operator';
const bindings={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',[prefix+'ID']:scope.pilotId,[prefix+'EPOCH']:scope.epoch,[prefix+'ACTIVE']:scope.mode,[prefix+'SCENE']:scope.sceneVersion,[prefix+'RULE']:'single-entrance-mutual-aid-v1',[prefix+'VERSION']:'isolated-command-v1',[prefix+'UID']:uid};
const modules=Object.entries({'pop-catalog-staffing-runtime.mjs':'1a1675838d34b998dec827d0a0d6ba6be958d26f10a8998fd1cdb30e74196bcc','pop-lifecycle-pilot-runtime.mjs':'c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035','pop-named-market-runtime.mjs':'385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8','pop-service-pilot-runtime.mjs':'b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5','pop-pilot-runtime.mjs':'0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803','pop-retail-pilot-runtime.mjs':'bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c'}).map(([path,h])=>{const contents=readFileSync(join(d,path),'utf8');assert.equal(sha(contents),h);return {type:'ESModule',path,contents};});
for(const [path,file,hash] of [['main.mjs','safety-candidate.mjs','f451e4a697c05108e5c84a252eb9b93db79331d03972e09edf8d24f9e3760c76'],['pop-safety-command-host.mjs','pop-safety-command-host.mjs','a5ed2c2820efc35bab4b71e4ff2e44605e97f22e3ee481316b255761f499b3de'],['pop-safety-command-runtime.mjs','safety587-build/pop-safety-command-runtime.mjs','19befa7e75df3f3e4ec982a4f43a798b6e1341800d4f9d1622ae88760abc7860']]){const contents=readFileSync(join(d,file),'utf8');assert.equal(sha(contents),hash);modules.unshift({type:'ESModule',path,contents});}modules.sort((a,b)=>a.path==='main.mjs'?-1:b.path==='main.mjs'?1:0);
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules,bindings,serviceBindings:{WORLD_CLOCK:()=>{throw Error('not used')}},d1Databases:{XILE_DB:'local-formal',POP_SAFETY_COMMAND_DB:'local-safety'}});t.after(()=>mf.dispose());
const formal=await mf.getD1Database('XILE_DB'),db=await mf.getD1Database('POP_SAFETY_COMMAND_DB');
await formal.batch([formal.prepare('CREATE TABLE users(id TEXT PRIMARY KEY)'),formal.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)')]);
for(const [u,k] of [[uid,'local-only-good'],['local-other','local-only-other']]){await formal.prepare('INSERT INTO users VALUES(?)').bind(u).run();await formal.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(sha(k),u,'2100-01-01').run();}
await initializeShiftTestStore(db,{command:true});const boot=await seed.bootCommand(db,commandApproval({joint:true}));assert.equal(boot.ok,true);assert.equal(boot.formal,false);
const origin='https://offline.invalid',p='/api/world/world63/pop-safety-command',get=(s,k)=>mf.dispatchFetch(origin+p+s,{headers:{'X-Xile-Map-Mode':'national-63',...(k?{Cookie:'__Host-xile_session='+k}:{})}});
for(const s of ['','/ui','/panel.js'])for(const k of [null,'local-only-other'])assert.equal((await get(s,k)).status,404);
const page=await get('/ui','local-only-good');assert.equal(page.status,200);assert.match(await page.text(),/独立综合勤务/);assert.match(page.headers.get('cache-control'),/no-store/);
const js=await get('/panel.js','local-only-good');assert.equal(js.status,200);assert.match(await js.text(),/mountShiftPanel/);
const r=await get('','local-only-good');assert.equal(r.status,200);const v=await r.json();assert.equal(v.pilot.ok,true);assert.equal(v.pilot.formal,false);
assert.equal((await formal.prepare('SELECT count(*) n FROM sessions').first()).n,2);
t.diagnostic('actual A2 full main, authorized API/ui/panel 200, 6 unauthorized 404, isolated 11-role local seed only');
});
