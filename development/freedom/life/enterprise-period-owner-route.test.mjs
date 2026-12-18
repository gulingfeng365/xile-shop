import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {enterprisePeriodFixtureSchema} from '../../society/enterprise-period-isolated-read.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {licences,shopCounter} from '../../../site/city2d-enterprise.js';

const it=national?test:test.skip;
for(const legacy of [false,true])it('owner-only original Worker serves '+(legacy?'unknown cost for old stock':'a complete closed period')+' without writes',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 env.db.exec(enterprisePeriodFixtureSchema);
 env.SOCIETY_ENTERPRISE_PERIOD_REPORT='isolated';
 env.SOCIETY_ENTERPRISE_COST='isolated';
 let now=0,seq=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const [owner,buyer]=await Promise.all([guest(env.db),guest(env.db)]);
 const origin='http://127.0.0.1',{id,i,j}=districtSites[0],price=licences[1].price;
 const endpoint='/enterprise-period?site='+encodeURIComponent(id);
 async function request(who,body,suffix='',config=env){
  const r=await worker.fetch(new Request(origin+'/api/world/society'+suffix,{
   ...(body?{method:'POST',body:JSON.stringify({...body,request:'period-read-'+ ++seq})}:{}),
   headers:{origin,'content-type':'application/json',...(who?{cookie:'trial_id='+who.token}:{})}
  }),config);
  return {status:r.status,cache:r.headers.get('cache-control'),body:await r.json()};
 }
 const ok=async(...args)=>{const r=await request(...args);assert.equal(r.status,200,JSON.stringify(r.body));return r.body};
 const place=(who,room,x,y)=>ok(who,{room,x,y},'/presence');
 const desk=who=>place(who,id+':1',420,250);
 const buy=(who,op,more={})=>ok(who,{type:'enterprise',id,op,...more});
 const nonexistent={...env,SOCIETY:'enabled',XILE_DB:{prepare(){throw Error('must never read enabled')}}};
 const disabled={...env,SOCIETY_ENTERPRISE_PERIOD_REPORT:undefined,XILE_DB:nonexistent.XILE_DB};
 assert.deepEqual(await request(owner,null,endpoint,nonexistent),{status:404,cache:'no-store',body:{}});
 assert.deepEqual(await request(owner,null,endpoint,disabled),{status:404,cache:'no-store',body:{}});
 await place(owner,'street',i*840+180,streetTop(j)+streetInset(j)+520);
 await ok(owner,{type:'develop',id,kind:1});
 now=1800000;await desk(owner);await buy(owner,'register');
 assert.deepEqual(await ok(owner,null,endpoint),{complete:false,netProfit:null,reason:'unsettled-period'});
 const bounds=()=>env.db.prepare('SELECT boundary,version,world_ms FROM isolated_enterprise_period_boundary WHERE site=? ORDER BY version').all(id);
 assert.deepEqual(bounds().map(r=>r.boundary),['opening']);
 if(legacy)delete env.SOCIETY_ENTERPRISE_COST;
 ++now;const order=await buy(owner,'order');now=order.enterprises[id].delivery.due;
 assert.equal((await ok(owner)).enterprises[id].stock,6);
 env.SOCIETY_ENTERPRISE_COST='isolated';
 ++now;await desk(owner);await buy(owner,'open');await buy(owner,'deposit');
 await desk(buyer);const receipt=await buy(buyer,'buy',{price});
 assert.equal(receipt.enterprises[id].stock,5);
 await desk(owner);await buy(owner,'withdraw');await buy(owner,'close');
 const sealed=bounds();
 assert.deepEqual(sealed.map(r=>r.boundary),['opening','closing']);
 const changes=()=>env.db.prepare('SELECT total_changes() n').get().n;
 const report=await request(owner,null,endpoint);
 // The existing cabinet's actual shopCounter, not a second demo-specific UI.
 const authorized=await ok(owner),nonOwner=await ok(buyer);
 assert.equal(authorized.preview,true);assert.match(authorized.enterprisePeriodScope,/^[a-f0-9]{64}$/);
 assert.match(authorized.enterprisePeriodWindows[id],/^[a-f0-9]{64}$/);
 assert.notEqual(nonOwner.enterprisePeriodScope,authorized.enterprisePeriodScope);
 const mount=(snapshot,response)=>{
  const actions={children:[],replaceChildren(){this.children=[]},contains(b){return this.children.includes(b)},
   append(b){this.children.push(b)}};
  const body={},title={},modal={open:true};
  let current=snapshot;const methods=[];
  shopCounter({id,kind:1,button:(label,click)=>({label,click}),body,title,actions,modal,
   society:{tradeSnapshot:()=>current,compete:()=>{throw Error('period cannot submit a trade')}},
   readPeriod:(where,options)=>{methods.push(options.method);return response(where,options)}});
  return {body,methods,action:()=>actions.children.find(x=>x.label.startsWith('查看已封账期间')),
   swap:next=>{current=next}};
 };
 const actual=(who,where)=>worker.fetch(new Request(origin+where,{headers:{cookie:'trial_id='+who.token}}),env);
 const panel=mount(authorized,where=>actual(owner,where));
 const readonlyBefore=changes();
 await panel.action().click();
 assert.deepEqual(panel.methods,['GET']);
 if(legacy){
  assert.match(panel.body.textContent,/期间净额未知/);
  assert.doesNotMatch(panel.body.textContent,/净额 [-0-9]/);
 }else{
  assert.match(panel.body.textContent,/第 1 日 08:30:00 至 第 .*（游戏时钟）.*营业收入 18 联邦币.*税 1 联邦币.*已售成本 8 联邦币.*净额 9 联邦币/);
 }
 assert.equal(changes(),readonlyBefore);
 const wrongWindow=mount({...authorized,enterprisePeriodWindows:{[id]:'0'.repeat(64)}},where=>actual(owner,where));
 await wrongWindow.action().click();
 assert.match(wrongWindow.body.textContent,/期间净额未知/);
 assert.doesNotMatch(wrongWindow.body.textContent,/净额 [-0-9]/);
 assert.deepEqual(wrongWindow.methods,['GET']);
 assert.equal(mount(nonOwner,()=>{throw Error('no public financial view')}).action(),undefined);
 assert.equal(mount({...authorized,preview:false},()=>{throw Error('no official report control')}).action(),undefined);
 let release;
 const deferred=new Promise(resolve=>{release=resolve});
 const switching=mount(authorized,async where=>{const response=await actual(owner,where);await deferred;return response});
 const click=switching.action().click();
 switching.swap(nonOwner);release();await click;
 assert.deepEqual(switching.methods,['GET']);
 assert.match(switching.body.textContent,/账号或柜台已变化/);
 assert.doesNotMatch(switching.body.textContent,/净额|企业余额/);
 assert.equal(switching.action(),undefined);
 const mismatched=mount(authorized,where=>actual(buyer,where));
 await mismatched.action().click();
 assert.match(mismatched.body.textContent,/账号或柜台已变化/);
 assert.doesNotMatch(mismatched.body.textContent,/净额|企业余额/);

 const before=changes();
 const window={fromWorldMs:sealed[0].world_ms,toWorldMs:sealed[1].world_ms};
 assert.equal(report.status,200);assert.equal(report.cache,'no-store');
 if(legacy)assert.deepEqual(report.body,{site:id,window,complete:false,netProfit:null,reason:'unsettled-period'});
 else assert.deepEqual(report.body,{site:id,window,complete:true,netProfit:9,
  grossSales:18,salesTax:1,costOfGoodsSold:8,inventoryPurchases:48,capitalContributions:60,capitalWithdrawals:30});
 assert.deepEqual(await request(buyer,null,endpoint),{status:404,cache:'no-store',body:{}});
 assert.equal((await request(null,null,endpoint)).status,401);
 assert.deepEqual(await request(owner,{},endpoint),{status:405,cache:'no-store',body:{}});
 assert.equal((await request(owner,null,endpoint+'&site=other')).status,400);
 assert.equal(changes(),before,'read endpoint does not tick the world, modify stock or change balances');
 assert.doesNotMatch(JSON.stringify(report.body),/period-read-|token|opening|count|owner|journal|finance/i);
 // A later closure must not rewrite the first period's recorded boundaries.
 ++now;await desk(owner);await buy(owner,'open');await buy(owner,'close');
 assert.deepEqual(bounds(),sealed);
 if(!legacy){
  const insert=env.db.prepare("UPDATE society_world SET body=json_set(body,?,?) WHERE singleton=1");
  const scope='$.enterprises."'+id+'".owner';
  insert.run(scope,buyer.id); // Detached authority-switch fixture, no business transaction.
  assert.equal((await request(owner,null,endpoint)).status,404);
  assert.deepEqual(await ok(buyer,null,endpoint),{complete:false,netProfit:null,reason:'unsettled-period'});
  insert.run(scope,owner.id);
  env.db.prepare("DELETE FROM society_receipts WHERE version=? AND command<>'sale'").run(sealed[0].version+1);
  const gap=await ok(owner,null,endpoint);
  assert.deepEqual(gap,{site:id,window,complete:false,netProfit:null,reason:'incomplete-receipts'});
  env.db.prepare("UPDATE isolated_enterprise_period_boundary SET body=json_set(body,'$.overBudget',json('true')) WHERE site=? AND boundary='closing'").run(id);
  assert.deepEqual(await ok(owner,null,endpoint),{complete:false,netProfit:null,reason:'unbounded-period'});
 }
});
