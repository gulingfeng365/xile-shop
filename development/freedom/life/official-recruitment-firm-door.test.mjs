import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create} from '../../society/model.mjs';
import {baseFirms,address,frontage,industries} from '../../../site/city2d-jobs.js';
const source=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const begin='   const districtOffice=',end='\n   if(tab===1){\n    s.jobs.forEach';
assert.equal(source.split(begin).length,2);
const callback=new Function('firm','f','r','s','visit','button','city','sector','dialog','travel','frontage',
 source.slice(source.indexOf(begin),source.indexOf(end,source.indexOf(begin))));
function draw(firm,f){
 const {city,sector}=f,buttons=[],routes=[];
 callback(firm,f,{},industries[sector],(c,k)=>routes.push(address(c,k)),(_,label,click)=>buttons.push({label,click}),
  city,sector,{close(){}},target=>routes.push(target),frontage);
 assert.equal(routes.length,0);
 buttons.forEach(b=>b.click());
 return {labels:buttons.map(b=>b.label),ids:routes.map(q=>q.id)};
}
test('the original municipal workplace keeps its real district door even when it has branches',()=>{
 const original=create(0).firms[9];
 assert.deepEqual([original.city,original.sector],[0,9]);
 assert.match(original.name,/营造社/);
 const base=draw(9,original);
 assert.deepEqual(base,{labels:['前往营造社'],ids:['district-0-9']});
 // A read-only render fixture, not an expansion, owner change or ledger entry.
 // The model appends only new sites to the base unit; its district address remains.
 assert.deepEqual(draw(9,{...original,sites:[0,1]}),{labels:['前往营造社','分店 1','分店 2'],ids:['district-0-9','front-0-0','front-0-1']});
 // Newly registered units get their actual first frontage at creation.
 assert.deepEqual(draw(baseFirms,{...original,registry:'fixture',sites:[2,3]}),{labels:['前往总店','分店 1'],ids:['front-0-2','front-0-3']});
});
