import {test} from 'node:test';
import assert from 'node:assert/strict';
import {streetSchedule,streetMotion,paintStreet,mountNationalLifeStreet} from '../../site/city2d-national-life-street.js';
import {publicTrips} from './offline-district-cycle/national-public-trips.mjs';

function district(){
 const base={id:'west',name:'<img src=x onerror=alert(1)>',districtId:'d',day:3,population:40,households:20,
  employed:14,employedNow:15,worked:11,jobseekers:2,bought:17,earned:220,spent:160,hungry:1,
  commuteLegs:22,flows:[[600,1080,25,3,'east'],[480,720,12,8,'west']],shopWalk:8};
 const leg=(depart,queue,board,alight,arrive)=>({departMs:depart*60000,queueMs:queue*60000,
  boardMs:board*60000,alightMs:alight*60000,arriveMs:arrive*60000});
 publicTrips({rides:[{flowIndex:1,count:6,slots:['private'],start:480,end:720,walkMinutes:12,
  outbound:leg(460,463,465,472,475),inbound:leg(720,722,723,730,735)}],visits:[[1110,3],[1080,5]]},base);
 return [base,{...base,id:'east',name:'东街',worked:0,flows:[],rides:[],visits:[],shoppers:0,busRiders:0,walkOnly:0,commuteLegs:0}];
}

test('aggregates keep original flow indices, half-open journeys and pickup walking windows',()=>{
 const [r]=district(),before=structuredClone(r);
 assert.equal(JSON.stringify(r).includes('private'),false);
 const schedule=streetSchedule(r);
 assert.deepEqual(schedule.stops,[465,723]);
 const at=m=>streetMotion(r,schedule,m);
 assert.equal(at(460).entering,6);assert.equal(at(463).waiting,6);
 assert.equal(at(465).riding,6);assert.equal(at(468).out,2);
 assert.equal(at(472).leaving,6);assert.equal(at(475).early,6);
 assert.equal(at(480).atWork,8);assert.equal(at(600).atWork,11);
 assert.equal(at(720).back,2);assert.equal(at(720).entering,6);
 assert.equal(at(723).riding,6);assert.equal(at(735).leaving,0);
 assert.equal(at(1080).back,3);assert.equal(at(1080).shopping,5);
 const shops=m=>at(m).motion.filter(g=>g.shop);
 assert.equal(shops(1087)[0].direction,1);assert.equal(shops(1088).length,0);
 assert.equal(at(1110).shopping,8);assert.equal(shops(1132).length,0);
 assert.equal(shops(1133)[0].direction,-1);assert.equal(at(1140).shopping,3);
 assert.equal(at(1170).shopping,0);
 for(let m=0;m<1440;m++){
  const a=at(m);
  assert.equal(a.motion.filter(g=>!g.shop).reduce((s,g)=>s+g.n,0),a.entering+a.waiting+a.leaving+a.out+a.back);
  assert.equal([...a.buses.values()].reduce((s,g)=>s+g.n,0),a.riding);
 }
 assert.deepEqual(r,before);
});

// No browser globals or timers. Exercise canvas coordinates, controls,
// instance isolation, hidden panels and teardown using a minimal ownerDocument.
function fixture(width){
 let next=0,visible=true;
 const timers=new Map(),observers=new Set(),labels=[];
 const defaultView={devicePixelRatio:3,setInterval(fn){timers.set(++next,fn);return next},
  clearInterval(i){timers.delete(i)},ResizeObserver:class{
   constructor(cb){this.cb=cb}
   observe(){observers.add(this)}
   disconnect(){observers.delete(this)}
  }};
 const context=new Proxy({createLinearGradient:()=>({addColorStop(){}}),fillText(label){labels.push(label)}},
  {get:(obj,key)=>obj[key]??((...args)=>assert.ok(args.every(Number.isFinite)))});
 function createElement(tag){
  return {tag,ownerDocument:doc,style:{},dataset:{},children:[],isConnected:true,
   setAttribute(name,value){this[name]=value},append(el){this.children.push(el);el.parent=this},
   replaceChildren(){this.children=[]},removeAttribute(name){delete this[name]},focus(){this.focused=true},
   remove(){this.isConnected=false;this.parent.children=this.parent.children.filter(x=>x!==this)},
   set innerHTML(value){assert.fail('unsafe HTML '+value)},
   getClientRects:()=>visible?[{}]:[],clientWidth:width,clientHeight:173,getContext:()=>context};
 }
 const doc={defaultView,createElement},host=createElement('div');
 const descend=node=>[node,...node.children.flatMap(descend)];
 return {host,labels,timers,observers,parts:key=>descend(host).filter(e=>e.dataset.street===key),part:key=>descend(host).find(e=>e.dataset.street===key),
  tick:()=>[...timers.values()].forEach(f=>f()),hide:()=>{visible=false},show:()=>{visible=true}};
}

