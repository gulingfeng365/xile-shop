import test from 'node:test';
import assert from 'node:assert/strict';
import {compatibleFleet,stageAssignments} from './support-revision.mjs';

function group(fleet='v-taxibus'){
  return {key:'fleet',city:1,district:'district',fleet,vehicles:['a','b'],
    stations:[{siteId:'p',axisPoint:[6,12],door:[0,3]}],
    calls:[{service:'s',from:0,to:1,length:34,rows:[[0,0,2,0,0],[100,34,2,0,34]]}]};
}
test('narrower bodies may reuse a synchronized curb, widening requires independent site checks',()=>{
  const a=group('v-port'),b=group();
  b.stations[0].door[0]=11;b.calls[0].rows[1][0]=110;
  assert.equal(compatibleFleet(a,b),'contained');
  assert.equal(compatibleFleet(b,a),'remeasure');
  assert.equal(compatibleFleet(a,a),'contained');
  for(const mutate of [q=>q.calls[0].rows[0][2]++,q=>q.stations[0].axisPoint[0]++,
    q=>q.vehicles.push('c'),q=>q.stations[0].siteId='other',q=>q.city=22]){
    const q=structuredClone(a);mutate(q);assert.throws(()=>compatibleFleet(a,q));
  }
});
function lot(){
  return {district:'d',i:70,j:32,capacity:3,
    bays:Array.from({length:4},(_,i)=>[84*i,0,84,168]),
    assignments:[{group:'a',vehicle:'0'},{group:'b',vehicle:'1'},{group:'b',vehicle:'2'}]};
}
function rows(){
  return [{district:'d',key:'b',fleet:'v-port',paths:[{i:70,j:32,ids:['new','2'],priorIds:['1','2'],bayStart:1}]}];
}
test('reconcile retired candidates without manufacturing vehicles, rights or paid maintenance',()=>{
  const sites=[lot()],q=rows();
  const {active,reassignments}=stageAssignments(sites,q);
  assert.deepEqual(sites,[lot()]);
  assert.equal(active.length,1);
  assert.equal(reassignments.length,2);assert.equal(q[0].paths[0].bayStart,0);
  assert.deepEqual(active[0].assignments,[{group:'b',vehicle:'new'},{group:'b',vehicle:'2'}]);
  assert.equal(active[0].capacity,3);
  assert.deepEqual(stageAssignments(sites,[]),{active:[],reassignments:[]});
});
test('wrong lot, wrong vehicle, no spare bay or a short bay fails before reuse',()=>{
  for(const mutate of [(s,p)=>p.ids[1]='new',(s,p)=>p.i++,(s,p)=>p.priorIds[0]='0',
    s=>s.capacity=4,s=>s.bays[1][3]=80,s=>s.district='other',s=>s.capacity=1]){
    const s=lot(),q=rows();mutate(s,q[0].paths[0]);assert.throws(()=>stageAssignments([s],q));
  }
});
