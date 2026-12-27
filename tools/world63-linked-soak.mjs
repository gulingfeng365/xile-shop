// Reproducible, anonymous in-memory world. No authored residents, opening
// funds, policies, paid actions or parties are added by this test driver.
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {create,advance} from '../development/society/model.mjs';
import {assertPnlBalanced} from '../development/society/enterprise.mjs';

const shifts=Number(process.argv[2]??240);
assert.ok(national&&Number.isSafeInteger(shifts)&&shifts>0,'CITY_NATIONAL=1 node tools/world63-linked-soak.mjs [shifts]');
const s=create(0),paid=new Set(),trained=new Set(),participants=new Set(),kinds=new Set();
const total=()=>s.treasury+(s.reserve??0)+s.firms.reduce((n,f)=>n+f.cash,0)+s.npcs.reduce((a,n)=>a+n.funds,0);
const sponsored=new Set(),coached=new Set(),assisted=new Set();
const initial=total(),natural=n=>Number.isSafeInteger(n)&&n>=0;
let payroll=0,attendances=0;
for(let step=1;step<=shifts;step++){
 advance(s,shiftMs*step,null,{linked:true,formalWorld63:true});
 assert.equal(total(),initial,'money supply at shift '+step);
 assert.equal(s.npcs.length,s.firms.length*5);
 assert.equal(Object.keys(s.people).length,0);
 let wages=0;
 for(const f of s.firms){
  assert.ok([f.cash,f.stock,f.debt].every(natural),f.name+' at '+step);
  if(!f.pnl)continue;
  const {revenue,costs,netProfit}=f.pnl;
  assert.equal(netProfit,revenue-costs-f.pnl.wages);
  wages+=f.pnl.wages
 }
 for(const [index,n] of s.npcs.entries()){
  assert.ok(natural(n.funds),'negative funds '+index);
  const worked=n.laborShift?.tick===step,studied=n.career?.studiedAt===step,attended=n.communityPractice?.at===s.now;
  assert.ok(Number(worked)+Number(attended)+Number(studied)<=1,'overlapping activities '+index+' at '+step);
  if(worked){
   assert.equal(n.laborShift.firm,Math.floor(index/5));
   assert.ok(n.laborShift.amount>0);
   paid.add(index);payroll+=n.laborShift.amount
  }
  if(attended){
   participants.add(index);attendances++;
   if(n.communityPractice.reason==='coach')coached.add(index);
   if(n.communityPractice.reviewed){
    assert.equal(n.communityPractice.reason,'lesson');
    const g=s.associations.find(g=>g.id===n.communityPractice.group);
    assert.ok(g.program.coach);
    assert.equal(g.program.openedAt,n.communityPractice.openedAt);
    const ticket=n.communityPractice.lessonTicket;
    const result=n.career.credentials[g.program.coach]??n.career.pending;
    assert.ok(result.assisted>0);
    assert.ok(result.issuedAt===step||result.ticket!==ticket)
   }
  }
  for(const q of [n.career?.pending,...Object.values(n.career?.credentials??{})]){
   if(q?.sponsor!=null){
    assert.equal(q.sponsor,Math.floor(index/5));
    sponsored.add(index+'-'+q.course)
   }
   if(q?.assisted)assisted.add(index+'-'+q.course)
  }
  for(const skill of Object.keys(n.career?.credentials??{}))trained.add(index+'-'+skill)
 }
 assert.equal(wages,payroll,'posted wage total at shift '+step);
 const groups=s.associations??[];
 for(const g of groups)if(g.program)kinds.add(g.program.kind);
 if(step%30&&step!==shifts)continue;
 // enterprisePnl normalizes books, so check a copy. Never mutate the run.
 for(const f of s.firms)if(f.pnl)assert.ok(assertPnlBalanced({cash:f.cash,pnl:structuredClone(f.pnl)}).balanced);
 const count=predicate=>s.firms.filter(predicate).length;
 console.log(JSON.stringify({step,cash:total(),population:s.npcs.length,paidResidents:paid.size,payroll,credentials:trained.size,
  firms:s.firms.length,open:count(f=>f.open),upgraded:count(f=>f.innovation?.level),
  agreements:count(f=>f.labor?.agreement?.until>step),strikes:count(f=>f.labor?.dispute?.stage==='strike'),
  unions:groups.filter(g=>g.workplace!=null).length,clubs:groups.filter(g=>g.program).length,
  sponsored:sponsored.size,coaches:coached.size,assisted:assisted.size,
  activities:[...kinds],participants:participants.size,attendances}))
}
if(shifts>=240){
 assert.ok(trained.size>0&&participants.size>0&&paid.size>0);
 assert.ok(s.firms.some(f=>f.innovation?.level)&&s.firms.some(f=>f.labor?.agreement));
 assert.equal(kinds.size,5)
}
