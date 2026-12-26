// Local only test, actual checked-in production auth route code, independent
// D1 and fake ephemeral users. Never supply live credentials or production
// DBs, cookies, storage states, hostnames or sessions. No cloud writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
const {chromium}=process.env.PLAYWRIGHT_PACKAGE?await import(pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href):await import('playwright');
const main=`import actual from './actual-worker.mjs';
const html=${JSON.stringify(`<!doctype html><meta charset="utf-8"><h1>Local synthetic auth probe</h1>
<label>Username<input aria-label="Username" id="name" autocomplete="off"></label>
<label>Password<input aria-label="Password" type="password" id="pw" autocomplete="off"></label>
<label>Confirm test registration<input id="consent" type="checkbox"></label>
<button id="register">Register</button><button id="login">Log in</button><button id="logout">Log out</button><button id="check">Check session</button>
<output id="user">loading</output><output id="status"></output>
<script>
const user=document.querySelector('#user'),status=document.querySelector('#status');
async function check(){const r=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});const j=await r.json();user.textContent=j.user?.username||'signed-out'}
async function send(op){const data=op==='logout'?{}:{username:document.getElementById('name').value,password:document.getElementById('pw').value,...(op==='register'?{notBijiChu:document.getElementById('consent').checked}:{})};document.getElementById('pw').value='';
const r=await fetch('/api/auth/'+op,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});status.textContent=String(r.status);await check()}
for(const op of ['register','login','logout'])document.getElementById(op).onclick=()=>send(op);document.getElementById('check').onclick=check;check();
</script>`)};
export default {fetch(req,env,ctx){const u=new URL(req.url);if(u.pathname==='/')return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});if(/^\\/api\\/(auth\\/(login|register|logout)|session)$/.test(u.pathname))return actual.fetch(req,env,ctx);return new Response(null,{status:404})}};`;
const authBytes=readFileSync(new URL('../site/_worker.js',import.meta.url));
const sourceBlob=createHash('sha1').update('blob '+authBytes.length+'\0').update(authBytes).digest('hex');
assert.equal(sourceBlob,'02da90304714a328343b4369ff764690756204e7','explicitly review new auth source before changing this test pin');
const auth=authBytes.toString('utf8');
const schema=readFileSync(new URL('../database/schema.sql',import.meta.url),'utf8');
const user=(label)=>({name:'probe_'+label+'_'+randomBytes(3).toString('hex'),password:randomBytes(24).toString('base64url')});
async function session(page){return page.evaluate(async()=>{const r=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});return (await r.json()).user?.username??null})}
async function expected(page,name){await page.waitForFunction(value=>document.getElementById('user').textContent===(value||'signed-out'),name);assert.equal(await session(page),name)}
async function action(page,op,u,status=200){if(u){await page.getByRole('textbox',{name:'Username'}).fill(u.name);await page.getByLabel('Password').fill(u.password)}
 if(op==='register')await page.getByLabel('Confirm test registration').check();
 await page.locator('#'+op).click();await page.waitForFunction(v=>document.getElementById('status').textContent===v,String(status));await page.waitForFunction(()=>document.getElementById('pw').value==='');
}
function assertNoScriptCredential(page){return page.evaluate(()=>!document.cookie.includes('__Host-xile_session=')&&!Object.keys(localStorage).length&&!Object.keys(sessionStorage).length)}
test('actual login routes: normal tabs share one session; independent BrowserContexts keep genuine logins isolated and logout independent',async t=>{
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:[{path:'fixture.mjs',type:'ESModule',contents:main},{path:'actual-worker.mjs',type:'ESModule',contents:auth}],d1Databases:{XILE_DB:'local-only-auth-probe'}});
 t.after(()=>mf.dispose());const db=await mf.getD1Database('XILE_DB');await db.batch(schema.split(';').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const origin=(await mf.ready).origin,local=new URL(origin);assert.equal(local.hostname,'127.0.0.1');
 const A=user('alpha'),B=user('beta');
 const same=await browser.newContext();await same.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());const tab1=await same.newPage(),tab2=await same.newPage();
 for(const p of [tab1,tab2])await p.goto(origin);
 await action(tab1,'register',A,201);await expected(tab1,A.name);
 assert.equal(await session(tab2),A.name);
 // Registration and normal login are original Worker code, no test token insertion.
 await action(tab2,'register',B,201);await expected(tab2,B.name);
 await tab1.reload();await expected(tab1,B.name);
 await action(tab2,'logout');await expected(tab2,null);await tab1.reload();await expected(tab1,null);
 await same.close();
 const ctxA=await browser.newContext(),ctxB=await browser.newContext();for(const c of [ctxA,ctxB])await c.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());const a=await ctxA.newPage(),b=await ctxB.newPage();
 await a.goto(origin);await b.goto(origin);await expected(a,null);await expected(b,null);
 await action(a,'login',A);await expected(a,A.name);await expected(b,null);
 await action(b,'login',B);await expected(b,B.name);await expected(a,A.name);
 await a.reload();await b.reload();await expected(a,A.name);await expected(b,B.name);
 for(const [ctx,p] of [[ctxA,a],[ctxB,b]]){
  assert.equal(await assertNoScriptCredential(p),true);
  const attrs=(await ctx.cookies()).filter(x=>x.name==='__Host-xile_session').map(({domain,path,httpOnly,secure,sameSite})=>({domain,path,httpOnly,secure,sameSite}));
  assert.equal(attrs.length,1);assert.deepEqual(attrs[0],{domain:'127.0.0.1',path:'/',httpOnly:true,secure:true,sameSite:'Lax'});
 }
 const invalid=await ctxA.request.post(origin+'/api/auth/logout',{headers:{origin:'https://untrusted.invalid'},data:{}});assert.equal(invalid.status(),403);await expected(a,A.name);
 await action(a,'logout');await expected(a,null);await b.reload();await expected(b,B.name);
 const a2=await ctxA.newPage();await a2.goto(origin);await expected(a2,null);
 await action(a,'login',A);await expected(a,A.name);assert.equal(await session(a2),A.name);await expected(b,B.name);
 assert.equal((await db.prepare('SELECT count(*) n FROM users').first()).n,2);
 assert.equal((await db.prepare('SELECT count(*) n FROM wallet_ledger').first()).n,2);
 assert.equal((await db.prepare('SELECT count(*) n FROM sessions WHERE length(token_hash)<>64').first()).n,0);
 // Close test contexts, so no persistent profile or live credential material.
 await ctxA.close();await ctxB.close();
});

