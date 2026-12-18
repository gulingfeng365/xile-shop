// Regression for the dated client control, with a fake command receiver.
// No HTTP, accounts, real item handling or simulated permission changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const [map,pocket,society]=globalThis.__xileLoanControlScope??['city2d.js','city2d-pocket.js','city2d-society.js'].map(read);
function section(src,a,b){
 const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,a);return src.slice(i,j)
}
const save=section(pocket,' async function save(command',' async function select(');
const row=section(pocket,"   const action=make(equipment,'button',q.packed?",'   if(canManage&&!q.tool');
const scopeCode=map.match(/^ ordinaryLoanActionScope:\(\)=>\{\n([\s\S]*?)\n \},\n state:/m)?.[1]??'return null';
const scope=new Function('society','mapEntryPainted','visualScope','document',scopeCode);
const A='a'.repeat(64),B='b'.repeat(64);
function fixture(packed=false){
 return new Function('scope','A','B','packed',[
 "const dialog={open:true},equipment={},actions=[],feedback=[],keys=[];",
 "let currentRole=A,visualScope=A,loaded=true,loading=false,rejected=false,localEnabled=true,saving=false,key='camera',rerenders=0;",
 "const document={hidden:false,body:{hasAttribute:()=>loading}};",
 "const society={visualReturnScope:()=>currentRole,sessionRejected:()=>rejected};",
 "const officialIdentity=()=>currentRole,ordinaryLoanActionScope=()=>scope(society,loaded,visualScope,document);",
 "const q=Object.freeze({firm:11,ticket:7,packed,tool:'camera'}),data={paused:false,me:{carried:q}};",
 "const state=()=>data,canManage=true,free=()=>true;",
 "const make=()=>({disabled:false,isConnected:true});",
 "let complete;",
 "function post(command){actions.push(command);return new Promise(resolve=>{complete=resolve});}",
 "function tell(text){feedback.push(text)}",
 "function notice(text){feedback.push(text)}",
 "function set(value){keys.push(value);key=value}",
 "function renderMapBag(){rerenders++}",
 save,row,
 "return {actions,feedback,keys,",
 "press:()=>action.onclick(),resolve:()=>complete?.({me:{history:['same simulated action']}}),",
 "makeInactive(){dialog.open=false;},detach(){action.isConnected=false;},",
 "change(){currentRole=B;},show(){visualScope=currentRole},load(){loading=true},",
 "reject(){rejected=true;currentRole=null;},renders:()=>rerenders};"
 ].join('\n'))(scope,A,B,packed)
}
test('a connected cached row dispatches nothing when the presentation is rejected or no longer matches',async()=>{
 for(const invalidate of [f=>f.reject(),f=>f.change(),f=>{f.change();f.show()},f=>f.load(),f=>f.makeInactive(),f=>f.detach()]){
  const f=fixture();invalidate(f);const ended=f.press();
  f.resolve();await ended;assert.deepEqual(f.actions,[]);
  assert.deepEqual(f.feedback,[]);assert.deepEqual(f.keys,[]);
 }
});
test('an already authorized local request cannot repaint or clear another context after its delayed acknowledgement',async()=>{
 for(const invalidate of [f=>f.reject(),f=>f.change(),f=>f.makeInactive()]){
  const f=fixture(true),ended=f.press();
  assert.equal(f.actions.length,1);invalidate(f);f.resolve();await ended;
  assert.deepEqual(f.feedback,[]);assert.deepEqual(f.keys,[]);assert.equal(f.renders(),0);
 }
});
test('an unchanged visible role still receives its own receipt if the row was rebuilt during ordinary sync',async()=>{
 const f=fixture(),ended=f.press();assert.equal(f.actions.length,1);
 f.detach();f.resolve();await ended;
 assert.deepEqual(f.feedback,['same simulated action']);assert.equal(f.renders(),1);
});

test('only an obsolete authenticated packObject receipt is withheld from the board, not same, new, or other requests',()=>{
 const issue=section(society,'  const issuedGearEpoch=','  busy=true;reading=');
 const receive=section(society,'   if(!res.ok){if(command&&!heartbeat','   if(!command&&result.me');
 const start=new Function('command','world63OwnerPlay','from',[
  "let visualReturnScope=from,sessionRejected=false,pending={key:'current request'};",
  "const ownerLease={epoch:()=>0},res={ok:true},heartbeat=false,result={};",
  issue,
  "function project(){",receive,"return 'current projection';}",
  "return (to,rejected=false)=>{visualReturnScope=to;sessionRejected=rejected;const output=project();return [output,!!pending]}",
 ].join('\n'));
 const pack={type:'packObject'};
 assert.deepEqual(start(pack,true,A)(null,true),[null,false]);
 assert.deepEqual(start(pack,true,A)(B),[null,false]);
 assert.deepEqual(start(pack,true,A)(A),['current projection',true]);
 assert.deepEqual(start(pack,true,B)(B),['current projection',true]);
 assert.deepEqual(start({type:'eat'},true,A)(B),['current projection',true]);
 assert.deepEqual(start(pack,false,null)(null),['current projection',true]);
});
