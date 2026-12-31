/** Actual fullscreen exit and existing authorized floor backpack UI; normal display-only contents, no live accounts or writes. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.FLOOR_HOST_CSS?readFileSync(process.env.FLOOR_HOST_CSS,'utf8'):read('city2d.css'),rebuild=process.env.FLOOR_CSS?readFileSync(process.env.FLOOR_CSS,'utf8'):read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j)}
function repoFunctions(){const p=read('city2d-pocket.js'),g=read('city2d-rebuild-game.js'),host=read('city2d.js');return{pocket:part(p," const equipmentShortcut=byId('equipmentShortcut');"," for(const [item,name,hint]"),controls:part(g,'function controls(visit,pose){','function interact(id)'),offer:part(g,'function offer(actions,p=null){','\n  function '),view:part(host,'function phoneWorldPresentation(','\nlet eyeTicket='),destination:host.split('\n').filter(x=>x.includes("$('tools').hidden")||x.includes("$('tools').toggleAttribute")).join('\n')}}
const exact=process.env.FLOOR_ACTUAL_FIXTURE?JSON.parse(readFileSync(process.env.FLOOR_ACTUAL_FIXTURE,'utf8')):repoFunctions();
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let count=0,passed=0;const fail=[];
async function check(name,fn){if(process.env.FLOOR_FILTER&&!name.includes(process.env.FLOOR_FILTER))return;count++;try{await fn();passed++;console.log('PASS',name)}catch(e){fail.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(w,h,{scene='floor',immersive=false,desktop=false,readonly=false,detention=false,pocket=true,equipment=true,style=rebuild,first=false,native=false,owner=true}={}){
 const page=await b.newPage({viewport:{width:w,height:h},isMobile:!desktop,hasTouch:!desktop,deviceScaleFactor:desktop?1:2});
 await page.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.request().url()==='https://isolated.test/prior'?r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><p>prior</p>'}):r.abort());
 await page.goto('https://isolated.test/prior');await page.goto('https://isolated.test/map');await page.addStyleTag({content:css});await page.addStyleTag({content:style});
 await page.evaluate(({exact,hud,scene,immersive,readonly,detention,pocket,equipment,first,desktop,owner,native})=>{
  const run=new Function('scene','immersive','readonly','detention','pocket','equipment','first','desktop','owner','native',hud+'\n'+`
   const $=id=>document.getElementById(id),byId=$,world=document.querySelector('.world'),worldViewport=world,world63OwnerPlay=owner,frame=world.closest('.frame'),sheet=$('armory'),open=$('pocket'),tell=s=>$('status').textContent=s;
   const official=true,readout=document.createElement('output'),bar=document.createElement('div');let menu=null;
   let nearby={kind:'stairs',levels:6,label:'楼梯间'},service=false;const visit={near:()=>nearby},pose={level:2,spec:{levels:6},plan:{core:true}},counter={actions:()=>service?[{id:'counter-open',label:'营业柜台'}]:[]},session={lot:()=>({name:'青岚市中心社区公共服务综合楼'})};
   window.clicked=[];window.bagReads=0;window.clearCount=0;const clear=()=>clearCount++,bagView={open:()=>bagReads++},refreshOwnerEquipment=()=>bagReads++,set=(e,t)=>e.textContent=t;
   const guide={suggestedStop:()=>null},act=id=>clicked.push(id);
   const button=(id,label,fn)=>{const e=document.createElement('button');e.dataset.mapAction=id;e.textContent=label;e.onclick=fn;return e};
   const job=null,indoor=()=>scene==='floor',inDetention=()=>detention,canLookupFromRoom=()=>false;
   document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;world.setAttribute('aria-busy','false');world.dataset.mapScene=scene;
   if(!owner)document.body.removeAttribute('data-world63-owner-play');if(readonly)document.body.setAttribute('data-world63-auth-readonly','');open.hidden=!pocket;$('equipmentShortcut').hidden=!equipment;$('armoryOpen').hidden=true;$('mapToolsToggle').hidden=true;
   const armoryTabs=$('armoryTabs'),kitCategoryTabs=$('kitCategoryTabs');
   window.tab=null;window.category=null;for(const e of armoryTabs.querySelectorAll('button'))e.onclick=()=>{tab=e.dataset.armoryTab;for(const other of armoryTabs.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===e))};
   for(const e of kitCategoryTabs.querySelectorAll('button'))e.onclick=()=>{category=e.dataset.kitTab;for(const other of kitCategoryTabs.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===e))};
   `+exact.pocket+exact.offer+exact.controls+`
   if(!equipment)$('equipmentShortcut').hidden=true;
   if(readonly){open.hidden=true;$('equipmentShortcut').hidden=true}
   `+exact.destination+`
   bar.id='xlMapControls';readout.id='xlMapInformation';world.append(bar,readout);
   if(first){const eye=document.createElement('canvas');eye.id='xlFloorEye';world.append(eye)}
   if(scene==='floor')controls(visit,pose);else{bar.hidden=true;readout.hidden=true}
   if(!desktop)installCompactMapSpace({main:world.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world,doc:document});
   if(!native)Object.defineProperty(document,'fullscreenEnabled',{configurable:true,get:()=>false});
   `+exact.view+`
   window.fullState=()=>({mode:frame.dataset.mapPresentation??null,fullscreen:document.fullscreenElement===frame,scene:world.dataset.mapScene,path:location.pathname});
   // Real ordinary display structure only. Long synthetic clothing/food
   // entries cannot perform, change or acquire any game item.
   const profile=document.createElement('div');profile.id='personalMapBackpack';const heading=document.createElement('h3');heading.textContent='人物随身物品';profile.append(heading);const ul=document.createElement('ul');
   for(let i=0;i<24;i++){const li=document.createElement('li');li.textContent='普通日常用品 '+(i+1)+' · 外套、书籍或雨伞 · 本地只读显示';ul.append(li)}profile.append(ul);$('kitTools').append(profile);
   window.sceneSwitch=s=>{scene=s;world.dataset.mapScene=s;readout.hidden=bar.hidden=s!=='floor';if(s==='floor')controls(visit,pose)};
   window.floorMode=mode=>{pose.level=mode==='upper'?2:1;nearby=mode==='exit'?{kind:'exit',label:'楼内合法出口'}:mode==='stairs'||mode==='upper'?{kind:'stairs',levels:6,label:'楼梯间'}:mode==='counter'?{kind:'counter',label:'营业柜台'}:null;service=mode==='counter';controls(visit,pose)};

   `);run(scene,immersive,readonly,detention,pocket,equipment,first,desktop,owner,native)
 },{exact,hud,scene,immersive,readonly,detention,pocket,equipment,first,desktop,owner,native});if(native||immersive){await page.locator('#viewToolsToggle').tap();await page.locator('#mapPresentationEnter').tap();await page.waitForFunction(v=>document.querySelector('.frame').dataset.mapPresentation===v,native?'native':'immersive');await page.evaluate(()=>sceneSwitch('floor'))}await page.waitForTimeout(50);return page
}
async function geo(page,sel){return page.locator(sel).evaluate(e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{x:r.x,y:r.y,w:r.width,h:r.height,visible:r.width>0&&r.height>0,hit:!!h&&e.contains(h),hitId:h?.closest('[id]')?.id??null,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}})}
function overlap(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h}
async function reachable(p,sel,{touch=true,minimum=true}={}){const q=await geo(p,sel);assert(q.hit&&q.visible&&(!minimum||(q.w>=44-.1&&q.h>=44-.1)),sel+' unreachable '+JSON.stringify(q));if(touch)await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);else await p.mouse.click(q.x+q.w/2,q.y+q.h/2);return q}
async function permitted(w,h,options){const p=await setup(w,h,options);try{
  const tools=await geo(p,'#tools'),info=await geo(p,'#xlMapInformation'),stick=await geo(p,'#stick'),bar=await geo(p,'#xlMapControls');
  assert(tools.visible&&!overlap(tools,info)&&!overlap(tools,stick)&&!overlap(tools,bar),'floor tool geometry overlap '+JSON.stringify({tools,info,stick,bar}));
  assert.equal(info.scrollWidth,info.clientWidth,'original floor readout clipped');
  for(const selector of ['#trip','#vehicle','#eyeToggle','#armoryOpen','#mapToolsToggle'])assert(!(await geo(p,selector)).visible,selector+' floor unrelated control exposed');
  for(const [id,category] of [['pocket','pocket'],['equipmentShortcut','armor']]){
    await reachable(p,'#'+id,{touch:!options.desktop});
    assert.deepEqual(await p.evaluate(()=>({open:document.getElementById('armory').open,tab,category})),{open:true,tab:'owned',category});
    await p.locator('#armory .armoryHead button').click();assert.equal(await p.locator('#armory').evaluate(e=>e.open),false);
  }
  assert.equal(await p.evaluate(()=>bagReads),4);assert.equal(await p.evaluate(()=>clearCount),2);
  for(const id of ['level-1','level-3','counter-open','camera'])await reachable(p,'[data-map-action="'+id+'"]',{touch:!options.desktop,minimum:false});
  assert.deepEqual(await p.evaluate(()=>clicked),['level-1','level-3','counter-open','camera']);
 }finally{await p.close()}}


const geometryIds=['#tools','#pocket','#equipmentShortcut','#xlMapInformation','#xlMapControls','#stick','#mapPresentationExit','#action','[data-map-action="exit"]','[data-map-action="go-stairs"]','[data-map-action="camera"]'];
async function all(p){return Object.fromEntries(await Promise.all(geometryIds.map(async id=>[id,await geo(p,id)])))}
async function scrollBag(p){
 const d=await geo(p,'#armory'),c=await p.context().newCDPSession(p),x=Math.round(d.x+d.w/2),y=Math.round(d.y+d.h*.65);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
 for(let i=1;i<=8;i++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*17,id:1}]});await p.waitForTimeout(35)}await p.waitForTimeout(150);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(450);
 const q=await p.locator('#armory').evaluate(e=>({scroll:e.scrollTop,height:e.clientHeight,full:e.scrollHeight}));assert(q.scroll>0&&q.full>q.height,'long ordinary bag did not natively scroll '+JSON.stringify(q))
}
async function floorUI(p,mode){
 const g=await all(p);
 for(const id of ['#pocket','#equipmentShortcut','#mapPresentationExit'])assert(g[id].hit&&g[id].w>=43.9&&g[id].h>=43.9,id+' hit '+JSON.stringify(g[id]));
 for(const id of ['#xlMapInformation','#xlMapControls','#stick','#mapPresentationExit'])assert(!overlap(g['#tools'],g[id]),id+' overlaps original floor tools '+JSON.stringify([g['#tools'],g[id]]));
 assert(g['#xlMapInformation'].scrollWidth<=g['#xlMapInformation'].clientWidth+1,'original floor details horizontally clipped');
 for(const [id,category] of [['pocket','pocket'],['equipmentShortcut','armor']]){
  await reachable(p,'#'+id);assert.deepEqual(await p.evaluate(()=>({open:document.getElementById('armory').open,tab,category,mode:fullState().mode})),{open:true,tab:'owned',category,mode});
  await scrollBag(p);await reachable(p,'#armory .armoryHead button');await p.waitForTimeout(80);assert.equal(await p.locator('#armory').evaluate(e=>e.open),false);
  const q=await p.evaluate(()=>fullState());assert.equal(q.mode,mode,'bag click left original presentation');assert.equal(q.scene,'floor');
 }
 assert.equal(await p.evaluate(()=>bagReads),4);assert.equal(await p.evaluate(()=>clearCount),2);
}
for(const [w,h] of [[320,480],[350,500],[390,844]])for(const native of [false,true])await check(w+'x'+h+' actual '+(native?'native':'fallback')+' fullscreen floor bag and exact exit controls',async()=>{
 const p=await setup(w,h,{scene:'street',immersive:!native,native,first:w!==350});try{
  await p.evaluate(()=>floorMode('exit'));await p.waitForTimeout(60);await floorUI(p,native?'native':'immersive');
  await reachable(p,'[data-map-action="exit"]',{minimum:false});await reachable(p,'[data-map-action="go-stairs"]',{minimum:false});await reachable(p,'[data-map-action="camera"]',{minimum:false});
  await p.evaluate(()=>floorMode('stairs'));await p.waitForTimeout(50);await reachable(p,'[data-map-action="level-2"]',{minimum:false});await reachable(p,'[data-map-action="go-exit"]',{minimum:false});
  await p.evaluate(()=>floorMode('counter'));await p.waitForTimeout(50);await reachable(p,'[data-map-action="counter-open"]',{minimum:false});assert.deepEqual(await p.evaluate(()=>clicked),['exit','go-stairs','camera','level-2','go-exit','counter-open']);
  await p.evaluate(()=>floorMode('exit'));if(native||w!==350)await reachable(p,'#mapPresentationExit');else await p.goBack();await p.waitForFunction(()=>fullState().mode===null);await p.waitForTimeout(100);
  const state=await p.evaluate(()=>fullState());assert.deepEqual(state,{mode:null,fullscreen:false,scene:'floor',path:'/map'});assert((await geo(p,'#pocket')).hit&&(await geo(p,'#equipmentShortcut')).hit);assert.equal((await geo(p,'#mapPresentationExit')).w,0)
 }finally{await p.close()}
});
if(process.env.FLOOR_COMPARE_CSS){const old=readFileSync(process.env.FLOOR_COMPARE_CSS,'utf8');
 for(const [name,w,h,opt] of [['normal portrait',320,480,{scene:'floor'}],['fullscreen landscape',640,360,{scene:'street',immersive:true}],['native fullscreen landscape',844,390,{scene:'street',native:true}],['desktop floor',1280,900,{scene:'floor',desktop:true}]])await check(name+' original geometry unchanged',async()=>{
  const a=await setup(w,h,{...opt,style:old}),c=await setup(w,h,opt);try{for(const p of [a,c]){await p.evaluate(()=>floorMode('exit'));await p.waitForTimeout(60)}assert.deepEqual(await all(a),await all(c))}finally{await a.close();await c.close()}
 });
}
for(const [name,opt] of [['readonly',{readonly:true}],['detention',{detention:true}],['both hidden',{pocket:false,equipment:false}]])await check('fullscreen floor '+name+' original private controls remain hidden',async()=>{
 const p=await setup(320,480,{scene:'street',immersive:true,...opt});try{for(const id of ['#tools','#pocket','#equipmentShortcut'])assert(!(await geo(p,id)).visible,id+' widened');assert((await geo(p,'#mapPresentationExit')).hit)}finally{await p.close()}
});
await check('independent pocket grant does not reveal an ungranted equipment button',async()=>{
 const p=await setup(320,480,{scene:'street',immersive:true,equipment:false});try{assert(!(await geo(p,'#equipmentShortcut')).visible);await reachable(p,'#pocket');assert.equal(await p.evaluate(()=>category),'pocket');await reachable(p,'#armory .armoryHead button');assert.equal((await p.evaluate(()=>fullState())).mode,'immersive')}finally{await p.close()}
});
console.log('Chromium',b.version(),passed+'/'+count);await b.close();assert.equal(fail.length,0,fail.join('\n'));
