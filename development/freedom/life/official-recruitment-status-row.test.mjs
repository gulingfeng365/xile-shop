import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create} from '../../society/model.mjs';
import {industries,jobAt} from '../../../site/city2d-jobs.js';

const source=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const begin='   if(tab===1){\n    s.jobs.forEach';
const end='\n   }else{\n    el(r,\'p\',\'公司资金';
assert.equal(source.split(begin).length,2);
const rowSource=source.slice(source.indexOf(begin),source.indexOf(end,source.indexOf(begin)))+'\n    }';
const render=new Function('tab','s','f','firm','me','work','jobAt','requirements','card','el','action','button',
 'resident','residentLocation','fixedWorkers','profileLine','residentProfile','residentAgeTime','data','sync','show',rowSource);
test('the original recruitment tab reports a blocked workplace without changing authorization or current shifts',()=>{
 const firm=9,venue=create(0).firms[firm],s=industries[venue.sector];
 assert.match(venue.name,/营造社/);assert.equal(venue.sector,9);
 assert.deepEqual(s.jobs.map(j=>j.title),['建筑工','设计师','测绘员','房产经纪','项目经理']);
 const visit=source.slice(source.indexOf('   if(f.sites?.length)f.sites.forEach'),source.indexOf(begin));
 assert.match(visit,/travel\(\{\.\.\.frontage\(city,index\),name:f.name\}\)/);
 assert.match(visit,/\(\)=>visit\(city,sector\)/);
 const rows=(flags,{onStaff=false,exam=false}={})=>{
  const cards=[],me={xp:{},...(onStaff?{firm,role:0}:{})};
  const buttons=(row,label,callback,disabled)=>{row.buttons.push({label,disabled:!!disabled})};
  render(1,s,{...venue,staff:[],open:true,hiring:true,sealed:false,...flags},firm,me,null,jobAt,
   ()=>({pass:exam?2:0,questions:4}),
   (title,note)=>{const c={title,note,buttons:[]};cards.push(c);return c},()=>{},
   (row,label,type,payload,disabled)=>buttons(row,label,null,disabled),buttons,
   ()=>({name:'候补职员'}),()=> 'lobby',0,()=>'',()=>({}),()=>0,{tick:1,paused:false},
   ()=>assert.fail('reading cannot send an application'),()=>assert.fail('reading cannot change tabs'));
  return cards;
 };
 for(const [flags,note] of [
  [{open:false},/停业.*不能应聘/],
  [{sealed:true},/查封中.*不能应聘/],
  [{hiring:false},/已停止招聘/],
  [{hiring:undefined},/招聘状态待核实/]
 ]){
  const absent=rows(flags);
  assert.equal(absent.length,5);
  assert.ok(absent.every(q=>note.test(q.note)&&!/可直接应聘/.test(q.note)));
  assert.equal(absent[0].buttons.find(b=>b.label==='应聘').disabled,true);
  const assessed=rows(flags,{exam:true});
  assert.equal(assessed[0].buttons.find(b=>b.label==='岗位考核').disabled,true);
 }
 const open=rows({});
 assert.match(open[0].note,/可直接应聘/);
 assert.equal(open[0].buttons.find(b=>b.label==='应聘').disabled,false);
 assert.match(open[4].note,/任命需 3 班履历/);
 const exam=rows({},{exam:true})[0];
 assert.match(exam.note,/须答对 2 \/ 4 题/);
 assert.equal(exam.buttons.find(b=>b.label==='岗位考核').disabled,false);
 const incumbent=rows({sealed:true},{onStaff:true})[0];
 assert.match(incumbent.note,/当前岗位 · 可查看我的班次/);
 assert.equal(incumbent.buttons.find(b=>b.label==='我的班次').disabled,false);
});
