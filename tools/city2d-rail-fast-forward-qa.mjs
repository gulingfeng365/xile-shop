import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Local QA only. This executes the actual transit callback and receipt
// matcher in memory, without a browser, credentials, network, DB or wallet.
const west='喜乐西站',lake='松泽湖站';
const directions=[[west,lake],[lake,west]];
const title='仅开发验收模拟，不是真乘坐；没有上车请求、实际回执、扣费或生产状态变化。';

function approved(args){
 if(!args.length)return directions;
 if(args.length===1&&args[0]==='--help')return null;
 const route=directions.find(route=>route.length===args.length&&route.every((station,i)=>station===args[i]));
 if(!route)throw new Error('只批准在内存模拟 G102：喜乐西站 松泽湖站，或松泽湖站 喜乐西站。');
 return [route];
}

function exactSpan(source,first,last){
 const start=source.indexOf(first),end=source.indexOf(last,start);
 assert(start>=0&&end>start,'原铁路回调边界已变；核查后再更新验收工具，不以近似状态替代。');
 return source.slice(start,end);
}

const harness=
String.raw`
(async()=>{
 const {line,alignment,fromStation,toStation,receipt}=fixture;
 const leg={line,from:fromStation,to:toStation},railTrip=fixture.journey;
 let trip=[leg],from=leg.from,alight=false,finishing=false,boardingPending=false,boarded=true,railRatio=null;
 let attempts=0,finishes=0,trackCleared=0,frame,retry,turnRail=null,drag=null,scene='cabin';
 const railRide=true,metroRide=null,interfere=null,wait=0,phase=null,controls=null,start=railTrip.departMotion,route={alignment,focus:0};
 const progress={value:0,max:line.seconds*1000,get position(){return this.value/this.max}};
 const trail=[],passage=[];
 const heading={textContent:line.name},game={dataset:{follow:0}},panel={},dialog={append(){},close(){}};
 const hud={hidden:false},railHud={hide(){hud.hidden=true},arrivalPending(){}};
 const stops=new Map([[leg.to,{name:leg.to}]]);
 const paintCabinRest=null,paintCabinInquiry=null,paintCabinWindow=null;
 const railRecord=()=>({railHistory:[]}),journey=Promise.resolve();
 const departureReady=()=>true,releaseKeys=()=>{};
 const draw=(_,__,___,update)=>{frame=update};
 const setTimeout=callback=>{retry=callback};
 function paintRailPosition(){
  const p=trainPosition(alignment,leg.from,railRatio,route.focus,0);
  trail.push({fraction:railRatio,at:p.at,direction:p.direction,x:p.playerX,y:p.playerY});
 }
 function track(p){if(p===null)trackCleared++}
 function leave(){scene='transfer'}
 function arrive(target,mode){
  finishes++;scene='hall';passage.push({name:target.name,mode});
 }
 const railLife=async command=>{
  if(command.op!=='arrive'||command.line!==line.name||command.journey!==railTrip.id)
   throw Error('试验仅允许当前内存行程的到站回执适配器');
  attempts++;
  if(receipt==='missing')return null;
  const row={id:railTrip.id,generation:railTrip.generation,line:line.name,to:leg.to};
  if(receipt==='wrong-journey')row.id+='-not-this-trip';
  if(receipt==='wrong-generation')row.generation++;
  if(receipt==='wrong-line')row.line='NOT-G102';
  if(receipt==='wrong-destination')row.to=leg.from;
  return {me:{railHistory:[row]}};
 };
 __NEXT__
 __UPDATE__
 async function tick(t){
  frame(t);
  for(let i=0;i<8;i++)await Promise.resolve();
 }
 const preEnd=[];
 for(const t of [
  railTrip.departMotion-1,railTrip.departMotion,
  ...[.2,.4,.6,.8].map(f=>railTrip.departMotion+Math.floor(progress.max*f))
 ]){
  await tick(t);preEnd.push({t,progress:progress.value,scene,attempts});
 }
 await tick(railTrip.arriveMotion);
 if(receipt==='matched')await tick(railTrip.arriveMotion+1);
 const result={receipt,preEnd,trail,attempts,finishes,trackCleared,scene,passage,retry:!!retry};
 return JSON.stringify(result);
})()
`;

async function main(args){
 const routes=approved(args);
 if(!routes){console.log(title+'\n用法：node tools/city2d-rail-fast-forward-qa.mjs [出发站 到达站]');return}
 process.env.CITY_NATIONAL='1';
 const {connections,railAxes,terminals}=await import('../site/city2d-hubs.js');
 const {railwayPassage,railwayElapsed,railMotionProtocol}=await import('../site/city2d-rail-resume.js');
 const {trainPosition}=await import('../site/city2d-alignment.js');
 const source=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
 // Fail closed on refactors: exercise the original tick and receipt guard as
 // shipped, not a second reimplementation that can hide a product regression.
 const next=exactSpan(source,'  async function next(){','  let interfere;');
 const update=exactSpan(source,'  draw(line.mode,line.color,null,t=>{','\n }\n function carsPage');
 const script=harness.replace('__NEXT__',()=>next).replace('__UPDATE__',()=>update);
 const line=connections.find(q=>q.name==='G102'&&q.mode==='高铁');
 const alignment=railAxes.find(q=>q.name==='G102');
 assert(line&&line.path.length===2&&line.path[0]===west&&line.path[1]===lake&&alignment?.from===west&&
  Number.isSafeInteger(line.seconds)&&line.seconds>0&&alignment.length>0&&
  directions[0].every(name=>terminals.some(t=>t.name===name&&t.mode==='高铁')),
  '已批准的双向线路不匹配现行登记地图，停止。');
 const report=[];
 for(const [fromStation,toStation] of routes){
  const departMotion=1000,arriveMotion=departMotion+line.seconds*1000;
  const journey=Object.freeze({id:'qa-only-g102',line:line.name,from:fromStation,to:toStation,generation:7,
   motionProtocol:railMotionProtocol,departMotion,arriveMotion});
  assert.equal(railwayPassage(journey,line,journey.generation),journey);
  for(const receipt of ['missing','wrong-journey','wrong-generation','wrong-line','wrong-destination','matched']){
   const fixture={line,alignment,fromStation,toStation,receipt,journey};
   const out=JSON.parse(await runInNewContext(script,{fixture,railwayElapsed,trainPosition},{timeout:1000}));
   assert(out.preEnd.every(x=>x.attempts===0&&x.scene==='cabin'),'预计到站前不能请求或离车');
   assert.equal(out.trail.length,5);
   assert(out.trail.every((p,i)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&
    p.direction===(fromStation===west?1:-1)&&(!i||p.direction*(p.at-out.trail[i-1].at)>0)));
   assert.equal(out.attempts,1);
   if(receipt==='matched'){
    assert.deepEqual(out.passage,[{name:toStation,mode:'高铁'}]);
    assert.equal(out.scene,'hall');assert.equal(out.finishes,1);assert.equal(out.trackCleared,1);
   }else{
    assert.deepEqual(out.passage,[]);assert.equal(out.scene,'cabin');
    assert.equal(out.finishes,0);assert.equal(out.trackCleared,0);assert.equal(out.retry,true);
   }
   report.push({from:fromStation,to:toStation,receipt,frameCount:out.trail.length,inMemoryClockMs:line.seconds*1000,
    terminal:out.scene==='hall'?out.passage[0].name:'未确认，仍在车厢'});
  }
 }
 console.log(title);console.log(JSON.stringify(report,null,2));
}

await main(process.argv.slice(2));
