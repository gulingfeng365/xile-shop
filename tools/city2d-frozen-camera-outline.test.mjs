// Exact-map and cabinet projection regression; pure mocked drawing, no real
// photos, accounts, requests, or transactions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const [map,pocket,soc,jobs]=globalThis.__xileFrozenLoanSource??[
 'city2d.js','city2d-pocket.js','city2d-society.js','city2d-jobs.js'
].map(read);
function slice(src,a,b){
 const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,a);
 return src.slice(i,j)
}
const receipts=slice(soc,' let ordinaryGearView=0,ordinaryGearReceipt=null;',' const ambientRoadClock=');
const verify=new Function('document','window',
 'const world63OwnerPlay=true;let data,visualReturnScope,sessionRejected=false;\n'+receipts+
 "\nreturn {read(s,binding,accepted){data=s;visualReturnScope=binding;if(accepted)noteOrdinaryGearRead(s,ordinaryGearView);},confirmed:ordinaryGearConfirmed,reject(){sessionRejected=true}};");
const wire=map.match(/^ ordinaryGearConfirmed:held=>(.*),$/m)?.[1];
assert.ok(wire,'actual map evidence adapter');
const adapter=new Function('society','held','return '+wire);
const toolTable=slice(jobs,'export const cabinetTools=','export const loanItemName=');
const cabinetTool=new Function(toolTable.replace(/^export /gm,'')+'\nreturn cabinetTool;')();
const actor='a'.repeat(64),other='b'.repeat(64);
const camera=Object.freeze({firm:11,ticket:42,tool:'camera',packed:false});

function fixture(){
 const actions={};const noop=()=>{};
 const brush=new Proxy({fillStyle:'',ink:[],fill(){this.ink.push(this.fillStyle)},createRadialGradient:()=>({addColorStop:noop})},
  {get:(value,key)=>key in value?value[key]:noop});
 const target={dataset:{},style:{},hidden:true,setAttribute:noop,addEventListener:noop,querySelectorAll:()=>[],
  querySelector(s){return s===':scope > p'?intro:s===':scope > form'||s===':scope > h2'?null:this},
  append:noop,after:noop,focus:noop,getContext:()=>brush,get firstElementChild(){return this}};
 const intro=Object.create(target),pad=Object.create(target);
 const doc={hidden:false,addEventListener:(type,fn)=>{(actions[type]??=[]).push(fn)},getElementById:id=>id==='useItem'?pad:Object.create(target),
  createElement:()=>Object.create(target)};
 const window={addEventListener:doc.addEventListener};
 const evidence=verify(doc,window);
 const deps={document:doc,window,addEventListener:noop,localStorage:{getItem:()=>0},performance:{now:()=>100},
  cabinetTool,setTimeout:noop,createOwnerFootlightMount:()=>noop,bindOwnerDisplayCollection:()=>({clear:noop}),
  bindWornProtection:()=>({clear:noop,suspend:noop}),createOfficialBackpackUse:()=>({}),createOfficialNotebook:()=>({current:()=>false,reset:noop})};
 const make=new Function(...Object.keys(deps),pocket.replace(/^import .*$/gm,'').replace(/^export /gm,'')+'\nreturn pocket;')(...Object.values(deps));
 let snapshot=null,scope=null,photos=0,posts=0,free=true;
 const canvas={dataset:{},toDataURL(){photos++;return 'data:image/png;base64,ZmljdHVyZQ=='}};
 const gear=make(canvas,()=>true,noop,noop,{official:true,officialIdentity:()=>scope,free:()=>free,state:()=>snapshot,
  ordinaryGearConfirmed:held=>adapter({ordinaryGearConfirmed:evidence.confirmed},held),post(){posts++;throw Error('not a real action')}});
 return {
  world(carried,{verified=true,binding=actor,source=actor,paused=true}={}){
   snapshot={paused,me:{carried},visualReturnScope:source};scope=binding;evidence.read(snapshot,scope,verified);
   gear.enable(!paused);gear.reconcile(snapshot.me.carried);
  },
  hide(){doc.hidden=true;for(const fn of actions.visibilitychange??[])fn()},
  show(){doc.hidden=false},reject(){evidence.reject()},competing(){free=false},
  frame(active=true){brush.ink=[];const readOnly=gear.paint(brush,100,20,40,active)===true;
   return {readOnly,paint:brush.ink.slice(),held:gear.pose().item,pad:pad.hidden}},
  press(){pad.onclick({detail:0});assert.deepEqual([photos,posts],[0,0]);}
 };
}
test('first same-role paused receipt draws the carried camera only as read-only art',()=>{
 const f=fixture();assert.deepEqual(f.frame().paint,[]);
 f.world(camera);const hand=f.frame();
 assert.equal(hand.readOnly,true);assert.equal(hand.held,'');assert.equal(hand.pad,true);
 assert.equal(hand.paint.filter(i=>i==='#293934').length,1);f.press();
 assert.match(map,/else if\(!readOnlyGearPainted&&!canvas\.dataset\.item&&!bounce\)drawHobby/);
});
test('stowed, other items, wrong role, absent fresh proof, hidden or revoked cannot leave a frozen camera',()=>{
 for(const [item,mode] of [
  [{...camera,packed:true},{}],[{firm:5,ticket:42,tool:'flute',packed:false},{}],[camera,{verified:false}],
  [camera,{binding:other}],[{...camera,ticket:-1},{}],[null,{}]
 ]){
  const f=fixture();f.world(item,mode);assert.deepEqual(f.frame().paint,[]);f.press();
 }
 const f=fixture();f.world(camera);f.hide();assert.deepEqual(f.frame().paint,[]);f.show();
 assert.deepEqual(f.frame().paint,[]);f.world(camera);f.reject();assert.deepEqual(f.frame().paint,[]);f.press();
 const g=fixture();g.world(camera);assert.deepEqual(g.frame(false).paint,[]);g.competing();assert.deepEqual(g.frame().paint,[]);
});
