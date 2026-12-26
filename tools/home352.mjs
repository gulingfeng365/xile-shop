// Isolated test of the release-candidate Worker with the site's normal SQLite triggers.
// CORE352 points to a local, credential-free build of the reviewed server modules.
import {sandbox,guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
const {read,worker,home,existing}=await import(process.env.CORE352);
const {db,XILE_DB}=sandbox(),now=1804116396913,start=Date.now(),s=create(now);
const users=[await guest(db,100000),await guest(db,100000),await guest(db,1)];
for(const [i,u] of users.entries()){
 act(s,u.id,{type:'shop',firm:6,price:18});
 if(i!==1)Object.assign(s.people[u.id],{cid:'trial-'+i,generation:1});
 else {delete s.people[u.id].cid;delete s.people[u.id].generation}
}
db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(s));
db.prepare("INSERT INTO society_receipts(request_id,command,actor,version,world_ms,delta) VALUES('national-initial-world.formal.v2','initial-national-world','',2,?,0)").run(now);
db.exec('UPDATE society_world SET version=2');
const env={XILE_DB,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',[existing]:true,WORLD63_DUAL_PHASE:'cutover-v1',
 WORLD_CLOCK:{fetch:()=>Response.json({rate:1.5,revision:2,worldMs:now+Math.floor((Date.now()-start)*1.5),motionMs:now+Date.now()-start,paused:false,protocol:'world63-dual-phase-v1'})}};
async function run(i,url,cmd){
 const u=new URL(url),uid=users[i].id,headers={cookie:'__Host-xile_session='+users[i].token,origin:u.origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63'};
 const build=u.pathname.endsWith('home-build');
 if(!build)u.pathname='/api/world/society';
 const request=new Request(u,{headers,...(cmd?{method:'POST',body:JSON.stringify(cmd)}:{})});
 const r=await (build?home(request,env):cmd?worker.fetch(request,env):read(env,uid,u,true,true,true,true,true));
 const v=await r.json();
 if(!r.ok)console.error(i,r.status,v.error);
 return [r.status,v]
}
const url='https://trial.invalid/api/world/world63/society';
if(process.argv.includes('test')){
 const view=async i=>(await run(i,url))[1],a=await view(0),b=await view(1),c=await view(2);
 const offer=(v,unit,op='buy')=>({type:'homeMarket',unit,op,scope:v.visualReturnScope,revision:v.homeMarket.revision,price:v.homeMarket.quotes.find(r=>r[0]===unit)[op==='buy'?2:1],request:crypto.randomUUID()});
 const buy=offer(a,6),rental=offer(b,6,'rent');
 const check=async(i,cmd,status)=>{const [code,data]=await run(i,url,cmd);assert.equal(code,status);return data};
 await check(1,buy,409);await check(2,offer(c,6),409);
 await check(0,{...buy,price:1},409);
 await check(0,{type:'lease',unit:6,request:crypto.randomUUID()},409);
 const buildURL='https://trial.invalid/api/world/world63/home-build';
 db.exec("CREATE TRIGGER hold_write BEFORE INSERT ON society_entities BEGIN SELECT RAISE(ABORT,'save_failed'); END");
 await check(0,buy,503);
 assert.equal((await view(0)).account.deposit,100000);
 assert.equal(db.prepare('SELECT count(*) AS n FROM society_receipts WHERE delta!=0').get().n,0);
 db.exec('DROP TRIGGER hold_write');
 const win=await check(0,buy,200);
 const [status,layout]=await run(0,buildURL);
 assert.equal(status,200);assert.equal(layout.unit,'road-965293493:4');
 const {layoutScope,plan,revision}=layout;
 const build={eventId:crypto.randomUUID(),layoutScope,plan,revision};
 const [saved,fresh]=await run(0,buildURL,build);
 assert.equal(saved,200);assert.equal(fresh.revision,1);
 assert.equal((await run(0,buildURL,build))[1].revision,1);
 assert.equal(win.account.deposit,100000-buy.price);
 assert.equal(win.me.homeTitle.room,'401');
 assert.equal((await check(0,buy,200)).replay,true);
 await check(1,rental,409);
 const offerBack=win.homeMarket.sale;
 const sell={type:'homeMarket',...offerBack,op:'sell',scope:a.visualReturnScope,revision:win.homeMarket.revision,request:crypto.randomUUID()};
 await check(0,sell,200);
 assert.equal((await run(0,buildURL,build))[0],403);
 await check(0,{...sell,request:crypto.randomUUID()},409);
 await check(1,rental,200);
 assert.equal((await view(1)).me.lease.room,'401');
 const [statusB,next]=await run(1,buildURL);
 assert.equal(statusB,200);assert.equal(next.revision,0);assert.notEqual(next.layoutScope,layoutScope);
 assert.equal((await run(1,buildURL,build))[0],409);
 assert.equal((await view(0)).account.deposit,100000-buy.price+offerBack.price);
 assert.equal(db.prepare('SELECT count(*) AS n FROM society_receipts WHERE delta!=0').get().n,3);
 console.log('transaction pass');process.exit()
}
for await(const msg of createInterface({input:process.stdin}))console.log(JSON.stringify(await run(...JSON.parse(msg))))
