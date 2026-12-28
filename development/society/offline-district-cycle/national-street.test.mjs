import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import {streetHtml} from './national-street.mjs';

const sample={...settlements[0],population:19,worked:11,bought:12,unmet:7,commuteLegs:22};
const rows=()=>settlements.map((p,i)=>({...p,day:2,worked:p.employed,bought:p.population,unmet:0,
 commuteLegs:2*p.employed,shoppers:Math.floor(p.population/2),employedNow:p.employed,newHires:0,
 students:12,retired:15,temporary:9,workingAge:p.population-35,jobseekers:5,minor:20,households:Math.floor(p.population/2),earned:p.employed*26,
 fedPeople:p.population,spent:p.population*18,flows:[[480,720,12,p.employed-2,p.id],
 [660,1140,23,2,settlements[(i+1)%settlements.length].id]]}));

function view(rows){
 const html=streetHtml(rows),elements={};
 function el(){
  return {dataset:{},value:'',children:[],replaceChildren(...children){this.children=children},
   style:{setProperty(){}},setAttribute(){},append(...nodes){this.children.push(...nodes)},classList:{remove(){}}};
 }
 function getElementById(id){return elements[id]??=el()}
 getElementById('data').textContent=html.match(/id="data">([^<]+)<\/script>/)[1];
 runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1],{
  window:{addEventListener(){}},document:{getElementById,createElement:el,querySelectorAll:()=>[]}
 });
 return elements;
}

test('full directory pages only six buttons while computing all settlement totals and Chinese searches',()=>{
 const all=rows(),e=view(all);
 assert.equal(e.list.children.length,6);
 assert.equal(e.count.textContent,'18,138 个聚居点');
 assert.equal(e.summary.children[0].children[0].textContent,'25,000,000');
 e.next.onclick();e.list.children[0].onclick();
 assert.equal(e.place.textContent,all[6].name);
 assert.equal(e.place.dataset.id,all[6].id);
 e.search.value='喜乐城 银杏区';e.search.oninput();
 assert.equal(e.place.textContent,'喜乐城');
 e.search.value=all.at(-1).id;e.search.oninput();
 assert.equal(e.place.textContent,all.at(-1).name);
 e.search.value='zero-result-query';e.search.oninput();
 assert.equal(e.scene.hidden,true);
 assert.equal(e.summary.children[0].children[0].textContent,'0');
});

test('legacy quarter cohorts, half-open shifts and shopping window remain available',()=>{
 const e=view([sample]);
 function at(m){e.clock.value=m;e.clock.oninput();return e.activity.textContent}
 at(450);assert.equal(e.out.textContent,'上班途中 3');
 assert.match(at(480),/在岗 3 人/);
 at(659);assert.equal(e.out.textContent,'上班途中 2');
 assert.match(at(660),/在岗 11 人/);
 assert.match(at(720),/在岗 8 人/);
 assert.equal(e.back.textContent,'返程 3');
 assert.match(at(930),/在岗 0 人/);
 at(1080);assert.equal(e.shopping.textContent,'采购时段');
 at(1140);assert.notEqual(e.shopping.textContent,'采购时段');
 const actual=view([{...sample,shifts:[1,0,0,10]}]);
 assert.match(actual.out.textContent,/上班途中 1/);
 assert.throws(()=>view([{...sample,shifts:[0,0,0,1]}]));
});

test('concurrent flows, eight-hour workers and delayed shopping use all groups and exact minute bounds',()=>{
 const e=view([{...sample,flows:[[480,720,13,4,sample.id],[480,960,28,2,sample.id],[660,1140,40,5,sample.id]]}]);
 function at(m){e.clock.value=m;e.clock.oninput()}
 at(452);assert.equal(e.out.textContent,'上班途中 2');
 at(467);assert.equal(e.out.textContent,'上班途中 6');
 at(720);assert.equal(e.activity.textContent,'在岗 7 人');assert.equal(e.back.textContent,'返程 4');
 at(1179);assert.equal(e.back.textContent,'返程 5');assert.notEqual(e.shopping.textContent,'采购时段');
 at(1180);assert.equal(e.back.textContent,'返程 0');assert.equal(e.shopping.textContent,'采购时段');
 at(1240);assert.notEqual(e.shopping.textContent,'采购时段');
});

