import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../../society/worker.mjs';
import {sandbox,guest} from '../../society/preview.mjs';
import {address,shiftMs} from '../../../site/city2d-jobs.js';
import {eventAt} from '../../../site/city2d-life.js';
import {localDay} from '../../../site/city2d-leisure.js';

const text=readFileSync(new URL('../../../site/city2d-everyday.js',import.meta.url),'utf8');
const match=text.match(/ function lifeMenu\(section,[\s\S]+?(?=\n function leisure\()/);
assert.ok(match,'actual career menu source anchor');
const mount=new Function('localDay','eventAt','menu','body','choices','modal','button','post','state','location',match[0]+'\nreturn lifeMenu;');
function display(data,location,post=()=>undefined){
 const body={},modal={open:true};
 const choices={children:[],append(b){this.children.push(b)},contains(b){return this.children.includes(b)}};
 const menu=(title,info)=>{body.textContent=info;choices.children=[]};
 const button=(label,click)=>({label,click});
 const lifeMenu=mount(localDay,eventAt,menu,body,choices,modal,button,post,()=>data,()=>location);
 lifeMenu('work',()=>{});
 return {body,choices};
}

test('a worker keeps their actual career event in history after a real firm closure, not as a live assignment',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 let now=0,n=0;
 const origin='http://127.0.0.1',path='/api/world/society';
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const actor=await guest(env.db),firm=6;
 const spot={room:address(0,6).id+':1',x:420,y:250};
 async function call(body,suffix=''){
  const r=await worker.fetch(new Request(origin+path+suffix,{
   ...(body?{method:'POST',body:JSON.stringify({...body,request:'career-closure-'+ ++n})}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+actor.token}
  }),env);
  return {status:r.status,data:await r.json()}
 }
 const ok=async(...args)=>{const q=await call(...args);assert.equal(q.status,200,JSON.stringify(q.data));return q.data};
 await ok({type:'apply',firm,role:0});await ok(spot,'/presence');
 const start=await ok({type:'start'});
 assert.equal(start.me.firm,firm);assert.equal(start.firms[firm].open,true);
 const live=display(start,spot);
 assert.equal(live.choices.children.length,4);
 const receipt=await ok({type:'daylife',op:'workEvent',index:1,day:localDay(now)});
 assert.equal(receipt.me.work.event,'reported');assert.equal(receipt.me.daily.career.reported,1);
 assert.equal(display(receipt,spot).choices.children.length,1);
 // Detached balance/debt fixture only. The real periodic close() is
 // responsible for deciding that this firm has ceased business.
 env.db.prepare("UPDATE society_entities SET body=json_set(body,'$.debt',99999,'$.cash',0,'$.stock',0) WHERE kind='firms' AND entity_id=?")
  .run(String(firm));
 now=6*shiftMs;
 await ok(spot,'/presence');
 const closed=await ok();
 assert.equal(closed.firms[firm].open,false);
 assert.equal(closed.me.work.event,'reported','the genuine processed event remains in the shift record');
 assert.deepEqual(closed.me.daily.career,receipt.me.daily.career);
 const archived=display(closed,spot);
 assert.match(archived.body.textContent,/单位已停业.*不能继续.*历史记录/s);
 assert.doesNotMatch(archived.body.textContent,/已处理当班事件/);
 assert.deepEqual(archived.choices.children.map(x=>x.label),['返回场景行动']);
 const discarded=await call({type:'daylife',op:'workEvent',index:0,day:localDay(now)});
 assert.equal(discarded.status,409);assert.match(discarded.data.error,/请先到在职单位接班/);
 // A menu opened before closure also removes stale event controls on the
 // first server rejection, without fabricating a request or payment retry.
 const stale=display(start,spot,async()=>discarded.data);
 await stale.choices.children[0].click();
 assert.deepEqual(stale.choices.children.map(x=>x.label),['返回场景行动']);
 const cash=await ok();assert.equal(cash.account.deposit,start.account.deposit);
 assert.equal(env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta<>0").get(actor.id).n,0);
});