test('mount, change locations and times, pause, collapse, detach and remount without a document singleton',()=>{
 const a=fixture(252),b=fixture(800),p=district();
 const dispose=mountNationalLifeStreet(a.host,3,p);
 const clear=mountNationalLifeStreet(b.host,3,p);
 const get=a.part;
 assert.equal(get('place').children[0].textContent,p[0].name+' · west');
 assert.equal(get('scene').width,504);
 assert.deepEqual(a.labels.slice(0,3),['住宅','食品店','工作地']);
 assert.equal(get('play').textContent,'播放');assert.equal(a.timers.size,0);
 get('minute').value='0';get('minute').oninput();
 get('bus').onclick();assert.equal(get('clock').textContent,'07:45');
 assert.match(get('scene')['aria-label'],/乘车6人/);
 get('shop').onclick();assert.equal(get('clock').textContent,'18:00');
 assert.match(get('scene')['aria-label'],/采购5人/);
 get('out').onclick();assert.equal(get('clock').textContent,'07:45');
 get('back').onclick();assert.equal(get('clock').textContent,'12:03');
 get('play').onclick();a.tick();assert.equal(get('clock').textContent,'12:04');
 get('play').onclick();assert.equal(a.timers.size,0);
 get('minute').value='1439';get('minute').oninput();get('play').onclick();a.tick();
 assert.equal(get('clock').textContent,'00:00');
 get('place').value='east';get('place').onchange();assert.equal(a.timers.size,0);
 assert.equal(get('clock').textContent,'00:00');
 for(const k of ['bus','out','back','shop'])assert.equal(get(k).disabled,true);
 get('play').onclick();a.hide();a.tick();assert.equal(a.timers.size,0);
 a.show();get('play').onclick();a.host.children[0].isConnected=false;a.tick();
 assert.equal(a.timers.size,0);assert.equal(a.observers.size,0);dispose();
 b.part('play').onclick();
 const newer=mountNationalLifeStreet(b.host,3,p);
 assert.equal(b.host.children.length,1);assert.equal(b.timers.size,0);assert.equal(b.observers.size,1);
 clear();newer();assert.equal(b.observers.size,0);
});

test('malformed times, bad totals and cross-district rows cannot enter the replay',()=>{
 const a=fixture(280);
 for(const mutate of [p=>p[1].day++,p=>p[0].shopWalk=0,p=>p[0].visits[0][1]++,p=>p[0].rides[0][0]=2,
  p=>p[0].rides[0][2][1]=500,p=>p[0].busRiders++,p=>p[1].districtId='e',p=>p[1].id='west']){
  const rows=district();mutate(rows);
  const dispose=mountNationalLifeStreet(a.host,3,rows);
  assert.equal(a.part('scene'),undefined);assert.equal(a.observers.size,0);dispose();
 }
});

test('painting an anonymous bus and pedestrians preserves the input order and bounds',()=>{
 const [r]=district(),schedule=streetSchedule(r),scene=streetMotion(r,schedule,468);
 const before=structuredClone(scene);
 const canvas=fixture(260).host.ownerDocument.createElement('canvas');
 const markers=paintStreet(canvas,468,scene.motion,scene.buses,true);
 assert.ok(markers.some(m=>m.group.startsWith('ride:bus:')));
 assert.ok(markers.some(m=>m.group.startsWith('walk:')));
 assert.ok(markers.every(m=>m.x>0&&m.x<260&&m.y>0&&m.y<173));
 assert.deepEqual(scene,before);
});

function home(local=2){
 const first=local-(local+1)%2;
 return {modelOnly:true,day:3,district:'d',place:'west',local,first,homeType:'low-rise',closingCash:100,pantry:1,earned:20,served:3,
  receipt:{openingCash:84,openingPantry:2,spent:9,bought:0,incoming:1,benefit:5,donated:0,received:1,
   joint:{lead:false,price:18,paid:9}},
  members:[
   {local:first,ageGroup:'workingAge',labourStatus:'employed',occupation:'面包师',openingOccupation:'店员',event:'transfer',
    earned:20,paidShifts:1,servings:2,buyer:true,daysWithoutFood:0,
    timeline:[[0,460,'home','home'],[460,463,'outbound','walk'],[463,465,'outbound','waiting'],[465,472,'outbound','bus'],
     [472,475,'outbound','walk'],[475,480,'outbound','waiting'],[480,720,'working','work'],[720,722,'returning','walk'],
     [722,723,'returning','waiting'],[723,730,'returning','bus'],[730,735,'returning','walk'],[735,1080,'home','home'],
     [1080,1088,'shopping','walk'],[1088,1132,'shopping','collect'],[1132,1140,'shopping','walk'],[1140,1440,'home',null]]},
   {local:first+1,ageGroup:'minor',labourStatus:'minor',occupation:null,openingOccupation:null,event:null,earned:0,
    paidShifts:0,servings:1,buyer:false,daysWithoutFood:0,timeline:[[0,480,'home',null],[480,960,'study',null],[960,1440,'home',null]]}
  ]};
}
const contents=e=>(e.textContent??'')+e.children.map(contents).join('');

