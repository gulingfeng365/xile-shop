import {lakeControl,mountLakeControl} from '../site/city2d-lake-control.js';
import test from 'node:test';
import assert from 'node:assert/strict';
const water={ok:true,zone:'deep',running:true,assisting:false,x:22,y:45,sequence:3,condition:{health:{value:3}}};
const accepted={ok:true,running:true,sequence:3},stale=()=>Response.json({ok:false,code:'stale-control'},{status:409});
function setup(...answers){
 const h={log:[],user:'a',scope:()=>h.user,request:async(_,options)=>{
  h.log.push(options.body?JSON.parse(options.body):'GET');
  const data=answers.shift();return typeof data==='function'?data():Response.json(data)
 },render:(s,p)=>{h.data=s;h.phase=p}};
 h.client=lakeControl(h);return h
}
test('help requires water and a committed status; request is not a landing',async()=>{
 const h=setup(water,accepted,{...water,assisting:true},{...water,zone:'dry',sequence:5,running:false});
 assert.equal(await h.client.help(),false);await h.client.read();assert.ok(await h.client.help());
 assert.equal(h.data.zone,'deep');assert.equal(h.data.health,3);
 assert.equal(await h.client.steer('north'),false);await h.client.read();assert.equal(await h.client.help(),false);
 assert.deepEqual(h.log,['GET',{op:'help',sequence:3},'GET','GET'])
});
test('only stale sequence can retry and only once after a verified read',async()=>{
 const current={...water,sequence:6};
 const h=setup(water,stale,current,accepted,{...current,assisting:true});await h.client.read();assert.ok(await h.client.help());
 assert.deepEqual(h.log,['GET',{op:'help',sequence:3},'GET',{op:'help',sequence:6},'GET'])
});
test('no repeated help if already ashore',async()=>{
 const dry={...water,zone:'dry',sequence:4};
 const h=setup(water,stale,dry,dry);await h.client.read();assert.ok(!await h.client.help());assert.equal(h.log.length,4)
});
test('lost reply clears display and never replays',async()=>{
 const h=setup(water,()=>{throw Error('offline')});await h.client.read();await h.client.help();
 assert.equal(h.phase,'offline');assert.equal(h.data,null);assert.equal(h.log.length,2)
});
test('identity change aborts stream',async()=>{
 const h=setup(water,()=>{h.user='b';return Response.json(accepted)});
 await h.client.read();await h.client.steer('south');assert.equal(h.phase,'closed');assert.equal(h.data,null)
});
test('disconnect sends no health, location or time',async()=>{
 const h=setup(water,accepted,{...water,running:false});await h.client.read();
 assert.ok(await h.client.disconnect());assert.equal(h.data.running,false);
 assert.deepEqual(h.log[1],{op:'disconnect',sequence:3})
});
test('bad sequence and unsupported directions are rejected',async()=>{
 const h=setup(water,{...water,sequence:1});await h.client.read();
 assert.equal(await h.client.steer('teleport'),false);assert.equal(await h.client.read(),false);assert.equal(h.data,null)
});
test('controls hide after session ends',async()=>{
 const root={ownerDocument:{createElement:()=>({children:[],append(b){this.children.push(b)},setAttribute(){},remove(){this.removed=true}})},replaceChildren(panel){this.panel=panel}};
 const h=setup({...water,running:false},accepted,{...water,assisting:true});
 const c=mountLakeControl(root,{...h,onSnapshot:s=>h.data=s});await c.ready;
 const help=root.panel.children.find(b=>b.textContent==='请求救援');
 assert.ok(!help.disabled);await help.onclick();assert.ok(help.disabled);
 c.close();assert.equal(root.panel.removed,true);assert.equal(h.data,null)
});
