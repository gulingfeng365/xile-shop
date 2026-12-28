import test from 'node:test';
import assert from 'node:assert/strict';
import {stageProjects} from '../src/liquidity.mjs';
import {annualGap} from '../src/pl-national.mjs';
import open from '../evidence/industry-start.json' with {type:'json'};
import busy from '../evidence/industry-continuing.json' with {type:'json'};
import benchmark from '../evidence/pl-gap.json' with {type:'json'};
import {annualPlan,industryView} from '../fixtures/industry.mjs';
import {forecast} from '../fixtures/earnings.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {withEngine,available} from '../src/engine.mjs';

test('pre-existing plans cannot spend a mandatory bill, project, loss or target reserve as income',()=>{
 const p={opening:1200,cash:1400,minimum:1000,previous:320,continuing:true};
 const r={cashDue:950,profit:900,failed:false,shortfall:0};
 assert.deepEqual(stageProjects(p,r),{previous:320,proposed:280,released:250,carry:80,cancelled:270});
 assert.equal(stageProjects({...p,opening:950},r).released,0);
 assert.equal(stageProjects({...p,cash:1000},r).released,0);
 assert.equal(stageProjects({...p,previous:0},r).released,0);
 for(const change of [{profit:0},{failed:true},{shortfall:1},{cashDue:1200}]){
   assert.equal(stageProjects(p,{...r,...change}).released,0);
 }
});
test('the project pipeline changes no opening funds or production and releases money only for later orders',()=>{
 assert.deepEqual(open.inputs,busy.inputs);assert.deepEqual(open.start,busy.start);
 const [a,b]=open.trial.months,[x,y]=busy.trial.months;
 for(const k of ['sources','orders','paid','public','capital','nominal','real','sectors','payroll','income','profit','closing'])
   assert.deepEqual(a[k],x[k]);
 assert.equal(a.projects.previous,0);
 assert.ok(x.projects.previous>0&&x.projects.previous<=x.sources.cash);
 assert.equal(x.projects.released,a.held);assert.equal(x.transferred-a.transferred,a.held);
 assert.equal(a.cash-x.cash,a.held);
 assert.equal(b.orders,y.orders);
 assert.equal(y.employed-b.employed,1143040);
 assert.equal(y.capital-b.capital,5606202919872);
 const m=busy.trial.months;
 for(const [i,r] of m.entries()){
   if(i)assert.equal(r.projects.previous,m[i-1].projects.carry);
   const t=r.projects;
   assert.equal(t.previous+t.proposed,t.released+t.cancelled+t.carry);
   assert.equal(r.nominal,r.paid+r.public+r.capital+r.stockChange);
   assert.equal(r.lossMaking+r.gap+r.preSalesWageGap+r.exits,0);
 }
 const [ref]=annualGap(benchmark.observed[2025],busy.trial,25000000);
 assert.equal(Math.round(ref.basicPerPerson),94953);
});
test('replay pipeline project spending from #26 including a restore at month one',
 {skip:available()?false:'requires #26'},async()=>{
  await withEngine(async ctx=>{
   const {p}=await annualPlan(ctx.source);
   const q=forecast(ctx,p,'continuing',3,'baseline',industryView);
   assert.deepEqual(q.months,busy.trial.months.slice(0,3));
  },adaptEngine);
});
