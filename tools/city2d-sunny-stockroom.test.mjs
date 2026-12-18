import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const chunk=(src,first,last)=>{const i=src.indexOf(first),j=src.indexOf(last,i+first.length);if(i<0||j<0)throw Error('missing scope');return src.slice(i,j);};
const variants=[
 [true,2,'service',{},true],
 [false,2,'service',{},false],
 [true,1,'service',{},false],
 [true,3,'service',{},false],
 [true,2,'exit',{},false],
 [true,2,'service',{closed:true},false],
 [true,2,'service',{firm:23},false],
 [true,2,'service',{plotId:'road-000'},false],
];
function cases(src,enterprise,check){
 const mf=chunk(enterprise,'const sunnyMallId=','export const sunnyShowcase')+chunk(enterprise,'export function sunnyMallFloor','export function showcaseLight').replace('export ','');
 const gf=chunk(src,'const officialSunnyStockroom=','function enterFloor');
 const desk=chunk(src,'function desk(){','  if(world63OwnerPlay&&sunnyMallFloor(lot,floor)');
 const invoke=new Function('world63OwnerPlay','floor','world','here','near','$','button','modal',mf+gf+desk+'return false;}\nreturn desk();');
 for(const [formal,level,spot,props,yes] of variants){
  const nodes={title:{},body:{},visit:{},rides:{replaceChildren(...x){this.children=x;}}};
  const lot={plotId:'road-965959729',name:'晴日商场',use:'retail',...props};
  let shown=0;
  const x=invoke(formal,level,{venues:new Map([[lot.plotId,lot]])},()=>lot.plotId,()=>spot,k=>nodes[k],label=>({label}),{showModal(){shown++},close(){}});
  check(shown===Number(yes));
  if(yes){check(nodes.title.textContent==='晴日商场 · 二楼仓库');check(nodes.body.textContent.includes('暂未开放正式岗位'));check(nodes.visit.hidden===true);check(nodes.rides.children.length===1&&nodes.rides.children[0].label==='关闭');}
  else{check(x===false);check(nodes.body.textContent===undefined);}
 }
 check(src.includes("正确完成获得 12 券"));check(src.includes("晴日商场 · 一楼导览"));
}
test('official sunny mall stockroom only closes; trial and other sites keep normal dispatch',()=>{
 cases(read('../site/city2d.js'),read('../site/city2d-enterprise.js'),x=>assert.ok(x));
});
