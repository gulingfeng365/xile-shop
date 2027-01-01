// Local Chromium two different session fixtures and actual HTTP UI, using
// the actual registry SQLite migration/triggers. Never connects to production.
import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {fetchFormalHouseholdMembership as handler,membershipPath as api} from './world63-formal-household-membership.mjs';
const {chromium}=await import(process.env.XILE_PLAYWRIGHT_MODULE??'playwright');const db=new DatabaseSync(':memory:');
db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE player_uids(user_id TEXT PRIMARY KEY,public_uid INTEGER UNIQUE);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,delta INTEGER,command TEXT,request_id TEXT,world_ms INTEGER,version INTEGER);
 CREATE TABLE society_entities(entity_id TEXT,body TEXT,kind TEXT,revision INTEGER,PRIMARY KEY(kind,entity_id));
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER);
 INSERT INTO society_world VALUES(1,20,'{"format":2}');
 INSERT INTO society_receipts VALUES('',0,'initial-national-world','national-initial-world.formal.v2',1700000000000,2);
 `);
for(const [i,uid] of ['a','b','c'].entries()){db.prepare('INSERT INTO users VALUES(?)').run(uid);db.prepare('INSERT INTO player_uids VALUES(?,?)').run(uid,i+100);db.prepare('INSERT INTO bank_accounts VALUES(?,?)').run(uid,100+i);db.prepare("INSERT INTO society_entities VALUES(?,?,'people',20)").run(uid,JSON.stringify({cid:uid+'-cid',generation:1}));}
db.exec(readFileSync(new URL('../../database/migrations/world63-formal-household-membership-v1.sql',import.meta.url),'utf8'));
const native={prepare(sql){let q=db.prepare(sql),args=[];const values=()=>/\?[1-9]/.test(sql)?[Object.fromEntries(args.map((v,i)=>[i+1,v]))]:args;
 return {bind(...p){args=p;return this},async first(){return q.get(...values())??null},async all(){return {results:q.all(...values())}},async run(){return {success:true,meta:{changes:Number(q.run(...values()).changes)}}}}}};
const env={XILE_DB:native,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_HOUSEHOLD_REGISTRY:'consent-v1'};
const secure='https://fixture.invalid';let origin;const server=createServer(async(req,res)=>{try{
 let text='';for await(const b of req)text+=b.toString();const headers=new Headers(req.headers);if(headers.get('origin')===origin)headers.set('origin',secure);
 const request=new Request(secure+req.url,{method:req.method,headers,...(text?{body:text}:{})});
 const result=await handler(request,env,r=>{const m=r.headers.get('cookie')?.match(/(?:^|; )qa-role=([abc])(?:;|$)/);return m?.[1]??null});
 res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end('fixture error')}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.XILE_CHROMIUM?{executablePath:process.env.XILE_CHROMIUM}:{}),args:['--disable-gpu']});
 const errors=[],posts=[];
 const login=(ctx,uid)=>ctx.addCookies([{name:'qa-role',value:uid,url:origin}]);
 async function make(uid,width){
  const ctx=await browser.newContext({viewport:{width,height:700},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await ctx.route('**/*',route=>{
   const r=route.request(),url=r.url();
   if(r.method()==='GET'&&[api,api+'/page',api+'/panel.js'].some(path=>url===origin+path))return route.continue();
   if(r.method()==='POST'&&url===origin+api){posts.push(r.postDataJSON().action);return route.continue()}
   errors.push('unexpected network request');return route.abort();
  });
  await login(ctx,uid);
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+api+'/page');await ready(page);return page;
 }
 const ready=p=>p.getByText('已读取当前正式角色登记。',{exact:true}).waitFor();
 const a=await make('a',320),b=await make('b',390),c=await make('c',320);
 const click=async(p,name)=>{await p.getByRole('button',{name,exact:true}).click();await p.getByText('本人登记操作已确认。',{exact:true}).waitFor()};
 const refresh=async p=>{await p.getByRole('button',{name:'刷新',exact:true}).click();await p.getByText('已读取当前正式角色登记。',{exact:true}).waitFor()};
 await click(a,'建立本人的家庭登记');await a.getByText('公开UID 100100（本人）',{exact:true}).waitFor();
 await a.locator('input').fill('100101');await click(a,'发出邀请');await a.getByText('已邀请公开UID 100101',{exact:true}).waitFor();
 await refresh(c);assert.equal(await c.getByRole('button',{name:'同意本人加入',exact:true}).count(),0);
 await refresh(b);await b.getByText('公开UID 100100 发来的邀请',{exact:true}).waitFor();
 // Return from a cached page in the third role while holding the old controls.
 const suspend=()=>b.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
 const resume=async uid=>{
  await login(b.context(),uid);
  await b.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await ready(b);
 };
 const stale=await b.getByRole('button',{name:'建立本人的家庭登记'}).elementHandle();
 await suspend();assert.equal(await b.getByText(/100100/).count(),0);await resume('c');
 assert.equal(await b.getByRole('button',{name:'同意本人加入'}).count(),0);
 await stale.evaluate(el=>el.click());await refresh(b);assert.deepEqual(posts,['create','invite']);
 await suspend();await resume('b');
 await b.addScriptTag({url:origin+api+'/panel.js'});await ready(b);
 assert.equal(await b.getByRole('button',{name:'刷新'}).count(),1);
 await click(b,'同意本人加入');
 await b.getByText('公开UID 100101（本人）',{exact:true}).waitFor();await refresh(a);await a.getByText('公开UID 100101',{exact:true}).waitFor();
 assert.equal(db.prepare("SELECT count(*) n FROM xile_household_member_v1 WHERE left_ms IS NULL").get().n,2);
 assert.equal(await a.getByRole('button',{name:'关闭自己的家庭登记（无其他有效成员才可关闭）'}).isDisabled(),true);
 await click(b,'自愿离开当前家庭');await refresh(a);await click(a,'关闭自己的家庭登记（无其他有效成员才可关闭）');
 assert.equal(db.prepare("SELECT count(*) n FROM xile_household_member_v1 WHERE left_ms IS NULL").get().n,0);
 assert.equal(db.prepare('SELECT sum(deposit) n FROM bank_accounts').get().n,303);
 for(const p of [a,b,c])assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);assert.deepEqual(posts,['create','invite','accept','leave','close']);
 console.log(JSON.stringify({actualBrowser:true,retiredOldControls:true,clearedOnSuspend:true,remount:true,posts,viewports:[320,390],separateLocalSessions:3,create:true,invite:true,recipientConsent:true,otherDenied:true,leave:true,close:true,activeAfter:0,bankUnchanged:true,errors:0}));
}finally{await browser?.close();await new Promise(ok=>server.close(ok));db.close()}
