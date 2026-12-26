import assert from 'node:assert/strict';
import test from 'node:test';
import {createStrideSync} from '../site/city2d-stride-sync.js';
import {createOwnerEquipmentForeground,createOwnerEquipmentLease,createOwnerEquipmentRead} from '../site/city2d-owner-equipment-refresh.js';

const active={paused:false,me:{generation:2},visualReturnScope:'a'.repeat(64),ownerEquipment:['super-walk']};
function character(){
 let time=0,hidden=false;
 const lease=createOwnerEquipmentLease({now:()=>time,hidden:()=>hidden,leaseMs:500});
 const confirm=(result=active)=>lease.observe(result,lease.epoch());
 assert.ok(confirm()&&lease.set(true));
 return {lease,confirm,advance:ms=>time+=ms,hide:value=>{hidden=value;lease.suspend()}};
}
test('装备只接受当前角色的明确授权，不能用字符串、无效代次或暂停中的快照恢复',()=>{
 for(const row of [{me:'x'},{me:[]},{me:{generation:null}},{ownerEquipment:'not-super-walk'},
  {ownerEquipment:{}},{trafficClock:{paused:true}},{error:'未授权'}]){
  const {lease,confirm}=character();
  assert.equal(confirm({...active,...row}),false);
  assert.equal(lease.equipped(),false);
  assert.ok(confirm());
  assert.equal(lease.intended(),false);
 }
 const {lease,confirm}=character(),old=lease.scope();
 assert.ok(confirm({...active,visualReturnScope:'b'.repeat(64)}));
 assert.equal(lease.set('yes'),false);
 assert.ok(lease.set(true));
 assert.equal(lease.set(false,old),false);
 assert.ok(lease.equipped());
});

test('恢复前台后重复请求合并，响应耗时计入有效期，过期和已切换角色的结果都不能恢复装备',async()=>{
 const {lease,advance,hide,confirm}=character();
 const reads=[];
 const foreground=createOwnerEquipmentForeground({lease,hidden:()=>false,read:()=>new Promise(r=>reads.push(r))});
 const grant=()=>reads.shift()(Response.json(active));
 hide(true);hide(false);
 const initial=foreground.wake();assert.equal(initial,foreground.wake());
 advance(200);grant();assert.ok(await initial);assert.ok(lease.equipped());
 advance(300);assert.equal(lease.equipped(),false);
 const expired=foreground.wake();advance(501);grant();assert.equal(await expired,false);
 assert.equal(lease.equipped(),false);assert.equal(lease.intended(),true);
 const previous=foreground.wake();hide(true);hide(false);
 const current=foreground.wake();grant();assert.equal(await previous,false);
 grant();assert.ok(await current);assert.ok(lease.equipped());
 const switchRead=foreground.wake();
 assert.ok(confirm({...active,visualReturnScope:'c'.repeat(64)}));
 grant();assert.equal(await switchRead,false);assert.equal(lease.equipped(),false);
 assert.ok(lease.set(true));
 const rejected=foreground.wake();reads.shift()(new Response(null,{status:401}));
 assert.equal(await rejected,false);assert.equal(lease.intended(),false);
});

function steps(){
 let time=0,busy=false;
 const ops=[],alarms=[];
 const sync=createStrideSync({
  now:()=>time,ready:()=>!busy,uuid:()=>String(ops.length),hidden:()=>false,
  send:op=>new Promise(done=>ops.push({op,done})),
  schedule:(call,delay)=>alarms.push({call,at:time+delay})
 });
 return {ops,sync,alarms,busy:value=>busy=value,at:t=>{
  time=t;
  for(const alarm of alarms.splice(0))if(alarm.at<=time)alarm.call();else alarms.push(alarm)
 }}
}
test('共享读取占用时按下又松开，未提交的跑步不会多发停止或冻结耐力',()=>{
 const {sync,busy,at,ops}=steps();busy(true);
 sync.input(true,500,false);assert.equal(sync.pump(),false);
 sync.input(false,510,false);assert.equal(sync.holding(),false);
 busy(false);at(500);assert.equal(sync.pump(),false);assert.equal(ops.length,0);
 sync.input(false,520,true);assert.ok(sync.stopping());at(620);
 assert.equal(ops[0].op.run,false);
});
test('转弯一帧丢步不闪停止状态，不忘记超时起跑的原请求编号',async()=>{
 for(const late of [false,true]){
  const {sync,at,ops}=steps();
  sync.input(true,100,false);sync.pump();
  if(!late){ops[0].done(null);await Promise.resolve()}
  at(50);sync.input(false,110,false);assert.ok(sync.stopping());assert.equal(sync.confirming(),false);
  if(late){ops[0].done(null);await Promise.resolve()}
  at(70);sync.input(true,120,false);at(2400);assert.ok(sync.pump());
  assert.equal(ops.length,2);assert.equal(ops[1].op,ops[0].op);
  ops[1].done({me:{effort:{running:true}}});await Promise.resolve();
  sync.input(false,200,true);at(2520);assert.ok(sync.confirming());
  assert.equal(ops[2].op.run,false);assert.notEqual(ops[2].op.request,ops[0].op.request);
  ops[2].done({me:{effort:{running:'true'}}});await Promise.resolve();
  assert.ok(sync.stopping());at(2920);assert.equal(ops[3].op,ops[2].op);
  ops[3].done({me:{effort:{running:false}}});await Promise.resolve();
  assert.equal(sync.confirming(),false);assert.equal(sync.acknowledged(),1);
 }
});

test('旧页面在途装备请求不能充当返回前台后的新核对，同一前台仍只发一次',async()=>{
 const reads=[];
 const q=createOwnerEquipmentRead({ready:()=>true,read:()=>new Promise(done=>reads.push(done))});
 const first=q.request(1),second=q.request(2);
 assert.equal(second,q.request(2));assert.notEqual(first,second);
 assert.equal(reads.length,1);
 reads[0]({me:'旧'});assert.deepEqual(await first,{me:'旧'});
 assert.equal(reads.length,2);assert.equal(second,q.request(2));
 reads[1]({me:'新'});assert.deepEqual(await second,{me:'新'});
});

test('请求槽空出前切换角色，旧等待者收到空值，只有新前台共享一次读取',async()=>{
 let busy=true,reads=0;
 const q=createOwnerEquipmentRead({ready:()=>!busy,read(){reads++;return {me:'当前角色'}}});
 const first=q.request(1);assert.equal(q.request(1),first);
 const second=q.request(2);assert.equal(q.request(2),second);
 const current=q.request(3);assert.equal(q.request(3),current);
 assert.notEqual(first,current);assert.notEqual(second,current);
 assert.deepEqual(await Promise.all([first,second]),[null,null]);assert.equal(reads,0);
 busy=false;assert.ok(q.pump());assert.equal(q.pump(),false);
 assert.deepEqual(await current,{me:'当前角色'});assert.equal(reads,1);
});

test('提前触发的停止重试定时器在没有动画帧时仍按原编号补发',async()=>{
 const {sync,at,ops,alarms}=steps();
 sync.input(false,10,true,true);assert.ok(sync.pump(true));
 ops[0].done(null);await Promise.resolve();
 const retry=alarms.pop();assert.equal(retry.at,400);
 at(399.7);retry.call();assert.equal(ops.length,1);
 at(401);assert.equal(ops.length,2);assert.equal(ops[1].op,ops[0].op);
 ops[1].done({me:{effort:{running:false}}});await Promise.resolve();
 assert.equal(sync.stopping(),false);assert.equal(sync.acknowledged(),1);
});
