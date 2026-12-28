import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {act,create} from '../../society/model.mjs';
import {associationView} from '../../society/associations.mjs';
import {square} from '../../../site/city2d-associations.js';
import {landmarks} from '../../../site/city2d-institutions.js';
import {venueReceiver,venueSubscription} from '../src/venue.mjs';
import {member,isolated,testMap} from '../fixtures/connection.mjs';
import {countVisible,regionalView} from '../src/interest.mjs';

const identity={world:'world63',epoch:'trial'},city=0;
const box=(q,p,version,base,effects=[])=>({...q,alias:p.alias,life:p.life,version,base,at:version*100,effects});
const activity=(g,id,kind,text='在场标语')=>({...g,assembly:g.id,id,kind,text,at:160,until:5000,
 actor:'secret',members:['private'],myVote:'abstain'});
function receiver(sub,c){
 const seen=[],requests=[];
 let cleared=0;
 const input=venueReceiver({scope:sub.scope,handle:c.generation,allowed:()=>true,
  render:e=>seen.push(e),repair:(...args)=>requests.push(args),clear:()=>cleared++});
 return {input,requests,seen,get cleared(){return cleared},flush(){
  const rows=c.wire.frames.splice(0).filter(q=>q.type.startsWith('venue'));
  for(const q of rows)assert.equal(input.receive(q,1000),true);
  return rows;
 }};
}
test('200 actual municipal registrations: per-viewer square signals, phase, attendance, withdrawal and end',async t=>{
 const base=square(city),spot={x:base.x+190,y:base.y,room:'street'};
 const state=create(0),ids=Array.from({length:200},(_,i)=>'vis'+i);
 const go=(alias,op,args)=>act(state,alias,{type:'association',op,...args},null,spot);
 go(ids[0],'start',{city,kind:1,slogan:'保护城市公共绿地'});
 const id=state.assemblies[0].id;
 for(const a of ids.slice(1))go(a,'attend',{event:id});
 const g={...identity,id,city,kind:'square',room:'street',audience:'public'};
 const h=isolated(member('host',spot),regionalView({bounds:testMap,visible:()=>true,priority:()=>false}));
 let v=1;
 const guests=ids.map(alias=>{
  const c=h.join(member(alias,spot));
  const sub=venueSubscription(h.region,c,g,{permitted:()=>true,read:viewer=>{
   const event=associationView(state,viewer.alias).events.find(e=>e.id===id);
   const e=activity(g,'sign','placard',event.slogan);
   return {...box(g,viewer,v,v-1,[e,e,{...e,id:'internal',audience:'committee'}]),event};
  }});
  return {c,sub,rx:receiver(sub,c)};
 });
 h.region.broadcast();
 for(const guest of guests)assert.equal(countVisible(guest.c.views),199);
 async function update(n,phase){
  state.now=v*100;
  for(const {c,sub,rx} of guests){
   assert.equal(await sub.refresh(),true);
   const [msg]=rx.flush();
   assert.doesNotMatch(JSON.stringify(msg),/vis\d|volunteers|participants|secret|myVote|private|owner|committee/);
   const p=rx.input.current;
   assert.equal(p.registered,n);
   assert.equal(p.phase,phase);
   assert.equal(p.joined,phase==='active'&&(n===200||c.actor.alias!==ids[199]));
   assert.equal(p.slogan,phase==='active'?'保护城市公共绿地':null);
   assert.equal(rx.seen.length,v===1?0:1);
   assert.equal(await sub.refresh(),false);
  }
 }
 await update(200,'active');
 go(ids[199],'withdraw',{event:id});v++;
 await update(199,'active');
 go(ids[0],'end',{event:id});v++;
 await update(199,'ended');
 for(const {c,sub,rx} of guests){
  assert.equal(await sub.refresh(),false);
  sub.close();rx.flush();assert.equal(rx.input.current,null);assert.equal(rx.cleared,1);
  h.region.close(c);
 }
 assert.equal(h.region.members.size,0);
 t.diagnostic(JSON.stringify({clients:guests.length,states:600,postedOnce:guests.filter(g=>g.rx.seen.length===1).length}));
});
test('restricted chamber feed: invalidate an in-flight read on revocation, never relay archived ballots',async()=>{
 const building=landmarks.find(x=>x.code==='assembly');
 assert.equal(building.desk,'议会公众席');
 const legacy=readFileSync(new URL('../../../site/_worker.js',import.meta.url),'utf8');
 assert.match(legacy,/stage:'archived',recordedStage:row.stage/);
 assert.match(legacy,/onRequestExtra_assembly_post=.*410/);
 const g={...identity,id:5,room:building.id+':2',kind:'session',audience:'committee'};
 const h=isolated(member('a',{room:g.room})),c=h.join(member('a',{room:g.room}));
 const other=isolated().join(member('b'));
 assert.throws(()=>venueSubscription(h.region,other,g,{permitted:()=>true,read(){}}),/grant/);
 let permit=true,answer;
 const opts={permitted:()=>permit,read:()=>answer};
 const sub=venueSubscription(h.region,c,g,opts),r=receiver(sub,c);
 const e=activity(g,'one','speech','发言样本');
 answer={...box(g,c.actor,1,0,[e]),phase:'active',myVote:'private'};
 assert.equal(await sub.refresh(),true);
 const [snapshot]=r.flush();
 assert.equal(r.seen.length,0);assert.doesNotMatch(JSON.stringify(snapshot),/myVote|private|发言样本/);
 answer={...box(g,c.actor,2,1,[e,{...e,id:'no',room:building.id+':1'}]),phase:'active'};
 assert.equal(await sub.refresh(),true);
 const [accepted]=r.flush();
 assert.deepEqual(r.seen.map(x=>x.text),['发言样本']);
 assert.doesNotMatch(JSON.stringify(accepted),/myVote|private|secret|assembly:1/);
 const wait=sub.refresh();
 permit=false;
 assert.equal(await wait,false);r.flush();
 assert.equal(r.cleared,1);assert.equal(r.input.current,null);
 permit=true;r.input.receive(snapshot,1000);assert.equal(r.input.current,null);
 for(const patch of [{readOnly:true},{alias:'other'},{audience:'public'},{room:building.id+':1'},{epoch:'previous'},{life:2}]){
  answer={...box(g,c.actor,4,3),phase:'active',...patch};
  const other=venueSubscription(h.region,c,g,opts);
  assert.equal(await other.refresh(),false);
  assert.equal(c.wire.frames.length,0);
 }
});