test('optional household viewer follows the shared street minute, including the purchase split and neighbouring households',async()=>{
 const a=fixture(252),get=a.part,calls=[];
 mountNationalLifeStreet(a.host,3,district());
 assert.equal(get('resident'),undefined);
 const dispose=mountNationalLifeStreet(a.host,3,district(),async(id,n,signal)=>{
  calls.push([id,n]);assert.ok(!signal.aborted);return home(n);
 });
 assert.equal(get('resident').max,'40');
 for(const bad of ['','0','-1','2.5','41']){
  get('resident').value=bad;await get('lookup').onclick();
  assert.match(get('family-status').textContent,/整数/);
 }
 assert.deepEqual(calls,[]);
 get('resident').value='2';await get('lookup').onclick();
 assert.deepEqual(calls,[['west',2]]);
 assert.equal(get('prev').disabled,true);assert.equal(get('next').disabled,false);
 assert.deepEqual(a.parts('member').map(e=>e.dataset.local),['1','2']);
 assert.match(get('family-status').textContent,/开局已有工作 1 人/);
 assert.match(contents(get('budget')),/实收 1 份/);assert.match(contents(get('budget')),/本户分摊 9/);
 assert.match(contents(get('member')),/店员.*面包师.*出勤 1 班/);
 const step=m=>{get('minute').value=String(m);get('minute').oninput()};
 step(464);assert.match(get('now').textContent,/候车/);
 get('play').onclick();a.tick();assert.match(get('now').textContent,/07:45 · 上班途中 · 乘车/);
 a.parts('segment').find(el=>el.dataset.minute==='480').onclick();
 assert.equal(get('clock').textContent,'08:00');assert.equal(a.timers.size,0);
 assert.match(get('now').textContent,/在岗/);assert.match(a.parts('now')[1].textContent,/学习/);
 step(723);assert.match(get('now').textContent,/返程 · 乘车/);
 step(1088);assert.match(get('now').textContent,/采购 · 领取餐包/);
 step(1140);assert.match(get('now').textContent,/在家/);
 assert.equal(a.parts('segment').filter(e=>e['aria-current']==='time').length,2);
 assert.equal(calls.length,1);
 await get('next').onclick();assert.equal(get('resident').value,'3');
 await get('prev').onclick();assert.equal(get('resident').value,'2');
 get('resident').value='40';await get('lookup').onclick();
 assert.equal(get('next').disabled,true);assert.equal(get('prev').disabled,false);
 get('close').onclick();assert.equal(get('resident').value,'');assert.equal(get('member'),undefined);
 dispose();
});

test('late household responses cannot replace a reselection, location change, dismissal or disposed view',async()=>{
 const a=fixture(850),get=a.part,pending=[];
 const dispose=mountNationalLifeStreet(a.host,3,district(),(id,n,signal)=>new Promise((resolve,reject)=>pending.push({n,signal,resolve,reject})));
 function load(n){get('resident').value=String(n);return get('lookup').onclick()}
 const old=load(1),fresh=load(3);
 assert.equal(pending[0].signal.aborted,true);
 pending[1].resolve(home(3));await fresh;
 pending[0].resolve(home(1));await old;
 assert.equal(get('member').dataset.local,'3');
 const changed=load(4);
 assert.equal(get('member'),undefined);
 get('resident').oninput();assert.equal(pending[2].signal.aborted,true);
 pending[2].reject(Error('sensitive'));await changed;
 assert.equal(get('family-status').textContent,'');
 const closed=load(6);get('close').onclick();assert.equal(pending[3].signal.aborted,true);
 pending[3].resolve(home(6));await closed;assert.equal(get('member'),undefined);
 const moved=load(7);get('place').value='east';get('place').onchange();
 assert.equal(pending[4].signal.aborted,true);pending[4].resolve(home(7));await moved;
 assert.equal(get('member'),undefined);assert.equal(get('resident').value,'');
 const last=load(9);dispose();assert.equal(pending[5].signal.aborted,true);
 pending[5].reject(Error('late'));await last;
 assert.equal(a.host.children.length,0);
});

test('no household data appears for an out-of-scope, incomplete or inconsistent payload',async()=>{
 const a=fixture(252),get=a.part;
 for(const mutate of [h=>h.modelOnly=false,h=>h.day++,h=>h.district='other',h=>h.place='east',
  h=>h.local=1,h=>h.first=2,h=>h.members[0].local=3,h=>h.members[1].timeline[1][0]++,
  h=>h.members[0].timeline[0][2]='constructor',h=>h.members[0].timeline.pop(),h=>h.members[0].paidShifts=2,
  h=>h.closingCash++,h=>h.receipt.incoming++,h=>h.receipt.joint.paid++,h=>h.members[0].buyer=false,
  h=>{throw Error('do not display this private error message')} ]){
  const dispose=mountNationalLifeStreet(a.host,3,district(),async()=>{const h=home();mutate(h);return h});
  get('resident').value='2';await get('lookup').onclick();
  assert.equal(get('member'),undefined);
  assert.equal(get('family-status').textContent,'未能核对本户数据，请重新查询。');
  dispose();
 }
});

