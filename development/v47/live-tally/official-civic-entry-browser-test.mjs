import {createRequire} from 'node:module'; const {chromium}=createRequire(import.meta.url)('playwright');
import {fileURLToPath} from 'node:url';
const site=fileURLToPath(new URL('../../../site',import.meta.url));
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base='https://civic.invalid';
const browser=await chromium.launch({executablePath:process.env.XILE_CHROMIUM||undefined,args:['--no-sandbox']});
try{
const page=await browser.newPage({viewport:{width:390,height:844}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const legacy={id:'ref-legacy',title:'旧场次',kind:'referendum',stage:'closed',opensAt:'2025-01-01T00:00:00Z',closesAt:'2025-01-02T00:00:00Z',eligible:false,hasVoted:false,registered:10,cast:1,options:[{id:'a',label:'赞成',votes:1},{id:'b',label:'反对',votes:0}]};
const ref={id:'c38-ref-a1',title:'<b>文化图书馆</b>'};
const snap={serverNow:'2025-01-03T00:00:00Z',clock:'server-utc',configured:true,authenticated:false,voterTag:null,canPublish:false,elections:[legacy]};
let x={source:'official',available:true,id:ref.id,phase:'counting',stations:{total:50,completed:1,results:[{id:'A01',valid:18,cast:20,turnoutBp:5000,yesShareBp:5000,noShareBp:5000}]}};
const player={registered:2,cast:2,valid:2,yes:1,no:1,blank:0,invalid:0,abstain:0};
const politicalNpc={registered:25000000,cast:10000000,valid:10000000,yes:5000001,no:4999999,blank:0,invalid:0,abstain:15000000};
const combined=Object.fromEntries(Object.keys(player).map(k=>[k,player[k]+politicalNpc[k]]));
Object.assign(x,{player,politicalNpc});
const paths=[];
await page.route('**/*',async r=>{
 const u=new URL(r.request().url()),p=u.pathname;
 if(r.request().method()!=='GET'||u.origin!==base){errors.push('unexpected request');return r.abort();}
 if(p==='/api/elections')return r.fulfill({json:snap});
 if(p.startsWith('/api/')){paths.push(p);return r.fulfill({status:x.status||200,json:x});}
 if(!/^\/(?:elections|referendum-count)(?:\.(?:js|css))?$|^\/(?:referendum-admin\.js|civic-digest\.css)$/.test(p))return r.fulfill({status:204,body:''});
 const file=site+p+(p.endsWith('.css')||p.endsWith('.js')?'':'.html');
 return fs.existsSync(file)?r.fulfill({path:file}):r.fulfill({status:204,body:''});
});
const go=async()=>{await page.goto(base+'/elections');await page.waitForLoadState('networkidle');};
const link=page.locator('a[href^="/referendum-count"]');
await go();assert.equal(paths.length,0);assert.equal(await link.count(),0);assert.match(await page.locator('.cd-scope').innerText(),/不含 NPC/);
snap.officialReferendums=[ref,ref,{id:'c38-ref-../bad',title:'bad'}];await go();assert.equal(await link.count(),1);assert.match(await page.locator('.cd-scope').innerText(),/不含 NPC/);
assert.equal(await page.locator('#election-list h2 b').count(),0);
assert.deepEqual(paths,['/api/governance/referendums/c38-ref-a1/progress']);
await page.selectOption('#cd-kind','election');assert.equal(await link.isVisible(),false);
await page.selectOption('#cd-kind','referendum');await link.click();await page.waitForSelector('#station-list li');
assert.match(await page.locator('#count-status').innerText(),/1 \/ 50 个投票站/);
assert.match(await page.locator('#station-list').innerText(),/投票站 A01/);
assert.equal(page.url(),base+'/referendum-count?id=c38-ref-a1');
console.log('legacy + filter + same-origin station navigation OK');
const good={...x};snap.elections=[];
for (const change of [{source:'test'},{id:'c38-ref-mismatch'},{available:false},{phase:'certified',certificationVerified:false},{phase:'cancelled'},{status:503}]) {
 x={...good,...change};await go();assert.equal(await link.count(),0,JSON.stringify(change));
}
x={...good,phase:'certified',certificationVerified:true};await go();assert.equal(await link.count(),1);assert.equal(await page.locator('#election-empty').isVisible(),false);
assert.deepEqual(errors,[]);console.log('6 closed failure paths + verified certificate + no uncaught errors OK');
assert.equal(await page.locator('#national-result').count(),0);
x={...good,phase:'open',combined,certificationVerified:true,outcome:'pass'};
const target=base+'/referendum-count?id='+ref.id;
await page.goto(target);await page.getByText('正在投票，截止后公布计票。').waitFor();assert.equal(await page.locator('#national-result').count(),0);
x={...good,phase:'counting'};await page.goto(target);
assert.match(await page.locator('#national-result').innerText(),/非最终结果/);
assert.match(await page.locator('#national-result').innerText(),/NPC：赞成 5,000,001/);
assert.equal(await page.locator('#national-result').getByText('通过',{exact:true}).count(),0);
x={...good,phase:'certified',combined,certificationVerified:true,outcome:'does-not-pass'};
await page.goto(target);await page.getByText('暂时无法核验计票进度，稍后重试。').waitFor();assert.equal(await page.locator('#national-result').count(),0);
x={...x,outcome:'pass',combined:{...combined,registered:30000000}};
await page.goto(target);await page.getByText('暂时无法核验计票进度，稍后重试。').waitFor();assert.equal(await page.locator('#national-result').count(),0);
x={...x,combined,stations:null,refreshAfterMs:5000};
await page.goto(target);await page.getByText('全国结果 · 通过').waitFor();
assert.match(await page.locator('#national-result').innerText(),/25,000,002/);
assert.match(await page.locator('#national-result').innerText(),/玩家：赞成 1/);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
x={...x,stations:good.stations};
await page.getByText('已完成 1 / 50 个投票站。结果已确认。',{exact:true}).waitFor({timeout:12000});
x={...x,stations:{...good.stations,completed:50}};
await page.getByText('已完成 50 / 50 个投票站。结果已确认。',{exact:true}).waitFor({timeout:15000});
assert.deepEqual(errors,[]);
console.log('C38 secret preclose + partial + mismatch + outcome + delayed stations null→1/50→50/50 OK');
}finally{await browser.close();}
