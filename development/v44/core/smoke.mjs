import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
const root=path.resolve(process.argv[2]||'v44/full-stage');
const mod=createRequire(path.resolve('v40/budget/harness/package.json'));
const {Miniflare,convertV4MiniflareOptions}=mod('miniflare');
const worker=fs.readFileSync(path.join(root,'_worker.js'),'utf8'),src=(file)=>fs.readFileSync(path.resolve('v44',file),'utf8');
const display=[];
const files=new Map(fs.readdirSync(root,{recursive:true}).map(x=>x.toString()).filter(x=>fs.statSync(path.join(root,x)).isFile()).map(x=>[('/'+x),fs.readFileSync(path.join(root,x))]));
function asset(request){
 let file=new URL(request.url).pathname;
 if(file==='/')file='/index.html';
 const b=files.get(file)||files.get(file+'.html');
 return b?new Response(b,{headers:{'cache-control':'public, max-age=120'}}):new Response('fixture not found',{status:404});
}
const settings=convertV4MiniflareOptions({cf:false,host:'127.0.0.1',port:0,
 workers:[{name:'m44-exact',compatibilityDate:'2026-12-12',modulesRoot:root,modules:[{type:'ESModule',path:path.join(root,'worker-fixture.mjs'),contents:worker}],
 d1Databases:['XILE_DB','XILE_WORLD_DB','XILE_ELECTION_DB'],
 bindings:{XILE_OWNER_UID:'owner-id'},serviceBindings:{ASSETS:asset},
 outboundService:()=>new Response('outbound blocked',{status:503})}]});
const mf=new Miniflare(settings);
const base='https://xile.example';
const tokens={owner:'owned',player:'public-player',admin:'junior-admin'};
const getToken=id=>tokens[id]&&'__Host-xile_session='+tokens[id];
async function ask(pathname,who,raw){
 const headers={};
 if(who)headers.Cookie=getToken(who);
 if(raw){headers.Origin=base;headers['Content-Type']='application/json';}
 const res=await mf.dispatchFetch(base+pathname,{method:raw?'POST':'GET',headers,redirect:'manual',body:raw?JSON.stringify(raw):undefined});
 return {status:res.status,text:await res.text(),headers:res.headers};
}
const withBody=x=>({...x,json:JSON.parse(x.text)});
const hash=s=>createHash('sha256').update(s).digest('hex');
function splitDDL(sql){
 const clean=sql.split('\n').filter(x=>!x.trimStart().startsWith('--')).join('\n');
 const positions=[...clean.matchAll(/^[ \t]*(?:CREATE|INSERT INTO)/gm)].map(x=>x.index);
 return positions.map((p,i)=>clean.slice(p,positions[i+1]??clean.length).trim()).filter(Boolean);
}
const log=(x)=>display.push(x);
try{
 const u=await mf.getD1Database('XILE_DB'),w=await mf.getD1Database('XILE_WORLD_DB');
 for(const s of ['CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT,balance INTEGER)','CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)','CREATE TABLE shop_admins(uid TEXT PRIMARY KEY)'])await u.prepare(s).run();
 for(const k of Object.keys(tokens)){
  await u.prepare('INSERT INTO users VALUES(?,?,?)').bind(k+'-id','fixture-'+k,100).run();
  await u.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(hash(tokens[k]),k+'-id','2100-01-01').run();
 }
 await u.prepare("INSERT INTO shop_admins VALUES('admin-id')").run();
 for(const f of ['core/world-clock.sql','transit/transit.sql','npc-server/schema.sql']){
  const stmts=splitDDL(src(f));await w.batch(stmts.map(q=>w.prepare(q)));
 }
 const c=await ask('/api/world/clock'); const clk=withBody(c).json;
 assert.equal(c.status,200);assert.equal(clk.rate,50);assert.equal(clk.offsetMinutes,480);assert.equal(clk.revision,1);
 const c2=withBody(await ask('/api/world/clock')).json;
 assert.equal(c2.worldMs-clk.worldMs,50*(c2.serverMs-clk.serverMs));
 await w.batch(splitDDL(src('core/world-clock.sql')).map(s=>w.prepare(s)));
 assert.equal((await w.prepare('SELECT COUNT(*) AS n FROM xile_world_segments').first()).n,1);
 log('original G35 D1 clock: 50×, UTC+8, migration idempotent');
 for(const actor of [null,'player','admin']){
  for(const route of ['/lab','/lab.js','/work','/occupations','/market','/_labs/market','/population-lab','/_labs/population-lab.json','/api/world/lab-access']){
    const r=await ask(route,actor);assert.equal(r.status,404,actor+' '+route);assert.equal(r.headers.get('cache-control'),'private, no-store');
  }
 }
 assert.equal((await ask('/lab','owner')).status,200);
 assert.equal((await ask('/work','owner')).headers.get('location'),'/lab#work');
 assert.equal((await ask('/_labs/population-lab.json','owner')).status,200);
 assert.equal((await ask('/api/world/lab-access','owner')).status,200);
 log('superowner route and direct private payload access protected');
 const npc='/api/world/npc?uid=NPC-150';
 const ng=withBody(await ask(npc));assert.equal(ng.status,200);assert.equal(ng.json.npc.uid,'NPC-150');
 const tg=withBody(await ask('/api/world/transit'));assert.equal(tg.status,200);assert.equal(tg.json.ok,true);
 const auth=withBody(await ask('/api/session','player'));assert.equal(auth.status,200);assert.equal(auth.json.user.balance,100);
 const msg={uid:'NPC-150',requestId:randomUUID(),message:'今天店里忙吗？'};
 assert.equal((await ask('/api/world/npc',null,msg)).status,401);
 const posted=withBody(await ask('/api/world/npc','player',msg));assert.equal(posted.status,201,JSON.stringify(posted));assert(posted.json.reply);
 assert.equal((await ask('/api/world/npc','player',msg)).status,200);
 assert.equal((await ask('/api/world/npc','player',{...msg,message:'另一句话'})).status,409);
 assert.equal((await w.prepare('SELECT count(*) AS n FROM xile_npc_turns').first()).n,1);
 assert.equal((await u.prepare('SELECT sum(balance) AS n FROM users').first()).n,300);
 log('online NPC and transit authenticated routing on exact composed Worker; replay does not repeat event; wallet untouched');
 console.log(JSON.stringify({passed:display,scope:'local Workerd/D1 isolated account fixture and exact M44 Worker',workerSHA256:hash(worker),paths:files.size},null,2));
}finally{await mf.dispose();}
