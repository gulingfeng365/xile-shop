import assert from 'node:assert/strict';
import vm from 'node:vm';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const root=process.env.XILE_REPO_ROOT??process.cwd(),load=p=>import(pathToFileURL(resolve(root,p)));
const {sandbox,guest}=await load('development/society/preview.mjs'),{create}=await load('development/society/model.mjs'),{newBlankPlayer}=await load('development/society/player-shape.mjs'),{writeState}=await load('development/society/storage.mjs');
const raw=await new Promise((ok,fail)=>{let s='';process.stdin.setEncoding('utf8');process.stdin.on('data',c=>{s+=c;const i=s.indexOf('\n');if(i>=0){process.stdin.pause();ok(s.slice(0,i));}});process.stdin.on('error',fail);process.stdin.resume();});
const payload=JSON.parse(raw),sha=s=>createHash('sha256').update(s).digest('hex'),files=new Map();
const un=x=>gunzipSync(Buffer.from(x.base64,'base64')).toString('utf8');
let base=un(payload.main);assert.equal(sha(base),payload.delta.source);let cand=base;let end=base.length;
for(const e of payload.delta.delta){assert.ok(e.offset+e.length<=end);assert.equal(sha(cand.slice(e.offset,e.offset+e.length)),e.oldSha256);cand=cand.slice(0,e.offset)+e.next+cand.slice(e.offset+e.length);end=e.offset}
assert.equal(sha(cand),payload.delta.target);files.set('worker.js',cand);
for(const x of payload.aux){const source=un(x);assert.equal(sha(source),x.hash);files.set(x.name,source)}
assert.equal(sha(payload.runtime),'c8d9e57c0488ec5138598fe3a19ddc66bce724e699911614d0295385b4073a36');files.set('formal-household-economy.mjs',payload.runtime);
const modules=new Map();
function lookup(name){if(!files.has(name))throw Error('Unexpected packed import '+name);if(!modules.has(name))modules.set(name,new vm.SourceTextModule(files.get(name),{identifier:'file:///'+name,importModuleDynamically:async(spec,ref)=>{const m=linker(spec,ref);if(m.status==='unlinked')await m.link(linker);if(m.status==='linked')await m.evaluate();return m}}));return modules.get(name)}
function linker(spec,ref){return lookup(new URL(spec,ref.identifier).pathname.slice(1))}
const module=lookup('worker.js');await module.link(linker);await module.evaluate();const app=module.namespace.default;
const env=sandbox();const {db,XILE_DB}=env;try{
assert.equal(db.prepare('PRAGMA database_list').get().file,'');
const actor=await guest(db,100),other=await guest(db,700),now=1700000000000;
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,rate:1.5,paused:false})}});
db.exec(`CREATE TABLE IF NOT EXISTS player_homes(user_id TEXT PRIMARY KEY,family_json TEXT);CREATE TABLE IF NOT EXISTS xile_marriage_member_v1(user_id TEXT PRIMARY KEY,certificate_id TEXT);CREATE TABLE IF NOT EXISTS xile_marriage_certificate_v1(id TEXT PRIMARY KEY);CREATE TABLE IF NOT EXISTS xile_marriage_app_v1(id TEXT PRIMARY KEY,proposer TEXT,recipient TEXT,state TEXT);`);
const s=create(now);s.people[actor.id]={...newBlankPlayer(),cid:'native-house-a',generation:2,lease:{unit:1,until:s.tick+42},energy:95,bag:{6:1}};
s.people[other.id]={...newBlankPlayer(),cid:'native-house-b',generation:2,lease:{unit:2,until:s.tick+42}};
XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(now),...writeState(XILE_DB,s,7)]);
const before=db.prepare('SELECT total_changes() n').get().n,api='/api/world/world63/household-economy',origin='https://formal-household.invalid';
const get=(path=api,session=actor,method='GET',extra={})=>app.fetch(new Request(origin+path,{method,headers:{'X-Xile-Map-Mode':'national-63',...(session?{cookie:'__Host-xile_session='+session.token}:{}),...extra}}),env);
const response=await get();const own=await response.json();assert.equal(response.status,200,JSON.stringify(own).slice(0,200));assert.equal(own.formal,true);assert.equal(own.own.deposit,100);assert.equal(own.residence.unit,1);assert.equal(own.membership.coResidentCount,null);
const cross=await get(api,other),peer=await cross.json();assert.equal(cross.status,200);assert.equal(peer.own.deposit,700);assert.equal(peer.residence.unit,2);assert.equal(peer.permissions.sharedHousing,false);
assert.equal((await get(api,null)).status,404);assert.equal((await get(api+'?actor=peer')).status,404);assert.equal((await get(api,actor,'POST')).status,405);assert.equal((await get(api,actor,'GET',{origin:'https://bad.invalid'})).status,404);
const page=await get(api+'/page');assert.equal(page.status,200);assert.match(await page.text(),/正式家庭经济/);
const js=await get(api+'/panel.js');assert.equal(js.status,200);const script=await js.text();assert.doesNotThrow(()=>new Function(script)); 
const ui=await get('/world63-assets/city2d-society.js');assert.equal(ui.status,200);assert.match(await ui.text(),/本人家庭经济（正式）/);
assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
console.log(JSON.stringify({actualPackedHTTP:true,base:payload.delta.source,candidate:payload.delta.target,modules:files.size,ownActor:true,otherOwnActor:true,anonymousDenied:true,foreignDenied:true,queryDenied:true,writesDenied:true,page:true,panel:true,asset:true,mutations:0}));
}finally{db.close()}
