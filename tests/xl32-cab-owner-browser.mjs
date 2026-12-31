import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {writeState} from '../development/society/storage.mjs';
import {cabLegs} from '../site/city2d-cab-route.js';
import edge from '../cab-map-edge-fixture.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const instance='12345678-1234-4234-8234-123456789abc';
const formal=sandbox(),pilot=sandbox();
const user=await guest(formal.db,100),actor=await guest(pilot.db,30),other=await guest(formal.db,100);
const start=1700000000000,epoch=33000000000,base=Date.now();let advance=0;
const clock=()=>{const motion=Date.now()-base+advance;return {protocol:'world63-dual-phase-v1',revision:3,motionMs:epoch+motion,worldMs:start+Math.round(motion*1.5),paused:false,rate:1.5}};
const f=create(start),s=create(start),cid='formal-cab-browser-role';
f.people[user.id]={...newBlankPlayer(),cid,generation:2};f.people[other.id]={...newBlankPlayer(),cid:'other',generation:2};
s.people[actor.id]={...newBlankPlayer(),cid:'isolated-cab-role',generation:2};
s.cabFleetPilot={scope:'isolated-cab-pilot-v1',vehicles:[{id:instance,mode:'出租车',city:0,ownerKind:'enterprise',operatorId:'pilot-company',licensed:true,serviceStatus:'active',stopIndex:1,seats:4}]};
formal.XILE_DB.batch([formal.XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(start),...writeState(formal.XILE_DB,f,7)]);
pilot.XILE_DB.batch(writeState(pilot.XILE_DB,s,7));
pilot.db.exec('CREATE TABLE xl32_cab_pilot_identity(singleton INTEGER PRIMARY KEY,marker TEXT,uid TEXT,cid TEXT,generation INTEGER,pilot_uid TEXT)');
pilot.db.prepare('INSERT INTO xl32_cab_pilot_identity VALUES(1,?,?,?,?,?)').run('isolated-cab-pilot-v1',user.id,cid,2,actor.id);
const env={...formal,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock())},XL32_CAB_PILOT_DB:pilot.XILE_DB,XL32_CAB_PILOT:'isolated-v1',XL32_CAB_PILOT_SCOPE:JSON.stringify({uid:user.id,cid,generation:2,pilotUid:actor.id})};
let origin,requests=[];
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin);assert.equal(url.origin,origin);const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const out=await edge.fetch(new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}),env);
  const buf=Buffer.from(await out.arrayBuffer());
  if(url.pathname==='/api/world/world63/cab-pilot')requests.push({method:req.method,status:out.status});
  res.writeHead(out.status,Object.fromEntries(out.headers));res.end(buf);
 }catch(e){console.error(e);res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
let browser;
const digest=d=>createHash('sha256').update(JSON.stringify(['bank_accounts'].map(table=>d.prepare('SELECT * FROM '+table+' ORDER BY rowid').all()))).digest('hex');
const before=digest(formal.db),errors=[];
try{
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu','--no-proxy-server']});
 const context=await browser.newContext({viewport:{width:900,height:660}});await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
 await context.addCookies([{name:'__Host-xile_session',value:user.token,url:origin,secure:true}]);
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))});
 const hdr={'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+user.token};
 const snap=await(await edge.fetch(new Request(origin+'/api/world/world63/society',{headers:hdr}),env)).json();
 assert.ok(snap.visualReturnScope);
 const key='xile.world63.visual-return.v1:'+snap.visualReturnScope,pose={version:1,mode:'national-63',scene:'street',...cabLegs[0].point};
 await page.addInitScript(({key,pose})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(pose))},{key,pose});
 await page.goto(origin+'/open-world');
 await page.waitForFunction(p=>{const d=document.querySelector('#game')?.dataset;return Math.abs(+d?.x-p.x)<2&&Math.abs(+d?.y-p.y)<2},cabLegs[0].point,{timeout:45000});
 assert.equal(await page.locator('body').getAttribute('data-world63-cab-pilot'),'');
 // This is an isolated, approved starting-location fixture; regular live
 // presence must arrive via the actual map client, never direct fixture write.
 await page.waitForFunction(()=>!!document.querySelector('#travel'),{},{timeout:15000});
 await page.evaluate(()=>document.querySelector('#travel').showModal());
 await page.getByRole('button',{name:'独立叫车试点 · 银杏路 / 大学路'}).click({timeout:20000});
 await page.getByRole('button',{name:'出租车 → 大学路'}).click({timeout:20000});
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('dialog[open] p')).some(p=>p.textContent.includes('正在接驾')||p.textContent.includes('车辆已到')),{},{timeout:15000});
 console.log('actual map pilot call accepted',requests.slice(-4));
 const called=await (await edge.fetch(new Request(origin+'/api/world/world63/cab-pilot',{headers:hdr}),env)).json();
 advance+=Math.max(0,called.journey.plan.until-clock().motionMs)+500;
 await page.getByRole('button',{name:'确认上车并扣 6 联邦币'}).click({timeout:20000});
 await page.waitForFunction(()=>document.querySelector('#game')?.dataset.passenger==='出租车试点',{},{timeout:20000});
 const p1=await page.evaluate(()=>({x:+game.dataset.x,y:+game.dataset.y}));
 await page.waitForFunction(p=>Math.hypot(+game.dataset.x-p.x,+game.dataset.y-p.y)>6,p1,{timeout:20000});
 const p2=await page.evaluate(()=>({x:+game.dataset.x,y:+game.dataset.y}));
 const board=await(await edge.fetch(new Request(origin+'/api/world/world63/cab-pilot',{headers:hdr}),env)).json();
 assert.equal(board.balance,24);
 await page.reload();await page.waitForFunction(()=>document.querySelector('#game')?.dataset.passenger==='出租车试点',{},{timeout:45000});
 console.log('actual map passenger movement and refresh',p1,p2,await page.evaluate(()=>({x:+game.dataset.x,y:+game.dataset.y})));
 assert.equal(digest(formal.db),before);
 console.log('browser request evidence',requests.slice(-15));
 assert.ok(!errors.some(x=>/cab-pilot|Content Security Policy/.test(x)),JSON.stringify(errors));
 await context.close();
}finally{await browser?.close();server.close();formal.db.close();pilot.db.close()}
