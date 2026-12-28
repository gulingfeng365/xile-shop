import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import {familyReader,traceReader} from './national-viewer.mjs';
import {openingOccupationSlot} from '../world63-pop-generated-index.mjs';
import {withFamilyPanel} from './national-family-panel.mjs';
import {streetHtml} from './national-street.mjs';

const place={...settlements[0],day:1,worked:1,bought:1,unmet:0,commuteLegs:2};
const places=settlements.map(p=>({...p,day:1}));
const query=s=>new URLSearchParams(s);
const home=[1,1],work=[2,1.5];
const leg=(a,b,c,d,e,access,last)=>({departMs:60000*a,queueMs:60000*b,boardMs:60000*c,alightMs:60000*d,
 arriveMs:60000*e,access,last,seat:12});
const job={workplace:{name:'示例面包店'},title:'烘焙员',industry:'食品',duty:'制作面包',pay:12,depart:461,start:480,
 end:720,arrive:739,walkMinutes:30,destination:place.id,employer:{currentStaff:3,present:3,vacancies:1},
 bus:{outbound:leg(461,465,468,472,478,[home,[1.1,1.1]],[[1.9,1.4],work]),
  inbound:leg(720,725,727,732,739,[work,[1.9,1.4]],[[1.1,1.1],home])}};
function at(m){
 if(m>=1080&&m<1140)return ['shopping',m<1085||m>=1135?'walk':'collect',[1,1.25]];
 if(m>=480&&m<720)return ['working','work',work];
 if(m>=468&&m<472)return ['outbound','bus',[1.2+(m-468)*.2,1.3]];
 if(m>=465&&m<468)return ['outbound','waiting',[1.1,1.1]];
 if(m>=461&&m<465)return ['outbound','walk',[1+(m-461)*.025,1]];
 return ['home',null,home];
}
function sample(){
 return {
  slotForOpening:()=>2,
  openingPosition(slot){
   if(slot===1)return {slot,status:'unclassified',ordinal:5530};
   const original=openingOccupationSlot(1);
   return {...original,slot,status:'model-employed',indexRole:original.role,rosterRole:1,roleMatches:false};
  },
  household(slot,minute){
   const [activity,travelMode,position]=at(minute);
   return {day:1,minute,district:place.districtId,place:place.id,home:{type:'house',building:1,level:1,door:1},
    householdFirst:1,earned:12,pantry:0,served:2,members:[
     {slot:1,labourStatus:'student',activity:'study',position:null,servings:1},
     {slot:2,labourStatus:'employed',job,openingJob:job,worked:true,buyer:true,shopAt:1080,paidShifts:1,
      activity,travelMode,position,earned:12,servings:1,routes:{home,work,shop:[home,[1,1.25]],shopMinutes:5}}]};
  },
  dayTrace:slot=>({slot,day:1,points:Array.from({length:1440},(_,m)=>at(m))})
 };
}

test('trace endpoint reads once, rejects invalid selectors, stale data and nonfinite positions',()=>{
 const run=sample();
 let reads=0;
 const read=traceReader({dayTrace:n=>{reads++;return run.dayTrace(n)}},1);
 for(const raw of ['slot=0','slot=25000001','slot=1&slot=2','slot=1&day=1','opening=1','slot=001'])assert.equal(read(query(raw)),null);
 assert.equal(reads,0);
 const trace=read(query('slot=25000000'));
 assert.deepEqual(trace.points[468],at(468));
 assert.equal(reads,1);
 run.dayTrace=()=>({...trace,day:2});
 assert.throws(()=>read(query('slot=25000000')),/trace-changed/);
 run.dayTrace=()=>trace;
 assert.throws(()=>read(query('slot=1')),/trace-changed/);
 trace.points[720]=['working','work',[1,Infinity]];
 assert.throws(()=>read(query('slot=25000000')),/invalid-trace/);
});

const national=process.env.CITY_NATIONAL==='1';
test('empty ranks cannot resolve a resident or expose a paired ordinal',{skip:!national},()=>{
 const run=sample(),read=familyReader(run,1,places);
 const result=read(query('opening=1&minute=468'));
 assert.equal(result.selected,2);
 assert.deepEqual(result.members[0].seat,{status:'unclassified'});
 assert.equal(result.members[1].seat.roleMatches,false);
 assert.equal(result.members[1].seat.post,openingOccupationSlot(1).post);
 run.slotForOpening=()=>{throw Error('unclassified lookup')};
 for(const bad of ['opening=5530','opening=1&slot=2','opening=1&opening=2','opening=0','opening=25000001'])
  assert.equal(read(query(bad+'&minute=0')),null);
});

test('offline phone and desktop follow one timeline with no reads between frames',
 {skip:!national||!process.env.STREET_CHROMIUM},async t=>{
 const {chromium}=process.env.PLAYWRIGHT_MODULE?await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE)):createRequire(import.meta.url)('playwright');
 const browser=await chromium.launch({executablePath:process.env.STREET_CHROMIUM});
 t.after(()=>browser.close());
 const html=withFamilyPanel(streetHtml([place])),run=sample(),family=familyReader(run,1,places),trace=traceReader(run,1);
 const local='http://127.0.0.1:12345',errors=[];
 for(const [width,height] of [[360,740],[1280,720]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:width===360?'reduce':'no-preference'});
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  const paths=[];
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==local){errors.push(u.origin);return route.abort()}
   if(u.pathname==='/')return route.fulfill({body:html,contentType:'text/html'});
   if(!['/household','/trace'].includes(u.pathname))return route.abort();
   paths.push(u.pathname);
   if(u.searchParams.has("place")){u.searchParams.delete("place");u.searchParams.set("slot","1")}
   const data=(u.pathname==='/household'?family:trace)(u.searchParams);
   return route.fulfill({status:data?200:400,json:data??{}});
  });
  await page.goto(local);
  const find=selector=>page.locator(selector);
  await find('#inspect').click();
  await find('#familyBody').waitFor();
  await find('#findSlot').fill('1');
  await find('#openingFind').click();
  await find('#comparison').getByText(/职务不同/).waitFor();
  await find('#milestones').getByText(/去·到站/).click();
  await find('#followState').getByText(/候车/).waitFor();
  await find('#follow').click();
  await find('#followState').getByText(/乘车/).waitFor();
  assert.equal(paths.filter(x=>x==='/trace').length,1);
  assert.equal(paths.filter(x=>x==='/household').length,3);
  await find('#follow').click();
  await page.waitForFunction(()=>!document.querySelector('#follow').disabled);
  assert.ok(await find('#family').evaluate(el=>el.scrollWidth<=el.clientWidth));
  if(process.env.FOLLOW_CAPTURE)await page.screenshot({path:process.env.FOLLOW_CAPTURE+'-'+width+'.png'});
  await find('#milestones').getByText(/领取点/).click();
  await find('#followState').getByText(/在领取点采购/).waitFor();
  await find('#members button').first().click();
  assert.match(await find('#followPoint').innerText(),/暂无位置记录/);
  await find('#findSlot').fill('5530');
  await find('#openingFind').click();
  await find('#familyMessage').getByText(/未分类编号/).waitFor();
  await page.close();
 }
 assert.deepEqual(errors,[]);
});
