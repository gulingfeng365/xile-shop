import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {act,create,view,RuleError} from '../../society/model.mjs';
import {branches,calls} from '../../../site/city2d-service.js';

const source=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const begin=source.indexOf('    q.progress.forEach((n,b)=>{'),end=source.indexOf('    if(!q.result&&q.assigned',begin);
assert.ok(begin>=0&&end>begin,'original 城市生活→勤务 dispatch controls');
const draw=new Function('ctx','with(ctx){'+source.slice(begin,end)+'}');
const actor='isolated-former-civic-lead',city=0;
function entry({drop=false,failread=false,suspend=false}={}){
 const s=create(Date.UTC(1995,0,2));
 act(s,actor,{type:'enlist',city,branch:0,role:0});
 // A known locally eligible employee starts with three actual checked
 // service credits in this fixture. Appointment still uses the old rule.
 s.people[actor].record[0]=3;
 act(s,actor,{type:'appoint'});
 if(suspend)s.people[actor].suspended={kind:'isolated'};
 const trace=[],body={list:[],contains(v){return this.list.includes(v)}};
 const ctx={body,notice:{},dialog:{open:true},city,tab:8,world63OwnerPlay:true,branches,
  box:{},el:()=>({}),action(){},
  button(row,label,click,disabled){const b={row,label,click,disabled};body.list.push(b);return b},
  setView(){
   const data=view(s,actor,[city]);const q=data.services[city].call;
   Object.assign(ctx,{data,me:data.me,u:data.me.unit,q,d:calls[q.kind],args:{call:q.id,city}});
   body.list=[];draw(ctx);return data
  },
  async sync(cmd){
   trace.push(cmd?.type??'GET');
   if(cmd){
    try {act(s,actor,cmd);return ctx.setView()}
    catch(e){assert.ok(e instanceof RuleError);return {error:e.message}}
   }
   return failread?{error:'连接失败'}:ctx.setView()
  }
 };
 ctx.setView();
 const opened=body.list[0];
 if(drop){
  act(s,actor,{type:'resign'});
  act(s,actor,{type:'enlist',city,branch:0,role:0});
 }
 return {ctx,s,opened,trace}
}
test('the original dispatch route denies changed role and only rereads before re-enabling current actions',async()=>{
 const {ctx,s,opened,trace}=entry({drop:true});
 assert.ok(opened);
 const cash=s.firms[city*12+8].cash,treasury=s.treasury;
 await opened.click();await opened.click();
 assert.deepEqual(trace,['dispatch','GET']);
 assert.equal(s.districts[city].call.priority,undefined);
 assert.equal(s.firms[city*12+8].cash,cash);assert.equal(s.treasury,treasury);
 assert.equal(ctx.body.list.length,0);
 assert.match(ctx.notice.textContent,/已刷新本市勤务/);
});
test('failed read leaves old dispatch disabled and a verified lead is still able to submit normally',async()=>{
 const bad=entry({drop:true,failread:true});await bad.opened.click();await bad.opened.click();
 assert.deepEqual(bad.trace,['dispatch','GET']);assert.equal(bad.opened.disabled,true);
 assert.match(bad.ctx.notice.textContent,/暂不能核实调派/);
 const held=entry({suspend:true});assert.equal(held.opened,undefined,'known suspended supervisor has no old write affordance');
 const good=entry(),cash=good.s.firms[city*12+8].cash,treasury=good.s.treasury;
 await good.opened.click();assert.deepEqual(good.trace,['dispatch']);
 assert.equal(good.s.firms[city*12+8].cash-cash,18);
 assert.equal(treasury-good.s.treasury,18);
});
