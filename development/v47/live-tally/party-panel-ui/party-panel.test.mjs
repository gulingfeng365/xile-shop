import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {patchPartyUi,loadPartyUi} from './patch-party-ui.mjs';
const src=JSON.parse(readFileSync(new URL('../party-platforms-v2-production.json',import.meta.url),'utf8')).source;
const synthetic=JSON.parse(readFileSync(new URL('party-panel.fixture.json',import.meta.url),'utf8'));
const ui=loadPartyUi();
const patched=patchPartyUi(src,ui),staleC='const PARTY_QUESTIONS=';
const oldServer=src.slice(src.indexOf(staleC),src.indexOf(" if(url.pathname===PARTY_JS"));
assert.equal(patched.slice(patched.indexOf(staleC),patched.indexOf(" if(url.pathname==='/assembly-party-registry.css'")),oldServer);
assert.ok(patched.endsWith(src.slice(src.indexOf(" if(url.pathname===PARTY_JS"))));
assert.match(patched,/Content-Type':'text\/css/);
assert.throws(()=>patchPartyUi(patched,ui),/not_unique|already_patched/);
assert.doesNotThrow(()=>new Function(ui.js));
const syntax=spawnSync(process.execPath,['--input-type=module','--check'],{input:patched,encoding:'utf8'});
assert.equal(syntax.status,0,syntax.stderr);
console.log('PASS exact API/catalog/authority preservation and Worker/browser syntax.');
if(process.argv.includes('--static'))process.exit(0);

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
try{
 for(const capability of ['guest','player','owner']){
  const page=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true});
  const requests=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const home='https://party-ui.example.test';
  await page.route(home+'/**',async route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   requests.push([path,req.method(),req.method()==='POST'?req.postDataJSON():null]);
   if(path==='/assembly')return route.fulfill({contentType:'text/html;charset=utf-8',
    headers:{'Content-Security-Policy':"default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'"},
    body:'<!doctype html><html lang=zh-CN><meta name=viewport content="width=device-width,initial-scale=1"><main>'+ui.html+'</main></html>'});
   if(path==='/assembly-party-registry.css')return route.fulfill({contentType:'text/css;charset=utf-8',body:ui.css});
   if(path==='/assembly-party-registry.js')return route.fulfill({contentType:'text/javascript;charset=utf-8',body:ui.js});
   if(req.method()==='POST')return route.fulfill({json:{ok:true,status:path.endsWith('review')?'approved':'registered'}});
   if(path==='/assembly-party-registry')return route.fulfill({json:{...synthetic.directory,canRegister:capability!=='guest',canReview:capability==='owner'}});
   if(path==='/assembly-party-review')return route.fulfill({json:synthetic.review});
   return route.abort();
  });
  await page.goto(home+'/assembly');
  await page.locator('.xp-party').first().waitFor();
  assert.equal(await page.getByRole('tab',{name:'名册',exact:true}).getAttribute('aria-selected'),'true');
  assert.equal(await page.locator('.xp-party').count(),4);
  assert.equal(await page.locator('#xp-register').isVisible(),false);
  assert.equal(await page.locator('#xp-tab-admin').isVisible(),capability==='owner');
  assert.equal(await page.locator('#xp-admin').isVisible(),false);
  assert.equal(requests.filter(r=>r[0]==='/assembly-party-review').length,0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
  const toggle=page.getByRole('button',{name:'查看保守党立场'});
  await toggle.click();
  assert.equal(await page.locator('#xp-roster').getByText('逐项修补不公平',{exact:true}).isVisible(),true);
  await page.getByRole('button',{name:'收起保守党立场'}).click();
  assert.equal(await page.locator('#xp-roster').getByText('逐项修补不公平',{exact:true}).isVisible(),false);
  await page.getByRole('button',{name:'查看灯塔政策研究党立场'}).click();
  assert.equal(await page.locator('.xp-position img').count(),0);
  assert.equal(await page.locator('.xp-chip').count(),3);
  await page.getByRole('tab',{name:'名册',exact:true}).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getByRole('tab',{name:'登记新党'}).getAttribute('aria-selected'),'true');
  if(capability==='guest'){
   assert.equal(await page.getByText('登录游戏账号后可以申请登记政党。').isVisible(),true);
   assert.equal(await page.locator('[data-party-form]').isVisible(),false);
  }else{
   await page.locator('[name=name]').fill('测试新党');
   const topics=page.locator('.xp-question-group'),first=topics.first();
   assert.equal(await page.locator('[data-questions] select').count(),30);
   assert.equal(await topics.count(),6);
   for(const select of await first.locator('select').all())await select.selectOption('option-a');
   const closed=topics.nth(1);
   assert.equal(await closed.evaluate(el=>el.open),false);
   await page.getByRole('button',{name:'提交登记申请'}).click();
   assert.equal(await closed.evaluate(el=>el.open),true);
   assert.equal(await page.locator('.xp-question-group[open]').count(),2);
   await page.waitForFunction(()=>document.querySelectorAll('.xp-question-group')[1].querySelector('select')===document.activeElement);
   const lgbtq=page.locator('select[name=q-lgbt-rights]');
   assert.match(await lgbtq.evaluate(el=>el.closest('details').querySelector('summary').innerText),/文化、平等与家庭/);
   for(const topic of await topics.all())if(!await topic.evaluate(el=>el.open))await topic.locator('summary').click();
   for(const select of await page.locator('[data-questions] select').all())await select.selectOption('no-position');
   await lgbtq.selectOption('custom');
   const custom=page.getByRole('textbox',{name:'性少数权利与反歧视 自填主张'});
   await custom.fill('    ');
   assert.equal(await custom.evaluate(el=>el.validity.valid),false);
   await custom.fill('适用于所有角色的平等保护');
   assert.equal(await page.locator('[data-progress-text]').textContent(),'已答 30 / 30 题');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
   await page.getByRole('button',{name:'提交登记申请'}).click();
   await page.getByText('已登记。政党可进入后续名单草案。').waitFor();
   const payload=requests.find(r=>r[1]==='POST')[2];
   assert.equal(payload.formVersion,3);
   assert.equal(payload.answers.length,30);
   assert.deepEqual(payload.answers.find(x=>x.id==='lgbt-rights'),{id:'lgbt-rights',choice:'custom',text:'适用于所有角色的平等保护'});
   if(capability==='owner'){
    await page.getByRole('tab',{name:'站长管理'}).click();
    await page.getByText('沙盒新党',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'从撤下列表移除'}).isVisible(),true);
    assert.equal(await page.getByRole('button',{name:'撤下',exact:true}).isVisible(),true);
    await page.getByRole('textbox',{name:'审核标签，每行一项'}).fill('审核修改标签');
    page.once('dialog',d=>d.accept());
    await page.getByRole('button',{name:'按这些标签通过'}).click();
    await page.getByText('处理完成。',{exact:true}).waitFor();
    const decision=requests.find(r=>r[0]==='/assembly-party-review'&&r[1]==='POST')[2];
    assert.deepEqual(decision,{action:'approve',id:'fixture-review',tags:['审核修改标签']});
   }
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS mobile 320px '+capability);
 }
}finally{await browser.close();}
