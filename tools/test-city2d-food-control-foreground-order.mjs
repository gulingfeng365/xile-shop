import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const pocket=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
function part(a,b){
 const start=pocket.indexOf(a),end=pocket.indexOf(b,start+a.length);
 assert.ok(start>=0&&end>start,'missing source section: '+a);
 return pocket.slice(start,end)
}
const body=part(' const officialUse=createOfficialBackpackUse();','\n if(official){');
const enable=part('enable:on=>',',dancing:').slice('enable:'.length);
const actorA='a'.repeat(64),actorB='b'.repeat(64);

function fixture({pending=false}={}){
 const makeNode=()=>{
  let text='';
  return {children:[],isConnected:true,hidden:false,
   get textContent(){return text+this.children.map(n=>n.textContent).join('')},
   set textContent(value){this.replaceChildren();text=value},
   replaceChildren(){for(const n of this.children)n.disconnect();this.children=[]},
   disconnect(){this.isConnected=false;for(const n of this.children)n.disconnect()}
  }
 };
 const nodes=Object.fromEntries(['ul','[role=status]','[data-shelf-refresh]','[data-official-actions]','[data-nutrition-status]'].map(key=>[key,makeNode()]));
 const shelf={querySelector:q=>nodes[q]};
 const make=(host,tag,text)=>{const row=makeNode();row.tag=tag;row.textContent=text;host.children.push(row);return row;};
 let scope=actorA,allowed=false,shelfReads=0,nutritionReads=0,uses=0;
 const inputs={
  shelf,make,official:true,dialog:{open:true},open:{},set:()=>{},key:'',
  renderMapBag:()=>{},officialIdentity:()=>scope,officialCanConsume:()=>allowed,
  notebook:{current:()=>false},notebookKey:'owned-notebook',notebookEligible:()=>false,ownerCollection:{clear(){},set(){}},
  createOfficialBackpackUse:()=>({
   pending:requested=>pending&&requested===actorA?{kind:'drink',productId:'fixture-drink'}:null,
   busy:()=>false,use:()=>{uses++;return Promise.resolve({state:'unavailable'})}
  }),
  fetchOfficialBackpack:async()=>{shelfReads++;return {truncated:true,items:[
   {id:'fixture-drink',name:'普通饮品',quantity:1},{id:'fixture-food',name:'普通食物',quantity:2},
   {id:'notes',name:'旅行笔记本',quantity:1}
  ]}},
  readOfficialNutrition:async()=>{nutritionReads++;return {kinds:{'fixture-drink':'drink','fixture-food':'food'}}},
  AbortController:class{constructor(){this.signal={}}abort(){}},
  AbortSignal:{any:()=>({}),timeout:()=>({})}
 };
 const view=Function(...Object.keys(inputs),'let load=null,localEnabled=false;\n'+body+'\nreturn {refreshShelf,enable:'+enable+'};')(...Object.values(inputs));
 const controls=()=>nodes.ul.children.map(row=>row.children[0]);
 return {
  readShelf:view.refreshShelf,controls,
  regular:()=>controls().slice(0,2),
  book:()=>controls()[2],confirmation:()=>nodes['[data-official-actions]'].children[0],
  text:()=>nodes['[role=status]'].textContent,
  mapRead:(can,who=actorA)=>{allowed=can;scope=who;view.enable(can)},
  counts:()=>({shelfReads,nutritionReads,uses})
 };
}
const unchangedReads={shelfReads:1,nutritionReads:1,uses:0};
test('shelf settles first on foreground: a later same-role map read repairs only displayed food actions',async()=>{
 const f=fixture();await f.readShelf();
 const original=f.controls();
 assert.deepEqual(original.map(b=>b.disabled),[true,true,true]);
 assert.match(f.text(),/只可查看/);
 f.mapRead(true);
 assert.deepEqual(f.controls().map(b=>b.disabled),[false,false,true]);
 for(const [i,b] of f.controls().entries())assert.equal(b,original[i],'keep the same rendered controls and focus');
 assert.equal(f.book(),original[2]);assert.doesNotMatch(f.text(),/只可查看/);
 assert.match(f.text(),/仅显示前 100 种商品/);
 f.mapRead(true);assert.deepEqual(f.counts(),unchangedReads);
});

test('map settles first: food starts enabled, and a later pause disables the same buttons without rereading',async()=>{
 const f=fixture();f.mapRead(true);await f.readShelf();
 assert.deepEqual(f.regular().map(b=>b.disabled),[false,false]);
 assert.doesNotMatch(f.text(),/只可查看/);
 f.mapRead(false);
 assert.deepEqual(f.regular().map(b=>b.disabled),[true,true]);
 assert.match(f.text(),/只可查看/);
 assert.deepEqual(f.counts(),unchangedReads);
});

test('pending confirmation is not duplicated and neither kind of stale action starts use for another role',async()=>{
 const f=fixture({pending:true});await f.readShelf();
 const old=f.regular()[0],previous=f.confirmation();
 assert.equal(previous.disabled,true);
 f.mapRead(true);f.mapRead(true);
 assert.equal(old.disabled,true,'pending use continues to block fresh consumption');
 assert.equal(f.confirmation(),previous);
 assert.equal(previous.disabled,false,'the existing same-role confirmation can become available again');
 assert.match(f.text(),/上一次使用待确认/);
 assert.deepEqual(f.counts(),unchangedReads);
 f.mapRead(true,actorB);
 assert.equal(old.disabled,true);
 assert.equal(previous.disabled,true);
 await old.onclick();await previous.onclick();
 assert.deepEqual(f.counts(),unchangedReads,'stale callbacks and repeated map reads do not use or refresh inventory');
});
