import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const offset=source.indexOf("for(const [type,label,price] of [['registerCar'");
const end=source.indexOf('});return',offset);
assert.ok(offset>=0&&end>offset);
const original=source.slice(offset,end);
const render=Function('q','city','model','offer','row','el','towns','name','yuan','funds','data','action','button',original);
function panel(dealer,price=100,offer='1/0/rentCar/100',frozen=false){
 const labels=[],buttons=[];
 const data=Object.freeze({account:Object.freeze({frozen}),firms:Object.freeze({20:dealer,8:{open:true,sealed:0}})});
 render({daily:price,total:500},1,0,offer,{},(_,tag,label)=>labels.push(label),['测试城市','报价城市'],'测试车',String,1000,data,
  (_,label,command,args,disabled)=>buttons.push({label,command,args,disabled}),(_,label)=>labels.push(label));
 return {labels,buttons};
}
test('仅当前车行已停业或查封时禁用日租确认，报价和命令不改',()=>{
 for(const dealer of [{open:false,sealed:0},{open:true,sealed:7}]){
  const p=panel(Object.freeze(dealer));
  assert.ok(p.labels.includes('车行暂停营业，此报价不能确认。'));
  assert.deepEqual(p.buttons,[{label:'确认支付 100',command:'rentCar',args:{model:0,price:100,city:1},disabled:true}]);
 }
});
test('缺少营业证据不报停业，价格变化清掉旧确认，新价和冻结门保留',()=>{
 for(const dealer of [undefined,{}, {open:true,sealed:0},{open:true,sealed:'unknown'}]){
  const p=panel(dealer);
  assert.equal(p.labels.some(l=>l.includes('暂停营业')),false);
  assert.equal(p.buttons[0].disabled,false);
 }
 assert.deepEqual(panel({open:true,sealed:0},101).buttons,[]);
 const p=panel({open:true,sealed:0},101,'1/0/rentCar/101',true);
 assert.equal(p.buttons[0].args.price,101);assert.equal(p.buttons[0].disabled,true);
});
test('不是日租的确认流程不被此窄补丁扩大',()=>{
 const p=panel({open:false,sealed:0},100,'1/0/registerCar/500');
 assert.equal(p.labels.some(l=>l.includes('暂停营业')),false);
 assert.deepEqual(p.buttons,[{label:'确认支付 500',command:'registerCar',args:{model:0,price:500,city:1},disabled:false}]);
});
