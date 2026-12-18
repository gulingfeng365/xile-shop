import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const extract=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<0)throw Error('missing branch');return s.slice(i,j)};
function verify(s,ok){
 const p=extract(s,'const officialSunnyStockroom','function enterFloor');
 const desk=extract(s,'  if(lot.sector!=null)add(\'岗位与企业\'','  const note=t');
 const run=new Function('world63OwnerPlay','lot','floor','society','room','national','add','$','modal',p+desk+'return "trial-or-other";');
 for(const id of ['road-965876419','road-965959729','road-another'])for(const formal of [true,false])for(const floor of [1,2])for(const sector of [null,0,4]){
  const n={title:{},body:{}};const out=[];let called=null;
  const lot={plotId:id,use:'retail',name:'晴日商场',sector,firm:'fixture',city:0};
  const ret=run(formal,lot,floor,{open:(...x)=>{called=x}}, {},true,(name,action)=>out.push([name,action]),k=>n[k],{close(){}});
  const hit=formal&&floor===2&&id!=='road-another';ok((ret!=='trial-or-other')===hit);
  if(hit)ok(sector===null?n.body.textContent.includes('暂未开放'):n.body.textContent.includes('已登记'));
  else ok(n.body.textContent===undefined);
  if(sector===null)ok(out.length===0);
  else {ok(out.length===1&&out[0][0]==='岗位与企业');out[0][1]();ok(JSON.stringify(called)===JSON.stringify([0,sector,'fixture']));}
 }
}
test('both identified official stockrooms avoid vouchers and keep real employment actions',()=>verify(readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),x=>assert.ok(x)));