test('only aggregate fields cross into HTML and labels stay inert',()=>{
 const html=streetHtml([{...sample,name:'</script><img onerror=alert(1)>',secret:'private-account'}]);
 assert.ok(!html.includes('<img')&&!html.includes('private-account'));
 assert.throws(()=>streetHtml([sample,sample]));
 assert.throws(()=>streetHtml([{...sample,worked:25}]));
 for(const flows of [[[480,720,22,10,'a']],[[480,850,22,11,'a']],[[480,720,22,11,'a','cid']]])
  assert.throws(()=>streetHtml([{...sample,flows}]));
});

const leg=(depart,queue,board,alight,arrive)=>({
 departMs:depart*60000,queueMs:queue*60000,boardMs:board*60000,alightMs:alight*60000,
 arriveMs:arrive*60000,vehicleId:'secret-vehicle',seatFirst:13
});
const trip={flowIndex:0,count:3,start:480,end:720,walkMinutes:12,slots:[123456789,2,4],
 outbound:leg(462.2,464,469.3,471.5,473),inbound:leg(720,721.1,723.5,726.1,727.5)};
const transit={...sample,flows:[[480,720,12,11,sample.id]],busRiders:3,busDenied:8,walkOnly:8,
 shoppers:5,visits:[[1080,3],[1120,2]],rides:[trip]};

test('v5 counts riders once, respects both half-open journeys and overlapping visits, hides passenger data',()=>{
 const html=streetHtml([transit]);
 assert.doesNotMatch(html,/slots|123456789|secret-vehicle|seatFirst/);
 const e=view([transit]);
 function at(m){e.clock.value=m;e.clock.oninput()}
 assert.equal(e.daily.textContent,'全天公交 3 · 未配座 8 · 纯步行 8');
 at(462);assert.equal(e.entering.textContent,'进站 0');
 at(463);assert.equal(e.entering.textContent,'进站 3');
 at(464);assert.equal(e.waiting.textContent,'候车 3');
 at(469);assert.equal(e.out.textContent,'步行上班 8');
 e.bus.onclick();assert.equal(e.riding.textContent,'车上 3');
 at(472);assert.equal(e.leaving.textContent,'出站 3');
 at(473);assert.equal(e.early.textContent,'候岗 3');
 at(480);assert.equal(e.activity.textContent,'在岗 11 人');
 at(720);assert.equal(e.entering.textContent,'进站 3');assert.equal(e.back.textContent,'步行返程 8');
 at(722);assert.equal(e.waiting.textContent,'候车 3');
 at(724);assert.equal(e.riding.textContent,'车上 3');
 at(727);assert.equal(e.leaving.textContent,'出站 3');
 at(728);assert.equal(e.leaving.textContent,'出站 0');
 for(const [m,n] of [[1079,0],[1080,3],[1120,5],[1140,2],[1180,0]]){
  at(m);assert.equal(e.shopping.textContent,'采购 '+n+' 人');
 }
 for(const change of [{rides:[]},{walkOnly:11},{busDenied:9},{rides:[{...trip,count:12}]},
  {rides:[{...trip,inbound:leg(719,721,722,725,726)}]},{visits:[[1080,2]]},{visits:[[1381,5]]}])
  assert.throws(()=>streetHtml([{...transit,...change}]));
});

