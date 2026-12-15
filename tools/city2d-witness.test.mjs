import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observers,incidentSignal} from '../site/city2d-witness.js';
const locals=()=>['护士','教师','孩子','旅客','路人','采购员','远方'].map((job,i)=>({
 id:'local'+i,job,x:i===6?900:48+i*25,y:110,child:i===2
}));
test('call for help once, look after children and remember a resolved dispute',()=>{
 const group=observers(),e={key:'q',kind:'seize',x:90,y:115,target:'local5'};
 group.update(locals(),[e],0);
 const people=locals(),voices=group.update(people,[e],1100);
 assert.equal(voices.length,5);assert.equal(people[0].gesture,'aid');assert.equal(people[1].gesture,'direct');
 assert.equal(voices.filter(p=>p.gesture==='call').length,1);
 assert.equal(people[2].gesture,'back');assert.ok(people[2].x>98);
 assert.equal(people[5].speech,undefined);assert.equal(people[6].speech,undefined);
 const settled=locals();group.update(settled,[{...e,settled:true}],2000);
 assert.match(settled[2].greeting,/还回去/);
 const late=locals();group.update(late,[],42000);assert.deepEqual(late,locals())
});
test('no reaction behind a wall, in a different room or for a cancelled intent',()=>{
 const group=observers(),q={key:'a',kind:'scuffle',room:'street',x:92,y:111};
 for(const t of [0,1700]){
  assert.deepEqual(group.update(locals(),[q],t,()=>false),[]);
  assert.deepEqual(group.update(locals(),[q],t,()=>true,'room:2'),[]);
  assert.deepEqual(group.update(locals(),[],t),[])
 }
});
test('platform limits, escalated warnings and friendly competitions use separate gestures',()=>{
 const group=observers(),sample=()=>locals().slice(3,6).map((p,i)=>({...p,attendant:i===2,platform:[120,175]}));
 const train=stage=>incidentSignal({x:120,y:148,dir:1,tram:true,e:{stage,number:73},escort:-1});
 for(const [k,stage] of ['warning','driving'].entries()){
  const t=k*1900;
  group.update(sample(),[train(stage)],t);
  const voices=group.update(sample(),[train(stage)],t+1300);
  assert.equal(voices.filter(p=>p.gesture==='call').length,k);
  assert.ok(voices.some(p=>p.attendant&&p.gesture==='direct'));
  assert.ok(voices.every(p=>p.y===110&&p.x>=120&&p.x<=175))
 }
 const event={kind:'race',key:'race-1',x:90,y:115};
 group.update(locals(),[event],5000);
 assert.equal(group.update(locals(),[event],5600).filter(p=>p.gesture==='cheer').length,6)
});
