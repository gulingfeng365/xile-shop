// Exact packed Worker VM QA; consume gzip/base64 authenticated module protocol
// from publisher's in-memory read-only Cloudflare export; never network or disk writes.
import vm from 'node:vm';import readline from 'node:readline';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
const sums={},sources={},loaded={},dynamicLoads={},rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});let name=null,chunks=[];
for await(const line of rl){const q=JSON.parse(line);if(q.quit)break;
 if(q.name){if(name)throw Error('unfinished module');name=q.name;chunks=[]}
 if(q.data)chunks.push(q.data);
 if(q.end){const s=gunzipSync(Buffer.from(chunks.join(''),'base64')).toString('utf8'),h=createHash('sha256').update(s).digest('hex');assert.equal(h,q.end);assert.ok(name&&!sources[name]);sources[name]=s;sums[name]=h;console.log(JSON.stringify({received:name,sha:h}));name=null;chunks=[]}
}
assert.equal(Object.keys(sources).length,11);
const make=n=>loaded[n]??=(new vm.SourceTextModule(sources[n],{identifier:n,importModuleDynamically:dynamic}));
const find=async p=>{const n=p.split('/').at(-1);if(!(n in sources))throw Error('missing module '+n);return make(n)};
async function dynamic(p){const n=p.split('/').at(-1);return dynamicLoads[n]??=(async()=>{const m=await find(p);if(m.status==='unlinked')await m.link(find);if(m.status==='linked')await m.evaluate();return m})()}
if(process.env.MUNICIPAL_DEBUG==='1'){const anchor=' }catch{return null}\n}\n\n return {municipalAction,';assert.equal(sources['worker.js'].split(anchor).length,2);sources['worker.js']=sources['worker.js'].replace(anchor,' }catch(e){console.error(e);return null}\n}\n\n return {municipalAction,');console.log('diagnostic instrumentation: not exact candidate acceptance');}
const worker=make('worker.js');await worker.link(find);await worker.evaluate();const app=worker.namespace.default;
const env=sandbox(),db=env.db,resident=await guest(db),clerk=await guest(db),other=await guest(db);
const api='/api/world/world63/society',base='https://fixture-municipal.invalid',now=1700000000000;
const read=path=>readFileSync(new URL('../development/society/'+path,import.meta.url),'utf8');
db.exec(read('world63-pop-formal-durable-candidate.sql')+read('world63-pop-formal-generated-admission-candidate.sql'));
const state=create(now);for(const [u,cid] of [[resident,'fixture-resident'],[clerk,'fixture-clerk'],[other,'fixture-outsider']])state.people[u.id]={...newBlankPlayer(),cid,generation:1};
state.people[resident.id].homeRevision=1;state.people[resident.id].homeTitle={city:0,unit:0,serial:1,paid:120};
Object.assign(state.people[clerk.id],{firm:0,role:1,work:{done:false,offSite:false,last:now,elapsed:100}});state.firms[0].staff=[clerk.id];state.labour={};state.seeking={};
db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,now);env.XILE_DB.batch(writeState(env.XILE_DB,state,7));
db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run('national-initial-world.formal.v2',now,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:resident.id,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused:false,rate:50,revision:2})}});
const ask=(path,token,body)=>app.fetch(new Request(base+path,{method:body?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Origin:base,'Content-Type':'application/json',...(token?{Cookie:'__Host-xile_session='+token}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);
const json=async(path,token,body)=>{const r=await ask(path,token,body),text=await r.text();assert.equal(r.status,200,text.slice(0,500));return JSON.parse(text)};
const bankBefore=db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),snap=()=>({world:db.prepare('SELECT version FROM society_world').get().version,events:db.prepare('SELECT count(*) n FROM society_pop_events').get().n,receipts:db.prepare('SELECT count(*) n FROM society_receipts').get().n});
try{
 const before=snap(),me=await json(api,resident.token);assert.equal(me.municipal.available,true);assert.equal(me.municipal.ownCases.length,0);assert.ok(me.visualReturnScope);
 const coverage=await json(api+'?feed=municipal-duty&city=0',resident.token);assert.equal(coverage.municipalDutyCoverage.slots.length,2);assert.equal(coverage.municipalDutyCoverage.verifiedAtWorkstation,0);assert.equal(coverage.municipalDutyCoverage.actualNpcOnDuty,null);assert.equal(coverage.municipalDutyCoverage.national.persistedMaterialized,0);assert.equal(coverage.municipalDutyCoverage.national.rangeAdmitted,null);
 assert.equal((await ask(api+'?feed=municipal-duty&city=0',null)).status,401);assert.equal((await ask(api+'?feed=municipal-duty&city=0&city=1',resident.token)).status,400);assert.equal((await ask(api+'?feed=municipal-duty&city=0',resident.token,{})).status,405);assert.deepEqual(snap(),before);
 const population=await json(api+'?feed=occupation-population-index&resident=1',resident.token);assert.ok(population.populationIndex?.readOnly);
 await json(api+'/presence',resident.token,{room:'district-0-0:1',x:420,y:250});const submitted=await json(api,resident.token,{type:'works',op:'municipal-submit',city:0,kind:'residence-register',scope:me.visualReturnScope,request:'municipal-exact-submit'});assert.equal(submitted.municipal.ownCases[0].status,'submitted');
 const employee=await json(api,clerk.token);assert.equal(employee.municipal.mayReview,0);assert.equal(employee.municipal.queue.length,1);
 await json(api+'/presence',clerk.token,{room:'district-0-0:1',x:107,y:244});const c=employee.municipal.queue[0];
 await json(api,clerk.token,{type:'works',op:'municipal-review',city:0,caseId:c.id,revision:c.revision,scope:employee.visualReturnScope,request:'municipal-exact-review'});
 const result=await json(api,resident.token);assert.equal(result.municipal.ownCases[0].status,'accepted-for-review');assert.ok(!('municipalCases' in result.me));
 const outsider=await json(api,other.token);assert.equal(outsider.municipal.ownCases.length,0);assert.equal(outsider.municipal.queue.length,0);
 assert.deepEqual(db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),bankBefore);assert.equal(snap().events,0);
 const asset=await ask('/world63-assets/city2d-municipal-panel.js?v=municipal649v2',resident.token);assert.equal(asset.status,200);assert.match(await asset.text(),/真实市政岗位与正式人口/);
 console.log(JSON.stringify({PASS:true,main:sums['worker.js'],modules:Object.keys(sources).length,actualSignedGET:true,actualSignedPOST:true,registeredReceipt:'accepted-for-review',unverifiedNpcDuty:null,allBalancesUnchanged:true,formalNpcEvents:0,privacy:true,asset:200,nationalPopulationFeedPreserved:true}));
}finally{db.close()}
