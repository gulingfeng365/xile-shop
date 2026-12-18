import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const manifest=JSON.parse(file('development/release-checkpoints/r134-federal-market-card-recipe.json'));
const market=file('site/city2d-market.js'),caller=file('site/city2d-society.js');
const m=manifest.assets.find(x=>x.path==='/city2d-market.js'),c=manifest.assets.find(x=>x.path==='/city2d-society.js');
function replaceOnce(s,before,after){assert.equal(s.split(before).length,2);return s.replace(before,after)}
const oldMarket=m.hunks.reduce((s,h)=>replaceOnce(s,h.after,h.before),market);
const call=caller.split('\n').find(l=>l.includes('marketCard({city')).trim();
const oldCall=replaceOnce(call,c.hunks.at(-1).after,c.hunks.at(-1).before);
function play(source,call,formal,available){
 const head=source.match(/export function marketCard\([^\n]+/)[0].replace('export ','');
 const tier=source.slice(source.indexOf(' const rel=data.me.marketBonds'));
 const view=Function(head+'\n'+tier+'\nreturn marketCard')();
 const rows=[],buttons=[],commands=[],data={me:{},bazaars:{0:[{index:0,name:'现有摊',label:'时蔬',item:'小白菜',price:5,available}]}};
 Function('marketCard','data','world63OwnerPlay','card','button','counter','const city=0,selectedStand=0,el=()=>{},dialog={},travel=()=>{};'+call)(
  view,data,formal,(title,copy)=>rows.push(copy),(_,label,click,disabled)=>buttons.push({label,click,disabled}),
  (...args)=>commands.push(args));
 return {copy:rows[0],buttons,commands};
}
test('four cache mixes keep request/availability, only matching formal new code gets the label',()=>{
 for(const [source,listener,newFormal] of [[oldMarket,oldCall,false],[market,oldCall,false],[oldMarket,call,false],[market,call,true]]){
  const up=play(source,listener,true,true),down=play(source,listener,true,false);
  assert.match(up.copy,newFormal?/5 联邦币/:/5 元/);
  assert.equal(up.buttons[0].label,'买一份小白菜');assert.equal(down.buttons[0].disabled,true);
  assert.deepEqual(down.commands,[]);
  up.buttons[0].click();assert.deepEqual(up.commands,[['buy',{city:0,index:0,price:5,item:'小白菜'},'produce']]);
  assert.match(play(source,listener,false,true).copy,/5 元/);
 }
});
test('release recipe aligns both market imports and preserves the city job module',()=>{
 const map=manifest.assets.find(x=>x.path==='/city2d.js');
 assert.equal(map.hunks[1].after,c.hunks[0].after);
 assert.match(map.hunks[0].after,/-1b54df3-federal-market-card-db0e20e/);
 assert.match(manifest.assets[0].hunks[0].after,/-dayjob-unit-federal-market-card-db0e20e/);
 assert.equal(manifest.unchanged[0].reference,"'./city2d-everyday.js?v=w63owner2-bridge-walk-dayjob-unit'");
 assert.equal(manifest.assets.some(a=>a.path===manifest.unchanged[0].path),false);
});
