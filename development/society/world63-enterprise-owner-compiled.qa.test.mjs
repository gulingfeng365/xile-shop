// Offline only. Run default model gate with CITY_NATIONAL=1. For exact
// compiled integration: prepare old active Worker SHA and its unmodified
// pilot module beside it; use tools/world63-enterprise-staffing-main-patch.mjs
// to construct candidate. Set XILE_ENTERPRISE_OLD_WORKER / NEW_WORKER to
// absolute paths, optionally XILE_ENTERPRISE_BROWSER=1 and XILE_CHROMIUM_PATH.
// Browser fixture renders native packed counter with genuine compiled
// read response; it is not an official website or completed pathfinding test.
// All banks, sessions, world and time here are freshly isolated fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from './preview.mjs';
import {create,act,advance} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';
import {districtSites,builds} from '../../site/city2d-development.js';
import {streetTop,streetInset} from '../../site/city2d-grid.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {openingCapital,orderCost} from '../../site/city2d-enterprise.js';
import {ownerEnterpriseStaffingReview} from './world63-occupation-market-feedback.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const oldPath=process.env.XILE_ENTERPRISE_OLD_WORKER,newPath=process.env.XILE_ENTERPRISE_NEW_WORKER;
const load=async p=>p?import(pathToFileURL(p).href):null;
const site=districtSites.find(s=>s.city===2&&s.slot===2),door=site.id;
const board={room:'street',x:site.i*840+180,y:streetTop(site.j)+streetInset(site.j)+520};
const counter={room:door+':1',x:420,y:250};
const buildDuration=30*60_000;
const SHA=b=>createHash('sha256').update(b).digest('hex');
const seq=()=>{
 const {db,XILE_DB}=sandbox();return {db,XILE_DB};
};
function makeShop({owner,other},withCost){
 const s=create(0);s.people[owner.id]={...newBlankPlayer(),cid:'owner-qa-isolated',generation:1};
 s.people[other.id]={...newBlankPlayer(),cid:'visitor-qa-isolated',generation:1};
 const issue=(type,fields,at=counter,person=owner)=>act(s,person.id,{type,id:door,...fields},null,at);
 assert.equal(s.development?.[door],undefined);
 // No seed of finished building, stock, registered owner, book or revenue.
 assert.equal(issue('develop',{kind:1},board),-builds[1].cost);
 assert.equal(s.development[door].phase,'building');
 assert.equal(s.development[door].until,buildDuration);
 assert.throws(()=>issue('enterprise',{op:'register'}),/已竣工/);
 advance(s,buildDuration-1);assert.equal(s.development[door].phase,'building');
 advance(s,buildDuration);assert.equal(s.development[door].phase,'open');
 assert.equal(issue('enterprise',{op:'register'}),-openingCapital);
 assert.equal(s.enterprises[door].owner,owner.id);assert.equal(s.enterprises[door].pnl.period,null);
 assert.equal(ownerEnterpriseStaffingReview(s,{door,actor:owner.id}).status,'no-recorded-closed-period');
 assert.equal(issue('enterprise',{op:'open'}),0);
 assert.equal(s.enterprises[door].pnl.period,0);
 if(withCost){
  assert.equal(issue('enterprise',{op:'order'}),0);assert.equal(s.enterprises[door].cash,openingCapital-orderCost);
  assert.ok(s.enterprises[door].delivery);
  advance(s,s.enterprises[door].delivery.due);assert.equal(s.enterprises[door].stock,6);
  // Close the fixture counter to avoid any fabricated/forced customer.
  assert.equal(issue('enterprise',{op:'close'}),0);
 }
 advance(s,shiftMs);assert.equal(s.enterprises[door].pnl.period,1);
 if(withCost){assert.equal(issue('enterprise',{op:'open'}),0);}
 const result=ownerEnterpriseStaffingReview(s,{door,actor:owner.id});
 assert.equal(result.status,'recorded-closed-period');assert.equal(result.recordedNetProfit,withCost?-48:0);
 assert.equal(result.recordedSales,0);assert.equal(result.approvedPositions,null);assert.equal(result.approvedWageBudget,null);
 return {s,result,door,buildCost:builds[1].cost,registerCapital:openingCapital};
}
async function seed({db,XILE_DB},s){
 XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(0),...writeState(XILE_DB,s,7)]);
}
const readCounts=db=>({changes:db.prepare('SELECT total_changes() n').get().n,worldSha:SHA(db.prepare('SELECT body FROM society_world').get().body),version:db.prepare('SELECT version FROM society_world').get().version,
 receipts:db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,positions:db.prepare('SELECT COUNT(*) n FROM society_presence').get().n});
