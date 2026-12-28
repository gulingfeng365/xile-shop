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
   remove(){this.isConnected=false;this.parent.children=this.parent.children.filter(x=>x!==this)},
   set innerHTML(value){assert.fail('unsafe HTML '+value)},
   getClientRects:()=>visible?[{}]:[],clientWidth:width,clientHeight:173,getContext:()=>context};
 }
 const doc={defaultView,createElement},host=createElement('div');
 const descend=node=>[node,...node.children.flatMap(descend)];
 return {host,labels,timers,observers,part:key=>descend(host).find(e=>e.dataset.street===key),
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
