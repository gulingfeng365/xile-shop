import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const m=read('city2d-market.js'),s=read('city2d-society.js');
const live=m.slice(m.indexOf(' const rel=data.me.marketBonds'),m.lastIndexOf('\n}'));
assert.match(s,/marketCard\(\{city,data,button,card,el,dialog,travel,counter,selected:selectedStand,formalCurrency:world63OwnerPlay\}\)/);
const render=Function('data','city','selected','formalCurrency','card','el','button','counter',live);
function run(formalCurrency,available){
 const rows=[],controls=[],commands=[];
 const offer=Object.freeze({index:1,item:'青梨',price:7,name:'旧摊主',label:'果品',available});
 const data=Object.freeze({me:{},bazaars:{4:[offer]},paused:false});
 render(data,4,1,formalCurrency,(title,copy)=>rows.push({title,copy}),()=>{},
  (_,label,click,disabled)=>controls.push({label,click,disabled}),(...args)=>commands.push(args));
 return {rows,controls,commands};
}
test('正式摊位详情沿用原报价，显示联邦币；试玩与休摊状态保持原样',()=>{
 const f=run(true,true),p=run(false,true),closed=run(true,false);
 assert.equal(f.rows[0].copy,'青梨 · 7 联邦币 / 份 · 可购 · 交情 0');
 assert.equal(p.rows[0].copy,'青梨 · 7 元 / 份 · 可购 · 交情 0');
 assert.equal(closed.rows[0].copy,'青梨 · 7 联邦币 / 份 · 休摊 · 交情 0');
 assert.equal(closed.controls[0].disabled,true);
 assert.deepEqual(closed.commands,[]);
 f.controls[0].click();p.controls[0].click();
 assert.deepEqual(f.commands,[['buy',{city:4,index:1,price:7,item:'青梨'},'produce']]);
 assert.deepEqual(f.commands,p.commands);
});
