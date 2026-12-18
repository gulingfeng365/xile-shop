import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {act,create,view} from '../../society/model.mjs';
import {address,jobAt,shiftMs,standby} from '../../../site/city2d-jobs.js';
const source=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const begin=source.indexOf("     if(!work.done&&!employer.supplied){");
const end=source.indexOf('     if(work.done&&!work.delivered){',begin);
assert.ok(begin>=0&&end>begin,'actual 我的班次 renderer');
const render=new Function('ctx','with(ctx){'+source.slice(begin,end)+'}');
const actor='isolated-reserve-reader',firm=6,role=0;
function workModel(){
 const s=create(Date.UTC(1995,0,2)),job=jobAt(s.firms[firm],role);
 const spot={room:address(0,firm).id+':1',x:400,y:250};
 const cmd=(type,extra={})=>act(s,actor,{type,...extra},undefined,spot);
 cmd('apply',{firm,role});cmd('start');
 function advance(to){
  let left=to-s.people[actor].work.elapsed;
  while(left>0){
   const part=Math.min(left,450000);s.now+=part;left-=part;cmd('pulse')
  }
 }
 return {s,cmd,advance,job};
}
function ui(s,{trial=false,unverified=false}={}){
 const snapshot=view(s,actor,[0]),employer=snapshot.firms[firm],work={...snapshot.me.work};
 if(unverified)delete work.escrow;
 const lines=[],buttons=[];
 const ctx={world63OwnerPlay:!trial,world63ReadOnly:false,box:{},work,employer,shiftMs,standby,j:jobAt(employer,role),
  el(_node,_type,line){lines.push(line)},action(_node,label,op,args,disabled){buttons.push({label,op,args,disabled:!!disabled})}};
 render(ctx);
 return {lines,find:op=>buttons.find(x=>x.op===op)};
}
test('current employer reserves salary before eligibility; the same original shift rejects premature payment and returns unused reserve',()=>{
 const {s,cmd,advance,job}=workModel();
 assert.match(ui(s).lines.join(' '),/任务尚未完成，工资未结算/);
 assert.equal(s.people[actor].work.escrow,undefined);
 cmd('duty');
 assert.equal(s.people[actor].work.escrow,job.pay);
 const reserved=ui(s);
 assert.match(reserved.lines.join(' '),/单位已预留 12 联邦币，尚未入账。未到领薪时间/);
 assert.match(reserved.find('cancel').label,/按当前工时无可领工资/);
 assert.doesNotMatch(reserved.find('cancel').label,/0 元|0 联邦币/);
 assert.deepEqual(reserved.find('quit').args,{settle:true});
 assert.equal(reserved.find('pay').disabled,true);
 assert.throws(()=>cmd('pay'),/工时、任务或薪资资金不足/);
 assert.match(ui(s,{trial:true}).find('cancel').label,/提前结算 0 元/);
 const unknown=ui(s,{unverified:true});
 assert.match(unknown.lines.join(' '),/预留或工时未核实/);
 assert.match(unknown.find('cancel').label,/金额未核实/);
 advance(shiftMs/2);
 assert.match(ui(s).find('cancel').label,/预计 6 联邦币/);
 const cash=s.firms[firm].cash;
 assert.equal(cmd('cancel'),6);
 assert.equal(s.firms[firm].cash-cash,6);
 assert.equal(s.people[actor].work,null);
});
test('reaching full time is still not arrival; only the original pay action settles',()=>{
 const {s,cmd,advance}=workModel();cmd('duty');advance(shiftMs);
 const due=ui(s);
 assert.match(due.lines.join(' '),/尚未入账。工时已满，等待领取/);
 assert.equal(due.find('pay').disabled,false);
 assert.equal(cmd('pay'),12);assert.equal(s.people[actor].work,null);
 assert.throws(()=>cmd('pay'),/工时、任务或薪资资金不足/);
});