test('each displayed minute agrees with isolated vehicle and worker activity',
 {skip:process.env.CITY_NATIONAL!=='1'},async()=>{
 const {nationalRidership,ridershipAt}=await import('./national-ridership.mjs');
 const r={...sample,day:1,worked:80,population:100,flows:[[480,720,10,80,sample.id]]};
 const city=nationalRidership([r]).cities[0];
 assert.ok(city.riders>0);
 const e=view([{...r,rides:city.trips,busDenied:city.denied}]);
 const count=k=>Number(e[k].textContent.split(' ')[1]);
 for(let m=0;m<1440;m++){
  e.clock.value=m;e.clock.oninput();
  const states={walk:0,bus:0,waiting:0,home:0,work:0};
  for(const t of city.trips)states[ridershipAt(t,m).mode]+=t.count;
  assert.equal(count('riding'),states.bus);
  assert.equal(count('entering')+count('leaving'),states.walk);
  assert.equal(count('waiting')+count('early'),states.waiting);
  assert.equal(count('activity'),states.work+(m>=480&&m<720?city.walkOnly:0));
  assert.equal(count('out')+count('back'),m>=470&&m<480||m>=720&&m<730?city.walkOnly:0);
 }
});

test('Chromium reads the exported file offline, navigates, and paints without viewport overflow',
 {skip:!process.env.STREET_CHROMIUM},async t=>{
 const {chromium}=createRequire(import.meta.url)('playwright');
 const folder=mkdtempSync(join(tmpdir(),'street-'));
 t.after(()=>rmSync(folder,{recursive:true,force:true}));
 const path=join(folder,'street.html'),all=rows();
 Object.assign(all[0],{busRiders:3,busDenied:8,walkOnly:all[0].worked-3,
  rides:[trip],visits:[[1080,all[0].shoppers-2],[1163,2]]});
 writeFileSync(path,streetHtml(all));
 const browser=await chromium.launch({executablePath:process.env.STREET_CHROMIUM});
 t.after(()=>browser.close());
 const page=await browser.newPage({offline:true});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setContent(readFileSync(path,'utf8'));
 const overflow=()=>page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,
  document.documentElement.scrollHeight-innerHeight]);
 for(const [width,height] of [[1440,900],[1280,720],[390,844],[360,740]]){
  await page.setViewportSize({width,height});
  await page.waitForFunction(()=>document.getElementById('stage').width===document.getElementById('stage').clientWidth);
  assert.deepEqual(await overflow(),[0,0],width+'px');
  const img=await page.locator('#stage').screenshot();
  await page.locator('[data-quick="1"]').click();
  assert.notDeepEqual(img,await page.locator('#stage').screenshot());
  await page.locator('[data-quick="2"]').click();
  assert.equal(await page.locator('#time').textContent(),'18:15');
  await page.locator('[data-tab="meals"]').click();
  assert.match(await page.locator('#local').textContent(),/营养餐包/);
  assert.deepEqual(await overflow(),[0,0],width+'px');
  assert.deepEqual(await page.locator('#facts').evaluate(el=>Math.max(0,el.scrollHeight-el.clientHeight)),0,width+'px facts overflow');
  await page.locator('[data-tab="career"]').click();
  assert.match(await page.locator('#local').textContent(),/当日代班9劳动年龄人口/);
  assert.deepEqual(await overflow(),[0,0]);
  await page.locator('[data-tab="routes"]').click();
  await page.locator('#tripList>div:nth-child(2) button:last-child').click();
  assert.equal(await page.locator('#place').textContent(),all[1].name);
  assert.deepEqual(await overflow(),[0,0]);
  if(width<840)await page.locator('#open').click();
  await page.locator('#search').fill('喜乐城 银杏区');
  await page.locator('#list button').first().click();
  await page.locator('[data-tab="jobs"]').click();
  await page.locator('[data-quick="0"]').click();
  assert.equal(await page.locator('#place').textContent(),'喜乐城');
  assert.equal(await page.locator('#time').textContent(),'07:54');
  assert.deepEqual(await overflow(),[0,0]);
  await page.locator('#bus').click();
  assert.equal(await page.locator('#riding').textContent(),'车上 3');
  assert.equal(await page.locator('#place').getAttribute('data-id'),all[0].id);
  if(process.env.STREET_SHOTS)await page.screenshot({path:join(process.env.STREET_SHOTS,'street-'+width+'.png')});
 }
 assert.deepEqual(errors,[]);
});
