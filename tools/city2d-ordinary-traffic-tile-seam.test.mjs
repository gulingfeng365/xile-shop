import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const src=readFileSync(new URL('../site/city2d-traffic.js',import.meta.url),'utf8');
const top=j=>[0,720,1560,2480,3460][j]??j*840;
const streetInset=()=>140, streetRow=y=>[0,720,1560,2480,3460].indexOf(y);
const tile=(i,j,signal=false)=>({x:i*840,y:top(j),dy:top(j+1)-top(j)-560,signal});
const layout=q=>({signal:q.signal,stop:260});
const laneMotion=()=>({x:21,braking:true});
const marker=q=>({x:q.x+420,bars:[14,20]});

function extract(source){
 const a=source.indexOf('const busLines='),b=source.indexOf('// Analytic targets',a);
 assert.ok(a>=0&&b>a,'locate the production flow sampler');
 const spec=()=>({shape:'sedan',color:'#717171'});
 return new Function('streetTop','streetInset','streetRow','layout','roadCenter','localLane',
  'streetCar','roadSignalGround','laneMotion','bodyStopBeforeBar',
  source.slice(a,b).replace('export function flows','function flows')+'\nreturn flows;'
 )(top,streetInset,streetRow,layout,()=>420,72,spec,marker,laneMotion,()=>25);
}
const flows=extract(src);
const approx=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,actual+' ≠ '+expected);
function sample(flow,input){
 return input.map(([q,t,key,xy])=>{
  const v=flow(q,t).find(car=>car.route===key);
  assert.ok(v,'missing same actor '+key+' '+t);
  assert.equal(v.bus===true,false);
  assert.equal(v.brake,false);
  approx(v.x,xy[0]);approx(v.y,xy[1]);
  return v;
 });
}

test('ordinary horizontal poses keep the same route across both tile directions',()=>{
 for(const d of [1,-1]){
  const line='h0/54/'+d, y=420+d*36;
  const firstEdge=54*840+420+d*420;
  const lastEdge=firstEdge+d*840;
  const inputs=[];
  for(const [seam,before,x] of [[5000,54,firstEdge],[15000,54+d,lastEdge]])
   for(const dt of [-1,0,1])inputs.push([tile(before+(dt>=0?d:0),0),seam+dt,line,[x+d*dt*.084,y]]);
  const v=sample(flows,inputs);
  assert.equal(new Set(v.map(q=>q.route)).size,1);
  for(const i of [1,2,4,5])approx((v[i].x-v[i-1].x)*d,.084);
 }
});

test('ordinary vertical poses cross a row seam with unequal adjacent spacing',()=>{
 for(const d of [1,-1]){
  const south=d===1,i=south?1:0,route='v'+i+'/'+(south?1:2)+'/'+d;
  const poses=sample(flows,[-1,0,1].map(dt=>{
   const j=south?(dt<0?1:2):(dt<=0?2:1);
   return [tile(i,j),10000+dt,route,[i*840+420-d*36,1560+d*dt*.084]];
  }));
  for(let j=1;j<poses.length;j++)approx((poses[j].y-poses[j-1].y)*d,.084);
  assert.equal(poses[0].angle,d*Math.PI/2);
 }
});

test('roadside decoration bus dwell and signalled ordinary car branch stay on their old phase',()=>{
 const bus=flows(tile(8,0),1500).find(v=>v.route==='h0/8/-1');
 assert.ok(bus?.bus&&bus.stopped);
 assert.equal(bus.x,8*840+260);
 assert.equal(bus.y,375);
 const signal=flows(tile(54,0,true),4999).find(v=>v.route==='h0/54/1');
 assert.ok(signal?.brake);
 assert.equal(signal.x,54*840+420+21);
});
