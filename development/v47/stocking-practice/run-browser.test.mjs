import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import pw from 'playwright-core';
import chromium from '@sparticuz/chromium';
import practice from './worker.mjs';
import {appearance} from './look-api.mjs';
import {defaultLook} from './look-model.mjs';
const tokenA='isolated-validation-A-not-live',tokenB='isolated-validation-B-not-live';
const site='https://xile.test';
function setup(){
 const db=new DatabaseSync(':memory:');db.exec(`
 CREATE TABLE users (id TEXT PRIMARY KEY);
 CREATE TABLE sessions (user_id TEXT,token_hash TEXT,expires_at TEXT);
 CREATE TABLE player_uids (user_id TEXT PRIMARY KEY);
 CREATE TABLE player_avatar_faces (user_id TEXT PRIMARY KEY,face_json TEXT);
 CREATE TABLE xile_avatar_appearance_v2 (user_id TEXT PRIMARY KEY,appearance_json TEXT,revision INTEGER,updated_at TEXT);
 CREATE TABLE xile_stocking_practice_v1 (user_id TEXT PRIMARY KEY,revision INTEGER,state_json TEXT,updated_at TEXT);
 CREATE TABLE xile_character_stats_v1 (user_id TEXT PRIMARY KEY,revision INTEGER,fitness INTEGER,agility INTEGER,craft INTEGER,learning INTEGER,social INTEGER,presence INTEGER);
 INSERT INTO users VALUES ('a'),('b');
 INSERT INTO player_uids VALUES ('a'),('b');
 INSERT INTO xile_character_stats_v1 VALUES ('a',1,8,8,8,4,4,4),('b',1,4,4,4,8,8,8);`);
 const s=db.prepare('INSERT INTO sessions VALUES(?,?,?)');
 for(const [id,token] of [['a',tokenA],['b',tokenB]])s.run(id,createHash('sha256').update(token).digest('hex'),'2099-01-02T00:00:00.000Z');
 const d=defaultLook();Object.assign(d.style,{body:'woman',hair:'waves',hairTint:'copper',cloth:'violet'});d.morph.jaw=12;
 const b=defaultLook();Object.assign(b.style,{body:'man',hair:'shaved',hairTint:'ash',cloth:'amber'});
 const put=db.prepare('INSERT INTO xile_avatar_appearance_v2 VALUES(?,?,?,?)');put.run('a',JSON.stringify(d),3,'2026-12-15');put.run('b',JSON.stringify(b),2,'2026-12-15');
 return {db,lookA:d,adapter:{prepare(sql){return {bind(...args){return {async first(){return db.prepare(sql).get(...args)},async run(){return {meta:db.prepare(sql).run(...args)}}}}}}}};
}
test('Actual practice and character APIs share the same login and preserve the workwear boundary',async()=>{
 const {db,lookA,adapter}=setup();
 const updated={...lookA,style:{...lookA.style,hairTint:"gold"},morph:{...lookA.morph,jaw:15}};
 const saved=await appearance(new Request(site+"/api/avatar-appearance",{method:"PUT",headers:{origin:site,cookie:"__Host-xile_session="+tokenA,"content-type":"application/json"},body:JSON.stringify({look:updated,revision:3})}),{DB:adapter});
 assert.equal(saved.status,200);assert.equal((await saved.json()).revision,4);
 const browser=await pw.chromium.launch({executablePath:await chromium.executablePath(),args:chromium.args.filter(x=>x!=='--disable-web-security')});
 try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let lookReads=0,sabotage=false,rejectModule=false;
 const assets={'/character-studio/model.mjs':'look-model.mjs','/character-studio/render.mjs':'render.mjs','/three-walk/vendor/three.module.min.js':'three.module.min.js','/three-walk/vendor/three.core.min.js':'three.core.min.js'};
 await page.route('**/*',async route=>{try{
  const p=new URL(route.request().url()).pathname;
  if(rejectModule && p.startsWith("/character-studio/"))return route.abort();
  if(assets[p])return route.fulfill({body:readFileSync(assets[p]),status:200,contentType:'text/javascript'});
  const req=route.request(),cookie=(await ctx.cookies(site)).find(x=>x.name==='__Host-xile_session');
  const headers=await req.allHeaders();delete headers.cookie;if(cookie)headers.cookie='__Host-xile_session='+cookie.value;
  const wire=new Request(req.url(),{method:req.method(),headers,body:req.postData()??undefined});
  let r;
  if(p==='/api/avatar-appearance'){lookReads++;r=sabotage?new Response(null,{status:503}):await appearance(wire,{DB:adapter});}
  else r=await practice.fetch(wire,{XILE_DB:adapter});
  await route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:Buffer.from(await r.arrayBuffer())});
  }catch(e){console.error('ROUTE',route.request().url(),e);await route.abort().catch(()=>{});}
 });
 async function login(value){await ctx.clearCookies();await ctx.addCookies([{name:'__Host-xile_session',value,url:site,secure:true,sameSite:'Lax'}]);}
 async function text(sel,match){await page.waitForFunction(([s,src])=>new RegExp(src).test(document.querySelector(s)?.textContent),[sel,match]);}
 await page.goto(site+'/stocking-practice');
 await page.locator('#login').waitFor({state:'visible'});assert.equal(lookReads,0);
 assert.equal(await page.locator('#practice-cast').isVisible(),false);
 await login(tokenA);await page.reload();
 await text('#practice-appearance','女角色 · 披肩微卷');
 assert.equal(await page.locator('#practice-figure svg').locator('path[fill="#5d8d80"]').count(),1);
 assert((await page.locator('#practice-figure svg').innerHTML()).includes('#b49460'));
 assert.equal(await page.locator('#practice-figure svg').locator('path[fill="#7f6e9d"]').count(),0);
 await page.locator('#practice-view3d').tap();await page.locator('.practice-stage canvas').waitFor({state:'visible'});
 assert.equal(await page.locator('#practice-view3d').getAttribute('aria-pressed'),'true');
 await page.locator('#practice-view3d').tap();await page.locator('#practice-figure svg').waitFor({state:'visible'});
 await page.locator('#start').tap();await text('#practice-body-status','8 箱');
 const products=['果蔬','食品','日用品'];
 for(let i=0;i<8;i++){await page.locator('#departments').getByRole('button',{name:products[i%3]}).tap();await text('#meter',String(i+1)+' / 12');}
 await text('#practice-stage-state','休息');
 await page.reload();await text('#practice-stage-state','休息');await text('#practice-appearance','女角色');
 await page.locator('#rest').tap();await text('#practice-stage-state','理货中');
 for(let i=8;i<12;i++){await page.locator('#departments').getByRole('button',{name:products[i%3]}).tap();await text('#meter',String(i+1)+' / 12');}
 await text('#practice-stage-state','下班');await text('#status','12 / 12');
 assert.deepEqual(JSON.parse(db.prepare("SELECT appearance_json FROM xile_avatar_appearance_v2 WHERE user_id='a'").get().appearance_json),updated);
 await login(tokenB);await page.reload();await text('#practice-appearance','男角色 · 寸头');await page.locator('#start').tap();await text('#practice-body-status','4 箱');
 assert.equal(await page.locator('#practice-figure svg').locator('path[fill="#b58557"]').count(),0);
 assert.equal(await page.evaluate(()=>innerWidth===document.documentElement.scrollWidth),true);
 sabotage=true;await page.reload();await text('#practice-appearance','外观暂时读不到');
 await page.locator('#departments').getByRole('button',{name:'果蔬'}).tap();await text('#meter','1 / 12');
 sabotage=false; rejectModule=true;await page.reload();await text('#practice-appearance','外观暂时读不到');await page.locator('#departments').getByRole('button',{name:'食品'}).tap();await text('#meter','2 / 12');
 assert.deepEqual(errors,[]);
 } catch(e){console.error(e);throw e;} finally{await browser.close();}
});
