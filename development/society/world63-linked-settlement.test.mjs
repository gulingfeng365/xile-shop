import test from 'node:test';
import assert from 'node:assert/strict';
import {national} from '../../site/city2d-grid.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {world63LinkedPanelState} from '../../site/city2d-society.js';
import {fixture,financeCommand,api} from './world63-linked-fixture.mjs';
import {processWorld} from './worker.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {settlementEnabled} from './world63-linked-simulation.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {assertPnlBalanced} from './enterprise.mjs';
import {qualify} from './test-applicant.mjs';

const run=national?test:test.skip;
const mode='owner-approved-linked-settlement-v1';
const receipts=t=>t.db.prepare('SELECT count(*) n FROM society_receipts').get().n;
const quote=(v,op,match)=>financeCommand({finance:v.linkedSettlement.finance,linked:v.linkedSettlement},op,match);
const panel=(snapshot,city=0)=>world63LinkedPanelState({snapshot,owner:true,awake:true,scope:snapshot.visualReturnScope,city});
async function open(ctx,options){
 const t=await fixture(options);
 ctx.after(()=>t.db.close());
 return t
}
async function tick(t,n){
 t.clock.worldMs+=n*shiftMs;
 return processWorld({...t.bindings,[existingWorld63]:true},t.users[0].id,null,[0])
}
async function cash(t){
 const s=await t.state();
 return t.db.prepare('SELECT sum(deposit) n FROM bank_accounts').get().n+s.treasury+(s.reserve??0)
  +s.firms.reduce((n,f)=>n+f.cash,0)+s.npcs.reduce((n,p)=>n+p.funds,0)
  +Object.values(s.people).reduce((n,p)=>n+(p.work?.escrow??0),0)
}

run('explicit settlement protects real claims through shutdown, rejects new contracts and settles each receipt once',async ctx=>{
 const t=await open(ctx,{count:2,time:0});
 const initial=await t.send(0),total=await cash(t);
 const save=financeCommand(initial,'save',q=>q.price===500);
 const term=await t.send(0,save);
 const stake=await t.send(0,financeCommand(term,'invest',q=>q.firm===6));
 const active=await t.send(0,financeCommand(stake,'consumer'));
 assert.ok(active.finance.term&&active.finance.holding&&active.finance.loan);
 assert.equal(await cash(t),total);
 const n=receipts(t),withdraw=financeCommand(active,'withdraw'),repay=financeCommand(active,'repay');
 for(const setting of [undefined,'unapproved',mode+' ']){
  t.bindings.WORLD63_LINKED_SIMULATION=setting;
  const blocked=await t.send(0,null,api+'?crew=0&WORLD63_LINKED_SIMULATION='+mode);
  assert.equal(blocked.linked,undefined);assert.equal(blocked.linkedSettlement,undefined);
  for(const action of [withdraw,repay])await assert.rejects(t.send(0,action),/尚未开放/)
 }
 t.bindings.WORLD63_LINKED_SIMULATION=mode;
 assert.equal(settlementEnabled(t.bindings,false),false);
 assert.equal(settlementEnabled({...t.bindings,SOCIETY:'sandbox'},true),false);
 const mine=await t.send(0,null,api+'?crew=62,7'),peer=await t.send(1);
 assert.equal(panel(mine,62),'ready');assert.equal(panel(mine),'city');
 assert.equal(panel(peer),'off');assert.equal(peer.linkedSettlement.finance,undefined);
 for(const key of ['linked','finance','career','labor','activities'])assert.equal(mine[key],undefined);
 const market=mine.linkedSettlement.finance;
 assert.deepEqual(Object.keys(market.credit),['ready']);assert.equal(market.credit.ready,true);
 assert.equal(market.family,undefined);assert.equal(market.banks,undefined);
 assert.ok(market.offers.every(o=>['repay','withdraw'].includes(o.op)));
 assert.equal(market.holding.redeemable,false);
 for(const op of ['save','saveFamily','invest','business','consumer','mortgage'])
  await assert.rejects(t.send(0,{...save,op}),/尚未开放/);
 for(const type of ['labor','career','communityActivities'])
  await assert.rejects(t.send(0,{type,scope:withdraw.scope}),/尚未开放/);
 await assert.rejects(t.send(1,withdraw),/角色/);
 const otherLife=await world63VisualReturnScope(t.env.XILE_DB,t.users[0].id,{generation:2});
 await assert.rejects(t.send(0,{...withdraw,scope:otherLife}),/角色/);
 await assert.rejects(t.send(1,{...withdraw,scope:peer.visualReturnScope}),/报价/);
 await assert.rejects(t.send(0,{...withdraw,price:withdraw.price+1}),/报价/);
 await assert.rejects(t.send(0,{...withdraw,scope:undefined}),/角色/);
 t.clock.paused=true;
 await assert.rejects(t.send(0,withdraw),/暂停/);
 t.clock.paused=false;
 const frozen=t.db.prepare('UPDATE bank_accounts SET frozen=? WHERE user_id=?');
 frozen.run(1,t.users[0].id);
 assert.equal((await t.send(0)).linkedSettlement.finance.credit.ready,false);
 await assert.rejects(t.send(0,withdraw),/冻结/);
 frozen.run(0,t.users[0].id);
 assert.equal(receipts(t),n);assert.equal(await cash(t),total);

 // The old map still trades. Settlement keeps the operating result of the
 // existing stake current, without starting linked resident programmes.
 const state=await t.state(),firm=state.firms[6];
 await t.send(1,{type:'shop',firm:6,price:18});
 assert.equal((await t.state()).firms[6].pnl.revenue,(firm.pnl?.revenue??0)+18);
 await tick(t,42);
 const due=await t.send(0),later=await t.state(),book=assertPnlBalanced(later.firms[6]);
 assert.equal(due.linkedSettlement.finance.holding.change,book.netProfit);
 assert.ok(book.wages>0);assert.equal(later.npcs.some(n=>n.laborShift),false);
 assert.deepEqual(later.firms[18].pnl,state.firms[18].pnl,'unrelated businesses do not start new books');
 assert.equal(quote(due,'withdraw').price,505);
 assert.equal(quote(due,'redeem').price,Math.min(125,Math.max(0,100+Math.trunc(book.netProfit/10))));
 await assert.rejects(t.send(0,withdraw),/报价/);
 const valid=quote(due,'redeem');
 delete t.bindings.WORLD63_LINKED_SIMULATION;
 await assert.rejects(t.send(0,valid),/尚未开放/);
 t.bindings.WORLD63_LINKED_SIMULATION=mode;
 let view=due;
 for(const op of ['withdraw','repay','redeem']){
  const cmd={...quote(view,op),request:crypto.randomUUID()};
  const before=receipts(t),balance=view.account.deposit;
  view=await t.send(0,cmd);
  assert.equal(view.account.deposit,balance+(op==='repay'?-cmd.price:cmd.price));
  assert.equal((await t.send(0,cmd)).replay,true);
  assert.equal(receipts(t),before+1);
  await assert.rejects(t.send(0,{...cmd,request:crypto.randomUUID()}),/报价/);
  assert.equal(await cash(t),total)
 }
 assert.equal(view.linkedSettlement.finance,undefined);
 assert.equal(panel(await t.send(0)),'off');
 const closed=(await t.state()).people[t.users[0].id].finance;
 assert.ok(!closed.term&&!closed.loan&&!closed.holding)
});

