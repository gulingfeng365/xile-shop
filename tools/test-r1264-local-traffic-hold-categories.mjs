import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {stage} from './stage-r1264-local-traffic-hold-categories.mjs';
const [ap,cp]=process.argv.slice(2);if(!cp)throw Error('usage: node --experimental-vm-modules test-r1264-local-traffic-hold-categories.mjs actual-ambient actual-city');
const a=readFileSync(ap,'utf8'),c=readFileSync(cp,'utf8'),r=stage(a,c);
new SourceTextModule(r.ambient);new SourceTextModule(r.city);
const extract=s=>{const i=s.indexOf('   const clear=b=>{',s.indexOf('const rebuiltGrant')),j=s.indexOf('   // Leave a little bumper gap',i);if(i<0||j<=i)throw Error('actual source slice absent');return s.slice(i,j)};
const declarations='persistentStreet,closurePermit,current,entry,dryAmbientStreet,world,wanted,underpassGround,ordinaryRebuildRoad,key,backgroundBus,backgroundBusGround,obstacles,taperConflict,committed,mayContactSweep,neighbor,avenueGrant,expressGrant,expressOpposingGrant,coastGrant,measuredGrant,rebuiltGrant,rule,signalActor,closureClearing,canAdvance,roadVehicleContact,reserving,passing,mayRelativePass';
const compile=s=>new Function('env','const {'+declarations+'}=env;let capture=true,firstHold=null;const deny=k=>{if(capture&&firstHold===null)firstHold=k;return false};'+extract(s)+';const first=clear({});capture=false;const probe=clear({});return {first,probe,firstHold};');
const old=compile(a),next=compile(r.ambient);
const cases=[['none',null],['closurePermit','closure'],['dryAmbientStreet','ground'],['underpassGround','underpass'],['ordinaryRebuildRoad','road-geometry'],['backgroundBusGround','road-geometry'],['taperConflict','taper-peer'],['avenueGrant','junction-grant'],['expressGrant','junction-grant'],['expressOpposingGrant','junction-grant'],['coastGrant','junction-grant'],['measuredGrant','junction-grant'],['rebuiltGrant','junction-grant'],['rule','signal-or-exit'],['canAdvance','signal-or-exit'],['contact-foot','foot-contact'],['contact-hard','hard-contact'],['priority','priority-crossing'],['peer','peer-sweep']];
function run(fn,fail){
 const calls=[],yes=name=>(...args)=>{calls.push(name);return fail!==name};
 const no=name=>(...args)=>{calls.push(name);return fail===name};
 const env={persistentStreet:yes('persistentStreet'),closurePermit:yes('closurePermit'),current:{underpassSlot:true},
 entry:{body:{}},dryAmbientStreet:yes('dryAmbientStreet'),world:{},wanted:{bus:fail==='backgroundBusGround'},underpassGround:yes('underpassGround'),ordinaryRebuildRoad:yes('ordinaryRebuildRoad'),key:'h1',backgroundBus:()=>{calls.push('backgroundBus');return fail==='backgroundBusGround'},backgroundBusGround:yes('backgroundBusGround'),obstacles:[{}],taperConflict:no('taperConflict'),committed:[{to:{},from:{}}],mayContactSweep:yes('mayContactSweep'),neighbor:b=>{calls.push('neighbor');return b},avenueGrant:yes('avenueGrant'),expressGrant:yes('expressGrant'),expressOpposingGrant:yes('expressOpposingGrant'),coastGrant:yes('coastGrant'),measuredGrant:yes('measuredGrant'),rebuiltGrant:yes('rebuiltGrant'),rule:yes('rule'),signalActor:{},closureClearing:new Set(['h1']),canAdvance:yes('canAdvance'),roadVehicleContact:()=>{calls.push('contact');return fail==='contact-foot'?{kind:'pedestrian'}:fail==='contact-hard'?{kind:'car'}:null},
 reserving:[[{priority:true}]],passing:(a,b,c,d)=>{const k=c?.priority?'priority':'peer';calls.push(k);return fail===k},mayRelativePass:yes('mayRelativePass')};
 const result=fn(env);return {...result,calls};
}
for(const [failure,expected] of cases){
 const original=run(old,failure),modified=run(next,failure);
 if(original.first!==modified.first||original.probe!==modified.probe||JSON.stringify(original.calls)!==JSON.stringify(modified.calls)||modified.firstHold!==expected)throw Error('decision/call order/category mismatch '+failure+': '+JSON.stringify({original,modified}));
}
if(!r.city.includes('delete canvas.dataset.trafficHoldNearby')||!r.city.includes('if(holdCount>=32)return')||!r.ambient.includes('entry.body.level===\'surface\''))throw Error('local scope guards missing');

// Actual original wantedStep predicate is evaluated in this order. Test
// simultaneous failure; category must identify the first true original cause.
const zeroLine=r.ambient.match(/const category=firstHold\?\?\((wantedStep===0\?[\s\S]*?)\);/);if(!zeroLine)throw Error('missing actual nominal cause expression');
const zero=new Function('wantedStep','dt','back','localMeasured','wanted','lane','return '+zeroLine[1]);
for(const [dt,back,measured,wanted,lane,expected] of [[0,-1,true,{},null,'clock-hold'],[1,-1,true,{},null,'nominal-behind'],[1,0,true,{},null,'measured-pose-hold'],[1,0,true,{parkTurn:true},null,'nominal-hold'],[1,0,true,{},()=>{},'nominal-hold']])if(zero(0,dt,back,measured,wanted,lane)!==expected)throw Error('original zero-step first-cause mismatch '+expected);

console.log('original decision, ordered calls and first categories:',cases.length,'x 2; both full leaves parsed and inverse',r.hashes);