function req(path,{token,mode='national-63'}={}){return new Request('https://isolated-enterprise-qa.invalid'+path,{headers:{...(token?{cookie:'__Host-xile_session='+token}:{}),'X-Xile-Map-Mode':mode}})}

test('ordinary existing national model builds actual unseeded retail site, registers and closes a truly observed no-sales period',async()=>{
 const db=seq(),owner=await guest(db.db,360),other=await guest(db.db,100),x=makeShop({owner,other},false);
 assert.equal(x.buildCost+x.registerCapital,360);
 assert.equal(x.result.profitReferenceShifts,0);
 assert.equal(x.s.enterprises[door].cash,120);assert.equal(x.s.enterprises[door].priceHistory[0].source,'register');
 console.log(JSON.stringify({fixture:'actual model actions',cost:360,buildingWorldMs:buildDuration,nextClosureWorldMs:shiftMs,recordedSales:0,net:0,ownerOnly:true,formalWrites:0}));
 db.db.close();
});

test('exact old and candidate compiled Worker HTTP GET compare on genuine closed model book; guest/executive/forged UID cannot read',
 {skip:!oldPath||!newPath},async()=>{
 const old=(await load(oldPath)).default,app=(await load(newPath)).default;
 const fixture=seq(),{db,XILE_DB}=fixture,owner=await guest(db,360),other=await guest(db,100),{s,result}=makeShop({owner,other},true);
 s.enterprises[door].executives.push(other.id);s.enterprises[door].staffingReview={untrusted:true};
 await seed(fixture,s);
 const before=readCounts(db),clock={worldMs:s.now,rate:0,paused:true,revision:3,offsetMinutes:480};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const api='/api/world/world63/society';
 const oldOwner=await old.fetch(req(api,{token:owner.token}),env);assert.equal(oldOwner.status,200);
 const newOwner=await app.fetch(req(api,{token:owner.token}),env);assert.equal(newOwner.status,200);
 const plain=(await oldOwner.json()).enterprises[door],fresh=(await newOwner.json()).enterprises[door];
 assert.equal(plain.staffingReview.untrusted,true);assert.deepEqual(fresh.staffingReview,result);
 const strip=x=>{const {staffingReview,...rest}=x;return rest};assert.deepEqual(strip(plain),strip(fresh));
 assert.equal(fresh.staffingReview.formalChange,false);assert.equal(fresh.staffingReview.recommendedHires,null);
 const oldGuest=await old.fetch(req(api+'?uid='+encodeURIComponent(owner.id),{token:other.token}),env);
 const newGuest=await app.fetch(req(api+'?uid='+encodeURIComponent(owner.id),{token:other.token}),env);
 assert.equal(oldGuest.status,200);assert.equal(newGuest.status,200);
 const otherBook=(await newGuest.json()).enterprises[door];assert.deepEqual(otherBook,(await oldGuest.json()).enterprises[door]);
 assert.equal(otherBook.staffingReview,undefined);assert.equal(otherBook.pnl,undefined);assert.equal(otherBook.mine,undefined);
 assert.equal((await app.fetch(req(api,{token:owner.token,mode:'legacy-3'}),env)).status,403);
 assert.equal((await app.fetch(req(api),env)).status,401);
 const asset=await app.fetch(req('/world63-assets/city2d-enterprise.js'),env);
 assert.equal(asset.status,200);assert.match(asset.headers.get('Cache-Control'),/no-store/);
 const assetHash=SHA(Buffer.from(await asset.arrayBuffer()));assert.equal(assetHash,process.env.XILE_ENTERPRISE_ASSET_SHA||'5f292c6d4d3c8ca56cc9f8032340c873d20b2af9b14da49a0c0b05f0ecfd21da');
 assert.equal((await app.fetch(req('/api/world/world63/pop-pilot',{token:owner.token}),env)).status,404);
 assert.deepEqual(readCounts(db),before);
 console.log(JSON.stringify({fixture:'actual compiled GET API and packed assets',oldMainSha:SHA(readFileSync(oldPath)),newMainSha:SHA(readFileSync(newPath)),assetHash,owner:true,guestAndExecutivePrivate:true,
 net:result.recordedNetProfit,actualCost:48,formalWrites:0,preparedVersion:7}));
 db.close();
});

