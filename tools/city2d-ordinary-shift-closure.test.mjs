import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const cardCode=source.match(/\n   if\(employer\)\{[\s\S]*?(?=\n   \}else button\(body,'去应聘')/)?.[0];
assert.ok(cardCode);
const elAndButton=source.match(/\n const el=\(root,tag,value=''\)=>\{[\s\S]*?(?=\n const card=)/)?.[0];
const actNode=source.match(/\n const action=\(root,label,type,args=\{\},disabled=false\)=>[^\n]+/)?.[0];
assert.ok(elAndButton&&actNode);
const render=Function('employer','work','data','me','jobAt','shiftMs','document','sync','card',
 elAndButton+actNode+cardCode+'\n   }');
function cards(employer,work=null,paused=false){
 const rows=[],calls=[];
 const document={createElement:tag=>({tag,disabled:false,click(){if(!this.disabled)this.onclick?.();}})};
 render(Object.freeze(employer),work&&Object.freeze(work),Object.freeze({paused}),{firm:3,role:0,xp:{}},
   ()=>({title:'操作员',duty:'本岗工作',pay:24}),1000,document,
   request=>calls.push(request),()=>({append:e=>rows.push(e)}));
 return {rows,calls};
}
const click=(result,label)=>result.rows.find(x=>x.tag==='button'&&x.textContent===label).click();

test('已入职但单位停业或查封时，接班不发送请求，原离职继续用',()=>{
 for(const employer of [{open:false,sealed:0},{open:true,sealed:2}]){
  const r=cards(employer);
  assert.ok(r.rows.some(x=>x.tag==='p'&&x.textContent==='单位已停业，暂不能接班。'));
  click(r,'接班');click(r,'离职');
  assert.deepEqual(r.calls,[{type:'quit'}]);
 }
});

test('仅停止招聘与未知状态都不冒称停业；实际暂停门独立',()=>{
 for(const employer of [{open:true,sealed:0,hiring:false},{open:true},{},{open:true,sealed:'unknown'}]){
  const r=cards(employer);
  assert.equal(r.rows.some(x=>x.textContent==='单位已停业，暂不能接班。'),false);
  click(r,'接班');assert.deepEqual(r.calls,[{type:'start'}]);
 }
 const r=cards({open:true,sealed:0},null,true);
 click(r,'接班');assert.deepEqual(r.calls,[]);
});

test('已完成的原班次不显示接班，查封仍保留正常领薪和结清操作',()=>{
 const r=cards({open:true,sealed:2,sector:1},{elapsed:1000,done:true,escrow:24,delivered:true});
 assert.equal(r.rows.some(x=>x.textContent==='接班'),false);
 assert.equal(r.rows.find(x=>x.textContent.startsWith('提前结算')).textContent,'提前结算 24 元');
 click(r,'领薪 24');click(r,'结清工资并离职 · 24 元');assert.deepEqual(r.calls,[{type:'pay'},{type:'quit',settle:true}]);
});