test('clicking a scaled bus selects its anonymous group, pauses the clock and advances the local cursor until exhausted',async()=>{
 const a=fixture(260),get=a.part,places=district(),calls=[];
 const dispose=mountNationalLifeStreet(a.host,3,places,async(id,n)=>home(n),async q=>{
  calls.push(q);
  return q.after===0?home(1):q.after===1?home(3):null;
 });
 const canvas=get('scene');
 canvas.getBoundingClientRect=()=>({left:13,top:28,width:520,height:346});
 get('minute').value='468';get('minute').oninput();
 const scene=streetMotion(places[0],streetSchedule(places[0]),468);
 const bus=paintStreet(canvas,468,scene.motion,scene.buses,true).find(p=>p.group.startsWith('ride:bus:'));
 await canvas.onclick({clientX:15,clientY:31});assert.equal(calls.length,0);
 get('play').onclick();assert.equal(a.timers.size,1);
 await canvas.onclick({clientX:13+bus.x*2,clientY:28+bus.y*2});
 assert.equal(a.timers.size,0);
 assert.equal(get('group').value,'ride:bus:465:472');
 assert.match(get('following').textContent,/居民 1.*07:48.*乘车/);
 assert.equal(get('resident').value,'1');
 assert.equal(get('member').dataset.selected,'true');
 const more=get('next-traveller');
 await more.onclick();assert.equal(get('resident').value,'3');
 await more.onclick();assert.equal(more.disabled,true);
 assert.equal(get('resident').value,'3');assert.match(get('trip-status').textContent,/末尾/);
 assert.deepEqual(calls.map(q=>[q.place,q.minute,q.group,q.after]),[0,1,3].map(after=>['west',468,bus.group,after]));
 assert.ok(calls.every(q=>q.signal instanceof AbortSignal));
 a.parts('segment').find(s=>s.dataset.minute==='1088').onclick();
 assert.match(get('following').textContent,/居民 3.*18:08.*领取餐包/);
 assert.equal(get('clock').textContent,'18:08');assert.equal(get('next-traveller').disabled,true);
 a.parts('segment').findLast(s=>s.dataset.minute==='480').onclick();
 assert.match(get('following').textContent,/居民 4.*08:00.*学习/);
 assert.deepEqual(a.parts('member').map(e=>e.dataset.selected),[undefined,'true']);
 assert.equal(calls.length,3);
 get('close').onclick();assert.equal(get('following').style.display,'none');
 dispose();
});

test('keyboard selection uses the painted group, stops at indoor pickup and rejects an unrelated traveller',async()=>{
 const a=fixture(560),get=a.part,calls=[];
 const dispose=mountNationalLifeStreet(a.host,3,district(),async(id,n)=>home(n),async q=>{
  calls.push(q);return home(1);
 });
 const jump=m=>{get('minute').value=String(m);get('minute').oninput()};
 jump(1080);
 get('group').value='shop:1080';get('group').onchange();
 let prevented=false;
 await get('scene').onkeydown({key:'Enter',preventDefault(){prevented=true}});
 assert.ok(prevented);assert.equal(calls[0].group,'shop:1080');
 assert.match(get('following').textContent,/采购 · 步行/);
 jump(1088);assert.ok(get('group').children.every(o=>o.value!=='shop:1080'));
 assert.equal(get('next-traveller').disabled,true);
 jump(1140);assert.equal(get('traveller').disabled,true);assert.equal(get('scene')['aria-disabled'],'true');
 await get('traveller').onclick();assert.equal(calls.length,1);
 jump(468);get('group').value='walk:480:720:12:west';get('group').onchange();
 await get('traveller').onclick();assert.equal(get('member'),undefined);
 assert.match(get('trip-status').textContent,/未能核对/);
 jump(463);await get('traveller').onclick();assert.match(get('following').textContent,/候车/);
 jump(473);get('group').value='ride:exit:465:472';await get('traveller').onclick();
 assert.match(get('following').textContent,/上班途中 · 步行/);
 jump(723);get('group').value='ride:bus:723:730';await get('traveller').onclick();
 assert.match(get('following').textContent,/返程 · 乘车/);
 dispose();
});

test('traveller requests are scoped to one frame, group, place and query mode',async()=>{
 const a=fixture(252),get=a.part,pending=[];
 const dispose=mountNationalLifeStreet(a.host,3,district(),async(id,n)=>home(n),q=>new Promise(resolve=>pending.push({q,resolve})));
 const jump=m=>{get('minute').value=String(m);get('minute').oninput()};
 for(const change of [()=>jump(469),()=>get('group').onchange(),()=>get('close').onclick(),()=>{
   get('resident').value='4';return get('lookup').onclick();
  },()=>{get('place').value='east';get('place').onchange()},dispose]){
  get('place').value='west';get('place').onchange();
  jump(468);get('group').value='ride:bus:465:472';
  const reading=get('traveller').onclick(),{q,resolve}=pending.at(-1);
  assert.equal(q.signal.aborted,false);await change();assert.equal(q.signal.aborted,true);
  resolve(home(1));await reading;
  assert.notEqual(get('resident')?.value,'1');
  if(get('member'))assert.match(get('following').textContent,/居民 4/);
 }
 assert.equal(pending.length,6);
});

test('a pedestrian returns the household of the corresponding walk, never a fallback from a guessed icon',async()=>{
 const a=fixture(260),get=a.part,r=home(1),person=r.members[0];
 person.timeline=[[0,468,'home',null],[468,480,'outbound','walk'],[480,720,'working',null],
  [720,732,'returning','walk'],[732,1080,'home',null],...person.timeline.slice(12)];
 const dispose=mountNationalLifeStreet(a.host,3,district(),()=>assert.fail('no fallback'),async q=>{
  assert.equal(q.group,'walk:480:720:12:west');return r;
 });
 for(const m of [468,720]){
  get('minute').value=String(m);get('minute').oninput();
  get('group').value='walk:480:720:12:west';
  await get('traveller').onclick();assert.equal(get('resident').value,'1');
  assert.match(get('following').textContent,m===468?/上班途中 · 步行/:/返程 · 步行/);
 }
 dispose();
});

const menu={workMeals:1,schoolMeals:1,homeCooked:2,restaurantMeals:1,deliveryMeals:1,deliveries:1,
 communityMeals:1,mealOrders:4,mealSales:49,mealAid:4,aidHomes:1,packSales:0};
