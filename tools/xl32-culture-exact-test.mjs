// Exact Worker static module and native in-memory SQLite/API acceptance, no external requests.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
const [file,sha]=process.argv.slice(2),hash=x=>createHash('sha256').update(x).digest('hex');
assert.equal(hash(readFileSync(file)),sha);
const {default:app}=await import(pathToFileURL(file)),env=sandbox();
const now=1700000000000,origin='https://culture-proof.invalid',url=origin+'/api/world/world63/society';
const actor=await guest(env.db,100),s=create(now);
s.people[actor.id]={...newBlankPlayer(),cid:'isolated-culture',generation:1};
const clock={worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:0};
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
env.XILE_DB.batch([env.XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(now),...writeState(env.XILE_DB,s,7)]);
const dir=mkdtempSync(join(tmpdir(),'culture532-'));
try{
 const response=await app.fetch(new Request(origin+'/world63-assets/city2d-leisure.js'),env);
 assert.equal(response.status,200);const module=await response.text();assert.equal(hash(module),hash(readFileSync(new URL('../site/city2d-leisure.js',import.meta.url))));
 const asset=join(dir,'leisure.mjs');writeFileSync(asset,module);
 const {cultureAt,hobbies}=await import(pathToFileURL(asset));
 const city=await app.fetch(new Request(origin+'/world63-assets/city2d.js'),env);assert.equal(city.status,200);const js=await city.text();
 for(const text of ['function placeSession(stop,match)','addVenueActivity(ui,activity,lot.name)','addVenueActivity(ui,\'showcase\',\'晴日商场\')','打开游戏接警台','营业执照与柜台','读取公寓装修'])assert.ok(js.includes(text),text);
 assert.equal(cultureAt({plotId:'road-964293660',name:'杏花图书馆',use:'civic',sector:5},1),'reading');
 // Reuse original source map+UI tests with only the imported leisure module replaced by the actual HTTP response.
 const test=readFileSync(new URL('./city2d-team5-leisure.test.mjs',import.meta.url),'utf8')
  .replace("'../site/city2d-leisure.js'",JSON.stringify(pathToFileURL(asset).href))
  .replace(/'\.\.\/(site|development)\/([^']+)'/g,(_,sub,p)=>JSON.stringify(new URL('../'+sub+'/'+p,import.meta.url).href));
 const testFile=join(dir,'actual-worker-leisure.test.mjs');writeFileSync(testFile,test);
 assert.equal(spawnSync(process.execPath,['--test',testFile],{stdio:'inherit'}).status,0);
 async function request(body,suffix=''){
  const r=await app.fetch(new Request(url+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+actor.token},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env);
  return {status:r.status,data:await r.json()}
 }
 const before=await request();assert.equal(before.status,200);
 const cmd={type:'leisure',op:'solo',index:4,theme:hobbies[4].projects[0],request:crypto.randomUUID()};
 const miss=await request(cmd);assert.equal(miss.status,409);assert.equal((await readState(env.XILE_DB)).version,7);
 const room='road-964293660:1',pos=await request({room,x:420,y:250},'/presence');assert.equal(pos.status,200);
 const first=await request(cmd);assert.equal(first.status,200,JSON.stringify(first.data));assert.equal(first.data.me.leisure.active.room,room);assert.equal(first.data.me.leisure.skills[4].days,1);
 const replay=await request(cmd);assert.equal(replay.status,200);assert.equal(replay.data.me.leisure.skills[4].days,1);assert.equal(replay.data.account.deposit,before.data.account.deposit);
 const count=env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE request_id=?').get(cmd.request).n;assert.equal(count,1);
 assert.equal((await readState(env.XILE_DB)).state.people[actor.id].leisure.album.length,1);
 console.log(JSON.stringify({moduleHash:hash(module),missingPresence:miss.status,presence:pos.status,practice:first.status,replay:replay.status,receipts:count,depositBefore:before.data.account.deposit,depositAfter:replay.data.account.deposit}));
}finally{env.db.close();rmSync(dir,{recursive:true,force:true})}
