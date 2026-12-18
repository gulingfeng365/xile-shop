import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createJournalReader,formatLegalJournalRow} from '../../site/city2d-personal-journal.js';

const sample={coverage:'recorded-only',appointmentHistory:[{name:'邻居甲',at:100,status:'kept',actor:'not displayed'}],
 employmentHistory:[{firm:6,role:1,kind:'work.paid',worldMs:101,amountMinor:24,settlement:'full'}],
 lineageHistory:[{fromGeneration:1,generation:2,worldMs:102,method:'relative'}],
 legalHistory:[{worldMs:103,category:'judgment',outcome:'upheld',witness:'only allow whitelisted fields'}]};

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
  lineage:[{fromGeneration:1,generation:2,method:'relative'}],
  legal:[{worldMs:103,category:'judgment',outcome:'upheld'}]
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
  Response.json({...sample,legalHistory:[{worldMs:103,category:'violation',outcome:'upheld'}]}),
  Response.json({coverage:'recorded-only',appointmentHistory:[],employmentHistory:[],lineageHistory:[]})];
 const reader=createJournalReader(()=>results.shift());
 await reader.load();assert.deepEqual(reader.state(),{status:'error'});
 await reader.load();assert.deepEqual(reader.state(),{status:'error'});
 await reader.load();assert.deepEqual(reader.state(),{status:'error'});
 await reader.load();assert.deepEqual(reader.state(),{status:'ready',data:{visits:[],jobs:[],lineage:[],legal:[]}});
});


test('procedural text does not turn an event into a judgment and uses only the shared in-game date anchor',()=>{
 const row={worldMs:1000,category:'criminal',outcome:'recorded'},clock={worldMs:61_000,paused:false,rate:1.5,revision:1,motionMs:50,protocol:'world63-dual-phase-v1'};
 const calendar={revision:'fixture',displayInstantMs:Date.parse('1995-01-01T00:01:00.000+08:00'),localIso:'1995-01-01T00:01:00.000+08:00'};
 assert.equal(formatLegalJournalRow(row,clock,calendar),'1995-01-01 00:00 · 犯罪类事件已记录，非判决');
 assert.equal(formatLegalJournalRow(row,clock,null),'犯罪类事件已记录，非判决');
 assert.equal(formatLegalJournalRow({...row,worldMs:61_001},clock,calendar),'犯罪类事件已记录，非判决');
 assert.equal(formatLegalJournalRow({worldMs:1000,category:'judgment',outcome:'upheld'},clock,null),'法院复核维持原判');
 assert.equal(formatLegalJournalRow({worldMs:1000,category:'violation',outcome:'upheld'},clock,null),'');
});

test('recorded traffic tickets join the existing case chronology without exposing raw evidence',async()=>{
 const reply={...sample,trafficHistory:[
  {worldMs:109,outcome:'paid',fine:60,id:220,plate:'private plate',frame:{camera:'private camera'}},
  {worldMs:89,outcome:'pending',fine:61},
  {worldMs:74,outcome:'recorded',fine:'unknown'},
  {worldMs:1,outcome:'wrong'},
  {worldMs:'88',outcome:'paid',fine:20}
 ]};
 const reader=createJournalReader(()=>Response.json(reply));
 await reader.load();
 assert.deepEqual(reader.state().data.legal,[
  {worldMs:109,category:'traffic',outcome:'paid',fine:60},
  {worldMs:103,category:'judgment',outcome:'upheld'},
  {worldMs:89,category:'traffic',outcome:'pending',fine:61},
  {worldMs:74,category:'traffic',outcome:'recorded'}
 ]);
 assert.equal(formatLegalJournalRow(reader.state().data.legal[0]),'交通罚单 · 已缴清 · 游戏内 60 联邦币');
 assert.equal(formatLegalJournalRow(reader.state().data.legal[2]),'交通罚单 · 待缴 · 游戏内 61 联邦币');
 assert.equal(formatLegalJournalRow(reader.state().data.legal[3]),'交通罚单已记录，缴款状态待核验');
 const unknown=createJournalReader(()=>Response.json({...sample,trafficHistory:{wrong:true}}));
 await unknown.load();
 assert.deepEqual(unknown.state().data.legal,[{worldMs:103,category:'judgment',outcome:'upheld'}])
});