function dinner(kind='restaurant'){
 const h=home(1),[worker,minor]=h.members;
 const [activity,count,paid]={
  restaurant:['eatingOut',1,10],delivery:['takeout',1,13],community:['collectMeal',1,4],cooking:['market',2,12]
 }[kind];
 const order={kind,count,adult:1,start:1020,end:1080,paid,item:kind==='cooking'?'青椒':null};
 const spent=10+paid;
 Object.assign(h,{pantry:count-1,closingCash:100+20-spent,receipt:{openingCash:100,openingPantry:0,
  spent,bought:0,incoming:0,benefit:0,donated:0,received:0,joint:null,
  packSales:0,mealSales:paid+10,mealAid:0,otherPortions:count+2,order}});
 const outing=(what)=>[[1020,1028,what,'walk'],[1028,1072,what,'collect'],[1072,1080,what,'walk']];
 Object.assign(worker,{openingPocket:100,pocket:h.closingCash,lunch:'work',buyer:false,timeline:[
  ...worker.timeline.slice(0,6),[480,690,'working','work'],[690,710,'workLunch','work'],[710,720,'working','work'],
  ...worker.timeline.slice(7,11),[735,1020,'home',null],
  ...(kind==='delivery'?[[1020,1080,activity,'home']]:outing(activity)),
  ...(kind==='restaurant'?[[1080,1440,'home',null]]:[[1080,1095,kind==='cooking'?'cooking':'preparing','home'],
   [1095,1120,'dinner','home'],[1120,1140,'helping','home'],[1140,1440,'home',null]])]});
 Object.assign(minor,{openingPocket:0,pocket:0,lunch:'school',timeline:[
  [0,480,'home',null],[480,690,'study',null],[690,710,'schoolLunch',null],[710,960,'study',null],
  [960,1020,'home',null],...(kind==='restaurant'?outing('accompanying'):[[1020,1080,'home',null]]),
  [1080,1120,'home',null],[1120,1140,'homework','home'],[1140,1440,'home',null]]});
 return h;
}

test('food channels, wallet shares and timeline survive a day with no package purchases',async()=>{
 const a=fixture(270),get=a.part;
 const r={...district()[0],...menu,spent:45,bought:0,visits:[],shoppers:0};
 for(const [kind,label] of [['restaurant','餐厅堂食'],['delivery','等候和接收外卖'],['community','社区取餐'],['cooking','买菜']]){
  const h=dinner(kind);
  const dispose=mountNationalLifeStreet(a.host,3,[r],async()=>h);
  assert.match(contents(get('food')),/单位 1 份.*学校 1 份.*自炊 2 份.*外卖 1 份.*实付 45/);
  assert.ok(get('shop').disabled);
  get('resident').value='1';await get('lookup').onclick();
  assert.match(contents(get('budget')),/餐包 0.*餐费抵扣 0.*其他餐食和食材/);
  assert.match(contents(get('wallet-note')),/0.249.*3.63/);
  assert.equal(a.parts('pocket').length,2);
  assert.match(contents(a.parts('pocket')[1]),/未成年.*钱包 0/);
  assert.match(contents(get('pocket')),new RegExp('日初 100.*日末 '+h.closingCash));
  assert.equal(a.parts('lunch').length,2);
  get('minute').value='690';get('minute').oninput();
  assert.match(contents(get('following')),/在岗用餐/);assert.match(contents(a.parts('now')[1]),/学校食堂/);
  get('order').onclick();
  assert.equal(get('clock').textContent,'17:00');
  assert.ok(contents(get('following')).includes(label));
  if(kind==='restaurant')assert.match(contents(a.parts('now')[1]),/陪同家人/);
  if(kind==='cooking'){
   assert.match(contents(get('order')),/青椒/);
   a.parts('segment').find(e=>e.dataset.minute==='1080').onclick();
   assert.match(contents(get('following')),/自炊/);
  }
  dispose();
 }
});

test('wrong pocket sums, extra charges, unsupported activities and falsified order holders are rejected',async()=>{
 const a=fixture(290),get=a.part;
 for(const mutate of [h=>h.members[0].pocket++,h=>h.members[0].openingPocket++,
  h=>{h.members[0].pocket--;h.members[1].pocket++},h=>h.receipt.otherPortions++,h=>h.receipt.mealAid++,
  h=>{h.receipt.mealAid++;h.receipt.spent--;h.closingCash++;h.members[0].pocket++},
  h=>h.receipt.order.adult=2,h=>h.receipt.order.start=1080,h=>h.receipt.order.paid++,
  h=>h.members[0].lunch='school',h=>h.members[0].timeline[7][2]='other']){
  const h=dinner();mutate(h);
  const dispose=mountNationalLifeStreet(a.host,3,district(),async()=>h);
  get('resident').value='1';await get('lookup').onclick();
  assert.equal(get('budget'),undefined);assert.match(get('family-status').textContent,/未能核对/);dispose();
 }
 const bad={...district()[0],...menu,spent:46};
 mountNationalLifeStreet(a.host,3,[bad]);assert.equal(get('scene'),undefined);
});