run('a real mortgage stays locked until payoff, then normal resale works without new financing',async ctx=>{
 const t=await open(ctx,{initial:15000});
 const go=(type,args)=>t.send(0,{type,...args});
 await qualify(await t.send(0),go,6,0);
 await go('apply',{firm:6,role:0});await go('start');await go('duty');
 for(let i=0;i<24;i++){t.clock.worldMs+=shiftMs/24;await go('pulse')}
 const paid=await go('pay'),mortgage=financeCommand(paid,'mortgage'),total=await cash(t);
 const title=await t.send(0,mortgage);
 const {unit,serial,price}=title.homeMarket.sale;
 const sale={type:'homeMarket',op:'sell',unit,serial,price,revision:title.homeMarket.revision,scope:title.linked.scope};
 t.bindings.WORLD63_LINKED_SIMULATION=mode;
 const current=await t.send(0);
 assert.equal(current.homeMarket.sale.mortgaged,true);
 await assert.rejects(t.send(0,sale),/按揭/);
 const partial=await t.send(0,quote(current,'repay'));
 assert.equal(partial.homeMarket.sale.mortgaged,true);
 const done=await t.send(0,quote(partial,'repay',q=>q.price===partial.linkedSettlement.finance.loan.remaining));
 assert.equal(done.homeMarket.sale.mortgaged,undefined);
 assert.equal((await t.send(0,sale)).homeMarket.sale,null);
 await assert.rejects(t.send(0,mortgage),/尚未开放/);
 assert.equal(await cash(t),total)
});

run('existing company debt follows its original schedule and neither old nor new loan forms can originate debt',async ctx=>{
 const t=await open(ctx,{time:0});
 const created=await t.send(0,{type:'found',name:'山间工坊',sector:6,city:0});
 const business=financeCommand(created,'business'),firm=business.firm;
 t.bindings.WORLD63_LINKED_SIMULATION=mode;
 await assert.rejects(t.send(0,{type:'loan',firm}),/已有合约/);
 await assert.rejects(t.send(0,business),/尚未开放/);
 t.bindings.WORLD63_LINKED_SIMULATION='owner-approved-linked-v1';
 const funded=await t.send(0,business);
 t.bindings.WORLD63_LINKED_SIMULATION=mode;
 const later=await tick(t,6);
 assert.equal(later.firms[firm].debt,funded.firms[firm].debt-business.daily);
 assert.equal(later.linkedSettlement.finance,undefined)
});
