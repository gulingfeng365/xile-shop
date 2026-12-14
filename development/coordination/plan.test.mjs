import test from 'node:test';
import assert from 'node:assert/strict';
import {planCoordination} from './plan.mjs';
const root={agent_name:'/root',agent_status:'running'};
const agent=(name,status='running')=>({agent_name:'/root/'+name,agent_status:status});
const item=(id,state,agent,more={})=>({id,state,agent:'/root/'+agent,dependsOn:[],owns:[],...more});
test('waiting parents occupy slots; checkpointed yield does not count as released until the next observed snapshot',()=>{
 const rows=[item('lead','waiting-children','a',{checkpoint:'complete-fulcrum',owns:['merge']}),
 item('child','running','a/b'),item('next','queued','a/c')];
 let out=planCoordination({items:rows,snapshot:[root,agent('a'),agent('a/b')],maxActive:3});
 assert.equal(out.active,3);assert.equal(out.commands.length,0); // pending unassigned child prevents premature yield
});
test('yield safe once all children are dispatched; freed slot admits unrelated work; resume retains the same agent path',()=>{
 const lead=item('lead','waiting-children','a',{checkpoint:'handoff-ready',owns:['merge']});
 const child=item('child','running','a/b');
 const next=item('next','queued','x',{owns:['unrelated']});
 let out=planCoordination({items:[lead,child,next],snapshot:[root,agent('a'),agent('a/b')],maxActive:3});
 assert.deepEqual(out.commands,[{action:'yield-checkpointed-lead',id:'lead',agent:'/root/a'}]);
 out=planCoordination({items:[{...lead,state:'yielded',dependsOn:['child']},child,next],snapshot:[root,agent('a','interrupted'),agent('a/b')],maxActive:3});
 assert.equal(out.commands[0].action,'spawn-new');assert.equal(out.commands[0].agent,'/root/x');
 out=planCoordination({items:[{...lead,state:'yielded',dependsOn:['child']},{...child,state:'done'}],snapshot:[root,agent('a','interrupted')],maxActive:3});
 assert.equal(out.commands[0].action,'resume-existing');assert.equal(out.commands[0].agent,'/root/a');
});
test('does not start incompatible work and rejects dependency cycles',()=>{
 assert.equal(planCoordination({items:[item('build','running','a',{owns:['worker']}),item('review','queued','b',{owns:['worker']})],
  snapshot:[root,agent('a')]}).commands.length,0);
 assert.throws(()=>planCoordination({items:[item('one','queued','a',{dependsOn:['two']}),item('two','queued','b',{dependsOn:['one']})],snapshot:[root]}),/cycle/);
});

test('starting a lead reserves the next global slot for their first child',()=>{
 const lead=item('lead','queued','a',{returnsChildren:2,priority:2});
 const leaf=item('leaf','queued','b');
 const x=planCoordination({items:[lead,leaf],snapshot:[root],maxActive:3});
 assert.equal(x.heldForChildren,1);assert.equal(x.commands.length,1);
 assert.equal(x.commands[0].agent,'/root/a');
});
