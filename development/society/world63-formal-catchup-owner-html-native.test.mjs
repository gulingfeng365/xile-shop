import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {readFileSync} from 'node:fs';import {spawn} from 'node:child_process';import {createServer} from 'node:http';import {create,advance} from './model.mjs';import {validWorld63} from './world63-boundary.mjs';import {beginWorld63LifeCommit,finishWorld63LifeCommit} from './world63-life-growth-admission.mjs';import {writeState,readState} from './storage.mjs';import {formalWorldCatchupMode,formalWorldCatchupPath,formalCatchupApprovalBytes} from './world63-formal-world-catchup.mjs';import {shiftMs as period} from '../../site/city2d-jobs.js';
const E='national-initial-world.formal.v2',epochAt=1802479753842,initial=(Math.floor(epochAt/period)+1)*period+1000,target=initial+120000,load=p=>readFileSync(new URL(p,import.meta.url),'utf8'),hex=x=>Buffer.from(x).toString('hex'),origin='https://xn--fjqs1p.shop';
test('packed owner HTML: real Chromium manual step, original native D1 receipt, JSON fallback and fail-closed auth',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href),mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'fixture'}});let server;try{
 const db=await mf.getD1Database('DB'),P=(s,...a)=>db.prepare(s).bind(...a),run=(s,...a)=>P(s,...a).run(),get=(s,...a)=>P(s,...a).first();
 const statements=load('../../database/migrations/city2d-society.sql').replace(/^--.*$/gm,'').match(/CREATE [\s\S]*?;(?:\s*END;)?(?=\s*CREATE|\s*$)/g);
 await run('CREATE TABLE users(id TEXT PRIMARY KEY)');await run('CREATE TABLE bank_accounts(user_id TEXT UNIQUE,deposit INTEGER,frozen INTEGER,npc_principal_key TEXT UNIQUE)');await db.batch(statements.map(x=>P(x.trim())));
 await run("INSERT INTO users VALUES('old-player')");await run("INSERT INTO bank_accounts VALUES('old-player',100,0,NULL)");
 const state=create(initial);await run("INSERT INTO society_world VALUES(1,1,?)",JSON.stringify({format:2,now:initial,tick:Math.floor(initial/period)}));await db.batch([P("INSERT INTO society_receipts VALUES('',?,'initial-national-world',0,2,?)",E,epochAt),...writeState(db,state,2)]);
 const c={protocol:'world63-dual-phase-v1',motionMs:1000,worldMs:target,revision:3,paused:false,rate:1.5},now=Date.now(),scope={domain:'formal-world-idle-catchup-v1',approvalId:'synthetic-isolated-only',epochId:E,epochAt,issuedRealMs:now-1000,expiresRealMs:now+3600000,throughWorldMs:target,allowScheduled:false},key=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const env={SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB:db,XILE_OWNER_UID:'fixture-owner',WORLD63_FORMAL_CATCHUP_MODE:formalWorldCatchupMode,WORLD63_FORMAL_CATCHUP_OWNER_KEY:hex(await crypto.subtle.exportKey('raw',key.publicKey)),WORLD63_FORMAL_CATCHUP_SCOPE:JSON.stringify({scope,signature:hex(await crypto.subtle.sign('Ed25519',key.privateKey,formalCatchupApprovalBytes(scope)))})};
 const M=await import(pathToFileURL(process.env.PACKED_CATCHUP_AUX).href),rt=M.createFormalWorldCatchupRuntime({authorize:async r=>r.headers.get('cookie')==='fixture=owner'?'fixture-owner':'wrong',readClock:async()=>c,readState,writeState,validWorld63,advance,beginWorld63LifeCommit,finishWorld63LifeCommit,shiftMs:period});
 const request=(accept,cookie='fixture=owner')=>new Request(origin+formalWorldCatchupPath,{headers:{Accept:accept,Cookie:cookie}});
 assert.equal((await rt.fetch(request('text/html'),{...env,WORLD63_FORMAL_CATCHUP_MODE:''})).status,404);
 assert.equal((await rt.fetch(request('text/html','fixture=wrong'),env)).status,403);
 assert.equal((await rt.fetch(request('application/json'),env)).headers.get('content-type').includes('application/json'),true);
 assert.equal((await rt.fetch(request('text/html;q=0, application/json'),env)).headers.get('content-type').includes('application/json'),true);
 const html=await rt.fetch(request('text/html'),env);assert.equal(html.status,200);assert.match(html.headers.get('content-security-policy'),/script-src 'sha256-/);const rendered=await html.text(),script=rendered.match(/<script>([\s\S]*)<\/script>/)[1];new Function(script);assert.match(rendered,/执行一个已批准片段/);
 let posts=0,gets=0;server=createServer(async(req,res)=>{try{assert.equal(req.url,formalWorldCatchupPath);const body=[];for await(const chunk of req)body.push(chunk);const headers=new Headers(req.headers);if(req.method==='POST'){posts++;assert.equal(headers.get('origin'),'http://127.0.0.1:'+server.address().port);headers.set('origin',origin);assert.equal(Buffer.concat(body).toString(),'{\"op\":\"step\"}')}else gets++;const response=await rt.fetch(new Request(origin+req.url,{method:req.method,headers,...(req.method==='POST'?{body:Buffer.concat(body)}:{})}),env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text())}catch(err){res.statusCode=500;res.end(String(err))}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+formalWorldCatchupPath;
 const browser=String.raw`import sys,json,os
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-gpu','--no-zygote','--single-process'])
 ctx=b.new_context(viewport={'width':390,'height':844})
 ctx.add_cookies([{'name':'fixture','value':'owner','url':url}])
 page=ctx.new_page(); errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
 page.goto(url);expect(page.locator('#step')).to_be_enabled(timeout=120000)
 before=json.loads(page.locator('#status').inner_text());assert before['processedWorldMs']!=before['authoritativeWorldMs']
 page.locator('#step').click();expect(page.locator('#status')).to_contain_text('receiptConfirmed',timeout=120000)
 after=json.loads(page.locator('#status').inner_text());assert after['receiptConfirmed'] and after['advanced'] and after['processedWorldMs']==after['authoritativeWorldMs']
 page.reload();expect(page.locator('#status')).to_contain_text('processedWorldMs',timeout=120000)
 refreshed=json.loads(page.locator('#status').inner_text());assert refreshed['processedWorldMs']==after['processedWorldMs'];assert not errors,errors
 b.close();print(json.dumps({'chromium':True,'errors':errors,'receipt':after['receipt'],'cursor':after['processedWorldMs']}))
`;
 const output=await new Promise((resolve,reject)=>{const child=spawn('python',['-c',browser,url],{stdio:['ignore','pipe','pipe']});let o='',e='';child.stdout.on('data',d=>o+=d);child.stderr.on('data',d=>e+=d);child.on('error',reject);child.on('close',code=>code===0?resolve(o):reject(Error(e+o)))});assert.equal(posts,1);assert.ok(gets>=4);assert.equal((await get("SELECT count(*) n FROM society_receipts WHERE command='tick'")).n,1);assert.equal((await get("SELECT deposit FROM bank_accounts WHERE user_id='old-player'")).deposit,100);assert.equal((await rt.inspect(env)).processedWorldMs,target);t.diagnostic(output.trim());
 }finally{if(server)await new Promise(r=>server.close(r));await mf.dispose()}
});
