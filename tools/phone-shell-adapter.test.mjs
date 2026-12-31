import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source=await readFile(new URL('../site/phone-shell-adapter.js',import.meta.url),'utf8');
const phoneSource=await readFile(new URL('../site/phone.js',import.meta.url),'utf8');
const pageSource=await readFile(new URL('../site/phone.html',import.meta.url),'utf8');
const context={window:{}};
vm.runInNewContext(source,context,{filename:'phone-shell-adapter.js'});
const adapter=context.window.XilePhoneShellAdapter;

test('duplicate event rows are collapsed by stable id without losing unidentified rows',()=>{
  const rows=[{number:41,detail:'first'},{number:41,detail:'duplicate'},{eventId:'law-2'}, {detail:'no stable id'}];
  const result=adapter.uniqueRows(rows);
  assert.equal(result.length,3);
  assert.equal(result[0],rows[0]);
  assert.equal(result[1],rows[2]);
  assert.equal(result[2],rows[3]);
  assert.equal(rows.length,4);
});

test('the tracker suppresses repeats across refreshes and keeps feeds separate',()=>{
  const tracker=adapter.createTracker();
  const first={number:7,detail:'private event detail'};
  const firstPass=tracker.ingest('court', [first]);
  assert.equal(firstPass.length,1);assert.equal(firstPass[0],first);
  assert.equal(tracker.ingest('court', [{number:7,detail:'replayed detail'}]).length,0);
  assert.deepEqual(Array.from(tracker.ingest('report', [{number:7}]),row=>row.number),[7]);
  assert.deepEqual(Array.from(tracker.ingest('court', [{number:8}]),row=>row.number),[8]);
});

test('the tracker bounds remembered identifiers',()=>{
  const tracker=adapter.createTracker(2);
  tracker.ingest('report',[{number:1},{number:2},{number:3}]);
  assert.deepEqual(Array.from(tracker.ingest('report',[{number:1}]),row=>row.number),[1]);
  assert.equal(tracker.ingest('report',[{number:3}]).length,0);
});

test('reconnect leaves an active operation, call, or message draft untouched',()=>{
  assert.equal(adapter.reconnectBlocker({busy:true,activeCall:false,draft:false}),'正在处理上一次操作');
  assert.equal(adapter.reconnectBlocker({busy:false,activeCall:true,draft:false}),'当前还在通话');
  assert.equal(adapter.reconnectBlocker({busy:false,activeCall:false,draft:true}),'有未发送的短信');
  assert.equal(adapter.reconnectBlocker({manual:true}),'有手动填写的号码');
  assert.equal(adapter.reconnectBlocker({busy:false,activeCall:false,draft:false}),'');
});

test('the handset loads the adapter and wires its reconnect and police notice paths',()=>{
  assert.ok(pageSource.indexOf('phone-shell-adapter.js')<pageSource.indexOf('phone.js'));
  assert.match(pageSource,/id="phone-frame-reconnect"/);
  assert.match(phoneSource,/by\('frame-reconnect'\)\.addEventListener\('click',reconnectFrame\)/);
  assert.match(phoneSource,/policeNoticeTracker\.ingest\('court-invitation'/);
  assert.match(phoneSource,/policeNoticeTracker\.ingest\('police-report'/);
  assert.match(phoneSource,/if\(status\.textContent!==nextStatus\)status\.textContent=nextStatus/);
});

test('a mounted handset refreshes in place and old police responses cannot repopulate a hidden list',()=>{
  const reconnect=phoneSource.slice(phoneSource.indexOf('function reconnectFrame'),phoneSource.indexOf('function restore('));
  assert.match(reconnect,/reconnectBlocker[\s\S]*?refresh\.click\(\)[\s\S]*?return;[\s\S]*?previous\.remove\(\)/);
  assert.match(phoneSource,/if\(document.hidden\)clearPolice\(\)/);
  assert.match(phoneSource,/if\(serial===policeRead\)\{\s*clearPolice\(true\)/);
});
