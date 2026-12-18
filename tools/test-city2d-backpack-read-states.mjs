import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const part=(a,b)=>{
 const i=source.indexOf(a),j=source.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i);
 return source.slice(i,j);
};
const render=part(' function renderOfficialRows(){',' async function useOfficial(');
const refresh=part(' async function refreshShelf(){',' if(official){');
const build=Function('box',[
 'const {shelf,dialog,make,ownerCollection,fetchOfficialBackpack}=box;',
 'const readOfficialNutrition=async()=>null,canConsume=()=>true,activeScope=()=>box.scope;',
 'const officialUse={pending:()=>null,busy:()=>false},notebook=null;',
 "const AbortController=class{signal={};abort(){}},AbortSignal={any:()=>null,timeout:()=>null};",
 "let load=null,officialRows=[],nutrition=null,completedUse='',feedbackScope=undefined;",
 render,refresh,'return refreshShelf;'
].join('\n'));

function fixture(scope='synthetic-role'){
 const node=(textContent='')=>({textContent,children:[],replaceChildren(){this.children=[]}});
 const list=node(),status=node(),retry={disabled:false},calls=[];
 const elements={ul:list,'[role=status]':status,'[data-shelf-refresh]':retry,
  '[data-official-actions]':node(),'[data-nutrition-status]':node()};
 const box={scope,list,status,retry,calls,dialog:{open:true},shelf:{querySelector:s=>elements[s]},applied:0,
  ownerCollection:{clear(){},set(){box.applied++}},
  make(host,_tag,text){const el=node(text); host.children.push(el); return el},
  fetchOfficialBackpack(){return new Promise((done,fail)=>calls.push({done,fail}))}
 };
 box.refresh=build(box);return box;
}
const reply=(items=[])=>({items, ownerCollection:[]});
const loading='正在读取官网商品…';

test('loading is not an empty backpack; completed empty and failed reads differ',async()=>{
 const f=fixture(),first=f.refresh();
 assert.equal(f.status.textContent,loading);assert.equal(f.list.children.length,0);
 f.calls[0].done(reply());await first;
 assert.equal(f.status.textContent,'');assert.match(f.list.children[0].textContent,/当前没有/);
 const second=f.refresh();
 f.calls[1].fail(new Error('fixture failed'));await second;
 assert.equal(f.status.textContent,'暂时无法读取官网商品，请重试。');
 assert.equal(f.list.children.length,0);assert.equal(f.retry.disabled,false);
});

test('a completed read for a superseded role leaves an explicit retry, not endless loading',async()=>{
 const f=fixture(null),read=f.refresh();
 f.scope='synthetic-confirmed-role';
 f.calls[0].done(reply([{id:'fixture-keepsake',name:'过期样本',quantity:1}]));
 await read;
 assert.equal(f.status.textContent,'角色状态已更新，请刷新官网商品。');
 assert.equal(f.list.children.length,0);assert.equal(f.retry.disabled,false);assert.equal(f.applied,0);
});

test('an older request cannot overwrite the newer active loading indicator',async()=>{
 const f=fixture(null),first=f.refresh();
 f.scope='synthetic-confirmed-role';const second=f.refresh();
 f.calls[0].done(reply());await first;
 assert.equal(f.status.textContent,loading);
 assert.equal(f.retry.disabled,true);
 f.calls[1].done(reply());await second;
 assert.equal(f.status.textContent,'');assert.equal(f.retry.disabled,false);
 assert.equal(f.applied,1);
});
