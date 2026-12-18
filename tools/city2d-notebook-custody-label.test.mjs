// Pure UI regression via the current local notebook controller. No live read or action.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const pocket=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const part=(left,right)=>{
 const start=pocket.indexOf(left),end=pocket.indexOf(right,start+left.length);
 assert.ok(start>=0&&end>start,left);
 return pocket.slice(start,end)
};
const vars=part(' let notebookButton=null,',' let key=');
const controls=part(' function clearNotebook(){',' function set(item){');
const shelfCode=part(' const activeScope=()=>officialIdentity();',' async function useOfficial(');
const refreshCode=part(' async function refreshShelf(){',' if(official){\n  open.hidden=');
function node(tag,textContent=''){
 return {tag,textContent,children:[],attrs:{},isConnected:true,hidden:false,
  setAttribute(k,v){this.attrs[k]=v},append(n){this.children.push(n)},
  replaceChildren(){for(const n of this.children){n.isConnected=false;n.replaceChildren()}this.children=[]}}
}
function fixture(){
 const list=node('ul'),status=node('p'),retry=node('button'),actions=node('section'),nutritionStatus=node('p');
 const shelf={querySelector:s=>({'ul':list,'[role=status]':status,'[data-shelf-refresh]':retry,
  '[data-official-actions]':actions,'[data-nutrition-status]':nutritionStatus})[s]};
 const make=(host,tag,label)=>{const e=node(tag,label);host.append(e);return e};
 return new Function('list','shelf','make',`
 const AbortController=class {signal={};abort(){}};
 const AbortSignal={timeout:()=>({}),any:()=>({})};
 const first='a'.repeat(64),document={hidden:false},dialog={open:true};
 let scope=first,owns=false,eligible=true,key='',held=false,shown=false,load,take,stock;
 let completedUse='',feedbackScope=null,nutrition=null,officialRows=[],notices=[];
 const notebookKey='owned-notebook',pad={},canvas={dataset:{}};
 const officialIdentity=()=>scope,notebookEligible=()=>eligible,officialCanConsume=()=>true;
 const officialUse={pending:()=>null,busy:()=>false},notice=msg=>notices.push(msg);
 const reset=()=>{held=false},set=item=>{key=item};
 const notebook={current:()=>owns,reset:()=>{owns=false},hold:()=>new Promise(resolve=>{take=ok=>{owns=ok;resolve(ok)}})};
 const readOfficialNutrition=async()=>null;
 const fetchOfficialBackpack=()=>new Promise(resolve=>{
  stock=(known=true)=>resolve({items:known?[{id:'notes',name:'纸上旅行笔记本',quantity:1}]:[],truncated:false})
 });
 ${vars}
 ${controls}
 ${shelfCode}
 ${refreshCode}
 const row=()=>list.children[0]?.children??[];
 const button=()=>row().find(c=>c.tag==='button');
 return {refresh:refreshShelf,stock:known=>stock(known),take:ok=>take(ok),
  badge:()=>row().find(c=>Object.hasOwn(c.attrs,'data-notebook-custody'))?.textContent.trim().slice(2),
  click:()=>button().onclick(),button,hand:()=>key,notices,
  changed(){scope='b'.repeat(64);syncNotebookControl()},restore(){scope=first;syncNotebookControl()},
  expire(){owns=false;syncNotebookControl()},clear:clearNotebook};
 `)(list,shelf,make)
}
async function latest(f,known=true){const reading=f.refresh();f.stock(known);await reading;}

test('a confirmed note shows only the verified held or stowed text; the original button still acts',async()=>{
 const f=fixture();
 await latest(f);
 assert.equal(f.badge(),'已收纳');
 assert.equal(f.button().textContent,'拿出旅行笔记本');
 const choice=f.click();
 assert.equal(f.badge(),'归属待核对');
 assert.equal(f.button().disabled,true);
 f.take(true);await choice;
 assert.equal(f.hand(),'owned-notebook');
 assert.equal(f.badge(),'手持');
 assert.equal(f.button().textContent,'收起旅行笔记本');
 await f.click();
 assert.equal(f.hand(),'');
 assert.equal(f.badge(),'已收纳');
});
test('a shelf snapshot requested before a failed verification does not label the note stowed',async()=>{
 const f=fixture();await latest(f);
 const choice=f.click(),older=f.refresh();
 f.take(false);await choice;f.stock();await older;
 assert.equal(f.hand(),'');
 assert.equal(f.badge(),'归属待核对');
 assert.ok(f.notices.length>0);
 await latest(f);
 assert.equal(f.badge(),'已收纳');
 await latest(f,false);
 assert.equal(f.badge(),undefined);
});
test('an expired hold or another displayed role cannot claim a trusted custody badge',async()=>{
 const f=fixture();await latest(f);
 const choice=f.click();f.take(true);await choice;
 assert.equal(f.badge(),'手持');
 f.expire();
 assert.equal(f.badge(),'归属待核对');
 assert.equal(f.hand(),'owned-notebook');
 f.clear();
 assert.equal(f.badge(),'归属待核对');
 await latest(f);assert.equal(f.badge(),'已收纳');
 f.changed();assert.equal(f.badge(),'归属待核对');
 assert.equal(f.button().hidden,true);
 f.restore();assert.equal(f.badge(),'归属待核对');
 await latest(f);assert.equal(f.badge(),'已收纳');
});
