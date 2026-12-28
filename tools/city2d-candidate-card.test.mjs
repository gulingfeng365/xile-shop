import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {publicCandidate} from '../site/city2d-routine.js';
import {resident} from '../site/city2d-jobs.js';
const source=readFileSync(process.env.CREW_TEST_CLIENT??new URL('../site/city2d-society.js',import.meta.url),'utf8');
const start=source.indexOf('     const npc=publicCandidate(f.crew?.[i],firm,i);');
const end=source.indexOf("     button(row,mine?'我的班次'",start);
assert.ok(start>0&&end>start);
assert.ok(source.includes('syncMap(sceneCompaniesFromCrew(data.firms),data.projects'));
const actual=Function('f','firm','i','me','row','publicCandidate','el','action','button','data',source.slice(start,end));
const row={};
function render(npc,me={}){
 const copies=[],commands=[],buttons=[];
 actual({crew:[npc]},6,0,me,row,publicCandidate,(el,kind,text)=>{assert.equal(el,row);copies.push(text)},
  (el,text,type,args)=>commands.push({type,args}),(el,text)=>buttons.push(text),{tick:1});
 return {copies,commands,buttons};
}
const candidate={index:30,name:resident(6,0).name,activity:'在岗'};
test('the actual application card renders only a standard activity, preserves contact controls, and drops old private details',()=>{
 const before={...candidate,memory:'私人记忆',study:'旧学籍',energy:31,household:'未公开',receipt:{place:'家庭地址'}};
 assert.deepEqual(render(before),{copies:['候补 '+candidate.name+'　在岗'],commands:[{type:'introduce',args:{resident:30}}],buttons:[]});
 assert.deepEqual(render(before,{friends:{30:{trust:2}},bag:{6:1}}),
  {copies:['候补 '+candidate.name+'　在岗'],commands:[{type:'shareMeal',args:{resident:30}}],buttons:['联系'+candidate.name]});
 assert.equal(render({...before,activity:'未授权自定义内容'}).copies[0],'候补 '+candidate.name+'　待命');
});
test('missing or substituted candidates have no third-party contact action',()=>{
 for(const npc of [undefined,null,{...candidate,id:'civic-31'},{...candidate,index:31},{...candidate,name:'另一个人'}])
  assert.deepEqual(render(npc,{bag:{6:1}}),{copies:['候补信息待确认'],commands:[],buttons:[]});
});
