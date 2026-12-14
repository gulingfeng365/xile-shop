// Run with XILE_SITE=/path/to/site XILE_CHROMIUM=/path/to/chromium node official-ballot-ux-flow.cjs
// All traffic is intercepted. Official protocol indicators describe synthetic fixtures only.
const { chromium }=require('playwright');
const {resolve}=require('node:path');
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const base=process.env.XILE_SITE||resolve(__dirname,'../../../site');
const shell=readFileSync(resolve(base,'referendum-count.html'),'utf8');
const script='official-civic-entry-ballot.js';
const prefix='https://ballot.invalid',id='c38-ref-example-1024',endpoint='/api/governance/referendums/'+id+'/';
const pageShell=shell.includes(script)?shell:shell.replace('</head>','<script type="module" src="/'+script+'"></script></head>');
const registered=25000000;
const group=(registered,yes,no)=>({registered,yes,no,valid:yes+no,cast:yes+no,blank:0,invalid:0,abstain:registered-yes-no});
const row=(n,total)=>{
 const extra=n===0?1:0, cast=10000+extra, yes=5000+extra;
 const enrolled=Math.floor(registered/total)+(n<registered%total?1:0)+extra;
 const yesShareBp=Math.round(10000*yes/cast);
 return {id:'S-'+String(n+1).padStart(4,'0'),registered:enrolled,cast,valid:cast,yes,no:5000,blank:0,invalid:0,abstain:enrolled-cast,
  turnoutBp:Math.round(10000*cast/enrolled),yesShareBp,noShareBp:10000-yesShareBp};
};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.XILE_CHROMIUM||undefined,args:['--no-sandbox']});
 const report={shellHasBallot:shell.includes(script),fixtureInjectsModule:shell!==pageShell,checks:[],anomalies:[]};
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  page.setDefaultTimeout(5500);
  let data,ballot;
  const writes=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==prefix) {errors.push('Unexpected origin');return route.abort();}
    if(u.pathname==='/referendum-count')return route.fulfill({contentType:'text/html;charset=utf-8',body:pageShell});
    if(['/referendum-count.js','/referendum-count.css','/'+script].includes(u.pathname))return route.fulfill({path:resolve(base,u.pathname.slice(1))});
    if(u.pathname===endpoint+'progress'&&req.method()==='GET')return route.fulfill({json:data});
    if(u.pathname===endpoint+'ballot'&&req.method()==='GET')return route.fulfill({json:ballot});
    if(u.pathname===endpoint+'ballot'&&req.method()==='POST'){
      writes.push(req.postDataJSON());
      if(data.phase!=='open')return route.fulfill({status:409,json:{ok:false}});
      ballot.hasVoted=true;return route.fulfill({json:{ok:true}});
    }
    return route.fulfill({status:404,body:''});
  });
  const form=page.locator('#official-ballot form'),result=page.locator('#national-result');
  const start=async phase=>{
    data={id,phase,source:'official',available:true,refreshAfterMs:60000};
    ballot={...data,sessionTag:'a'.repeat(64),title:'图书馆延时开放',eligible:true,hasVoted:false,options:[{id:'n',label:'反对'},{id:'y',label:'赞成'}]};
    await page.goto(prefix+'/referendum-count?id='+id);
    await page.waitForLoadState('networkidle');
  };
  const change=async (delta,text)=>{
    data={...data,...delta};ballot.phase=data.phase;
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await page.locator('#count-status').filter({hasText:text}).waitFor();
  };
  for(const total of [128,1024]){
    await start('open');await form.waitFor();
    assert.equal(await result.count(),0);
    const before=writes.length,btn=form.locator('button');
    await form.getByLabel('赞成').check();
    let message='';page.once('dialog',d=>{message=d.message();return d.dismiss();});await btn.click();
    assert.match(message,/图书馆延时开放[\s\S]*赞成/);assert.equal(writes.length,before);
    page.once('dialog',d=>d.accept());await btn.click();await page.getByText('你的选票已登记。',{exact:true}).waitFor();
    assert.equal(writes.length,before+1);assert.equal(writes.at(-1).optionId,'y');
    const player=group(1,1,0),half=total/2;
    const stations=n=>({total,completed:n,results:Array.from({length:n},(_,i)=>row(i,total))});
    await change({phase:'counting',player,politicalNpc:group(registered,5000*half,5000*half),stations:stations(half)},'正在核验');
    assert.match(await result.innerText(),/非最终结果/);
    const stop=group(registered,5000*total,5000*total),combined=group(registered+1,5000*total+1,5000*total);
    const full=stations(total);
    for (const k of Object.keys(combined)) assert.equal(full.results.reduce((v,row)=>v+row[k],0),combined[k]);
    await change({phase:'counted-awaiting-certification',politicalNpc:stop,combined,stations:full},'等待正式确认');
    assert.match(await result.innerText(),/等待确认/);
    await change({phase:'certified',certificationVerified:true,outcome:'does-not-pass'},'暂时无法更新');
    assert.match(await result.innerText(),/等待确认/);
    await change({phase:'certified',certificationVerified:true,outcome:'pass'},'结果已确认');
    assert.equal(await page.locator('#count-meter').evaluate(m=>m.value),total);
    assert.match(await result.innerText(),/全国结果 · 通过/);
    assert((await result.innerText()).includes((5000*total+1).toLocaleString('zh-CN')));
    report.checks.push({total,firstCount:half,finalCount:total,cast:combined.cast,yes:combined.yes,no:combined.no,oneVoteMargin:true,conflictingOutcomeBlocked:true});
  }
  await start('scheduled');await change({phase:'open'},'正在投票');await page.waitForTimeout(200);
  if(!await form.isVisible())report.anomalies.push('scheduled->open: ballot form did not appear without a reload');
  await start('open');await form.waitFor();await change({phase:'cancelled'},'已撤销');await page.waitForTimeout(200);
  if(await form.isVisible())report.anomalies.push('open->cancelled: ballot form still visible');
  await start('open');await form.waitFor();await change({phase:'awaiting-close'},'投票已截止');await page.waitForTimeout(200);
  if(await form.isVisible())report.anomalies.push('open->awaiting-close: ballot form still visible');
  assert.deepEqual(errors,[]);report.syntheticWrites=writes.length;
  console.log(JSON.stringify(report,null,2));
  if(report.anomalies.length||!report.shellHasBallot)process.exitCode=2;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