test('test-only loopback subdomains in ONE BrowserContext also isolate host-only __Host cookies; no production DNS',async t=>{
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:[{path:'fixture.mjs',type:'ESModule',contents:main},{path:'actual-worker.mjs',type:'ESModule',contents:auth}],d1Databases:{XILE_DB:'local-only-auth-subdomain-probe'}});
 t.after(()=>mf.dispose());const db=await mf.getD1Database('XILE_DB');await db.batch(schema.split(';').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--host-resolver-rules=MAP local-a.localhost 127.0.0.1, MAP local-b.localhost 127.0.0.1']});t.after(()=>browser.close());
 const base=new URL((await mf.ready).origin);assert.equal(base.hostname,'127.0.0.1');
 const localA='http://local-a.localhost:'+base.port,localB='http://local-b.localhost:'+base.port;
 const ctx=await browser.newContext();t.after(()=>ctx.close());
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if([localA,localB].includes(u.origin))await route.continue();else await route.abort()});
 const a=await ctx.newPage(),b=await ctx.newPage(),A=user('one'),B=user('two');
 await a.goto(localA);await b.goto(localB);await expected(a,null);await expected(b,null);
 await action(a,'register',A,201);await expected(a,A.name);await expected(b,null);
 await action(b,'register',B,201);await expected(b,B.name);await expected(a,A.name);
 for(const [p,host] of [[a,'local-a.localhost'],[b,'local-b.localhost']]){
  assert.equal(await assertNoScriptCredential(p),true);
  const attrs=(await ctx.cookies([p.url()])).filter(x=>x.name==='__Host-xile_session').map(({domain,path,httpOnly,secure,sameSite})=>({domain,path,httpOnly,secure,sameSite}));
  assert.equal(attrs.length,1);assert.deepEqual(attrs[0],{domain:host,path:'/',httpOnly:true,secure:true,sameSite:'Lax'});
 }
 await action(a,'logout');await expected(a,null);await b.reload();await expected(b,B.name);
 await action(a,'login',A);await expected(a,A.name);await expected(b,B.name);
 assert.equal((await db.prepare('SELECT count(*) n FROM users').first()).n,2);
});
