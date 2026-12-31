// Exact packed Worker VM QA; consume gzip/base64 authenticated module protocol
// from publisher's in-memory read-only Cloudflare export; never network or disk writes.
import vm from 'node:vm';import readline from 'node:readline';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
import {schools} from '../site/city2d-schools.js';
const sums={},sources={},loaded={},dynamicLoads={},rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});let name=null,chunks=[];
for await(const line of rl){const q=JSON.parse(line);if(q.quit)break;
 if(q.name){if(name)throw Error('unfinished module');name=q.name;chunks=[]}
 if(q.data)chunks.push(q.data);
 if(q.end){const s=gunzipSync(Buffer.from(chunks.join(''),'base64')).toString('utf8'),h=createHash('sha256').update(s).digest('hex');assert.equal(h,q.end);assert.ok(name&&!sources[name]);sources[name]=s;sums[name]=h;console.log(JSON.stringify({received:name,sha:h}));name=null;chunks=[]}
}
assert.equal(Object.keys(sources).length,16);
const make=n=>loaded[n]??=(new vm.SourceTextModule(sources[n],{identifier:n,importModuleDynamically:dynamic}));
const find=async p=>{const n=p.split('/').at(-1);if(!(n in sources))throw Error('missing module '+n);return make(n)};
async function dynamic(p){const n=p.split('/').at(-1);return dynamicLoads[n]??=(async()=>{const m=await find(p);if(m.status==='unlinked')await m.link(find);if(m.status==='linked')await m.evaluate();return m})()}

const worker=make('worker.js');await worker.link(find);await worker.evaluate();const app=worker.namespace.default;
const env=sandbox(),raw=env.db,db=env.XILE_DB,resident=await guest(raw),clerk=await guest(raw);
const api='/api/world/world63/society',base='https://fixture-formal-services.invalid',epochId='national-initial-world.formal.v2',epochAt=1800000000000,now=epochAt+1000;
const read=f=>readFileSync(new URL('../development/society/'+f,import.meta.url),'utf8');
const state=create(now);state.people[resident.id]={...newBlankPlayer(),cid:'private-resident-fixture',generation:1};state.people[clerk.id]={...newBlankPlayer(),cid:'private-clerk-fixture',generation:1,firm:0,role:1,work:{done:false,offSite:false,last:now,elapsed:100}};state.firms[0].staff=[clerk.id];
state.labour={};state.seeking={};raw.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);db.batch(writeState(db,state,7));
raw.exec(read('world63-pop-formal-durable-candidate.sql')+read('world63-pop-formal-generated-admission-candidate.sql'));
raw.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:resident.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused:false,rate:50,revision:2})}});
const ask=(path,token,body)=>app.fetch(new Request(base+path,{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Origin:base,'Content-Type':'application/json',...(token?{Cookie:'__Host-xile_session='+token}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
const ok=async(path,body)=>{const r=await ask(path,resident.token,body),s=await r.text();assert.equal(r.status,200,s.slice(0,500));return JSON.parse(s)};
const me=await ok(api);assert.ok(me.visualReturnScope);await ok(api+'/presence',{room:'district-0-0:1',x:420,y:250});await ok(api,{type:'works',op:'municipal-submit',city:0,kind:'identity-copy',scope:me.visualReturnScope,request:'packed-services-apply'});const primary=schools.find(x=>x.city===0&&x.stage===0);await ok(api,{type:'school',op:'enroll',person:'self',target:primary.index,request:'packed-services-enroll'});
const before=raw.prepare('SELECT total_changes() n').get().n,path=api+'?feed=occupation-public-services&city=0';
assert.equal((await ask(path,null)).status,401);assert.equal((await ask(path+'&city=1',resident.token)).status,400);assert.equal((await ask(path+'&uid='+clerk.id,resident.token)).status,400);assert.equal((await ask(path,resident.token,{})).status,405);
const r=await ask(path,resident.token),body=await r.text();assert.equal(r.status,200,body);assert.match(r.headers.get('cache-control'),/private, no-store/);assert.ok(!body.includes(resident.id)&&!body.includes(clerk.id)&&!body.includes('private-fixture')&&!body.includes('employerId')&&!body.includes('siteId'));
const summary=JSON.parse(body).publicServices;assert.equal(summary.municipal.actualPendingPlayerCaseRecords,1);assert.equal(summary.education.actualExistingSchoolingRecords.playerSelf,1);assert.equal(summary.population.ageEvidence,null);assert.equal(summary.municipal.actualNpcOnDuty,null);
assert.equal((await ask(api+'?feed=occupation-public-services&city=1',resident.token)).status,200);
const old=await ok(api+'?feed=municipal-duty&city=0');assert.equal(old.municipalDutyCoverage.slots.length,2);const pop=await ok(api+'?feed=occupation-population-index&resident=1');assert.equal(pop.populationIndex.readOnly,true);
const assets=['city2d-public-service-panel.js','city2d-occupation-panel.js','city2d-society.js','city2d.js','open-world.html'];
const hashes={};let actualMapCsp=false;for(const f of assets){const ar=await ask(f==='open-world.html'?'/open-world':'/world63-assets/'+f,resident.token);assert.equal(ar.status,200,f+' asset route');if(f==='open-world.html'){const connected=ar.headers.get('content-security-policy')?.split(';').find(x=>x.trim().startsWith('connect-src '))?.trim().split(/\s+/);assert.ok(connected?.includes(base+api),'actual served map CSP must permit exact signed society feed, query unaffected');actualMapCsp=true;}hashes[f]=createHash('sha256').update(await ar.text()).digest('hex')}
assert.equal(raw.prepare('SELECT total_changes() n').get().n,before);console.log(JSON.stringify({PASS:true,main:sums['worker.js'],runtime:sums['public-services-runtime.mjs'],modules:Object.keys(sources).length,actualSignedGET:true,actualMapCsp,actualExistingCase:1,actualExistingSchoolRecord:1,privateIDsExcluded:true,unknownDuty:true,writes:0,negativeHTTP:[401,400,400,405],nationalPopulationFeedPreserved:true,municipalFeedPreserved:true,assets:hashes}));raw.close();
