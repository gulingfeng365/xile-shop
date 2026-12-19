import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const meta=JSON.parse(await readFile(new URL('./r137-notebook-hold-notice-preflight.json',import.meta.url),'utf8'));
const sum=x=>createHash('sha256').update(x).digest('hex');
const edit=(s,a,b)=>{if(s.split(a).length!==2)throw Error("unique anchor");return s.replace(a,b);};
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
const extract=s=>({
 set:cut(s,' function clearNotebook(){'," const intro=dialog.querySelector(':scope > p')"),
 closeHandlers:cut(s,"  document.addEventListener('visibilitychange',()=>{","  window.addEventListener('pageshow',event=>{"),
 noticeDecl:s.split('\n').find(x=>x.includes("const notebookHeldNotice="))??''
});

function notebookNoticeTests(snip){
 const original='已拿出自己的笔记本。点「翻看」，可打开正式个人记录。';
 function run(){
  const status={textContent:''}, trace=[], life={}, handlers={};
  const pad={hidden:true,firstElementChild:{textContent:'',style:{}}},canvas={dataset:{},focus(){}};
  const doc={hidden:false,addEventListener:(k,f)=>{life[k]=f}},win={addEventListener:(k,f)=>{handlers[k]=f}};
  const oldSnapshot=Object.freeze({me:Object.freeze({carried:null,bag:Object.freeze({7:2})})});
  let serviceCalls=0;
  const noService=()=>{serviceCalls++;throw Error('ordinary status fixture must not read or write a service')};
  const official=true,notebook={reset(){}},dialog={open:false,close(){this.open=false;}},score={},open={};
  const state=()=>oldSnapshot,note=v=>{status.textContent=v;trace.push(v)};
  const byId=id=>{if(id!=='status')throw Error('unexpected node '+id);return status};
  const noOp={suspend(){},clear(){}},items=[['umbrella','折叠伞','拿着折叠伞']];
  const mount=new Function('env',
   'const {document,window,official,notebook,dialog,pad,canvas,score,open,state,tell,byId,items,noService,noOp}=env;\n'+
   'const notebookKey="owned-notebook",wornProtection=noOp,ownerCollection=noOp,refreshOwnerEquipment=noService,refreshShelf=noService,renderMapBag=noService,clearOfficial=noService;'+
   'let key="",shown=false,cutUntil=0;const reset=()=>{};\n'+snip.noticeDecl+'\n'+snip.set+'\n'+snip.closeHandlers+'\nreturn {key:()=>key,set,clearNotebook};'
  )({document:doc,window:win,official,notebook,dialog,pad,canvas,score,open,state,tell:note,byId,items,noService,noOp});
  return {equip:()=>mount.set('owned-notebook'),stow:()=>mount.clearNotebook(),
   bg(v){doc.hidden=v;life.visibilitychange();},hide:()=>handlers.pagehide(),
   umbrella:()=>mount.set('umbrella'),status,trace,pad,canvas,key:mount.key,note,
   calls:()=>serviceCalls,slot:()=>oldSnapshot.me.carried};
 }
 function check(name,runCase,checks){
  try{runCase();checks.push({name,pass:true})}catch(e){checks.push({name,pass:false,reason:String(e.message??e)})}
 }
 const eq=(v,t,label)=>{if(v!==t)throw Error(label+' actual='+JSON.stringify(v)+' expected='+JSON.stringify(t));};
 const results=[];
 check('original local equip displays the actual notebook notice and control',()=>{const x=run();x.equip();eq(x.status.textContent,original,'held notice');eq(x.pad.hidden,false,'held button');eq(x.key(),'owned-notebook','hand remains from actual existing equip');},results);
 check('visibilitychange then foreground removes only the now-invalid notebook notice',()=>{const x=run();x.equip();x.bg(true);x.bg(false);eq(x.status.textContent,'','stale map notice');eq(x.pad.hidden,true,'notebook no longer held');eq(x.slot(),null,'authoritative carried did not change');eq(x.calls(),0,'unrequested service');},results);
 check('pagehide alone clears the existing notice once; repeated dismissal stays quiet',()=>{const x=run();x.equip();x.hide();x.stow();eq(x.status.textContent,'','stale page-hiding notice');eq(x.trace.length,2,'no duplicate empty writes');eq(x.key(),'','notebook no longer held');},results);
 check('valid newer route or same ordinary map notice survives while notebook is stowed',()=>{const x=run();x.equip();x.note('已到达原来选择的普通地点。');x.bg(true);x.hide();x.bg(false);eq(x.status.textContent,'已到达原来选择的普通地点。','new unrelated notice overridden');eq(x.calls(),0,'unrequested service');},results);
 check('unrelated umbrella layer and its prompt are not treated as notebook state',()=>{const x=run();x.umbrella();x.bg(true);x.bg(false);eq(x.key(),'umbrella','unrelated umbrella');eq(x.status.textContent,'拿着折叠伞','unrelated prompt');eq(x.pad.hidden,false,'unrelated existing hand');},results);
 return results;
}
test('ordinary product source does not retain its own note-held hint after background',async()=>{
 const s=await readFile(new URL('../../site/city2d-pocket.js',import.meta.url),'utf8');
 assert.deepEqual(notebookNoticeTests(extract(s)),meta.test.cases.next);
});
const from=process.env.XILE_EXACT_R137_WORKER;
test('immutable official R137: precise original failure, matched candidate and asset-level rollback', {skip:!from},async()=>{
 const byte=await readFile(from);assert.equal(sum(byte),meta.provenance.archive);
 const w=byte.toString('utf8'),final={};let basePocket;
 for(const o of meta.provenance.assets){
  const match=w.match(new RegExp('["]'+o.path.replaceAll('.','\\.')+'["]\\s*:\\s*["]([A-Za-z0-9+/=]+)["]'));
  assert.ok(match,o.path);const s=gunzipSync(Buffer.from(match[1],'base64')).toString('utf8');assert.equal(sum(s),o.before);
  let d=s;for(const x of o.edits)d=edit(d,x.before,x.after);assert.equal(sum(d),o.after);
  let inverse=d;for(const x of [...o.edits].reverse())inverse=edit(inverse,x.after,x.before);assert.equal(inverse,s);
  final[o.path]=d;if(o.path==='/city2d-pocket.js')basePocket=s;
 }
 assert.ok(final['/open-world.html'].includes(meta.provenance.mapVersion));
 assert.deepEqual(notebookNoticeTests(extract(basePocket)),meta.test.cases.old);
 assert.deepEqual(notebookNoticeTests(extract(final['/city2d-pocket.js'])),meta.test.cases.next);
});