test('national and district panels separate net food spending, package buyers, meals and orders',async()=>{
 const {mountFormalPopulationPanel}=await import('../../site/city2d-formal-population-panel.js');
 const epochAt=1800000000000,day=3,through=Math.ceil((epochAt+28800000)/86400000)*86400000-28800000+day*86400000;
 function payload(district){
  const population=district?40:25000000;
  const modelDay={...menu,source:'national-settled-model-v1',modelOnly:true,actualAssignment:false,district,day,through,
   population,households:Math.ceil(population/2),employed:12,employedNow:12,temporary:0,worked:11,resting:1,
   underfunded:0,unreachable:0,jobseekers:2,students:3,inactive:population-20,minor:2,retired:1,commuteLegs:22,
   busRiders:6,shoppers:0,bought:0,earned:220,spent:45,hungry:1};
  if(district)modelDay.places=[{...modelDay,districtId:district}];
  return {definition:'world63-pop-index-v1',epochId:'national-initial-world.formal.v2',epochAt,worldVersion:3,
   readOnly:true,identityBasis:'generated-frozen-baseline-not-registered-cid',asOfWorldMs:through,
   openingEmployment:{employed:12},modelDay,district:{district,population},
   index:{definition:'world63-pop-index-v1',population,districtCount:296,cityCount:63,
    districts:Array.from({length:296},(_,i)=>({district:'district'+i,population:40}))}};
 }
 const {host}=fixture(320);
 let change=()=>{};
 const panel=mountFormalPopulationPanel(host,{fetcher:async url=>{
  const district=new URL(url,'https://test.invalid').searchParams.get('district');
  const data=payload(district);
  change(data.modelDay);
  data.asOfWorldMs=data.modelDay.through;
  return Response.json({populationIndex:data});
 }});
 const area=panel.children.find(c=>c.tag==='select');
 Object.defineProperty(area,'options',{get:()=>area.children});
 panel.open=true;
 panel.children.find(c=>c.textContent==='刷新全国统计').onclick();
 await new Promise(resolve=>setImmediate(resolve));
 const summary=panel.children.find(c=>c.tag==='div');
 assert.match(contents(summary),/全国生活模拟.*用餐渠道与实付.*单位食堂.*学校食堂.*外卖订单.*家庭实付45/);
 area.value='district0';await area.onchange();
 const local=panel.children.at(-1);
 assert.match(contents(local),/本区生活模拟.*餐厅堂食.*外卖.*餐费抵扣4.*家庭实付45.*街面回放/);
 const fund=q=>Object.assign(q,{pensions:6,incomeSupport:20,contributions:26});
 change=q=>{fund(q);if(q.places)fund(q.places[0])};
 panel.children.find(c=>c.textContent==='刷新全国统计').onclick();
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(contents(summary),/全国生活模拟.*养老金6收入补助20缴费26/);
 assert.match(contents(summary),/开局参照.*0.249.*3.63.*满 30 个游戏日/);
 const refresh=async mutate=>{
  change=q=>{
   fund(q);q.day=37;q.through+=34*86400000;
   q.lastMonth={day:30,people:q.population,households:q.households,median:405,mean:512,
    gini:.25031,poverty:.1045,s80s20:3.876,zeroIncomePeople:45,periodIncome:7000000000};
   mutate(q.lastMonth);
  };
  panel.children.find(c=>c.textContent==='刷新全国统计').onclick();
  await new Promise(resolve=>setImmediate(resolve));
  return contents(summary);
 };
 assert.match(await refresh(()=>{}),/第 1 至 30 天.*0.2503.*3.88.*405.*512.*10.45%.*全月家庭收入为零的人数45/);
 for(const mutate of [p=>p.day=37,p=>p.people--,p=>p.households++,p=>p.s80s20=null,p=>p.gini=1.1,p=>p.poverty=-1]){
  assert.match(await refresh(mutate),/本期全国收入尚未核实/);
 }
 assert.match(await refresh(p=>{p.s80s20=null;p.zeroIncomePeople=5000000}),/最低组收入为零/);
 change=q=>{fund(q);if(q.places)fund(q.places[0])};
 panel.children.find(c=>c.textContent==='刷新全国统计').onclick();
 await new Promise(resolve=>setImmediate(resolve));
 area.value='district0';await area.onchange();
 assert.match(contents(local),/本区生活模拟.*养老金6收入补助20缴费26.*街面回放/);
 for(const mutate of [q=>q.contributions--,q=>{q.incomeSupport++;q.contributions++},
  q=>{q.pensions++;q.incomeSupport--},q=>delete q.incomeSupport,q=>q.places[0].pensions--]){
  change=q=>{fund(q);fund(q.places[0]);mutate(q)};
  await area.onchange();assert.doesNotMatch(contents(local),/养老金与收入补助|街面回放/);
 }
 change=q=>q.places[0].communityMeals++;
 await area.onchange();assert.doesNotMatch(contents(local),/街面回放/);
 change=q=>q.mealAid++;
 await area.onchange();assert.doesNotMatch(contents(local),/用餐渠道与实付/);
});

test('co-purchased packs keep their own quote alongside the delivery charge',async()=>{
 const a=fixture(300),get=a.part,h=dinner('delivery'),p=h.members[0],b=h.receipt;
 Object.assign(b,{joint:{price:18,lead:false,paid:9},packSales:9,spent:b.spent+9,incoming:1});
 h.closingCash-=9;h.pantry++;
 p.pocket=h.closingCash;p.buyer=true;
 p.timeline.splice(p.timeline.findIndex(s=>s[0]===1080),4,[1080,1140,'shopping','walk'],[1140,1155,'preparing','home'],
  [1155,1180,'dinner','home'],[1180,1440,'home',null]);
 const dispose=mountNationalLifeStreet(a.host,3,district(),async()=>h);
 get('resident').value='1';await get('lookup').onclick();
 assert.match(contents(get('receipt')),/餐包 9.*其他餐食和食材 23.*抵扣 0.*实付 32/);
 assert.match(contents(get('budget')),/合购.*分摊 9/);
 dispose();
});

