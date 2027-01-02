// Static source seam only. No game, owner API, D1, map update or browser is run.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),same=equal;
let visits=0,mode='normal';const p=[12.5,28.25],lot={id:'public-lot',district:'district',spec:{levels:2},point:[100,200],rect:[80,80,120,120]},old={lot,pose:{level:2,point:p}};
function visit(scope,l,level,q){const count=++visits; if(mode==='missing'&&count===2)return null;return{pose:()=>({x:q[0],y:q[1],plan:{wall:mode==='plan'&&count===2?1:0},visibleUnits:mode==='grant'&&count===2?['other']:[]})}}
const source=readFileSync(new URL('../pose-host.mjs',import.meta.url),'utf8');
const start=source.indexOf('function reenter('),end=source.indexOf('\n\n  // Only createNationalMap',start);
assert(start>=0&&end>start);
const frame=source.slice(start,end);
assert(source.includes("check(same(a.point,p)&&same(b.point,p),'changed-source-door')"));
assert(source.includes("if(lot)check(indoor&&same(indoor,old.pose.point),'changed-map-interior')"));
assert(source.includes("indoor??position,old.pose.district"));
assert(!source.includes("indoor??lot?.point??position"));
assert(source.includes("records=rows;grounds=nextGrounds;transition=null"));
const reenter=Function('equal','same','visit',frame+';return reenter;')(equal,same,visit);

assert.deepEqual(reenter('same',old,structuredClone(lot)),p);for(const m of ['missing','plan','grant']){visits=0;mode=m;assert.equal(reenter('same',old,structuredClone(lot)),null)}mode='normal';assert.equal(reenter('same',old,{...lot,point:[120,220]}),null);assert.equal(reenter('same',old,{...lot,spec:{levels:3}}),null);assert.equal(reenter('same',old,{...lot,id:'new'}),null); console.log('static frame seam: 7/7');