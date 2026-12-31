/** Native isolated floor UI; production public DOM/CSS and exact original bag opener. No live accounts or writes. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=read('city2d.css'),rebuild=process.env.FLOOR_CSS?readFileSync(process.env.FLOOR_CSS,'utf8'):read('city2d-rebuild.css'),hud=read('city2d-map-hud.js').replace(/\bexport\s+/g,'');
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j)}
function repoFunctions(){const p=read('city2d-pocket.js'),g=read('city2d-rebuild-game.js'),host=read('city2d.js');return{pocket:part(p," const equipmentShortcut=byId('equipmentShortcut');"," for(const [item,name,hint]"),controls:part(g,'function controls(visit,pose){','function interact(id)'),offer:part(g,'function offer(actions,p=null){','\n  function '),destination:host.split('\n').filter(x=>x.includes("$('tools').hidden")||x.includes("$('tools').toggleAttribute")).join('\n')}}
const exact=process.env.FLOOR_ACTUAL_FIXTURE?JSON.parse(readFileSync(process.env.FLOOR_ACTUAL_FIXTURE,'utf8')):repoFunctions();
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
let count=0,passed=0;const fail=[];
async function check(name,fn){if(process.env.FLOOR_FILTER&&!name.includes(process.env.FLOOR_FILTER))return;count++;try{await fn();passed++;console.log('PASS',name)}catch(e){fail.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function setup(w,h,{scene='floor',immersive=false,desktop=false,readonly=false,detention=false,pocket=true,equipment=true,style=rebuild,first=false,native=false,owner=true}={}){
 const page=await b.newPage({viewport:{width:w,height:h},isMobile:!desktop,hasTouch:!desktop,deviceScaleFactor:desktop?1:2});
 await page.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.abort());
 await page.goto('https://isolated.test/map');await page.addStyleTag({content:css});await page.addStyleTag({content:style});
 await page.evaluate(({exact,hud,scene,immersive,readonly,detention,pocket,equipment,first,desktop,owner})=>{
  const run=new Function('scene','immersive','readonly','detention','pocket','equipment','first','desktop','owner',hud+'\n'+`
   const $=id=>document.getElementById(id),byId=$,world=document.querySelector('.world'),frame=world.closest('.frame'),sheet=$('armory'),open=$('pocket');
   const official=true,readout=document.createElement('output'),bar=document.createElement('div');let menu=null;
   const visit={near:()=>({kind:'stairs',levels:6,label:'楼梯间'})},pose={level:2,spec:{levels:6},plan:{core:true}},counter={actions:()=>[{id:'counter-open',label:'营业柜台'}]},session={lot:()=>({name:'青岚市中心社区公共服务综合楼'})};
   window.clicked=[];window.bagReads=0;window.clearCount=0;const clear=()=>clearCount++,bagView={open:()=>bagReads++},refreshOwnerEquipment=()=>bagReads++,set=(e,t)=>e.textContent=t;
   const guide={suggestedStop:()=>null},act=id=>clicked.push(id);
   const button=(id,label,fn)=>{const e=document.createElement('button');e.dataset.mapAction=id;e.textContent=label;e.onclick=fn;return e};
   const job=null,indoor=()=>scene==='floor',inDetention=()=>detention,canLookupFromRoom=()=>false;
   document.body.removeAttribute('data-world63-map-loading');$('world63Loading').hidden=true;world.setAttribute('aria-busy','false');world.dataset.mapScene=scene;
   if(!owner)document.body.removeAttribute('data-world63-owner-play');if(readonly)document.body.setAttribute('data-world63-auth-readonly','');open.hidden=!pocket;$('equipmentShortcut').hidden=!equipment;$('armoryOpen').hidden=true;$('mapToolsToggle').hidden=true;
   const armoryTabs=$('armoryTabs'),kitCategoryTabs=$('kitCategoryTabs');
   window.tab=null;window.category=null;for(const e of armoryTabs.querySelectorAll('button'))e.onclick=()=>tab=e.dataset.armoryTab;
   for(const e of kitCategoryTabs.querySelectorAll('button'))e.onclick=()=>category=e.dataset.kitTab;
   `+exact.pocket+exact.offer+exact.controls+`
   if(!equipment)$('equipmentShortcut').hidden=true;
   if(readonly){open.hidden=true;$('equipmentShortcut').hidden=true}
   `+exact.destination+`
   bar.id='xlMapControls';readout.id='xlMapInformation';world.append(bar,readout);
   if(first){const eye=document.createElement('canvas');eye.id='xlFloorEye';world.append(eye)}
   if(scene==='floor')controls(visit,pose);else{bar.hidden=true;readout.hidden=true}
   if(!desktop)installCompactMapSpace({main:world.closest('main'),directions:document.querySelector('.directions'),play:$('play'),keys:$('keys'),world,doc:document});
   if(immersive)frame.dataset.mapPresentation='immersive';
   window.sceneSwitch=s=>{world.dataset.mapScene=s;readout.hidden=bar.hidden=s!=='floor'};
   `);run(scene,immersive,readonly,detention,pocket,equipment,first,desktop,owner)
 },{exact,hud,scene,immersive,readonly,detention,pocket,equipment,first,desktop,owner});if(native){await page.evaluate(()=>{const f=document.querySelector('.frame'),b=document.createElement('button');b.id='nativeEnter';b.textContent='全屏';f.prepend(b);b.onclick=async()=>{await f.requestFullscreen();f.dataset.mapPresentation='native';b.remove()}});await page.locator('#nativeEnter').tap();await page.waitForFunction(()=>document.fullscreenElement===document.querySelector('.frame'))}await page.waitForTimeout(50);return page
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
for(const [w,h] of [[320,568],[360,780],[390,844],[412,915]])for(const immersive of [false,true])for(const first of [false,true])await check(w+' '+(immersive?'immersive':'ordinary')+' '+(first?'first person':'floor plan')+' authorized original bag/equipment, no control overlap',()=>permitted(w,h,{immersive,first}));
for(const first of [false,true])await check('desktop authorized floor '+first,()=>permitted(1280,800,{desktop:true,first}));
for(const [w,h] of [[568,320],[640,360],[844,390]])await check('additional true landscape '+w,()=>permitted(w,h,{immersive:true}));
await check('additional native fullscreen actual portrait',()=>permitted(390,844,{native:true}));
for(const [label,options] of [['additional no owner scope',{owner:false}],['read-only',{readonly:true}],['detention',{detention:true}],['both scoped controls hidden',{pocket:false,equipment:false}],['metro',{scene:'metro'}],['air',{scene:'air'}],['link',{scene:'link'}]])await check(label+' remains hidden',async()=>{const p=await setup(390,844,options);try{for(const id of ['tools','pocket','equipmentShortcut'])assert(!(await geo(p,'#'+id)).visible,id+' unexpectedly exposed')}finally{await p.close()}});
for(const [id,opts] of [['pocket',{equipment:false}],['equipmentShortcut',{pocket:false}]])await check('independent existing authorization: '+id,async()=>{const p=await setup(360,780,opts);try{await reachable(p,'#'+id);assert(await p.locator('#armory').evaluate(e=>e.open));assert(!(await geo(p,id==='pocket'?'#equipmentShortcut':'#pocket')).visible)}finally{await p.close()}});
await check('floor leave to street restores original scope',async()=>{const p=await setup(390,844);try{await p.evaluate(()=>sceneSwitch('street'));for(const id of ['pocket','equipmentShortcut'])assert((await geo(p,'#'+id)).visible);await p.evaluate(()=>sceneSwitch('metro'));assert(!(await geo(p,'#tools')).visible)}finally{await p.close()}});
console.log('Chromium',b.version(),passed+'/'+count);await b.close();assert.equal(fail.length,0,fail.join('\n'));
