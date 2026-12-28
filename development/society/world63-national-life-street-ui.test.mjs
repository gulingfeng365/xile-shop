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
