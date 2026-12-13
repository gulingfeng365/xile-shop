/* Playwright alongside the real /neighbors.js + supermarket catalog. No accounts or writes. */
'use strict';
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const stage=path.resolve(process.argv[2]||path.join(__dirname,'../stage'));
const integrated=process.env.INTEGRATED==='1';
const pub=integrated?stage:path.join(__dirname,'site');
const out=path.join(__dirname,integrated?'integrated-evidence':'evidence');fs.mkdirSync(out,{recursive:true});
const bad=[];
const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  if(p==='/favicon.ico')return res.writeHead(204).end();
  if(!/^\/(?:work(?:\.(?:css|html|js))?|(?:cart-badge|neighbors|supermarket-data)\.js|site-nav\.css|item-art\/[a-z0-9-]+\.svg)$/.test(p)||req.method!=='GET'){
    bad.push(p);res.writeHead(404).end();return;
  }
  const filepath=path.join(/^\/work/.test(p)?pub:stage,p==='/work'?'work.html':p);
  if(!fs.existsSync(filepath)){bad.push(filepath);res.writeHead(404).end();return;}
  const mime={'.css':'text/css','.js':'text/javascript','.html':'text/html','.svg':'image/svg+xml'}[path.extname(filepath)];
  res.writeHead(200,{'Content-Type':mime+'; charset=utf-8','Content-Security-Policy':"default-src 'self'; connect-src 'none'; object-src 'none'; frame-ancestors 'none'"}).end(fs.readFileSync(filepath));
});
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const results={files:Object.fromEntries(['work.html','work.js','work.css','neighbors.js','supermarket-data.js'].map(f=>[f,hash(path.join(f.startsWith('work')?pub:stage,f))])),cases:[]};
async function run(){
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--disable-gpu']});
  results.chromium=browser.version();
  try{
    for(const width of [390,1280]){
      const page=await browser.newPage({viewport:{width,height:width<500?844:900},hasTouch:width<500,isMobile:width<500});
      page.setDefaultTimeout(2600);
      const errors=[];
      page.on('pageerror',e=>errors.push(String(e)));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      const text=s=>page.locator(s).innerText();
      const click=s=>page.locator(s).click();
      const shot=async label=>{
        await page.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()))});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
        await page.screenshot({path:path.join(out,width+'-'+label+'.png'),fullPage:true});
      };
      const say=async word=>{await page.fill('#words',word);await page.press('#words','Enter');};
      const pack=async()=>{
        const request=await text('#request'), items=await page.locator('.product h3').allInnerTexts();
        let count=0;
        for(const item of items){
          const n=Number(request.match(new RegExp('(\\d+) 份'+item))?.[1]||0);
          count+=n;
          for(let i=0;i<n;i++)await page.getByRole('button',{name:'装入'+item,exact:true}).click();
        }
        assert.ok(count>1&&count<=3,request);
        assert.ok((await text('#selected')).includes(String(count)));
      };
      await page.goto(base+'/work');
      assert.equal(await page.locator('#guest option').count(),148);
      await page.fill('#find','无此姓名');assert.ok(await page.locator('#start').isDisabled());
      await page.fill('#find','NPC-001');assert.equal(await page.locator('#guest option').count(),1);
      await shot('entry');
      await click('#start');
      assert.match(await text('#chatlog'),/岚见/);
      await say('你好，你平时喜欢做什么？');assert.match(await text('#chatlog'),/老车票/);
      await say('<img src=x onerror=alert(1)>');assert.equal(await page.locator('#chatlog img').count(),0);
      await click('#deliver');assert.match(await text('#match'),/还差/);
      await page.getByRole('button',{name:'装入香蕉',exact:true}).click();
      await click('#deliver');assert.match(await text('#match'),/多了/);
      await page.getByRole('button',{name:'取出香蕉',exact:true}).click();
      await pack();await page.reload();assert.match(await text('#selected'),/3 份/);
      await click('#deliver');assert.equal(await page.locator('#journal li').count(),1);
      assert.equal(await page.locator('#guest option').count(),147);
      await click('#start');await click('#deliver');assert.match(await text('#match'),/问/);
      await click('#speakers button:nth-child(2)');await say('能换吗？');assert.match(await text('#chatlog'),/点头/);
      await click('#speakers button:first-child');await click('#hints button:first-child');assert.match(await text('#request'),/已征得同意/);
      await pack();await shot('swap');
      await click('#deliver');assert.equal(await page.locator('#journal li').count(),2);
      await click('#start');await click('#deliver');assert.match(await text('#match'),/补货/);
      await say('可以补货吗？');assert.match(await text('#chatlog'),/问问乔粒/);
      await click('#speakers button:nth-child(3)');await say('帮我补货');
      assert.match(await text('#request'),/已补过货|刚从后仓补过货/);
      await pack();await say('还差什么？');
      assert.match(await text('#chatlog'),/刚刚好/);
      await shot('restock');
      await click('#deliver');assert.equal(await page.locator('#journal li').count(),3);
      await click('#start');assert.match(await text('#progress'),/已交接/);
      await shot('end');
      await click('#start');await page.fill('#find','岚见');await click('#start');assert.match(await text('#chatlog'),/上回也是你/);
      const data=await page.evaluate(()=>({local:Object.keys(localStorage),session:Object.keys(sessionStorage),saved:sessionStorage.getItem('xile.training.shelf.1')}));
      assert.deepEqual(data.local,[]);assert.deepEqual(data.session,['xile.training.shelf.1']);assert.ok(!data.saved.includes('onerror'));
      await page.evaluate(()=>sessionStorage.setItem('xile.training.shelf.1','broken'));await page.reload();
      assert.match(await text('#progress'),/未接班/);
      if(width===1280){
        // One continuous 50-shift production of training orders through DOM events.
        // No test-only application hooks, manually written receipts or remote requests.
        results.coverage=await page.evaluate(()=>{
          const id=k=>document.getElementById(k);
          const check=(x,msg)=>{if(!x)throw Error(msg)};
          const served=new Set(),skus=new Set(),stages={};
          const roster=[...id('guest').options].map(o=>o.value);
          const say=t=>{id('words').value=t;id('chat-form').requestSubmit()};
          for(let n=0;n<150;n++){
            const uid=roster[n%roster.length];
            const person=window.XileNpcDirectory.get(uid);
            id('guest').value=uid;id('guest').dispatchEvent(new Event('change'));id('start').click();
            check(id('bio').getAttribute('href')===person.profileHref,'unlinked '+uid);
            say('介绍一下你自己好吗');
            check(id('chatlog').lastElementChild.querySelector('p').textContent.includes(person.name),'identity '+uid);
            if(n%3===1)say('换成推荐的可以吗？');
            if(n%3===2){id('speakers').children[2].click();say('请帮我补货');}
            const label=id('role').innerText;
            stages[label]=(stages[label]||0)+1;
            const items=[...document.querySelectorAll('.product')].map(row=>[row.dataset.sku,row.querySelector('h3').innerText]);
            for(const [sku,name] of items){
              skus.add(sku);
              const qty=Number(id('request').innerText.match(new RegExp('([0-9]+) 份'+name))?.[1]||0);
              for(let q=0;q<qty;q++)document.querySelector('[data-sku="'+sku+'"] [data-action=add]').click();
            }
            id('deliver').click();
            check(!id('queue').hidden&&id('journal').childElementCount===n%3+1,uid+' not delivered '+id('match').textContent);
            served.add(uid);
            if(n%3===2){
              id('start').click();
              check(id('progress').textContent.includes('已交接'),'handoff '+n);
              if(n<149)id('start').click();
            }
          }
          return {orders:150,distinctGuests:served.size,stages,uniqueShelfSkus:skus.size};
        });
        assert.equal(results.coverage.distinctGuests,148);
        assert.deepEqual(Object.values(results.coverage.stages),[50,50,50]);
        console.log('PASS desktop continuous DOM interaction',JSON.stringify(results.coverage));
      }
      assert.deepEqual(errors,[]);
      results.cases.push({width,stage:'three-order handoff',rosterCustomers:148,coworkers:2,entry:true,swap:true,restock:true,tabRestore:true,returnCustomer:true,invalidStateReset:true,errors});
      console.log('PASS',width,'148 customers, 2 coworkers, message safety, mismatch correction, refresh, approval, restock, delivery, handoff, return visit');
      await page.close();
    }
    assert.deepEqual(bad,[]);results.unexpectedRequests=bad;
    fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(results,null,2)+'\n');
  }finally{await browser.close();}
}
run().then(()=>server.close(),e=>{console.error(e);server.close();process.exitCode=1;});