function dinnerStreet(){
 const r=district()[0];
 r.flows[0]=[660,1140,10,3,'west'];
 return {...r,...menu,visits:[[1080,1]],shoppers:1,bought:1,packSales:15,
  deliveries:4,deliveryMeals:4,mealOrders:7,mealSales:88,spent:99,
  mealVisits:[[1020,1,2,1,2,1],[1080,0,0,0,2,1]]};
}

function riderHome(){
 const h=dinner('delivery');
 Object.assign(h,{earned:32,closingCash:122});
 Object.assign(h.receipt,{order:null,spent:10,mealSales:10,otherPortions:2,openingPantry:1});
 Object.assign(h.members[0],{occupation:'快递员',earned:32,paidShifts:2,pocket:122,
  work:{sector:8,role:2,unitIndex:2,destination:'west',name:'社区配送点',industry:'交通物流',duty:'核对交接单',pay:16},
  timeline:[[0,650,'home','home'],[650,660,'outbound','walk'],[660,690,'working','work'],
   [690,710,'workLunch','work'],[710,1020,'working','work'],[1020,1140,'delivering','cycle'],
   [1140,1150,'returning','walk'],[1150,1440,'home','home']]});
 return h;
}

test('dinner trips, companions, courier turns and retail pickups use separate half-open groups',()=>{
 const r=dinnerStreet(),schedule=streetSchedule(r),at=m=>streetMotion(r,schedule,m);
 const bike=m=>at(m).motion.find(g=>g.meal==='courier');
 assert.equal(at(1019).motion.length,0);
 assert.deepEqual(at(1020).motion.map(g=>[g.group,g.n,g.shop]),[
  ['meal:market:1020',1,true],['meal:restaurant:1020',2,true],
  ['meal:community:1020',1,true],['meal:courier:1020',1,true]]);
 for(const [m,diners] of [[1027,2],[1028,0],[1072,0],[1073,2],[1079,2],[1080,0]]){
  assert.equal(at(m).restaurant,diners);
  assert.equal(at(m).market,diners/2);assert.equal(at(m).community,diners/2);
  assert.equal(at(m).shopping,Number(m===1080));assert.equal(at(m).atWork,3);
 }
 for(const t of [1020,1050,1080,1110]){
  assert.equal(bike(t).group,'meal:courier:'+t);assert.equal(bike(t).fraction,1);
  assert.equal(bike(t).direction,-1);assert.equal(bike(t+15).fraction,0);
  assert.equal(bike(t+15).direction,1);assert.equal(bike(t+29).fraction,14/15);
 }
 assert.equal(at(1140).courier,0);assert.equal(at(1140).back,3);
 r.mealVisits[0][5]=2;
 assert.equal(at(1049).courier,2);assert.equal(at(1050).courier,0);
 r.visits=[[1020,5000]];
 const scene=at(1020),canvas=fixture(190).host.ownerDocument.createElement('canvas');
 const markers=paintStreet(canvas,1020,scene.motion,scene.buses,true);
 assert.deepEqual(new Set(markers.map(x=>x.group)),new Set(scene.motion.map(x=>x.group)));
});

test('meal and courier shortcuts select a real departure, support companions and follow a merged paid route',async()=>{
 const a=fixture(270),get=a.part,calls=[];
 const dispose=mountNationalLifeStreet(a.host,3,[dinnerStreet()],async()=>riderHome(),async q=>{
  calls.push(q);
  const kind=q.group.split(':')[1];
  if(kind==='courier')return riderHome();
  return {...dinner(kind==='market'?'cooking':kind),local:q.after+1};
 });
 get('meal').onclick();assert.equal(get('minute').value,'1020');
 assert.match(get('scene')['aria-label'],/购买餐包0人.*堂食途中2人.*骑行配送1人/);
 for(const [kind,label] of [['market',/买菜/],['community',/社区取餐/],['restaurant',/餐厅堂食/]]){
  get('group').value='meal:'+kind+':1020';get('group').onchange();
  await get('traveller').onclick();
  assert.match(get('following').textContent,label);
 }
 await get('next-traveller').onclick();assert.equal(calls.at(-1).after,1);
 assert.match(get('following').textContent,/陪同家人 · 步行/);
 get('courier').onclick();assert.equal(get('group').value,'meal:courier:1050');
 const canvas=get('scene');
 canvas.getBoundingClientRect=()=>({left:0,top:0,width:270,height:173});
 await canvas.onclick({clientX:135,clientY:173*.9-7});
 assert.equal(calls.at(-1).group,'meal:courier:1050');
 assert.match(get('following').textContent,/17:30 · 配送外卖 · 骑行/);
 const turns=a.parts('segment').filter(el=>el.textContent.includes('骑行'));
 assert.equal(turns.length,8);
 turns[3].onclick();assert.match(get('following').textContent,/17:45 · 配送外卖 · 骑行回站/);
 assert.match(contents(get('group')),/配送 · 回程/);
 get('shop').onclick();assert.equal(get('group').value,'shop:1080');
 assert.match(get('following').textContent,/18:00 · 配送外卖/);
 assert.equal(get('next-traveller').disabled,true);
 dispose();
});

