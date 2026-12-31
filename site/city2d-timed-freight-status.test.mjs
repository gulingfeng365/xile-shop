import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./city2d-society.js',import.meta.url),'utf8');
const start=source.indexOf('   if(f.freight!=null){\n    // Existing freight is a scheduled business record');
const finish=source.indexOf("\n   }",start)+5;
assert.ok(start>=0&&finish>start,'real status row');
const draw=new Function('f','firms','data','r','el',source.slice(start,finish));
const describeTimedFreight=(freight,firms,tick)=>{const rows=[];draw({freight},firms,{tick},{},(_r,kind,value)=>{assert.equal(kind,'p');rows.push(value)});assert.ok(rows.length<=1);return rows[0]??'';};
const firms=[{sector:8,name:'运输站'},{sector:7,name:'厂'}];
test('scheduled dispatch and delay make no physical or arrival claim',()=>{
 assert.equal(describeTimedFreight({carrier:0,delayed:false,due:12},firms,10),'运输站 承运 · 计时在途 · 预计 2 班后处理送达 · 非实体路线证明');
 assert.match(describeTimedFreight({carrier:0,delayed:true,due:12},firms,10),/计时延误/);
});
test('due and overdue do not produce negative shift or confirmed arrival',()=>{
 for(const tick of [12,19]){const s=describeTimedFreight({carrier:0,delayed:false,due:12},firms,tick);assert.match(s,/预计时间已到，尚未确认到货/);assert.doesNotMatch(s,/-\d/)}
});
test('unknown carriers, unknown time and malformed data are explicit',()=>{
 for(const order of [{carrier:9,delayed:false,due:12},{carrier:1,delayed:false,due:12},{carrier:0,due:12},{carrier:0,delayed:false,due:NaN},[]])assert.match(describeTimedFreight(order,firms,10),/待核实/);
 assert.match(describeTimedFreight({carrier:0,delayed:false,due:12},firms,NaN),/待核实/);
 assert.equal(describeTimedFreight(null,firms,10),'');
});