test('real Chromium reads the exact compiled owner route and packed counter; read-only expanding cannot make a write',
 {skip:process.env.XILE_ENTERPRISE_BROWSER!=='1'||!newPath},async t=>{
 const {createServer}=await import('node:http');
 const {createRequire}=await import('node:module');
 const {chromium}=createRequire(import.meta.url)('playwright');
 const app=(await load(newPath)).default,fixture=seq(),{db,XILE_DB}=fixture,owner=await guest(db,360),other=await guest(db,100),{s}=makeShop({owner,other},true);
 s.enterprises[door].executives.push(other.id);await seed(fixture,s);
 const before=readCounts(db),clock={worldMs:s.now,rate:0,paused:true,revision:3,offsetMinutes:480};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const api='/api/world/world63/society';let origin,writes=0,reads=0;
 const markup=`<!doctype html><html lang="zh-CN" data-nation="63"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/world63-assets/city2d.css"><dialog id="placeNote" aria-labelledby="title"><h2 id="title"></h2><p id="body"></p><div id="rides"></div><a id="visit"></a><form method="dialog"><button autofocus>返回</button></form></dialog><script type="module">import {shopCounter} from '/world63-assets/city2d-enterprise.js?v=w63owner2-r149-pr71'; const get=id=>document.getElementById(id),modal=get('placeNote'),button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b}; const res=await fetch('${api}',{headers:{'X-Xile-Map-Mode':'national-63'}}); if(!res.ok)throw Error('GET failed '+res.status);const data=await res.json();window.testActionWrites=0; shopCounter({id:${JSON.stringify(door)},kind:1,button,title:get('title'),body:get('body'),actions:get('rides'),modal,society:{tradeSnapshot:()=>data,compete:()=>{window.testActionWrites++;throw Error('unexpected action')}}});modal.showModal();window.counterReady=true;</script></html>`;
 const server=createServer(async(req,res)=>{try{
  const url=new URL(req.url,origin);let response;
  if(!['GET','HEAD'].includes(req.method)){writes++;response=new Response('fixture read-only',{status:405})}
  else if(url.pathname==='/isolated-counter'){
   const who=url.searchParams.get('role')==='owner'?owner:other;
   response=new Response(markup,{headers:{'Content-Type':'text/html;charset=utf-8','Set-Cookie':'__Host-xile_session='+who.token+'; Secure; HttpOnly; SameSite=Lax; Path=/'}})
  }else{
   response=await app.fetch(new Request(url,{method:req.method,headers:req.headers}),env);
   if(url.pathname===api)reads++;
  }
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end('isolated fixture error');console.error(e.name,e.message?.slice(0,160))}});
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
 origin='http://127.0.0.1:'+server.address().port;
 t.after(()=>new Promise(resolve=>{server.closeAllConnections?.();server.close(resolve)}));
 let browser=await chromium.launch({headless:true,executablePath:process.env.XILE_CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 t.after(async()=>browser.close());
 for(const viewport of[{width:320,height:640},{width:390,height:844},{width:1280,height:820}]){
  const ctx=await browser.newContext({viewport,isMobile:viewport.width<500,hasTouch:viewport.width<500});
  await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/isolated-counter?role=owner');await page.waitForFunction(()=>window.counterReady===true);
  const body=page.locator('#body'),toggle=page.getByRole('button',{name:'查看用工建议（只读）'});
  assert.equal(await toggle.isVisible(),true);assert.doesNotMatch(await body.innerText(),/用工与工资预算/);
  const count=reads;await toggle.click();assert.match(await body.innerText(),/净盈亏 -48 联邦币/);
  assert.match(await body.innerText(),/已记成交 0 笔/);assert.match(await body.innerText(),/未满足需求未记录/);
  assert.match(await body.innerText(),/批准工资预算未核实/);assert.match(await body.innerText(),/非可用预算、非招聘名额/);
  const bounds=await page.locator('#placeNote').evaluate(el=>({l:el.getBoundingClientRect().left,r:el.getBoundingClientRect().right,scroll:el.scrollWidth,client:el.clientWidth}));
  assert.ok(bounds.l>=-1&&bounds.r<=viewport.width+1&&bounds.scroll<=bounds.client+2,JSON.stringify(bounds));
  await page.getByRole('button',{name:'收起用工建议'}).click();assert.doesNotMatch(await body.innerText(),/用工与工资预算/);
  assert.equal(reads,count);assert.equal(await page.evaluate(()=>window.testActionWrites),0);
  await page.goto(origin+'/isolated-counter?role=visitor');await page.waitForFunction(()=>window.counterReady===true);
  assert.equal(await toggle.count(),0);assert.doesNotMatch(await body.innerText(),/用工与工资预算|净盈亏/);
  assert.deepEqual(errors,[]);await ctx.close();
  console.log(JSON.stringify({browser:'Chromium',viewport,compiledOwnerApi:true,ownerToggle:true,nonOwnerExecutiveHidden:true,readOnlyToggleNetworkCalls:0,horizontalOverflow:false,localFixture:true}));
 }
 assert.equal(writes,0);assert.deepEqual(readCounts(db),before);db.close();
});

test('real compiled same-origin normal service actions charge exactly 240+120 from isolated bank, then close a true no-sales period',
 {skip:!newPath},async()=>{
 const app=(await load(newPath)).default,fixture=seq(),{db,XILE_DB}=fixture,owner=await guest(db,360),other=await guest(db,100),s=create(0);
 // Existing nationwide world has already created native local businesses.
 // Fresh tick 1 append-only recruits hit the pre-existing non-death guard;
 // exercise a later ordinary period with stable current roster instead.
 advance(s,shiftMs);const startingWorld=s.now;
 assert.equal(new Set(s.firms.filter(f=>f.founder!=null||f.collective).map(f=>f.city)).size,63);
 s.people[owner.id]={...newBlankPlayer(),cid:'owner-qa-isolated',generation:1};
 s.people[other.id]={...newBlankPlayer(),cid:'visitor-qa-isolated',generation:1};
 await seed(fixture,s);
 const clock={worldMs:startingWorld,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:0};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const api='/api/world/world63/society',base='https://isolated-enterprise-qa.invalid';
 // Fixture represents the already-authoritative position at exact native
 // action points. It is not evidence of walking a real browser there.
 const at=where=>db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(owner.id,'isolated-account',where.room,Math.round(where.x),Math.round(where.y),0,Date.now());
 const post=async command=>{
  const response=await app.fetch(new Request(base+api,{method:'POST',headers:{cookie:'__Host-xile_session='+owner.token,'Content-Type':'application/json',origin:base,'X-Xile-Map-Mode':'national-63'},body:JSON.stringify(command)}),env);
  return {status:response.status,body:await response.json()};
 };
 at(board);const made=await post({type:'develop',id:door,kind:1,request:'qa-retail-building'});
 assert.equal(made.status,200,JSON.stringify(made.body.error||made.body.code));assert.equal(made.body.development[door].phase,'building');assert.equal(made.body.account.deposit,120);
 // Simulate the isolated authority clock; do not touch world clock elsewhere.
 clock.worldMs=startingWorld+buildDuration;clock.motionMs=buildDuration/1.5;clock.revision++;
 at(counter);const opened=await post({type:'enterprise',id:door,op:'register',request:'qa-retail-register'});
 assert.equal(opened.status,200,JSON.stringify(opened.body.error||opened.body.code));assert.equal(opened.body.development[door].phase,'open');assert.equal(opened.body.account.deposit,0);
 assert.equal(opened.body.enterprises[door].mine,true);assert.equal(opened.body.enterprises[door].staffingReview.status,'no-recorded-closed-period');
 at(counter);const operating=await post({type:'enterprise',id:door,op:'open',request:'qa-retail-operate'});assert.equal(operating.status,200,JSON.stringify(operating.body.error||operating.body.code));
 clock.worldMs=startingWorld+shiftMs;clock.motionMs=shiftMs/1.5;clock.revision++;
 at(counter);const closing=await post({type:'enterprise',id:door,op:'close',request:'qa-retail-close'});
 assert.equal(closing.status,200,JSON.stringify(closing.body.error||closing.body.code));assert.equal(closing.body.account.deposit,0);
 assert.equal(closing.body.enterprises[door].staffingReview.status,'recorded-closed-period');assert.equal(closing.body.enterprises[door].staffingReview.recordedSales,0);
 assert.equal(closing.body.enterprises[door].staffingReview.recordedNetProfit,0);
 const d=db.prepare('SELECT delta FROM society_receipts WHERE actor=? ORDER BY version').all(owner.id).map(x=>x.delta);assert.deepEqual(d,[-240,-120,0,0]);
 const before=readCounts(db);at(counter);const again=await post({type:'enterprise',id:door,op:'close',request:'qa-retail-close'});
 assert.equal(again.status,200,JSON.stringify(again.body.error||again.body.code));assert.equal(again.body.account.deposit,0);
 const after=readCounts(db);assert.equal(after.receipts,before.receipts);assert.equal(after.version,before.version);
 const otherBank=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(other.id);assert.equal(otherBank.deposit,100);
 console.log(JSON.stringify({fixture:'actual compiled normal HTTP actions with private bank',receiptDeltas:d,personalOutflow:360,finalDeposit:0,otherAccountUnchanged:true,exactReplay:true,worldTime:'private fixture fast-forward',formalWrites:0}));
 db.close();
});
