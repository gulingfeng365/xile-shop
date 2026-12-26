import {farmPanel} from '../site/city2d-farm-panel.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';

// Minimal DOM fixture for inventory projections. No simulated network or banking.
function panel(firm,basket,account){
 const all=[];
 const el=(root,tag,textContent='')=>{
  const node={tag,textContent,isConnected:true,style:{},children:[],
   setAttribute(){},append(x){this.children.push(x)},getContext(){return null},
   replaceChildren(){for(const x of this.children)x.isConnected=false;this.children=[]}};
  if(tag==='select')Object.defineProperty(node,'value',{get(){return this.chosen??this.children[0]?.value},set(x){this.chosen=x}});
  if(root)root.append(node);
  all.push(node);
  return node;
 };
 const firms=[];firms[10]={city:0,sector:10,open:true,cash:100,stock:0,...firm};
 const old=globalThis.document;
 try{
  globalThis.document={createElement:tag=>el(null,tag)};
  farmPanel({city:0,scope:'test',dialog:{open:true},el,
   data:{me:{basket},firms,farmAccess:{scope:'test'},account},
   button:(root,label,click,disabled)=>Object.assign(el(root,'button',label),{click,disabled}),
   card:()=>el(null,'article')});
  return {text:()=>all.filter(n=>n.isConnected).map(n=>n.textContent).join(' '),
   select:name=>{const x=all.find(n=>n.tag==='select');x.value=name;x.onchange()},
   enabled:label=>all.some(n=>n.isConnected&&n.tag==='button'&&n.textContent.startsWith(label)&&!n.disabled)};
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old}
}
test('seed shortage, reserve alternative, insufficient deposit and frozen accounts',()=>{
 const shortage=panel({farmProduce:{番茄:4}},{南瓜:1},{deposit:50});
 shortage.select('南瓜');
 assert.match(shortage.text(),/南瓜 · 40 分钟 · 仅可留种/);
 assert.match(shortage.text(),/青梨 · 55 分钟 · 缺种/);
 assert.equal(shortage.enabled('购种并播种'),false);
 assert.equal(shortage.enabled('用菜篮'),true);
 const stocked=panel({farmProduce:{番茄:5}},{},{deposit:8});
 stocked.select('南瓜');
 assert.match(stocked.text(),/回购库存补种/);
 assert.match(stocked.text(),/还差 1 联邦币/);
 assert.equal(stocked.enabled('购种并播种'),false);
 stocked.select('土豆');assert.equal(stocked.enabled('购种并播种'),true);
 const frozen=panel({stock:1},{苹果:1},{deposit:100,frozen:1});
 assert.equal(frozen.enabled('购种并播种'),false);
 assert.equal(frozen.enabled('出售'),false);
 frozen.select('苹果');assert.equal(frozen.enabled('用菜篮'),true);
});
test('show the actual affordable sale quantity, enforce individual trade cap',()=>{
 const low=panel({cash:7},{苹果:5},{deposit:0});
 assert.match(low.text(),/现可收购 2 份/);
 assert.equal(low.enabled('出售 2 份 · +6'),true);
 assert.equal(low.enabled('出售 5 份'),false);
 assert.equal(low.enabled('留种 1 份'),false);
 const dry=panel({cash:1},{苹果:2},{deposit:0});
 assert.match(dry.text(),/收购资金不足/);
 assert.equal(dry.enabled('出售'),false);
 const large=panel({cash:300},{黄豆:49},{deposit:0});
 assert.equal(large.enabled('出售 20 份 · +80'),true);
 assert.match(large.text(),/每次最多出售 20 份/);
});
