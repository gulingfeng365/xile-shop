const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const site=path.resolve(__dirname,'../../../site');
const script='official-civic-entry-ballot.js';
const html=fs.readFileSync(path.join(site,'referendum-count.html'),'utf8');
const host='https://ballot.invalid',id='c38-ref-vote1';
const vote='/api/governance/referendums/'+id+'/ballot';
const fixture={id,source:'official',phase:'open',eligible:true,hasVoted:false,title:'开放图书馆',sessionTag:'a'.repeat(64),options:[{id:'z',label:'反对'},{id:'x',label:'赞成'}]};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.XILE_CHROMIUM||undefined,args:['--no-sandbox']});
 try{
  const page=await b.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(4000);
  const writes=[],errors=[];let current,accepted=true;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url()),p=u.pathname;
   if(u.origin!==host)return r.abort();
   if(p==='/referendum-count')return r.fulfill({contentType:'text/html;charset=utf-8',body:html.includes(script)?html:html.replace('</head>','<script type="module" src="/'+script+'"></script></head>')});
   if(p==='/'+script)return r.fulfill({path:path.join(site,script)});
   if(p===vote&&req.method()==='GET')return r.fulfill({json:current});
   if(p===vote&&req.method()==='POST'){
    writes.push(req.postDataJSON());current={...current,hasVoted:accepted};return r.fulfill({json:{ok:true}});
   }
   return r.fulfill({body:'',contentType:'text/javascript'});
  });
  async function go(change={},q='?id='+id){
   current={...fixture,...change};await page.goto(host+'/referendum-count'+q);await page.waitForLoadState('networkidle');
  }
  const form=page.locator('#official-ballot form'),button=form.locator('button');
  for(const bad of [{source:'test'},{id:'other'},{eligible:false},{hasVoted:true},{phase:'cancelled'},{phase:'scheduled'},{options:[]}]){await go(bad);assert.equal(await form.count(),0);}
  await go({},'?id='+id+'&id='+id);assert.equal(await form.count(),0);
  await go();assert(await button.isDisabled());
  await form.getByLabel('赞成').check();
  page.once('dialog',async d=>{assert.match(d.message(),/开放图书馆.*|赞成/);await d.dismiss();});
  await button.click();assert.equal(writes.length,0);
  page.once('dialog',d=>d.accept());await button.click();await page.getByText('你的选票已登记。',{exact:true}).waitFor();
  assert.equal(writes.length,1);assert.deepEqual(Object.keys(writes[0]).sort(),['optionId','requestId','sessionTag']);
  assert.equal(writes[0].optionId,'x');assert.equal(writes[0].sessionTag,fixture.sessionTag);
  assert.match(writes[0].requestId,/^[a-f0-9-]{36}$/);
  accepted=false;await go();await form.getByLabel('反对').check();page.once('dialog',d=>d.accept());await button.click();
  await page.getByText('未确认登记，请刷新后核对。',{exact:true}).waitFor();assert.equal(writes.length,2);
  assert.deepEqual(errors,[]);console.log('PASS: blocked 8 invalid states, explicit dismissal, consent, correct server option and UUID, re-read before receipt.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
