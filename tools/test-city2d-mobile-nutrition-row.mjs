import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const a=source.indexOf(' function renderOfficialRows()'),z=source.indexOf(' async function useOfficial(',a);
assert.ok(a>=0&&z>a);
const render=Function('fixture',[
 'const {shelf,make,useButton,officialRows,nutrition,canConsume,officialUse}=fixture;',
 "const activeScope=()=>null,notebook={current:()=>false},key='',notebookKey='owned-notebook',notebookEligible=()=>true;",
 "const useOfficial=()=>{throw Error('Layout test must never use an item')};",
 source.slice(a,z),'renderOfficialRows()'
].join('\n'));

function rows({allowed=true,pending=false}={}){
 const node=(tag,text='')=>({tag,text,className:'',children:[],replaceChildren(){this.children=[]}});
 const candidates={ul:node('ul'),'[data-official-actions]':node('div'),'[data-nutrition-status]':node('p')};
 const make=(parent,tag,text)=>{const el=node(tag,text);parent.children.push(el);return el};
 const useButton=(parent,text,callback,disabled)=>Object.assign(make(parent,'button',text),{disabled});
 render({
  shelf:{querySelector:selector=>candidates[selector]},make,useButton,
  officialRows:[
   {id:'fixture-food',name:'饭团',quantity:2},{id:'fixture-drink',name:'果汁',quantity:1},
   {id:'notes',name:'旅行笔记本',quantity:1},{id:'fixture-keepsake',name:'纪念书签',quantity:3}
  ],
  nutrition:{kinds:{'fixture-food':'food','fixture-drink':'drink'}},
  officialUse:{pending:()=>pending,busy:()=>false},canConsume:()=>allowed
 });
 return {items:candidates.ul.children,actions:candidates['[data-official-actions]'].children};
}

test('only known ordinary food/drink rows get the compact row layout',()=>{
 const {items:[food,drink,book,bookmark],actions}=rows();
 for(const [row,label,action] of [[food,'饭团 × 2','吃一份'],[drink,'果汁 × 1','喝一份']]){
  assert.equal(row.className,'backpackNutritionRow');
  assert.deepEqual(row.children.map(e=>[e.tag,e.text]),[['span',label],['button',action]]);
  assert.equal(row.children[1].disabled,false);
 }
 assert.equal(book.className,'');assert.equal(book.text,'旅行笔记本 × 1');
 assert.equal(book.children[0].text,'拿出旅行笔记本');
 assert.equal(bookmark.className,'');assert.equal(bookmark.children[0].text,' · 仅查看');
 assert.equal(actions.length,0);
});

test('compact styling does not unlock unavailable food or alter the separate retry',()=>{
 const {items,actions}=rows({allowed:false,pending:true});
 assert.ok(items.slice(0,2).every(row=>row.children[1].disabled));
 assert.equal(actions[0].text,'确认上一次使用（不重复扣除）');
 assert.equal(actions[0].disabled,true);assert.equal(actions[0].className,'');
});

test('compact CSS is tap-device only, wraps narrow labels, preserves 44px targets',()=>{
 const media=css.match(/@media \(pointer:coarse\) and \(max-width:680px\), \(pointer:coarse\) and \(orientation:landscape\) and \(max-height:500px\)\{([\s\S]*?)(?:\n\})/g)?.find(block=>block.includes('backpackNutritionRow'));
 assert.ok(media);
 assert.match(media,/#officialMapBackpack>ul>li\.backpackNutritionRow\{[^}]*flex-wrap:wrap/);
 assert.match(media,/\.backpackNutritionRow>span\{[^}]*overflow-wrap:anywhere/);
 assert.match(media,/\.backpackNutritionRow>button\{[^}]*width:auto;min-width:44px;min-height:44px/);
 assert.equal(css.split('backpackNutritionRow').length-1,3);
});
