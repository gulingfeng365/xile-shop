// Exact packed Worker, actual signed native HTTP path, disposable DB only.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const [file,hash]=process.argv.slice(2);
const sha=s=>createHash('sha256').update(s).digest('hex');assert.equal(sha(readFileSync(file)),hash);
const root=process.env.XILE_REPO_ROOT??new URL('../..',import.meta.url).pathname;
const load=p=>import(pathToFileURL(resolve(root,p)));
const {sandbox,guest}=await load('development/society/preview.mjs');
const {create}=await load('development/society/model.mjs');
const {newBlankPlayer}=await load('development/society/player-shape.mjs');
const {writeState}=await load('development/society/storage.mjs');
const app=(await import(pathToFileURL(resolve(file)))).default;
const env=sandbox();const {db,XILE_DB}=env;try{
 assert.equal(db.prepare('PRAGMA database_list').get().file,'');
 const actor=await guest(db,100),other=await guest(db,700),now=1700000000000;
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,rate:1.5,paused:false})}});
 db.exec(`CREATE TABLE IF NOT EXISTS player_homes(user_id TEXT PRIMARY KEY,family_json TEXT);
 CREATE TABLE IF NOT EXISTS xile_marriage_member_v1(user_id TEXT PRIMARY KEY,certificate_id TEXT);
 CREATE TABLE IF NOT EXISTS xile_marriage_certificate_v1(id TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS xile_marriage_app_v1(id TEXT PRIMARY KEY,proposer TEXT,recipient TEXT,state TEXT);`);
 const s=create(now);s.people[actor.id]={...newBlankPlayer(),cid:'native-house-a',generation:2,lease:{unit:1,until:s.tick+42},energy:95,bag:{6:1}};
 s.people[other.id]={...newBlankPlayer(),cid:'native-house-b',generation:2,lease:{unit:2,until:s.tick+42}};
 XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(now),...writeState(XILE_DB,s,7)]);
 const before=db.prepare('SELECT total_changes() n').get().n;
 const api='/api/world/world63/household-economy',base='https://formal-household.invalid';
 const get=(path=api,session=actor,method='GET',extra={})=>app.fetch(new Request(base+path,{method,headers:{'X-Xile-Map-Mode':'national-63',...(session?{cookie:'__Host-xile_session='+session.token}:{}),...extra}}),env);
 const response=await get();const own=await response.json();assert.equal(response.status,200);assert.equal(own.formal,true);assert.equal(own.own.deposit,100);assert.equal(own.residence.unit,1);assert.equal(own.membership.coResidentCount,null);
 const cross=await get(api,other),peer=await cross.json();assert.equal(cross.status,200);assert.equal(peer.own.deposit,700);assert.equal(peer.residence.unit,2);assert.equal(peer.permissions.sharedHousing,false);
 assert.equal((await get(api,null)).status,404);assert.equal((await get(api+'?actor=peer')).status,404);assert.equal((await get(api,actor,'POST')).status,405);assert.equal((await get(api,actor,'GET',{origin:'https://bad.invalid'})).status,404);
 const page=await get(api+'/page');assert.equal(page.status,200);assert.match(await page.text(),/正式家庭经济/);
 const js=await get(api+'/panel.js');assert.equal(js.status,200);const script=await js.text();assert.doesNotThrow(()=>new Function(script));
 const ui=await get('/world63-assets/city2d-society.js');assert.equal(ui.status,200);assert.match(await ui.text(),/本人家庭经济（正式）/);
 assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
 console.log(JSON.stringify({actualPackedHTTP:true,ownActor:true,otherOwnActor:true,anonymousDenied:true,foreignDenied:true,queryDenied:true,writesDenied:true,page:true,panel:true,asset:true,mutations:0}));
}finally{db.close()}
