import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createJournalReader} from '../../site/city2d-personal-journal.js';

const sample={coverage:'recorded-only',appointmentHistory:[{name:'邻居甲',at:100,status:'kept',actor:'not displayed'}],
 employmentHistory:[{firm:6,role:1,kind:'work.paid',worldMs:101,amountMinor:24,settlement:'full'}],
 lineageHistory:[{fromGeneration:1,generation:2,worldMs:102,method:'relative'}]};

test('only on request, use the same-site cookie and omit raw identity and clock fields',async()=>{
 let calls=0;
 const reader=createJournalReader((path,opts)=>{
  calls++;
  assert.equal(path,'/api/world/world63/society?feed=personal-journal');
  assert.equal(opts.method,'GET');assert.equal(opts.credentials,'same-origin');
  assert.equal(opts.cache,'no-store');assert.equal(opts.redirect,'error');assert.equal(opts.headers['X-Xile-Map-Mode'],'national-63');
  return Response.json(sample);
 });
 assert.equal(calls,0);assert.deepEqual(reader.state(),{status:'idle'});
 await reader.load();assert.equal(calls,1);
 assert.deepEqual(reader.state(),{status:'ready',data:{
  visits:[{name:'邻居甲',status:'kept'}],
  jobs:[{firm:6,role:1,kind:'work.paid',amountMinor:24,settlement:'full'}],
  lineage:[{fromGeneration:1,generation:2,method:'relative'}]
 }});
 reader.reset();assert.deepEqual(reader.state(),{status:'idle'});
});
test('a late response cannot resurface data after close, hidden, or lost session',async()=>{
 let finish, signal, changes=0;
 const reader=createJournalReader((_,o)=>{signal=o.signal;return new Promise(resolve=>finish=resolve)});
 const pending=reader.load(()=>changes++);
 assert.equal(reader.state().status,'busy');
 await reader.load(()=>changes++);assert.equal(changes,1);
 reader.reset();assert.equal(signal.aborted,true);
 finish(Response.json(sample));await pending;
 assert.deepEqual(reader.state(),{status:'idle'});assert.equal(changes,1);
});
test('denied and malformed responses are distinct from an empty recorded history',async()=>{
 const results=[new Response(null,{status:401}),Response.json({...sample,lineageHistory:[{...sample.lineageHistory[0],generation:'2'}]}),
  Response.json({coverage:'recorded-only',appointmentHistory:[],employmentHistory:[],lineageHistory:[]})];
 const reader=createJournalReader(()=>results.shift());
 await reader.load();assert.deepEqual(reader.state(),{status:'error'});
 await reader.load();assert.deepEqual(reader.state(),{status:'error'});
 await reader.load();assert.deepEqual(reader.state(),{status:'ready',data:{visits:[],jobs:[],lineage:[]}});
});
