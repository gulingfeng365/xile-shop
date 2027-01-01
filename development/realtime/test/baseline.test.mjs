import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {decode,encode,source} from '../fixtures/packed.mjs';
import {metrics,summarize,round} from '../fixtures/instrument.mjs';
import {sharedBrowser,refresh,view} from '../fixtures/browser.mjs';

const armed=process.env.XLRT_REAL==='1';
const samples=new URL('../evidence/s0.json',import.meta.url);
const now=page=>page.evaluate(()=>performance.timeOrigin+performance.now());
const visible=(page,total)=>page.waitForFunction(n=>window.__xlrt.view().nearby===n,total,{timeout:14000});
async function floor(page,n){
 return page.evaluate(level=>{
  window.__xlrtFloor=level;
  return window.__xlrt.refresh();
 },n);
}
async function hide(page,value){
 return page.evaluate(v=>{
  Object.defineProperty(document,'hidden',{configurable:true,value:v});
  document.dispatchEvent(new Event('visibilitychange'));
 },value);
}
const setup=files=>{
 const original=decode(files,'/city2d-online.js');
 const at='let socialAt,cropFrame=null';
 // Only synthetic floor samples use the substitute coordinates. All
 // timing, HTTP calls, worker queries and neighborhood filtering are real.
 const mod=original.replace(at,`
 const positionAt=position;
 position=()=>window.__xlrtFloor?
  {...positionAt(),vehicle:false,driving:false,room:'district-2-2:'+window.__xlrtFloor,x:188,y:305}:positionAt();
 `+at);
 assert.notEqual(mod,original);files['/city2d-online.js']=encode(mod);
};
test('built R849 walking, stop, driving, room, visibility and lease on two guest maps',
 {skip:!armed,timeout:140000},async t=>{
 const run=await sharedBrowser({patch:setup});
 t.after(()=>run.close());
 const left=await run.open(0),right=await run.open(1);
 await refresh(left);await refresh(right);
 await Promise.all([visible(left,1),visible(right,1)]);
 assert.equal(run.audit().users,2);
 const first=await view(left);
 assert.equal(first.room,'street');
 const inputToDraw=[];
 for(const [sender,other,key] of [[left,right,'ArrowRight'],[right,left,'ArrowLeft']]){
  run.phase('walk');
  const before=await view(sender);
  const start=await now(sender);
  await sender.keyboard.down(key);
  try{
   await other.waitForFunction(([at,x])=>window.__xlrt.frames.some(p=>p[0]>=at&&Math.abs(p[1]-x)>1),
    [start,before.x],{timeout:9000});
  }finally{await sender.keyboard.up(key)}
  const render=await other.evaluate(([at,x])=>window.__xlrt.frames.find(p=>p[0]>=at&&Math.abs(p[1]-x)>1),[start,before.x]);
  inputToDraw.push(round(render[0]-start));
  const goal=await view(sender);
  assert.ok(Math.abs(goal.x-before.x)>2);
  run.phase('stop');
  await other.waitForFunction(x=>{
   const p=window.__xlrt.last;return p&&Math.abs(p[1]-x)<=2&&Math.abs(p[3]-x)<=2;
  },goal.x,{timeout:9000});
 }
 run.phase('drive');
 await left.keyboard.press('KeyV');
 await left.waitForFunction(()=>window.__xlrt.view().vehicle);
 await left.keyboard.down('ArrowUp');
 try{await left.waitForTimeout(2000)}finally{await left.keyboard.up('ArrowUp')}
 const car=await view(left);
 assert.equal(car.vehicle,true);
 await right.waitForFunction(()=>window.__xlrt.last?.[5]===true);
 await left.keyboard.press('KeyV');
 await left.waitForFunction(()=>!window.__xlrt.view().vehicle);
 run.phase('floor');
 await floor(left,1);await floor(right,1);await refresh(left);
 await visible(left,1);
 await floor(right,2);await refresh(left);
 await Promise.all([visible(left,0),visible(right,0)]);
 await floor(left,0);await floor(right,0);await refresh(left);
 await visible(left,1);
 run.phase('background');
 await hide(right,true);await visible(left,0);
 await hide(right,false);await visible(left,1);
 run.phase('offline');
 const start=await now(left);
 run.offline.add(1);
 await visible(left,0);
 const disappearance=round(await now(left)-start);
 run.offline.clear();await refresh(right);
 await Promise.all([visible(left,1),visible(right,1)]);
 assert.deepEqual(run.faults,[]);
 const rows=run.stats.rows,phases={};
 for(const phase of new Set(rows.map(r=>r.phase))){
  const group=rows.filter(r=>r.phase===phase),intervals=[];
  for(const session of [0,1]){
   const samples=group.filter(q=>q.session===session&&!q.leave).map(r=>r.start);
   for(let i=1;i<samples.length;i++)intervals.push(samples[i]-samples[i-1]);
  }
  phases[phase]={...summarize(group),intervalMs:metrics(intervals)};
 }
 assert.ok(phases.drive.requests>4);
 assert.ok(phases.background.leaves>=1);
 assert.equal(run.audit().positions,2);
 const result={schema:1,base:'0abfc853401852de72573c7d3e76a9830b92e421',
  host:'intercepted loopback, shared R849 world63PlayFixture, :memory: SQLite, two guests',
  limitations:'No WAN or cost inference. Body bytes only. Read rows returned including RETURNING, writes via total_changes. Synthetic floor inputs and hidden event. Unmodified keyboard walking and V driving. Cross-context clock from timeOrigin + now.',
  traces:run.traces,runtime:process.version,chromium:run.version,audit:run.audit(),
  inputToPeerDrawMs:inputToDraw,disappearAfterLinkLossMs:disappearance,phases,total:summarize(rows)};
 if(process.env.XLRT_RECORD==='1')writeFileSync(samples,JSON.stringify(result,null,2)+'\n');
 t.diagnostic(JSON.stringify({inputToDraw,disappearance,total:result.total}));
});

test('R849 diagnostic anchors are still present, including independent display and authority queries',()=>{
 const read=f=>readFileSync(source(f),'utf8');
 const online=read('site/city2d-online.js'),main=read('site/city2d.js');
 assert.match(online,/\},1200\)/);assert.match(online,/\},240\)/);
 assert.match(online,/now-p.last<7000/);assert.match(online,/age<4000/);
 assert.match(read('development/society/presence.mjs'),/ORDER BY seen DESC LIMIT 64/);
 assert.match(read('development/society/worker.mjs'),/SELECT actor,alias,x,y FROM society_presence.*LIMIT 64/);
 for(const name of ['joinWalk','walkingMarch','nearAssembly','online.refresh()','walkingAction','online?.nearby()'])
  assert.ok(main.includes(name),name);
 assert.match(read('site/city2d-grid.js'),/metre=pixelsPerKm\/1000/);
});
