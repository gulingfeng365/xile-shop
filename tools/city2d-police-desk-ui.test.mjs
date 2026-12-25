import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import vm from 'node:vm';
const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
test('third-floor police desk exposes separate case and actual same-station job actions, not teleport',()=>{
 const start=code.indexOf('  if(floor===3&&lot.sector===1&&Number.isInteger(lot.city)){');
 const end=code.indexOf('  if(floor===3){society.open(lot.city,lot.sector,lot.firm,lot.sector<3?4:2);return}',start);
 assert.ok(start>=0&&end>start);
 const branch=code.slice(start,end);
 for(const city of [0,2,62]){
  const calls=[],buttons=[],nodes={title:{},body:{},visit:{},rides:{replaceChildren(...rows){buttons.push(...rows)}}};
  let modalOpened=0,modalClosed=0;
  const context={floor:3,lot:{sector:1,city,name:'警察局',firm:city*12+1},$:id=>nodes[id],button:(label,callback)=>({label,callback}),modal:{showModal(){modalOpened++},close(){modalClosed++}},society:{open(...args){calls.push(args)}}};
  vm.runInNewContext('(function(){'+branch+'})()',context);
  assert.equal(modalOpened,1);assert.equal(calls.length,0);
  assert.match(nodes.body.textContent,/一楼/);assert.deepEqual(buttons.map(x=>x.label),['查询案件','警局岗位与招聘']);
  buttons[0].callback();buttons[1].callback();assert.deepEqual(calls,[[city,1,city*12+1,4],[city,1,city*12+1,1]]);assert.equal(modalClosed,2);
 }
});
