import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const f=s.slice(s.indexOf(' function syncRegisteredHand'),s.indexOf(' function refreshKit'));
for(const [tool,packed,busy,name,checked] of [['lantern',false,false,'纸灯笼','lantern'],['lantern',true,false,'空手',''],['lantern',false,true,'原装备',null],[null,false,false,'折叠伞',null]]){
 test(name+' '+tool,()=>{
 const label={textContent:'原装备'},slot={querySelector:q=>q==='span'?label:busy};
 const grid={children:['','lantern','flute'].map(item=>({dataset:{item},getAttribute(){return this.pressed},setAttribute(k,v){this.pressed=v}}))};
 const sync=Function('grid','free','byId','cabinetTool','loanItemName','notebookKey',f+';return syncRegisteredHand')(grid,()=>!busy,()=>({querySelector:()=>slot}),id=>id&&{id},q=>q.tool?'纸灯笼':'折叠伞','book');
 sync({tool,firm:0,packed},'');
 assert.equal(label.textContent,name);
 assert.deepEqual(grid.children.filter(b=>b.pressed==='true').map(b=>b.dataset.item),checked===null?[]:[checked])
 })
}
