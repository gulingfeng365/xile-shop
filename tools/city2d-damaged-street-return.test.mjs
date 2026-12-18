import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const city=readFileSync(process.env.CITY2D_SOURCE??new URL('../site/city2d.js',import.meta.url),'utf8');
const store=readFileSync(process.env.CITY2D_MEMORY_SOURCE??new URL('../site/city2d-visual-return.js',import.meta.url),'utf8');
const extract=(code,from,to)=>{
 const a=code.indexOf(from),b=code.indexOf(to,a+from.length);
 assert.ok(a>=0&&b>a,[from,to].join(' .. '));return code.slice(a,b)
};
const oldPath=extract(city,'function resumeStreetView(){','// Capture the latest physics position');
const ui=extract(city,'let streetReturnDefaultButton=','const mainFrames=navigationFrameSlot(');
const gate=extract(city," const changed=state==='identity-changed'"," if(state!=='ready'||changed){");
const core=store.split('/* Same-tab resume of a pedestrian intent only.')[0].replace(/^export /gm,'');
const fixture=new Function('record','withOldUid',`
 const world={};let x=7843240,y=8347160;
 const coreX=x-160,coreY=y-200;
 let currentScope='a'.repeat(64),pending=false,rejected=false,stable=true,mapEntryPainted=false,visualScope=null,lastSafeStreet=null,firstStreetFoot=null,lastPaint='',visualChanged=false;
 let last=0,frames=0,resumes=0,writes=0,draws=[];
 const damagedKey='xile.world63.visual-return.v1:'+currentScope;
 const uidOnly='xile.world63.visual-return.v1:fixture-old-uid';
 const records=new Map();
 if(withOldUid!==false)records.set(uidOnly,JSON.stringify({version:1,mode:'national-63',scene:'street',x:8932707,y:7697868}));
 if(record!==null)records.set(damagedKey,record);
 const queried=[];
 const storage=()=>({getItem:key=>{queried.push(key);return records.get(key)??null},
  setItem:(key,value)=>{writes++;records.set(key,value)}});
 const known=(x,y)=>x===7843240&&y===8347160||x===8932707&&y===7697868;
 const note={textContent:'等待',dataset:{}},host={children:[],append(n){this.children.push(n)}};
 const canvas={parentElement:host},button=(label,click)=>({label,click,hidden:false});
 const $=id=>id==='world63LoadingText'?note:id==='world63Loading'?host:null;
 const society={visualReturnScope:()=>currentScope,tradeSnapshot:()=>({me:{cid:null}}),
  visualReturnPending:()=>pending,sessionRejected:()=>rejected};
 const stableStreetView=()=>stable,destinations=()=>{},refresh=()=>{};
 const queueMainFrame=()=>{frames++},resumeMainFrame=()=>{resumes++};
 ${core}
 const visualReturn=visualReturnMemory({storage,walkable:known,now:()=>0});
 ${oldPath}
 ${ui}
 function invoke(t){
  const state=streetReentryStatus({painted:mapEntryPainted,clockReady:!pending,pending,scope:currentScope,locked:visualReturn.locked()});
  ${gate}
  if(state!=='ready'||changed)return;
  mapEntryPainted=true;draws.push([x,y]);
 }
 return {invoke,host,note,draws,get queried(){return queried},get writes(){return writes},get original(){return records.get(damagedKey)},
  get resumes(){return resumes},get frames(){return frames},get uid(){return records.get(uidOnly)},get fallback(){return streetReturnDefaultButton},
  markPending(v){pending=v},newScope(){currentScope='b'.repeat(64)},alternate(raw){records.set(damagedKey,raw)},
  remember:()=>visualReturn.remember(7843240,8347160,true)};
 `);
const old={version:1,mode:'national-63',x:8932707,y:7697868};
test('same-scope damaged Yunbu record blocks any initial paint/write until explicit safe entry',()=>{
 const raw=JSON.stringify(old), f=fixture(raw);
 f.markPending(true);f.invoke(1);assert.deepEqual(f.draws,[]);assert.deepEqual(f.queried,[]);
 f.markPending(false);f.invoke(2);f.invoke(3);
 assert.deepEqual(f.draws,[]);assert.equal(f.host.children.length,1);assert.equal(f.frames,2);
 assert.match(f.note.textContent,/无法核对上次/);assert.match(f.fallback.label,/从默认位置进入/);
 assert.equal(f.fallback.hidden,false);assert.equal(f.remember(),false);
 assert.equal(f.writes,0);assert.equal(f.original,raw);
 f.fallback.click();assert.equal(f.writes,1);assert.equal(f.resumes,1);
 f.invoke(4);assert.deepEqual(f.draws,[[7843240,8347160]]);assert.equal(f.fallback.hidden,true);
 assert.equal(JSON.parse(f.original).scene,'street');assert.equal(JSON.parse(f.uid).x,8932707);
});
test('valid Yunbu key restores; truly absent authorized key starts normally and never reads UID key',()=>{
 const good=fixture(JSON.stringify({...old,scene:'street'}));
 good.invoke(1);assert.deepEqual(good.draws,[[8932707,7697868]]);
 assert.equal(good.host.children.length,0);assert.equal(good.writes,0);
 for(const withOldUid of [false,true]){
  const fresh=fixture(null,withOldUid);fresh.invoke(1);assert.deepEqual(fresh.draws,[[7843240,8347160]]);
  assert.equal(fresh.host.children.length,0);assert.equal(fresh.writes,0);
  assert.ok(fresh.queried.every(k=>!k.includes('uid')));
 }
});
test('a stale role or an updated key cannot authorize replacing a damaged record',()=>{
 const raw=JSON.stringify(old);
 const wrong=fixture(raw);wrong.invoke(1);wrong.newScope();wrong.fallback.click();
 assert.equal(wrong.writes,0);assert.equal(wrong.original,raw);assert.deepEqual(wrong.draws,[]);
 const changed=fixture(raw);changed.invoke(1);changed.alternate(JSON.stringify({...old,scene:'street'}));
 changed.fallback.click();assert.equal(changed.writes,0);assert.equal(JSON.parse(changed.original).scene,'street');
 assert.deepEqual(changed.draws,[]);
});
