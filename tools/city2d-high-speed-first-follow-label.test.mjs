import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../site/city2d-'+name+'.js',import.meta.url),'utf8');
const transit=read('transit'),rail=read('rail-resume').replace(/\bexport /g,'');
const geometry=read('alignment').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
function cut(first,last){
 const i=transit.indexOf(first),j=transit.indexOf(last,i);
 assert(i>=0&&j>i,first);
 return transit.slice(i,j);
}
const setup=`
const line={name:mode==='高铁'?'G102':'K102',mode},leg={line,from,to};
const alignment=makeAlignment('G102','喜乐西站',9396*840+420,11592*720+320,8347*840+420,10889*720+320);
const railTrip={departMotion:1000,arriveMotion:38000},consist={cars:8,pitch:600};
const metroRide=null,clock=()=>1000,wait=0,game={dataset:{}},panel={prepend(){}},formalVehicles=true;
let boardingPending=true,finishing=false,interfere=null,phase=null,controls=null,paintCabinRest,paintCabinInquiry,paintCabinWindow,turnRail,bearing=0,frame,updates=0,last;
const progress={value:0,max:37000,get position(){return this.value/this.max}};
const departureReady=()=>true,next=()=>{throw Error('must not start arrival')};
const draw=(_,__,___,cb)=>frame=cb,track=pose=>{updates++;last=pose};
const restore={view(inside){if(inside)game.dataset.cabin=mode;else delete game.dataset.cabin;restore.onview?.(inside)}};
const isG102CabinLeg=()=>line.mode==='高铁';
const btn=(_,textContent,action)=>({textContent,action,dataset:{},setAttribute(){}});
`;
const checks=`
const result=[];
const sample=()=>result.push({label:view.textContent,updates,pos:last?.at,direction:last?.direction,inside:!!game.dataset.cabin});
sample();frame(1000);sample();
boardingPending=false;frame(980);sample();
frame(firstFrame);sample();
view.action();sample();view.action();sample();
return result;
`;
const run=new Function('from','to','firstFrame','mode',[
 'const km=24000;',rail,geometry,setup,
 cut('  let start=metroRide?','  reset(line.mode+'),'route={alignment,line:line.name,focus:0};',
 cut('   const cameraControl=railCameraControls','  }else if(!flightHud&&transitSize[line.mode])'),
 cut('  draw(line.mode,line.color,null,t=>{','\n }\n function carsPage'),checks
].join('\n'));
for(const [from,to,direction] of [['喜乐西站','松泽湖站',1],['松泽湖站','喜乐西站',-1]]){
 for(const first of [1000,16000]){
  const [waiting,pending,early,seen,inside,back]=run(from,to,first,'高铁');
  for(const row of [waiting,pending,early]){
   assert.equal(row.label,'正在定位列车');
   assert.equal(row.updates,0);
  }
  assert.equal(seen.label,'回车厢');
  assert.equal(seen.updates,1);assert.equal(seen.direction,direction);
  if(first===16000)assert(seen.pos>300000&&seen.pos<700000,'mid-ride first pose is not either end');
  assert.equal(inside.label,'车外跟车');assert.equal(inside.inside,true);
  assert.equal(back.label,'回车厢');assert.equal(back.inside,false);
  assert.equal(inside.pos,seen.pos);assert.equal(back.pos,seen.pos);
 }
}
assert.equal(run('喜乐西站','松泽湖站',1000,'普通铁路')[0].label,'回车厢');
