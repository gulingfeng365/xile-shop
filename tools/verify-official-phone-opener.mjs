import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const city=read('city2d.js'),pocket=read('city2d-pocket.js'),markup=read('open-world.html'),css=read('city2d.css');
function pick(source,a,b){
 const start=source.indexOf(a),end=source.indexOf(b,start);
 assert.ok(start>=0&&end>start,[a,b].join(' .. '));return source.slice(start,end)
}
const actualPhone=pick(pocket,'export const mapPoliceReasons=','// Only disclosure and UI focus.').replaceAll('export ','');
const actualOpener=pick(city,"$('streetPhone').onclick=async()=>{","const online=neighborhood");
const header=markup.match(/<header>[\s\S]*?<\/header>/)?.[0],dialog=markup.match(/<dialog id="streetPhoneDialog"[\s\S]*?<\/dialog>/)?.[0];
assert.ok(header&&dialog);
function body({owner=true,pending=false,readonly=false,scoped=false,unbound=false}={}){
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body ${owner?'data-world63-owner-play':''}><div class="frame">${header}<main><div class="world"><canvas id="map" tabindex="0"></canvas></div></main></div>${dialog}<script>
const $=id=>document.getElementById(id);
const world63OwnerPlay=${owner},world63ReadOnly=${readonly},world63ScopedPlay=${scoped};
const cityNames=['隔离城市'];let scopeId=${unbound?'null':"'synthetic-owner'"},read=0,writes=0,refresh=0,clears=0,wait=[],route=['original'],notice='';
const tell=s=>{notice=s};
const button=(label,onclick)=>{const b=document.createElement('button');b.textContent=label;b.onclick=onclick;return b};
const clearInput=()=>{clears++};
const online={refresh:()=>{refresh++;return ${pending?'new Promise(r=>wait.push(r))':'Promise.resolve(true)'}}};
${actualPhone}
let reconcile=null;
if(world63OwnerPlay)reconcile=installWorld63Phone({
 link:$('world63PhoneLink'),dialog:$('streetPhoneDialog'),frame:$('streetPhoneFrame'),button,scope:()=>scopeId,
 submit:()=>{writes++;return Promise.resolve(null)},refreshPosition:()=>online.refresh(),
 fetchDesk:async()=>{read++;return {paused:false,atScene:false,revision:1,call:null,reviewQueue:null}}
});
${actualOpener}
window.test={state:()=>({open:$('streetPhoneDialog').open,read,writes,refresh,clears,route,notice,frame:!!$('streetPhoneFrame'),src:$('streetPhoneFrame')?.getAttribute('src'),status:$('world63PoliceStatus')?.textContent,disabled:[...($('world63PoliceReasons')?.children??[])].every(b=>b.disabled)}),
 remove:id=>$(id)?.remove(),resolve:()=>wait.splice(0).forEach(fn=>fn(true)),grant:()=>{scopeId='synthetic-owner';reconcile?.()},lose:()=>{scopeId=null;reconcile?.()}};
</script></body></html>`
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,total=0;
for(const viewport of [{width:360,height:780},{width:390,height:844}]){
 const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2});const p=await context.newPage();p.setDefaultTimeout(5000);
 let config={},errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.route('**/*',r=>{
  const u=r.request().url();
  return u==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:body(config)}):
  u.startsWith('https://isolated.test/phone?embed=city2d')?r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><p>isolated legacy frame</p>'}):r.abort()
 });
 const state=()=>p.evaluate(()=>test.state());
 const safe=async()=>{await p.waitForTimeout(80);const q=await state();assert.equal(q.writes,0,'opening must never submit an incident');assert.deepEqual(q.route,['original']);assert.deepEqual(errors,[]);return q};
 const begin=async(c={})=>{config=c;await p.goto('https://isolated.test/map');errors=[];await p.locator('#streetPhone').waitFor({state:'visible'});};
 const cases=[
 ['official visible old button opens canonical native phone',async()=>{await begin();assert.equal((await state()).frame,false);await p.locator('#streetPhone').tap();const q=await safe();assert.equal(q.open,true);assert.equal(q.read,1);assert.equal(q.refresh,0);assert.equal(q.clears,1);assert.equal(q.status,'暂无你的接警记录。');}],
 ['official old button opens immediately during hanging position refresh',async()=>{await begin({pending:true});await p.locator('#streetPhone').tap();const q=await safe();assert.equal(q.open,true);assert.equal(q.read,1);assert.equal(q.refresh,0);}],
 ['canonical second phone link unchanged',async()=>{await begin();await p.locator('#world63PhoneLink').tap();const q=await safe();assert.equal(q.open,true);assert.equal(q.read,1);assert.equal(q.refresh,0);}],
 ['old opener unbound waits for legitimate scoped read; loss closes',async()=>{await begin({unbound:true});await p.locator('#streetPhone').tap();let q=await safe();assert.equal(q.open,true);assert.equal(q.read,0);assert.equal(q.disabled,true);assert.match(q.status,/等待确认正式登录与当前角色/);await p.evaluate(()=>test.grant());q=await safe();assert.equal(q.read,1);assert.equal(q.disabled,false);await p.evaluate(()=>test.lose());assert.equal((await safe()).open,false)}],
 ['read-only older opener remains disabled without sync or dialog',async()=>{await begin({readonly:true});await p.locator('#streetPhone').tap();const q=await safe();assert.equal(q.open,false);assert.equal(q.read,0);assert.equal(q.refresh,0)}],
 ['scoped older opener remains disabled without sync or dialog',async()=>{await begin({scoped:true});await p.locator('#streetPhone').tap();const q=await safe();assert.equal(q.open,false);assert.equal(q.read,0);assert.equal(q.refresh,0)}],
 ['legacy nonofficial iframe still opens after sync',async()=>{await begin({owner:false,pending:true});await p.locator('#streetPhone').tap();let q=await safe();assert.equal(q.open,false);assert.equal(q.refresh,1);assert.equal(q.frame,true);await p.evaluate(()=>test.resolve());await p.waitForFunction(()=>document.querySelector('#streetPhoneDialog').open);q=await safe();assert.equal(q.src,'/phone?embed=city2d&app=police');assert.equal(q.read,0)}],
 ['missing official canonical opener shows a safe error without writes',async()=>{await begin();await p.evaluate(()=>test.remove('world63PhoneLink'));await p.locator('#streetPhone').tap();const q=await safe();assert.equal(q.open,false);assert.equal(q.read,0);assert.equal(q.refresh,0);assert.match(q.notice,/接警台暂不可用/)}],
 ['missing legacy frame shows a safe error without writes',async()=>{await begin({owner:false});await p.evaluate(()=>test.remove('streetPhoneFrame'));await p.locator('#streetPhone').tap();const q=await safe();assert.equal(q.open,false);assert.equal(q.refresh,1);assert.match(q.notice,/随身手机暂不可用/)}],
 ['close and reopen via alternate canonical opener uses same panel',async()=>{await begin();await p.locator('#streetPhone').tap();let q=await safe();assert.equal(q.open,true);await p.getByRole('button',{name:'关闭手机'}).tap();await p.locator('#world63PhoneLink').tap();q=await safe();assert.equal(q.open,true);assert.equal(q.read,2);assert.equal(await p.locator('#world63PolicePanel').count(),1)}]
 ];
 for(const [name,run] of cases){total++;try{await run();pass++;console.log('PASS',viewport.width,name)}catch(e){console.log('FAIL',viewport.width,name,String(e),errors.join(';'))}}
 await context.close()
}
console.log('Chromium',browser.version(),pass+'/'+total);
await browser.close();if(pass!==total)process.exitCode=1;
