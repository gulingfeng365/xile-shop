import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {create,act,advance} from './model.mjs';
import {fleetAct as originalFleetAct,rideBoard} from './fleet.mjs';
import {quoteCar} from '../../site/city2d-fleet.js';
import {readPublicClock} from '../../site/city2d-world-calendar.js';
const source=readFileSync(process.env.XILE_FREIGHT_SOCIETY_SOURCE||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const {fleetAct}=process.env.XILE_FREIGHT_FLEET_SOURCE?await import(pathToFileURL(resolve(process.env.XILE_FREIGHT_FLEET_SOURCE))):await import('./fleet.mjs');
function render(q,extra={}){
 const a=source.indexOf('function ordinaryTravelDuration('),b=source.indexOf('export function ordinaryTravelEtaText(',a);
 const c=source.indexOf('     const fits=q.seats<=seats&&q.boxes<=boxes;'),d=source.indexOf('\n    }',c);
 assert.ok(a>=0&&b>a&&c>=0&&d>c);
 const logs=[],scope='a'.repeat(64),me={cid:'isolated-dispatch',generation:1};
 const clock=(rate=1.5)=>({protocol:'world63-dual-phase-v1',worldMs:123000000,revision:1,motionMs:2460000,paused:rate===0,rate});
 const data={paused:false,now:123000000,trafficClock:clock(),visualReturnScope:scope,preview:false,me};
 const ctx={q,row:{},seats:5,boxes:10,employer:{sector:1},car:{condition:100},world63OwnerPlay:true,world63ReadOnly:false,
 mapScopeReadState:'confirmed',sessionRejected:false,overviewRecovery:false,overviewAuthRejected:false,visualReturnPending:false,sceneWakePending:false,
 sceneAsleep:false,document:{hidden:false},enterpriseClockAccepted:true,data,visualReturnScope:scope,me,roleGeneration:r=>r?.me?.generation,readPublicClock,
 el:(root,tag,text)=>logs.push({text}),action:(root,text,type,args,disabled)=>logs.push({text,type,args,disabled}),...extra};
 Function(...Object.keys(ctx),source.slice(a,b)+source.slice(c,d))(...Object.values(ctx));
 return {text:logs.map(x=>x.text).join(' '),button:logs.at(-1),data,clock};
}
const q={seconds:60,seats:2,boxes:0,tick:3,kind:1,disruption:undefined};
test('quote uses game time and confirmed current 1.5× real time, not old fixed seconds',()=>{
 const r=render(q);assert.match(r.text,/50 分 0 秒（游戏时间）/);assert.match(r.text,/33 分 20 秒（现实时间）/);
 assert.deepEqual(r.button,{text:'接单 · 约 50 分 0 秒（游戏时间）',type:'acceptRide',args:{tick:3,kind:1,disruption:undefined},disabled:false});
 const reduced=render(q,{employer:{sector:8}});assert.match(reduced.text,/40 分 0 秒（游戏时间）/);assert.match(reduced.text,/26 分 40 秒（现实时间）/);
});
test('clock pause, missing/old role, malformed clock and normal50 keep game estimate',()=>{
 const {data,clock}=render(q);
 let r=render(q,{data:{...data,paused:true,trafficClock:clock(0)}});assert.match(r.text,/暂停/);assert.match(r.text,/50 分 0 秒（游戏时间）/);assert.doesNotMatch(r.text,/现实时间/);
 for(const extra of [{data:{...data,trafficClock:null}},{data:{...data,trafficClock:{...clock(),protocol:undefined}}},{enterpriseClockAccepted:false},{visualReturnScope:'b'.repeat(64)},{document:{hidden:true}},{data:{...data,preview:true}}]){
  r=render(q,extra);assert.match(r.text,/50 分 0 秒（游戏时间）/);assert.doesNotMatch(r.text,/现实时间/);
 }
 r=render(q,{data:{...data,trafficClock:clock(50)}});assert.match(r.text,/1 分 0 秒（现实时间）/);
});
test('original insufficient capacity and damaged vehicle disabled; invalid duration unknown only',()=>{
 let r=render({...q,boxes:20});assert.equal(r.button.text,'运力不足');assert.equal(r.button.disabled,true);
 r=render(q,{car:{condition:9}});assert.equal(r.button.disabled,true);
 r=render({...q,seconds:NaN});assert.match(r.text,/送达时长待核实/);assert.doesNotMatch(r.text,/NaN|现实时间/);
});
test('raw original owner and candidate accept same legitimate ordinary or transport worker contract; all balances/stock/due unchanged',()=>{
 for(const qualified of [false,true]){
  const s=create(0),id='freight-proof';
  if(qualified)act(s,id,{type:'apply',firm:8,role:0});
  act(s,id,{type:'registerCar',model:4,city:0,price:quoteCar(4).total});
  const offer=rideBoard(s,s.people[id]).find(o=>o.boxes>0);
  assert.ok(offer, 'must use an original legitimate stock offer');
  const command={type:'acceptRide',tick:offer.tick,kind:offer.kind,disruption:offer.disruption};
  const baseline=structuredClone(s),check=(v,m)=>{if(!v)throw Error(m||'denied')},log=()=>{};
  const prior=originalFleetAct(baseline,baseline.people[id],command,check,log);
  const next=fleetAct(s,s.people[id],command,check,log);
  const nominal=Math.ceil(offer.seconds*(qualified?.8:1));
  assert.equal(next[0],prior[0]);assert.deepEqual(s,baseline);
  assert.equal(s.people[id].ride.due,s.now+nominal*50000);
  assert.equal(s.people[id].ride.escrow,offer.pay);
  assert.match(next[1],new RegExp(nominal*50+' 游戏秒后预计到达，运费已托管'));
  assert.throws(()=>act(s,id,{type:'claimRide'}));advance(s,s.people[id].ride.due-1);assert.equal(!!s.people[id].ride.received,false);
  advance(s,s.people[id].ride.due);assert.equal(s.people[id].ride.received,true);
  assert.equal(act(s,id,{type:'claimRide'}),offer.pay);assert.throws(()=>act(s,id,{type:'claimRide'}));
 }
});
