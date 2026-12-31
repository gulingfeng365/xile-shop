import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {covered} from './geometry.mjs';
import {sampleStreet} from '../official/play-population.mjs';
import {createStreetPopulation} from '../../../../site/city2d-rebuild-population.js';

test('marked pavement must span each segment even on seams, in reverse or diagonally',()=>{
 const joined=[[0,0,20,20],[20,0,10,20],[30,5,10,15]];
 assert.ok(covered([1,10],[39,10],joined));
 assert.ok(covered([39,10],[1,10],joined.reverse()));
 assert.ok(!covered([1,4],[39,4],joined));
 assert.ok(covered([4,2],[35,16],joined));
 assert.ok(!covered([4,2],[35,16],[[0,0,20,20],[20.01,0,20,20]]));
 assert.ok(!covered([2,-1],[2,21],joined));
 assert.ok(!covered([2,0],[2,20],[]));
});
const m=process.env.MAP;
const json=path=>JSON.parse(readFileSync(m+'/'+path,'utf8'));
let sample=null;
function prepare(){
 const pin=json('pin.json'),scope='isolated',mode='historical-v1';
 sample??=sampleStreet(json('districts/YD-XL-XLC-YX.json'),pin);
 const result=sample.respond({postData:()=>JSON.stringify({mode}),
  headers:()=>({'x-map-actor':scope,'if-match':'"'+pin.manifestDigest+'"'})},scope,100000000);
 const [x,y]=result.viewport,t=result.sealAsOfWorldMs;
 const packet={...result,mode:'live-v1',worldMs:t,plans:[{...result.plans[0],mode:'live-v1'}]};
 let safe=true,d=result.district,read=async()=>packet,clock=100;
 const view={pin,districtAt:()=>d};
 const ui=createStreetPopulation({scope,pin,map:{view:()=>view},scene:()=>'street',
  world:{ground:()=>({clear:()=>safe})},population:(...args)=>read(...args)},{now:()=>clock});
 return {ui,packet,historical:result,block:()=>safe=false,move:()=>d='elsewhere',
  input:fn=>read=fn,set:time=>clock=time,at:(dt=0,opts={})=>ui.sample({active:true,x,y,worldMs:t+dt,...opts})};
}
const reply=()=>new Promise(done=>setImmediate(done));
test('verified walk moves only within real time, geometry and revision bounds',{skip:!m},async()=>{
 const {ui,block,at}=prepare();
 assert.deepEqual(at(),[]);await reply();
 const [first]=at(),[last]=at(150000);assert.ok(first&&last);
 assert.notDeepEqual([first.x,first.y],[last.x,last.y]);
 assert.equal(at(300000).length,1);
 block();assert.deepEqual(at(300000),[]);
 assert.deepEqual(at(300001),[]);assert.equal(ui.snapshot().status,'sealed-model-stale');
});
test('history stays still, late replies cannot refill disabled or changed viewports',{skip:!m},async()=>{
 const {ui,at,move,input,historical}=prepare();
 let resolve,signal;
 input((_,sig)=>{signal=sig;return new Promise(r=>resolve=r)});
 at();ui.setMode('off');assert.ok(signal.aborted);resolve(historical);await reply();
 assert.deepEqual(at(),[]);assert.equal(ui.snapshot().plans,0);
 input(async()=>historical);ui.setMode('historical-v1');at();await reply();
 const frozen=at(1100000);assert.equal(frozen.length,1);
 assert.deepEqual(at(1200000),frozen);move();assert.deepEqual(at(),[]);
 assert.equal(ui.snapshot().plans,0);
});
test('reject stale account, changed seal pin, excess plans, collision and formal identity',{skip:!m},async()=>{
 for(const change of [p=>p.viewerScope='another',p=>p.pin={...p.pin,minor:9},
  p=>p.plans=Array(9).fill(p.plans[0]),p=>p.plans[0].solid=true,
  p=>p.plans[0].ordinal=77,p=>p.formalPresence=true]){
  const {packet,at}=prepare();change(packet);at();await reply();
  assert.deepEqual(at(),[]);
 }
});
