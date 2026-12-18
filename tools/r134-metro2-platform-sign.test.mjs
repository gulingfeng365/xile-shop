// node --experimental-vm-modules --test tools/r134-metro2-platform-sign.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),mods=new Map();
function module(n){if(!mods.has(n))mods.set(n,new vm.SourceTextModule(read(n),{identifier:n}));return mods.get(n)}
async function load(n){const m=module(n);if(m.status==='unlinked')await m.link(p=>module(p.replace(/^\.\//,'').split('?')[0]));
 if(m.status==='linked')await m.evaluate();return m.namespace}
const {subwayScene}=await load('city2d-boulevard.js');
const {metro2Gate,metro2Cycle,metro2Stops}=await load('city2d-corridors.js');
function paint(name,phase,city=0){
 const labels=[];
 const ctx=new Proxy({orbit:0,fillText(text,x,y){labels.push({text,x,y,font:this.font})}},
  {get(o,k){return k in o?o[k]:()=>{}}});
 subwayScene(ctx,{name,city,rail:false},100,phase);return labels;
}
test('only the two official metro pilot halls point to the real platform and its actual destination',()=>{
 const lead=[1000,(metro2Cycle/2)/50+1000];
 for(const [i,name] of metro2Stops.entries()){
  const other=metro2Stops[1-i];
  for(const clock of [null,lead[i],lead[1-i]]){
   const labels=paint(name,clock),plaque=labels.find(l=>l.x===178&&l.y===445);
   assert.ok(plaque);
   assert.equal(plaque.text,'往 '+other+' ↗');
   assert.ok(metro2Gate.x>plaque.x&&metro2Gate.y<plaque.y,'the fixed arrow points toward the real service marker');
   assert.ok(labels.some(l=>l.text==='出口  A　↑'),'street exit keeps its original visual');
   assert.equal(labels.some(l=>l.text==='站内换乘 →'),false);
   const board=labels.find(l=>l.x===420&&l.y===113)?.text;
   if(clock===null)assert.equal(board,'时钟同步中');
   else if(clock===lead[i])assert.equal(board,'列车已停稳 · 请上车');
   else assert.match(board,/^下一班列车/);
  }
 }
 assert.ok(paint('银杏路',undefined).some(l=>l.text==='站内换乘 →'),'legacy is untouched');
 assert.ok(paint('湖畔公园',1000).some(l=>l.text==='站内换乘 →'),'another station is untouched');
});
