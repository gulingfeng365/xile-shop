// Source-loaded phone component and the base branch's asset builder.
// No HTTP requests, production assets, provider writes or browser assertions.
import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setImmediate as nextTask} from 'node:timers/promises';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {installG10PoliceReturnFixture} from '../../tools/xl32-g10-police-return-local.mjs';
import {composeG10PoliceReturnPhoneAssets} from '../../tools/xl32-g10-police-return-phone-assets.mjs';
import {renderPoliceReturns} from './world63-public-safety-return-phone.mjs';
import {cityNames} from '../../site/city2d-cities.js';
import {address,industries,jobAt} from '../../site/city2d-jobs.js';

const local=installG10PoliceReturnFixture();
after(()=>local.stop());
const {normalizeMapPoliceDesk:desk,installWorld63Phone}=await local.moduleFor('site/city2d-pocket.js','default-off');
const base={paused:false,atScene:true,revision:4};
const receipt={number:4,city:0,role:0,at:10,dispatchAt:500,departedAt:1000,arrivedAt:2000,
  resolvedAt:3100,enteredAt:11000,returnedAt:66000,floor:1,stage:'returned',
  streetSamples:7,observedMetres:15.2,payable:false};
const pending={number:6,city:13,resolvedAt:120000,stage:'returning'};
const privateData={actor:'anonymous',caller:'private',proof:'do-not-copy',scope:[0],x:9912,y:8623,
  resolution:'resolution',path:[[123,456]],address:'example',name:'untrusted',balance:1};
const field={number:5,at:67000,dispatchAt:69000,city:0,stage:'assigned',reason:'请求协助',x:100,y:200};
test('old feed, dispatch, unresolved return and recent receipt remain separate',()=>{
  assert.deepEqual(desk(base),{paused:false,call:null,queue:null,fieldAssignment:null});
  const feed=desk({...base,...privateData,returnAssignment:{...pending,...privateData},
    returnReceipt:{...receipt,...privateData}});
  assert.deepEqual(feed,{...desk(base),returnAssignment:pending,returnReceipt:receipt});
  assert.deepEqual(desk({...base,fieldAssignment:field,returnReceipt:receipt,returnAssignment:pending}),
    {...desk(base),fieldAssignment:field,returnReceipt:receipt});
  for (const conflict of [{number:receipt.number},{resolvedAt:receipt.returnedAt-1}]) {
    const response=desk({...base,returnAssignment:{...pending,...conflict},returnReceipt:receipt});
    assert.equal(response.returnReceipt,undefined);
    assert.ok(response.returnAssignment);
  }
  const caller={at:10,status:'dispatch-completed',dispatchAt:500,departedAt:1000,arrivedAt:2000,
    resolvedAt:3100,reason:'请求协助',locationAttached:true};
  assert.deepEqual(desk({...base,call:{...caller,...privateData,returnReceipt:receipt}}),{...desk(base),call:caller});
});
test('malformed optional records never produce a proof or hide valid older actions',()=>{
  for (const patch of [{number:-1},{number:'1'},{city:63},{city:-1},{role:5},{floor:2},
    {dispatchAt:9},{departedAt:0},{arrivedAt:901},{resolvedAt:11001},{enteredAt:3100},
    {returnedAt:10999},{payable:true},{payable:null},{stage:'closed'},{streetSamples:1},
    {streetSamples:3.5},{observedMetres:'15.2'},{observedMetres:0},{observedMetres:1.239},
    {observedMetres:NaN},{observedMetres:Infinity},{observedMetres:2n}]) {
    const old={...base,fieldAssignment:field};
    assert.deepEqual(desk({...old,returnReceipt:{...receipt,...patch}}),desk(old));
  }
  for (const patch of [{stage:'returned'},{number:0},{city:63},{resolvedAt:'120000'}]) {
    const old={...base,returnReceipt:receipt};
    assert.deepEqual(desk({...old,returnAssignment:{...pending,...patch}}),desk(old));
  }
});