test('invalid dispatch totals, non-local jobs and off-shift riders cannot be followed',async()=>{
 const a=fixture(270),get=a.part;
 for(const change of [v=>v.pop(),v=>v[0][5]=3,v=>v[1][0]--,v=>v[0][2]=0,v=>v[0][5]=0]){
  const r=dinnerStreet();change(r.mealVisits);
  const dispose=mountNationalLifeStreet(a.host,3,[r]);assert.equal(get('scene'),undefined);dispose();
 }
 for(const change of [p=>p.work.role=1,p=>p.work.unitIndex=0,p=>p.work.sector=1,p=>p.occupation='司机',
  p=>p.work.destination='east',p=>p.paidShifts=1,p=>p.timeline[5][3]='walk',
  p=>{p.timeline[1][1]--;p.timeline[2][0]--;p.timeline[4][1]--;p.timeline[5][0]--}]){
  const h=riderHome();change(h.members[0]);
  const dispose=mountNationalLifeStreet(a.host,3,[dinnerStreet(),district()[1]],async()=>h);
  get('resident').value='1';await get('lookup').onclick();
  assert.match(get('family-status').textContent,/未能核对/);dispose();
 }
});

function pensionFamily(){
 const h=dinner(),p=h.members[0];
 h.members.push({local:3,ageGroup:'retired',labourStatus:'retired',lunch:null,event:null,
  occupation:null,openingOccupation:null,earned:0,paidShifts:0,servings:1,buyer:false,daysWithoutFood:0,
  openingPocket:50,pocket:54,timeline:[[0,1020,'retired',null],[1020,1028,'eatingOut','walk'],
   [1028,1072,'eatingOut','collect'],[1072,1080,'eatingOut','walk'],[1080,1440,'home',null]]});
 Object.assign(h.receipt,{benefit:5,pensions:6,incomeSupport:10,contributions:3,periodIncome:94,incomeDays:3,
  mealSales:30,spent:30,otherPortions:4});
 Object.assign(h.receipt.order,{count:2,paid:20});
 Object.assign(p,{openingPocket:50,pocket:54});
 Object.assign(h,{closingCash:108,served:4});
 return h;
}

test('pooled transfers pass through household cash once, local receipts may exceed payroll deductions',async()=>{
 const a=fixture(270),get=a.part;
 const place={...dinnerStreet(),retired:3,pensions:18,incomeSupport:45,contributions:24,restaurantMeals:2,
  mealVisits:[[1020,1,3,1,2,1],[1080,0,0,0,2,1]],mealSales:98,spent:109};
 let h=pensionFamily();
 const dispose=mountNationalLifeStreet(a.host,3,[place],async()=>h);
 assert.match(get('income').textContent,/养老金 \+18.*收入补助 \+45.*缴费 −24/);
 get('resident').value='1';await get('lookup').onclick();
 assert.match(contents(get('budget')),/日末结余 108.*原有补助 \+5.*养老金 \+6.*收入补助 \+10.*缴费 −3.*采购实付 −30/);
 assert.match(get('period-income').textContent,/今天 38.*本月累计 94.*已结算 3 天/);
 assert.match(contents(get('wallet-note')),/月度收入分布随模拟变化/);
 assert.equal(a.parts('pocket').length,3);
 for(const mutate of [b=>b.periodIncome=37,b=>b.incomeDays=31,b=>b.incomeDays=0,b=>b.incomeDays=1,
  b=>delete b.incomeSupport,b=>b.pensions=-1,b=>b.contributions++,b=>{b.pensions++;b.incomeSupport--},
  b=>{b.contributions=21;b.incomeSupport=28},b=>{b.incomeSupport=21;b.contributions=14}]){
  h=pensionFamily();mutate(h.receipt);await get('lookup').onclick();
  assert.equal(get('budget'),undefined);assert.match(get('family-status').textContent,/未能核对/);
 }
 dispose();
 for(const patch of [{incomeSupport:401},{pensions:19},{contributions:221},{retired:undefined},{pensions:0.5}]){
  const clear=mountNationalLifeStreet(a.host,3,[{...place,...patch}]);
  assert.equal(get('scene'),undefined);clear();
 }
});

test('individual earnings, retirement, contributions and each adult’s food share are distinct',async()=>{
 const a=fixture(270),get=a.part;
 const place={...dinnerStreet(),retired:3,pensions:18,incomeSupport:45,contributions:24,restaurantMeals:2,
  mealVisits:[[1020,1,3,1,2,1],[1080,0,0,0,2,1]],mealSales:98,spent:109};
 const h=pensionFamily(),[parent,,retiree]=h.members;
 Object.assign(parent,{pocket:59,personal:{gross:20,deduction:3,net:17,support:5,benefit:3,pension:0,spent:16}});
 Object.assign(retiree,{pocket:49,personal:{gross:0,deduction:0,net:0,support:5,benefit:2,pension:6,spent:14}});
 const dispose=mountNationalLifeStreet(a.host,3,[place],async()=>h);
 get('resident').value='1';await get('lookup').onclick();
 assert.equal(a.parts('personal-pay').length,2);
 assert.match(a.parts('personal-pay')[0].textContent,/应发 20.*缴费 3.*到账 17/);
 assert.match(a.parts('personal-expenses')[1].textContent,/养老金 6.*分担餐费 14/);
 parent.personal.net++;
 await get('lookup').onclick();
 assert.equal(get('budget'),undefined);assert.match(get('family-status').textContent,/未能核对/);
 dispose();
});
