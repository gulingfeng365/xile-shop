import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {shopCounter} from '../../../site/city2d-enterprise.js';

function view(implementation,id,initial,compete){
 const actions={children:[],replaceChildren(){this.children=[]},contains(b){return this.children.includes(b)},
  append(b){this.children.push(b)}};
 const title={},body={},modal={open:true};
 const button=(label,click)=>({label,click,disabled:false});
 const ready=implementation({id,kind:1,society:{tradeSnapshot:()=>initial,compete},button,title,body,actions,modal});
 return {title,body,modal,ready,get:text=>actions.children.find(b=>b.label.startsWith(text))};
}
(national?test:test.skip)('a switched-in food employee never sees the cached operator payment controls',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const origin='http://127.0.0.1',{id,i,j}=districtSites[0],path='/api/world/society';
 let now=0,sequence=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const [owner,employee]=await Promise.all([guest(env.db),guest(env.db)]);
 const call=async(who,body,suffix='')=>{
  const r=await worker.fetch(new Request(origin+path+suffix,{
   ...(body?{method:'POST',body:JSON.stringify({...body,request:'license-view-'+ ++sequence})}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
  }),env);
  return {status:r.status,data:await r.json()}
 };
 const ok=async(...args)=>{const v=await call(...args);assert.equal(v.status,200,JSON.stringify(v.data));return v.data};
 const place=(who,room,x,y)=>ok(who,{room,x,y},'/presence');
 const desk=who=>place(who,id+':1',420,250);
 const enter=(op,extra={})=>({type:'enterprise',id,op,...extra});
 await place(owner,'street',i*840+180,streetTop(j)+streetInset(j)+520);
 await ok(owner,{type:'develop',id,kind:1});
 now+=1800000;await desk(owner);
 const openSite=await ok(owner);
 assert.equal(openSite.development[id].phase,'open');
 const before=view(shopCounter,id,openSite,()=>ok(owner));
 await before.ready;
 assert.match(before.body.textContent,/尚未登记经营/);assert.ok(before.get('登记经营'));
 const ownerView=await ok(owner,enter('register'));
 assert.equal(ownerView.enterprises[id].mine,true);
 const employeeView=await ok(employee,{type:'apply',firm:6,role:0});
 assert.equal(employeeView.me.firm,6);assert.equal(employeeView.firms[6].sector,6);
 await desk(employee);
 // Original entry used its prior actor snapshot immediately, so a genuine
 // registered owner's controls appeared when opened by the other account.
 let writes=0,reads=0,release;
 const blocker=new Promise(resolve=>{release=resolve});
 const current=view(shopCounter,id,ownerView,async cmd=>{
  if(cmd)writes++;else reads++;
  await blocker;return (await call(employee,cmd)).data
 });
 assert.match(current.body.textContent,/正在核实/);
 for(const text of ['提价','降价','进货','追加','取回','开始营业','购买','登记经营'])assert.equal(current.get(text),undefined);
 release();await current.ready;
 assert.match(current.title.textContent,/已暂停营业/);
 assert.match(current.body.textContent,/仅登记经营者/);
 assert.doesNotMatch(current.body.textContent,/企业余额|累计成交/);
 for(const text of ['提价','降价','进货','追加','取回','开始营业','购买','登记经营'])assert.equal(current.get(text),undefined);
 assert.equal(reads,1);assert.equal(writes,0);
 let active=owner;
 const realOwner=view(shopCounter,id,employeeView,async cmd=>(await call(active,cmd)).data);
 await realOwner.ready;
 assert.match(realOwner.body.textContent,/企业余额 120 元/);
 assert.ok(realOwner.get('提价'));assert.ok(realOwner.get('开始营业'));assert.ok(realOwner.get('进货'));
 const accountBefore=(await ok(employee)).account.deposit;
 active=employee;
 await realOwner.get('追加').click();
 assert.match(realOwner.body.textContent,/仅经营者/);
 assert.equal(realOwner.get('追加'),undefined);
 assert.equal(realOwner.get('提价'),undefined);
 assert.ok(realOwner.get('刷新账目'));
 await realOwner.get('刷新账目').click();
 assert.equal(realOwner.get('提价'),undefined);
 assert.match(realOwner.title.textContent,/已暂停营业/);
 assert.equal((await ok(employee)).account.deposit,accountBefore);
 assert.deepEqual((await ok(owner)).enterprises[id],ownerView.enterprises[id]);
 // The actual existing building before a verified site entry shows no control
 // when its legal site is absent from the authoritative current snapshot.
 const noSite=view(shopCounter,id,ownerView,async()=>({...await ok(employee),development:{}}));
 await noSite.ready;assert.match(noSite.body.textContent,/尚未核实/);
 assert.equal(noSite.get('登记经营'),undefined);assert.equal(noSite.get('提价'),undefined);
});
