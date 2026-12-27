// Native Workerd/D1 variant of #520's manufacturing flow through the shared
// role-bound route. Uses no independently forged presence, receipts or duty.
import test from 'node:test';import assert from 'node:assert/strict';import {Miniflare} from 'miniflare';
import {readFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';
import {bundle} from './world63-pop-multi-service-build.mjs';import {services,flagKey,uidKey,multiServiceMode} from '../development/society/world63-pop-multi-service-registry.mjs';
import {initializeManufacturing} from '../development/society/world63-pop-manufacturing-bootstrap.mjs';import {scope,seedAuthority} from '../development/society/world63-pop-manufacturing-pilot.mjs';
function ddl(sql){const p=spawnSync('python3',['-c',"import sys,sqlite3,json\ns=sys.stdin.read();a=[];start=0\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[start:i+1]):a.append(s[start:i+1].strip());start=i+1\nprint(json.dumps(a))"],{input:sql,encoding:'utf8'});assert.equal(p.status,0);return JSON.parse(p.stdout);}
test('manufacturing native gateway independently authenticates mill worker and inspector, actual commutes then order fulfillment',async t=>{
 const m=services.manufacturing,b=await bundle(['manufacturing']);const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:b+'\nexport default {fetch:(r,e)=>fetchMultiService(r,e,()=>r.headers.get("X-Fixture"))}',d1Databases:{XILE_DB:'local-formal',POP_MFG_PILOT_DB:'local-private-mfg'},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',[flagKey(m)]:multiServiceMode,[uidKey(m,'operator')]:'op-qa',[uidKey(m,'inspector')]:'qa-inspector'}});t.after(()=>mf.dispose());
 const db=await mf.getD1Database(m.db);await db.prepare('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)').run();await db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(scope.pilotId,scope.epoch,scope.mode).run();
 for(const name of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-pop-manufacturing-schema.sql'])await db.batch(ddl(readFileSync(new URL('../development/society/'+name,import.meta.url),'utf8')).map(s=>db.prepare(s)));
 const boot=await initializeManufacturing(db,seedAuthority);assert.ok(boot.ok,JSON.stringify(boot));
 const origin='http://isolated.invalid',url=origin+m.path;let count=0;
 const request=(role,action,reqId=null)=>mf.dispatchFetch(url,{method:action?'POST':'GET',headers:{'X-Fixture':role==='operator'?'op-qa':'qa-inspector',Origin:origin,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},...(action?{body:JSON.stringify({action,requestId:reqId??'fixture-unique-action-'+(++count)})}:{})});
 const get=async(r,a,id)=>{const resp=await request(r,a,id),body=await resp.json();assert.equal(resp.status,200,r+':'+a+':'+JSON.stringify(body));return body.view};
 assert.equal((await request('operator','inspect')).status,403);for(const r of m.roles)await get(r,'seek-work');
 for(const r of m.roles){let v=await get(r,'start-commute');for(let i=0;i<150&&v.scene?.phase!=='arrived';i++)v=await get(r,'advance-commute');assert.equal(v.scene.phase,'arrived');for(let i=0;i<24&&v.scene.waitingForShift;i++)v=await get(r,'wait-for-shift');v=await get(r,'check-in');assert.equal(v.scene.confirmedOnDuty,true);if(r==='operator')await get(r,'receive');}
 assert.equal((await request('inspector','inspect')).status,409);await get('operator','mill');await get('inspector','inspect');
 const id='fixture-mfg-shipping-id';const done=await get('operator','ship',id);assert.ok((await get('operator','ship',id)).replayed);assert.equal(done.unit.order_remaining,0);assert.equal(done.unit.buyer_flour,1);assert.equal(done.unit.revenue,30);
 const receipts=await db.prepare('SELECT count(*) AS n FROM pop_pilot_mfg_receipt').first();assert.equal(receipts.n,4);t.diagnostic(JSON.stringify({receipts:receipts.n,unit:done.unit,formal:false}));
});