class Element {
  children=[]; handlers={}; open=false; textContent='';
  constructor(tag){this.tag=tag;}
  setAttribute(key,value){this[key]=value;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  addEventListener(key,handler){this.handlers[key]=handler;}
  showModal(){this.open=true;}
  close(){this.open=false;this.handlers.close?.();}
  click(){return this.handlers.click?.({preventDefault(){}});}
}
const all=el=>[el,...el.children.flatMap(all)];
const text=el=>all(el).map(n=>n.textContent).join(' ');
if (process.env.CITY_NATIONAL==='1') test('all 63 desk names and five original police titles match the map and employer',()=>{
  const card=new Element('section');
  const node=(tag,textContent,attrs={})=>Object.assign(new Element(tag),{textContent},attrs);
  for (let city=0;city<63;city++) for (let role=0;role<5;role++) {
    const record=desk({...base,returnAssignment:{...pending,city},returnReceipt:{...receipt,city,role}});
    renderPoliceReturns(card,record,{node,cityNames,industries});
    const label=address(city,1).name,title=jobAt({sector:1,city},role).title;
    assert.ok(text(card).includes('返回'+label+'。'));
    assert.ok(text(card).includes(label+'一楼 · '+title+'已归队'));
  }
});
test('opening, refresh, pausing and actor replacement never submit, navigate or retain a stale receipt',async()=>{
  const before=globalThis.document;
  globalThis.document={createElement:tag=>new Element(tag)};
  try {
    const dialog=new Element('dialog'),link=new Element('a');
    let actor='A',feed={...base,returnAssignment:pending,returnReceipt:receipt},reads=0,actions=0;
    const action=()=>{actions++;};
    const reconcile=installWorld63Phone({link,dialog,scope:()=>actor,
      fetchDesk:()=>{reads++;return feed;},submit:action,refreshPosition:action,navigateField:action,
      button:(label,handler)=>Object.assign(new Element('button'),{textContent:label,click:handler})});
    const byId=id=>all(dialog).find(el=>el.id==='world63Police'+id);
    const refresh=()=>all(dialog).find(n=>n.textContent==='刷新接警记录').click();
    link.click();
    await nextTask();
    const view=byId('Service');
    assert.equal(view.hidden,false);
    assert.match(text(view),/待归队 #6/);
    assert.match(text(view),/喜乐城警察局一楼 · 警员已归队/);
    if (process.env.CITY_NATIONAL==='1') assert.match(text(view),/返回竹川市警察局/);
    assert.doesNotMatch(text(view),/undefined/);
    assert.match(text(view),/最近归队凭证 #4/);
    assert.match(text(view),/至少 15.2 米/);
    assert.match(text(view),/不计薪/);
    assert.match(text(view),/派警至归队 · 游戏用时 1分05秒/);
    assert.deepEqual(all(view).filter(v=>v.tag==='li').map(v=>v.textContent),[
      '派警 · 0分00秒','出发 · 0分00秒','到场 · 0分01秒','处置完成 · 0分02秒',
      '进入一楼 · 0分10秒','归队核实 · 1分05秒']);
    assert.equal(all(view).filter(el=>['button','a','input'].includes(el.tag)).length,0);
    feed={...base,paused:true,returnReceipt:{...receipt,...privateData}};
    await refresh();
    assert.equal(byId('ReturnAssignment'),undefined);
    assert.ok(byId('ReturnReceipt'));
    assert.doesNotMatch(text(view),/anonymous|private|do-not-copy|9912|8623|untrusted|example/);
    feed=base;
    await refresh();
    assert.equal(view.hidden,true);
    assert.equal(view.children.length,0);
    let resolve;
    feed=new Promise(ok=>{resolve=ok;});
    const inFlight=refresh();
    actor='B';
    reconcile();
    assert.equal(dialog.open,false);
    feed=base;
    link.click();
    resolve({...base,returnReceipt:receipt});
    await inFlight;
    await nextTask();
    assert.equal(view.hidden,true);
    assert.equal(view.children.length,0);
    assert.equal(reads,5);
    assert.equal(actions,0);
  } finally {
    if (before===undefined) delete globalThis.document;
    else globalThis.document=before;
  }
});


test('only the expected three current source asset slots change; invalid pins and duplicate anchors fail closed', t=>{
  const root=fileURLToPath(new URL('../../',import.meta.url));
  const generated=execFileSync('python3',['tools/build-city2d-worker.py','--world63-owner-rollout'],
    {cwd:root,encoding:'utf8',maxBuffer:16<<20});
  const assets=JSON.parse(/^const files = (\{.*\});$/m.exec(generated)?.[1]);
  const slots=['/city2d-pocket.js','/city2d.js','/open-world.html'];
  const raw=(values,k)=>gunzipSync(Buffer.from(values[k],'base64'));
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  const pins=Object.fromEntries(slots.map(k=>[k,hash(raw(assets,k))]));
  const result=composeG10PoliceReturnPhoneAssets(assets,pins);
  assert.deepEqual(result.before,pins);
  assert.deepEqual(Object.keys(assets).sort(),Object.keys(result.assets).sort());
  assert.deepEqual(Object.keys(assets).filter(k=>assets[k]!==result.assets[k]).sort(),slots.slice().sort());
  assert.equal(result.unchanged,Object.keys(assets).length-3);
  for (const k of slots)assert.equal(result.after[k],hash(raw(result.assets,k)));
  const [phone,city,page]=slots.map(k=>raw(result.assets,k).toString('utf8'));
  assert.match(phone,/function renderPoliceReturns\(/);
  assert.doesNotMatch(phone,/\.\.\/development\/society\/world63-public-safety-return-phone/);
  assert.ok(city.includes('-g10-return-'+result.after[slots[0]].slice(0,12)));
  assert.ok(page.includes('-g10-return-'+result.after[slots[1]].slice(0,12)));
  assert.notEqual(result.assets,assets);
  assert.throws(()=>composeG10PoliceReturnPhoneAssets(assets,{...pins,[slots[0]]:'0'.repeat(64)}),/unexpected baseline/);
  assert.throws(()=>composeG10PoliceReturnPhoneAssets(assets,{}),/exact three baseline/);
  const duplicate=raw(assets,slots[1]).toString('utf8')+"\nimport './city2d-pocket.js?v=duplicated';\n";
  const malformed={...assets,[slots[1]]:gzipSync(duplicate).toString('base64')};
  assert.throws(()=>composeG10PoliceReturnPhoneAssets(malformed,{...pins,[slots[1]]:hash(duplicate)}),/expected unmapped phone anchor/);
  t.diagnostic(JSON.stringify({before:pins,after:result.after,unchanged:result.unchanged,total:Object.keys(assets).length}));
});
