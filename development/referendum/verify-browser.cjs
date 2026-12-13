const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), http=require('node:http');
const {chromium}=require('playwright-core');
const pageFiles=path.resolve('stage');
(async()=>{
 const server=http.createServer(async(req,res)=>{
  if(req.url.startsWith('/api/')){
   res.setHeader('Content-Type','application/json');
   res.end(JSON.stringify({serverNow:new Date().toISOString(),clock:'server-utc',configured:true,authenticated:false,voterTag:null,canPublish:false,elections:[]}));return;
  }
  const url=new URL(req.url,'http://localhost').pathname;
  const p=path.join(pageFiles,url+(url.includes('.')?'':'.html'));
  try {res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(p));}
  catch{res.statusCode=404;res.end('');}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:'/tmp/parl41/chromium',args:['--no-sandbox']});
 const base='http://127.0.0.1:'+server.address().port;
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[];p.on('pageerror',e=>errors.push(e));
  await p.goto(base+'/elections');
  await p.getByRole('heading',{name:'暂无选举或公投公告'}).waitFor();
  assert.equal(await p.locator('#referendum-admin').isVisible(),false);
  let submission;
  await p.route('**/api/elections',r=>r.fulfill({json:{serverNow:new Date().toISOString(),clock:'server-utc',configured:true,authenticated:true,voterTag:'f'.repeat(64),canPublish:true,elections:[]}}));
  await p.route('**/api/elections/referendum',r=>{submission=r.request().postDataJSON();return r.fulfill({status:201,json:{ok:true,id:'test'}})});
  await p.reload();
  await p.locator('#referendum-admin summary').click();
  await p.getByLabel('标题').fill('图书馆延长开放时间');
  await p.getByLabel('开始时间').fill('2027-01-10T09:30');
  await p.getByLabel('截止时间').fill('2027-01-10T17:30');
  await p.screenshot({path:'referendum-mobile.png',fullPage:true});
  p.once('dialog',d=>d.accept());
  await p.getByRole('button',{name:'发布公投'}).click();
  await p.getByText('已发布。',{exact:true}).waitFor();
  assert.deepEqual([submission.opensAt,submission.closesAt,submission.options],['2027-01-10T01:30:00.000Z','2027-01-10T09:30:00.000Z',['赞成','反对']]);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  console.log('PASS: real Chromium touch layout, guest hidden, owner reveal and submit, UTC+8 conversion, no horizontal overflow. API mocked for UI test.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
