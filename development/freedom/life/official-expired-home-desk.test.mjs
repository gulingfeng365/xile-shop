import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {homeLeaseTiming} from '../../../site/city2d-world-calendar.js';
import {shiftMs} from '../../../site/city2d-jobs.js';
import {wards,apartment} from '../../../site/city2d-atlas.js';
const text=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
const floorStart=text.indexOf('function officialHomeDeskBinding(active){'),floorEnd=text.indexOf('function officialRentalExit(){',floorStart);
const at=text.indexOf("  dialogAt('service');\n  const add=(title,fn)=>$('rides').append(button(title,fn));");
const end=text.indexOf("  if(floor===1&&society.live()&&development[lot.plotId]?.phase==='open'){",at);
assert.ok(floorStart>=0&&floorEnd>floorStart&&at>=0&&end>at);
const render=new Function('ctx','with(ctx){'+text.slice(floorStart,floorEnd)+text.slice(at,end)+'}');

test('original apartment desk only tells the same signed-in former tenant that their rent expired',async()=>{
 const home=apartment(0),other=apartment(1);
 const lot={use:'residential',plotId:home.id},scope='a'.repeat(64);
 let address=home,session=scope,reject=false,inside=true,store=false;
 const calls=[],body={textContent:''},list=[],room={},roomArt={};
 const data={tick:43,paused:false,trafficClock:{worldMs:43*shiftMs,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',motionMs:9000,revision:1},
  me:{lease:{city:home.city,unit:0,until:44}}};
 const ctx={homeLeaseTiming,apartment,wards,world63OwnerPlay:true,indoor:()=>inside,floor:1,inStore:()=>store,
  officialHomeBuild:null,inMetro:()=>false,inDetention:()=>false,society:{live:()=>true,sessionRejected:()=>reject,tradeSnapshot:()=>data,
   visualReturnScope:()=>session},here:()=>address.id,roomKey:()=>address.id+':1',lot,room,roomArt,modal:{close(){}},
  dialogAt(k){assert.equal(k,'service');body.textContent='公寓值班台';list.length=0},
  $(id){return id==='body'?body:{append:x=>list.push(x)}},button:(label,click)=>({label,click}),
  loadOfficialHomeBuild:async(...args)=>{calls.push(args);return true},tell:()=>assert.fail('expected a successful scoped read')};
 render(ctx);
 assert.deepEqual(list.map(x=>x.label),['读取公寓装修']);
 list[0].click();await Promise.resolve();
 assert.deepEqual(calls,[[lot,1,room,roomArt]]);
 assert.doesNotMatch(body.textContent,/到期/);
 data.tick=44;data.trafficClock.worldMs=44*shiftMs;
 render(ctx);assert.match(body.textContent,/原租约已到期，不能读取或编辑本房装修/);
 assert.deepEqual(list,[]);
 address=other;render(ctx);assert.equal(body.textContent,'公寓值班台');assert.deepEqual(list,[]);
 address=home;reject=true;render(ctx);assert.equal(body.textContent,'公寓值班台');assert.deepEqual(list,[]);
 reject=false;session='';render(ctx);assert.equal(body.textContent,'公寓值班台');assert.deepEqual(list,[]);
 session=scope;const own=data.me.lease;delete data.me.lease;
 render(ctx);assert.equal(body.textContent,'公寓值班台');assert.deepEqual(list,[]);
 data.me.lease=own;delete data.trafficClock;
 render(ctx);assert.equal(body.textContent,'公寓值班台');assert.deepEqual(list,[]);
 assert.equal(calls.length,1,'expired, foreign or unverified sessions do not call even the read adapter');
});
