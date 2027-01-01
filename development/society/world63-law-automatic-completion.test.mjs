import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {personalLegalHistory} from './personal-legal-history.mjs';
const m=JSON.parse(readFileSync(new URL('./world63-law-automatic-completion-current.json',import.meta.url)));
function apply(x,pairs){
 for(const [a,b] of pairs){assert.equal(x.split(a).length,2);x=x.replace(a,b);}
 return x;
}
const packed=(s)=>new Function(m.timeGuard+s+';return mc')();
const old=packed(m.projector);
const candidateText=apply(m.projector,m.patches);
const candidate=packed(candidateText);
const clientLabel=new Function('readPublicClock','readWorldCalendar',m.clientPublicFixture.replaceAll('export ','')+';return formatLegalJournalRow')(()=>null,()=>null);
const person=records=>({armory:{records},other:'fake-private-identity'});
const row=(classification,label,at)=>({classification,label,at,privateLocation:'must-not-leave',witness:'must-not-leave',id:'secret'});
test('actual original automatic normal completion created by owner is shown as completed, not generic record',()=>{
 const p=person([
  row('行政处置','行政拘留期满，自动离所',100),row('刑事判决','刑期届满，自动离所',101),
  row('行政处置','行政拘留期满',98),row('刑事判决','刑期届满，办理出所',99)
 ]);
 assert.deepEqual(old(p).map(x=>x.outcome),['recorded','recorded','completed','completed']);
 const expected=[{worldMs:101,category:'judgment',outcome:'completed'},{worldMs:100,category:'administrative',outcome:'completed'},
  {worldMs:99,category:'judgment',outcome:'completed'},{worldMs:98,category:'administrative',outcome:'completed'}];
 assert.deepEqual(candidate(p),expected);assert.deepEqual(personalLegalHistory(p),expected);
 assert.deepEqual(expected.map(r=>clientLabel(r,null,null)),['刑期届满','行政拘留期满','刑期届满','行政拘留期满']);
 assert.equal(apply(candidateText,m.patches.slice().reverse().map(([a,b])=>[b,a])),m.projector);
});
test('all unrelated legal labels, old manual results, invalid timestamps and other classifications are unchanged',()=>{
 const examples=[
 ['行政处置','行政拘留'],['行政处置','此前行政处置'],['行政处置','行政拘留期满，自动离所待核验'],
 ['刑事判决','刑期届满，办理出所'],['刑事判决','法院宣判'],['刑事判决','法院复核后维持判决'],
 ['刑事判决','法院复核后减轻'],['刑事判决','刑期届满，自动离所待核验'],
 ['违法','某个游戏违例'],['犯罪','某个游戏事件'],['刑事程序','刑事拘留'],
 ['刑事程序','刑期届满，自动离所'],['违法','行政拘留期满，自动离所'],['未知类别','行政拘留期满，自动离所']
 ];
 for(const [i,[category,label]] of examples.entries()){
  const p=person([row(category,label,10+i),row(category,label,NaN)]);
  const prior=old(p),next=candidate(p);assert.deepEqual(next,prior);assert.deepEqual(personalLegalHistory(p),prior);
 }
});
test('only bounded already-recorded own-category results leave the private projector',()=>{
 const rows=Array.from({length:32},(_,i)=>row('违法','测试记录',100-i));
 rows[3]=row('行政处置','行政拘留期满，自动离所',1000);
 const me=person(rows),expected=candidate(me);
 assert.equal(expected.length,12);assert.deepEqual(expected[0],{worldMs:1000,category:'administrative',outcome:'completed'});
 for(const result of expected)assert.deepEqual(Object.keys(result).sort(),['category','outcome','worldMs']);
 assert.deepEqual(personalLegalHistory(me),expected);assert.deepEqual(candidate(person([])),[]);
});
