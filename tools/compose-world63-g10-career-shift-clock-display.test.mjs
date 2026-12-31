import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {createCareerShiftDisplay,composeCareerShiftDisplay,hostHash,clockHash} from './compose-world63-g10-career-shift-clock-display.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const host=readFileSync(process.env.XILE_CAREER_HOST,'utf8'),clock=readFileSync(process.env.XILE_CAREER_CLOCK,'utf8');
assert.equal(sha(host),hostHash);assert.equal(sha(clock),clockHash);
const i=clock.indexOf('export function readPublicClock('),j=clock.indexOf('export function clockAnchorAccepted(',i);
assert.ok(i>=0&&j>i);
const read=vm.runInNewContext(clock.slice(i,j).replace('export function','function')+';readPublicClock;');
const shift=4*60*60*1000,d=createCareerShiftDisplay(read,shift);
const f={official:true,accepted:true};
const clockAt=(rate=50,paused=false)=>({worldMs:100000,paused,rate,motionMs:120,protocol:'world63-dual-phase-v1',revision:2});
const snap=(rate=50,paused=false)=>({paused,trafficClock:clockAt(rate,paused)});
test('actual R838 clock parser: 50 and 1.5 rates show game work and proper reality ETA',()=>{
 assert.equal(d.timing(snap(),0,f).realMs,288000);assert.equal(d.timing(snap(1.5),0,f).realMs,9600000);
 assert.match(d.terms(d.timing(snap(),0,f)),/4 分钟 48 秒/);assert.match(d.terms(d.timing(snap(1.5),0,f)),/2 小时 40 分钟/);
 const elapsed=shift-18000;assert.match(d.remainingText(d.timing(snap(1.5),elapsed,f)),/剩余 18 秒（游戏工时）.*12 秒（现实时间，1.5 倍）/);
 assert.equal(d.pulseDelay(d.timing(snap(1.5),elapsed,f)),12030);assert.equal(d.pulseDelay(d.timing(snap(1.5),elapsed-1,f)),null);
 assert.equal(d.pulseDelay(d.timing(snap(50),shift-600000,f)),12030);
});
test('pause, resume, expiry clamps to zero, stale/missing/mismatched/unsupported clock does not invent a 50x ETA',()=>{
 const paused=d.timing(snap(0,true),shift-1000,f);assert.equal(paused.paused,true);assert.equal(paused.realMs,null);assert.match(d.remainingText(paused),/世界已暂停/);assert.equal(d.pulseDelay(paused),null);
 assert.equal(d.timing(snap(1.5),shift-1000,f).realMs,667);
 for(const t of [d.timing(snap(),1000,{official:true,accepted:false}),d.timing({paused:false},1000,f),d.timing(snap(2),1000,f),d.timing({paused:false,trafficClock:clockAt(0,true)},1000,f)]){
  assert.equal(t.realMs,null);assert.equal(d.pulseDelay(t),null);assert.match(d.remainingText(t),/当前倍速待核实/);assert.doesNotMatch(d.remainingText(t),/50 倍/);
 }
 assert.equal(d.timing(snap(),shift+1000,f).remaining,0);assert.equal(d.timing(snap(),shift,f).realMs,0);assert.equal(d.remainingText(d.timing(snap(),shift+1000,f)),'剩余 0 秒（游戏工时）');
 assert.equal(d.pulseDelay(d.timing(snap(),shift,f)),null);assert.equal(d.timing(snap(),-1,f),null);assert.equal(d.timing(snap(),NaN,f),null);
});
test('old official unversioned 50x and existing nonofficial preview compatibility',()=>{
 const legacy={paused:false,trafficClock:{worldMs:100000,paused:false}};
 assert.equal(d.timing(legacy,0,f).realMs,288000);assert.equal(d.timing({paused:false},0).realMs,288000);
 assert.equal(d.timing({paused:true},0).paused,true);assert.equal(d.pulseDelay(d.timing({paused:true},0)),null);
});
test('actual host source and timer integration: ordinary work/assignment reschedule only, tram and wallet/eligibility untouched',()=>{
 const c=composeCareerShiftDisplay(host,clock);assert.equal(c.after,'84efb738e922e2005540b6036b2252eb6804002177c80a922555ff7d56724d01');
 assert.throws(()=>composeCareerShiftDisplay(host+'\n',clock));assert.throws(()=>composeCareerShiftDisplay(host,clock+'\n'));
 for(const anchor of ["action(box,'领薪 '+j.pay,'pay',{},!work.done||work.elapsed<shiftMs)","const earned=Math.floor(work.elapsed*(work.escrow||0)/shiftMs);","action(intro,'领取勤务津贴 '+a.amount,'dutyPay',{},!a.done||a.elapsed<shiftMs)","Math.ceil((shiftMs-q.elapsed)/50000)+' 秒'"]){
  assert.equal(c.output.split(anchor).length,host.split(anchor).length);assert.ok(c.output.includes(anchor));
 }
 assert.ok(!c.output.includes("每班 4 游戏小时，约 4 分 48 秒。"));assert.ok(c.output.includes("careerShiftDisplay.remainingText(careerTiming(work.elapsed))"));
 // Execute the actual modified last-pulse block with real UI helper and exact parser.
 const a=c.output.indexOf('   const careerWork=data.me.work||data.me.assignment'),b=c.output.indexOf('   const waiting=data.cases',a);
 const execute=(work,assignment,tram,rate,accepted=true)=>{
  const data={...snap(rate),me:{work,assignment,tram}},frames=[];
  const sandbox={data,shiftMs:shift,cab:{active:()=>!!tram},careerShiftDisplay:d,careerTiming:elapsed=>d.timing(data,elapsed,{official:true,accepted}),endTimer:null,document:{hidden:false},sync:op=>frames.push(op),setTimeout:(fn,ms)=>{frames.push({fn,ms});return 1}};
  vm.runInNewContext(c.output.slice(a,b),sandbox);return {frames,sandbox,data}
 };
 const ordinary=execute({elapsed:shift-18000},null,null,1.5);assert.equal(ordinary.frames[0].ms,12030);ordinary.frames[0].fn();assert.equal(ordinary.frames.at(-1).type,'pulse');
 const stale=execute(null,{elapsed:shift-18000},null,1.5);stale.sandbox.data={...stale.data};stale.frames[0].fn();assert.equal(stale.frames.length,1);
 assert.equal(execute({elapsed:shift-18000},null,null,1.5,false).frames.length,0);
 assert.equal(execute(null,null,{elapsed:shift-18000},1.5).frames[0].ms,390);
});
