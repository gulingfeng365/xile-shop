import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {sandbox,guest} from '../../development/society/preview.mjs';
import {create} from '../../development/society/model.mjs';
import {newBlankPlayer} from '../../development/society/player-shape.mjs';
import {writeState} from '../../development/society/storage.mjs';
const [file,expected,extract]=process.argv.slice(2);assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),expected);
const app=(await import(pathToFileURL(file))).default;
const st=path=>readFileSync(extract+'/'+path,'utf8');
const origin='https://railthrough-proof.invalid';
const names=['city2d-rail-express.js','city2d-rail-express-panel.js','city2d-rail-timetable.js'];
test('actual candidate HTTP download follows corrected single versioned module graph',async t=>{
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const actor=await guest(db,100),now=1700000000000,s=create(now);
 s.people[actor.id]={...newBlankPlayer(),cid:'isolated-cache-proof',generation:1};
 XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(now),...writeState(XILE_DB,s,7)]);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:33000000000})}});
 async function get(path){const res=await app.fetch(new Request(origin+path,{headers:{cookie:'__Host-xile_session='+actor.token,'X-Xile-Map-Mode':'national-63'}}),env);assert.equal(res.status,200,path);const buf=Buffer.from(await res.arrayBuffer());return buf[0]===31&&buf[1]===139?gunzipSync(buf).toString('utf8'):buf.toString('utf8')}
 const html=await get('/open-world');
 const entry=html.match(/src=["']([^"']*\/city2d\.js\?v=[\w.-]+)["']/)?.[1];
 assert.ok(entry&&entry.includes('xl32through507-'),entry);
 const map=await get(entry);assert.equal(map,st('city2d.js'));
 const transport=map.match(/from ['"](\.\/city2d-transit\.js\?v=[\w.-]+)['"]/)?.[1];
 assert.ok(transport&&transport.includes('xl32through507-'));
 const fetchDep=async(relative,ref)=>get(new URL(relative,origin+ref).pathname+new URL(relative,origin+ref).search);
 const actual=await fetchDep(transport,entry);assert.equal(actual,st('city2d-transit.js'));
 assert.ok(!/\?v=[^"'\s]+\?v=/.test(actual));
 const transitPath=new URL(transport,origin+entry).pathname;
 for(const name of names){
  const re=new RegExp("from [\"'](\\./"+name.replace('.','\\.')+"\\?v=[\\w.-]+)[\"']");
  const url=actual.match(re)?.[1];assert.ok(url,name);
  const module=await fetchDep(url,transitPath);assert.equal(module,st(name));
  if(name==='city2d-rail-express.js'){
   const dep=module.match(/from ['"](\.\/city2d-rail-spines\.js\?v=[\w.-]+)['"]/)?.[1];assert.ok(dep);
   assert.equal(await fetchDep(dep,new URL(url,origin+transitPath).pathname),st('city2d-rail-spines.js'));
  }
 }
 console.log('official entry + root map + transit + four through dependencies HTTP 200; candidate bytes checked');
});
