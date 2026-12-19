import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {national} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {licences,shopCounter} from '../../../site/city2d-enterprise.js';

(national?test:test.skip)('original official food counter does not keep a buy button after its actual location refusal',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [operator,customer]=await Promise.all([guest(env.db,147),guest(env.db,163)]);
 const now=21600000,state=create(now),{id}=districtSites[0],price=licences[1].price;
 state.people[customer.id]=newBlankPlayer();state.people[operator.id]=newBlankPlayer();
 state.development={[id]:{kind:1,phase:'open',builder:state.firms[9].name}};
 const registered={owner:operator.id,number:'YD-XL-XLC/market/'+id,kind:1,open:true,price,stock:6,cash:180,sales:0,journal:[]};
 state.enterprises={[id]:registered};
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:0,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'})}});
 const app=world63OwnerEntry({}),origin='https://isolated-original-counter.invalid';
 async function call(who,command,kind=''){
  const r=await app.fetch(new Request(origin+'/api/world/world63/society'+kind,{
   ...(command?{method:'POST',body:JSON.stringify(command)}:{}),
   headers:{origin,'content-type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token}
  }),env);
  return {status:r.status,body:await r.json()}
 }
 const presence=async x=>{
  const r=await call(customer,{room:id+':1',x,y:250,vehicle:false},'/presence');assert.equal(r.status,200,JSON.stringify(r.body));
 };
 function open(data,traces){
  const actions={children:[],append(b){this.children.push(b)},contains(b){return this.children.includes(b)},
   replaceChildren(...list){this.children=list}};
  const modal={open:true,close(){this.open=false}},title={},body={};
  shopCounter({id,kind:1,society:{tradeSnapshot:()=>data,async compete(command){
   assert.deepEqual(command,{type:'enterprise',id,op:'buy',price},'same original request and price');
   const r=await call(customer,{...command,request:'only-once-outside-counter'});
   traces.push(r);return r.body
  }},title,body,actions,modal,button:(label,click)=>({label,click,disabled:false})});
  return {title,body,actions,modal}
 }
 await presence(420);
 const prior=await call(customer),store=await call(operator);
 assert.equal(prior.status,200);assert.equal(prior.body.preview,false);
 assert.equal(prior.body.enterprises[id].price,price);
 const traces=[],presented=open(prior.body,traces);
 const buy=presented.actions.children.find(x=>x.label.startsWith('购买简餐'));
 assert.ok(buy);
 await presence(520); // Same door and floor, beyond the original 84-unit counter radius.
 await buy.click();await buy.click();
 assert.equal(traces.length,1);
 assert.equal(traces[0].status,409);
 assert.equal(traces[0].body.error,'请在已竣工楼内的一楼服务台办理');
 assert.deepEqual(presented.actions.children.map(q=>q.label),['返回场景']);
 assert.match(presented.title.textContent,/柜台位置未确认/);
 assert.match(presented.body.textContent,/未扣款.*一楼服务台.*重新打开柜台/);
 assert.doesNotMatch(presented.body.textContent,/个人存款/);
 assert.deepEqual((await call(operator)).body.enterprises[id],store.body.enterprises[id]);
 assert.equal((await call(customer)).body.account.deposit,163);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=?').get(customer.id).n,0);
 presented.actions.children[0].click();assert.equal(presented.modal.open,false);
 await presence(420);
 const fresh=open((await call(customer)).body,[]);
 assert.ok(fresh.actions.children.some(b=>b.label.startsWith('购买简餐')),'new explicitly reopened counter works');
});
