import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {world63VisualReturnScope} from '../../society/world63-visual-return.mjs';
import {national,streetTop,streetInset} from '../../../site/city2d-grid.js';
import {districtSites} from '../../../site/city2d-development.js';
import {licences,shopCounter} from '../../../site/city2d-enterprise.js';

function counter(id,compete){
 const actions={children:[],replaceChildren(){this.children=[]},contains(b){return this.children.includes(b)},
  append(b){this.children.push(b)}};
 const title={},body={},modal={open:true};
 const button=(label,click)=>({label,click});
 const ready=shopCounter({id,kind:1,society:{compete},button,title,body,actions,modal});
 return {ready,body,modal,get:text=>actions.children.find(b=>b.label.startsWith(text))};
}

(national?test:test.skip)('sold-out recovery requires the same identity, generation and registered licence; it never resubmits',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const origin='http://127.0.0.1',{id,i,j}=districtSites[0],price=licences[1].price;
 let now=0,sequence=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const [owner,viewer,...buyers]=await Promise.all(Array.from({length:8},()=>guest(env.db)));
 async function call(who,body,route=''){
  const response=await worker.fetch(new Request(origin+'/api/world/society'+route,{
   ...(body?{method:'POST',body:JSON.stringify({...body,request:'scoped-stock-'+ ++sequence})}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
  }),env);
  return {status:response.status,data:await response.json()}
 }
 async function ok(...args){
  const v=await call(...args);assert.equal(v.status,200,JSON.stringify(v.data));return v.data
 }
 const place=(who,room,x,y)=>ok(who,{room,x,y},'/presence');
 const desk=who=>place(who,id+':1',420,250);
 const tx=(who,op,extra={})=>ok(who,{type:'enterprise',id,op,...extra});
 await place(owner,'street',i*840+180,streetTop(j)+streetInset(j)+520);
 await ok(owner,{type:'develop',id,kind:1});
 now+=1800000;await desk(owner);await tx(owner,'register');
 const pending=await tx(owner,'order');now=pending.enterprises[id].delivery.due;
 assert.equal((await ok(owner)).enterprises[id].stock,6);
 await desk(owner);await tx(owner,'open');
 for(const p of buyers.slice(0,-1)){await desk(p);await tx(p,'buy',{price});}
 await desk(viewer);
 // Only the detached harness supplies a fixed epoch. Actual authenticated
 // Worker actors and the formal scope formatter supply the UID/generation.
 const epoch={request_id:'local-fixture-opening-v1',world_ms:0};
 const start=await ok(viewer),logs={};
 assert.equal(start.enterprises[id].stock,1);
 const modes=['same','other-account','other-generation','other-licence','missing'];
 const menus=new Map(modes.map(mode=>{
  let rejected=false;
  logs[mode]=[];
  return [mode,counter(id,async command=>{
   const who=rejected&&mode==='other-account'?owner:viewer;
   const v=await call(who,command);
   logs[mode].push({actor:who===owner?'owner':'viewer',op:command?.op??'read',status:v.status});
   if(command){rejected=v.status===409;return v.data}
   if(!v.data.me)return v.data;
   // The negative generations/alternate licence are projection-only; they
   // never change a Worker actor, payment, property or registration.
   const shape=rejected&&mode==='other-generation'?{...v.data.me,generation:(v.data.me.generation??1)+1}:v.data.me;
   const scope=rejected&&mode==='missing'?null:await world63VisualReturnScope(undefined,who.id,shape,epoch);
   let d=v.data;
   if(rejected&&mode==='other-licence')d={...d,enterprises:{...d.enterprises,[id]:{...d.enterprises[id],number:'unrelated-isolated-licence'}}};
   return {...d,visualReturnScope:scope}
  })]
 }));
 await Promise.all([...menus.values()].map(m=>m.ready));
 for(const m of menus.values()){
  assert.match(m.body.textContent,/库存 1 份/);assert.ok(m.get('购买简餐'));assert.equal(m.get('提价'),undefined);
 }
 const last=buyers.at(-1);await desk(last);await tx(last,'buy',{price});
 for(const mode of modes){
  const menu=menus.get(mode);await menu.get('购买简餐').click();
  assert.equal(menu.get('购买简餐'),undefined);assert.equal(menu.get('提价'),undefined);
  assert.doesNotMatch(menu.body.textContent,/企业余额|库存 1 份/);
  if(mode==='same')assert.match(menu.body.textContent,/暂时售罄/);
  else {
   assert.match(menu.body.textContent,/库存和报价待刷新/);
   assert.doesNotMatch(menu.body.textContent,/暂时售罄|个人存款/);
  }
  assert.deepEqual(logs[mode],[
   {actor:'viewer',op:'read',status:200},{actor:'viewer',op:'buy',status:409},
   {actor:mode==='other-account'?'owner':'viewer',op:'read',status:200}]);
 }
 assert.equal((await ok(viewer)).account.deposit,start.account.deposit);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=?').get(viewer.id).n,0);
 assert.equal((await ok(owner)).enterprises[id].stock,0);
});
