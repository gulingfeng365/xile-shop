const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const site=path.resolve(__dirname,'../../../site');
const tag='f'.repeat(64),ref={id:'c38-ref-books',title:'开放图书馆'};
const snapshot={clock:'server-utc',serverNow:'2025-02-02T00:00:00Z',voterTag:tag,authenticated:true,configured:true,canPublish:true,elections:[],officialReferendums:[ref]};
const origin='https://local.invalid',progress='/api/governance/referendums/'+ref.id+'/progress';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.XILE_CHROMIUM||undefined,args:['--no-sandbox']});
 try{
  const page=await b.newPage({viewport:{width:390,height:844}});
  const writes=[],errors=[];let state,record,mode;
  page.setDefaultTimeout(4000);page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url()),p=u.pathname;
   if(u.origin!==origin){errors.push('wrong-origin');return r.abort();}
   if(p==='/api/elections'&&req.method()==='GET')return r.fulfill({json:state});
   if(p===progress&&req.method()==='GET')return r.fulfill({json:record});
   if(p==='/api/admin/governance/referendums/'+ref.id+'/revoke'&&req.method()==='POST'){
    writes.push({body:req.postData(),tag:req.headers()['x-xile-civic-session'],query:u.search});
    return r.fulfill({status:mode.status,json:mode.json});
   }
   if(['/elections','/elections.js','/referendum-admin.js','/elections.css','/civic-digest.css'].includes(p))
    return r.fulfill({path:path.join(site,p==='/elections'?'elections.html':p)});
   return r.fulfill({status:204,body:''});
  });
  async function go(s={},r={}){
   state={...snapshot,...s};record={id:ref.id,source:'official',available:true,phase:'open',...r};
   await page.goto(origin+'/elections');await page.waitForLoadState('networkidle');
  }
  const button=page.getByRole('button',{name:'撤销公投：开放图书馆'});
  for(const [s,r] of [[{canPublish:false},{}],[{authenticated:false},{}],[{},{source:'test'}],[{},{phase:'cancelled'}],[{},{phase:'certified',certificationVerified:true}]]){
   await go(s,r);assert.equal(await button.count(),0);
  }
  await go();page.once('dialog',d=>d.dismiss());await button.click();assert.equal(writes.length,0);
  for(const [status,json,notice] of [[403,{},'没有撤销权限'],[409,{},'结果已经确认'],[503,{},'撤销服务暂不可用'],[200,{ok:true},'未能确认撤销结果'],[200,{ok:true,revoked:true,replayed:false},'已保留'],[200,{ok:true,revoked:true,replayed:true},'已保留']]){
   await go();mode={status,json};let msg='';page.once('dialog',d=>{msg=d.message();return d.accept();});await button.click();
   await page.locator('#election-list').getByText(new RegExp(notice)).waitFor();
   assert(msg.includes(ref.title)&&msg.includes(ref.id));assert.deepEqual(writes.at(-1),{body:null,tag,query:''});
   if(json.revoked){assert.equal(await button.count(),0);assert.equal(await page.locator('#election-list a').count(),0);}
   else assert(await button.isDisabled());
  }
  assert.deepEqual(errors,[]);assert.equal(writes.length,6);
  console.log('PASS: 5 ineligible / invalid states; dismissed confirmation; 403, 409, 503 and malformed response; initial and replayed withdrawal. No live traffic.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
