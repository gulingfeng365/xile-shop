const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const {chromium}=require('playwright');
const path=require('node:path');
const site=path.resolve(__dirname,'../../../site');
const id='qa-stations';
const good={id:'north',registered:30,cast:20,valid:20,turnoutBp:6667,yesShareBp:5500,noShareBp:4500};
const small={...good,id:'small',cast:1,valid:1};
const wrong={...good,id:'<script>'};
const s=(phase,completed,results,extra={})=>({id,available:true,source:'official',phase,stations:{total:3,completed,results},refreshAfterMs:5000,...extra});
const events=[s('open',2,[good]),s('counting',1,[good]),s('counting',1,[wrong]),s('certified',3,[good,small],{certificationVerified:true}),s('certified',3,[good],{certificationVerified:true,internalCounter:500})];
let cursor=0;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/api/governance/referendums/'+id+'/progress'){
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify(events[Math.min(cursor++,events.length-1)]));return;
 }
 const file=path.basename(url.pathname)+ (url.pathname==='/referendum-count'?'.html':'');
 if(!new Set(['referendum-count.html','referendum-count.js','referendum-count.css']).has(file)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html;charset=utf-8');
 fs.createReadStream(path.join(site,file)).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.XILE_CHROMIUM||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const failures=[];page.on('pageerror',err=>failures.push(err.message));
  await page.goto(base+'/referendum-count?id='+id);
  await page.getByText('正在投票，截止后公布计票。',{exact:true}).waitFor();
  assert.equal(await page.locator('#station-list li').count(),0);
  await page.getByText('已完成 1 / 3 个投票站。正在核验各投票站。',{exact:true}).waitFor();
  assert.equal(await page.locator('#station-list li').count(),1);
  await page.getByText('55.00%',{exact:true}).waitFor();
  await page.getByText('上次核验：已完成 1 / 3 个投票站。暂时无法更新。',{exact:true}).waitFor();
  assert.equal(await page.locator('#station-list li').count(),1);
  await page.getByText('已完成 3 / 3 个投票站。结果已确认。',{exact:true}).waitFor({timeout:26000});
  assert.equal(await page.locator('#station-list li').count(),1);
  assert.equal(await page.getByText('500',{exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.deepEqual(failures,[]);
  const desktop=await browser.newPage({viewport:{width:1440,height:900}});
  await desktop.goto(base+'/referendum-count?id='+id);
  await desktop.getByText('已完成 3 / 3 个投票站。结果已确认。',{exact:true}).waitFor();
  assert.equal(await desktop.evaluate(()=>document.documentElement.scrollWidth),1440);
  const invalid=await browser.newPage();
  await invalid.goto(base+'/referendum-count?id=one&id=two');
  await invalid.getByText('请从公投公告进入计票页。',{exact:true}).waitFor();
  console.log('Browser checks passed: roll-in, strict post-close gating, snapshot fallback, small-station privacy, mobile + desktop, invalid links.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
