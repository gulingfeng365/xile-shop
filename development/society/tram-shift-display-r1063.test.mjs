import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { act, create, advance } from './model.mjs';
import { shiftMs } from '../../site/city2d-jobs.js';
import { readPublicClock } from '../../site/city2d-world-calendar.js';

const src=readFileSync(process.env.XILE_TRAM_SOCIETY_SOURCE||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
function render(q,extra={}){
 const helperStart=src.indexOf(' const careerShiftDisplay=(function createCareerShiftDisplay(');
 const helperEnd=src.indexOf(' const careerTiming=',helperStart);
 const start=src.indexOf('   const q=me.tram;');
 const end=src.indexOf('   const car=me.caravan,ride=me.ride;',start);
 assert.ok(helperStart>=0&&helperEnd>helperStart&&start>=0&&end>start);
 const scope='a'.repeat(64),me={cid:'isolated-tram-driver',generation:1,tram:q,energy:100};
 const clock=(rate=1.5)=>({protocol:'world63-dual-phase-v1',worldMs:100000000,revision:1,motionMs:2000000,paused:rate===0,rate});
 const data={paused:false,visualReturnScope:scope,trafficClock:clock(),me};
 const logs=[];
 const args={me,data,world63OwnerPlay:true,world63ReadOnly:false,mapScopeReadState:'confirmed',sessionRejected:false,overviewRecovery:false,overviewAuthRejected:false,
  visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,document:{hidden:false},visualReturnScope:scope,
  roleGeneration:r=>r?.me?.generation,enterpriseClockAccepted:true,shiftMs,readPublicClock,city:0,towns:['隔离城区'],
  card:(label,desc)=>{logs.push({label,desc});return {}},button:(root,label,cb,disabled)=>logs.push({label,disabled}),action:(root,label,type,args,disabled)=>logs.push({label,type,args,disabled}),...extra};
 Function(...Object.keys(args),src.slice(helperStart,helperEnd)+src.slice(start,end))(...Object.values(args));
 const text=logs[0].desc;
 return {text,actions:logs.slice(1),clock,data};
}

test('original real takeLine, 48 six-second pulses at 1.5x, no premature pay',()=>{
 const s=create(0),a=type=>act(s,'tram-display-proof',{type,city:0,number:1});
 a('takeLine');const q=s.people['tram-display-proof'].tram,treasury=s.treasury;
 assert.equal(shiftMs,14400000);assert.equal(q.amount,14);
 let result=render(q);
 assert.match(result.text,/剩余 4 小时（游戏工时）.*2 小时 40 分钟（现实时间，1.5 倍）/);
 assert.match(result.text,/若持续在线驾驶室值乘/);
 assert.equal(result.actions.find(x=>x.type==='linePay').disabled,true);
 for(let i=0;i<48;i++){advance(s,s.now+9000);a('pulse')}
 assert.equal(q.elapsed,432000);assert.equal(q.leg,0);assert.equal(s.treasury,treasury);
 result=render(q);
 assert.match(result.text,/3 小时 52 分钟 48 秒（游戏工时）.*2 小时 35 分钟 12 秒（现实时间，1.5 倍）/);
 assert.throws(()=>a('linePay'));assert.equal(s.treasury,treasury);
});

test('confirmed normal 50x and pause use identical authoritative clock reader',()=>{
 const q={city:0,leg:7,riders:12,elapsed:0,number:1,amount:20};
 const initial=render(q);
 assert.match(initial.text,/往返 7\/14 站 · 12 人次/);
 const full=render(q,{data:{...initial.data,trafficClock:initial.clock(50)}});
 assert.match(full.text,/4 分钟 48 秒（现实时间，50 倍）/);
 const paused=render(q,{data:{...initial.data,paused:true,trafficClock:initial.clock(0)}});
 assert.match(paused.text,/剩余 4 小时（游戏工时） · 世界已暂停/);
 assert.doesNotMatch(paused.text,/现实时间/);
 assert.equal(paused.actions[0].disabled,true);
});

test('missing, malformed, unaccepted or mismatched formal clock never falls back to 50x',()=>{
 const q={city:0,leg:1,riders:0,elapsed:1000,number:1,amount:14};
 const {data,clock}=render(q);
 for(const extra of [{data:{...data,trafficClock:null}},{data:{...data,trafficClock:{...clock(),protocol:undefined}}},{enterpriseClockAccepted:false},{data:{...data,trafficClock:clock(0)}}]){
  const result=render(q,extra);assert.match(result.text,/游戏工时.*当前倍速待核实/);assert.doesNotMatch(result.text,/现实时间/);
 }
});

test('late role and unconfirmed scope do not assert authoritative work-time estimate',()=>{
 const q={city:0,leg:1,riders:0,elapsed:1000,number:1,amount:14};
 const {data}=render(q);
 for(const extra of [{visualReturnScope:'b'.repeat(64)},{mapScopeReadState:'initial'},{sessionRejected:true},{overviewRecovery:true},{overviewAuthRejected:true},{visualReturnPending:true},{sceneWakePending:true},{sceneAsleep:true},{document:{hidden:true}},{roleGeneration:()=>null},{me:{...data.me,cid:null}}]){
  assert.match(render(q,extra).text,/工时暂未核实/);
 }
});

test('zero remaining still needs original leg 14 and original linePay command; legacy display preserved',()=>{
 const q={city:0,leg:13,riders:22,elapsed:shiftMs,number:1,amount:14};
 let v=render(q);assert.match(v.text,/剩余 0 秒（游戏工时）/);assert.equal(v.actions.find(x=>x.type==='linePay').disabled,true);
 v=render({...q,leg:14});assert.equal(v.actions.find(x=>x.type==='linePay').disabled,false);assert.deepEqual(v.actions.find(x=>x.type==='linePay').args,{number:1});
 v=render({...q,elapsed:0},{world63OwnerPlay:false,world63ReadOnly:false});assert.match(v.text,/4 分钟 48 秒（现实时间，50 倍）/);
});
