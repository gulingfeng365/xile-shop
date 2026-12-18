import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {act,create,quote,view,RuleError} from '../../society/model.mjs';
import {address,isMarketStock,industries} from '../../../site/city2d-jobs.js';

const source=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const start=source.indexOf("   el(body,'h3',towns[city]+'商铺');");
const end=source.indexOf('   });',source.indexOf('    },data.paused||!f.stock)',start))+6;
assert.ok(start>=0&&end>start,'original 市集→商铺 renderer');
const draw=new Function('ctx','with(ctx){'+source.slice(start,end)+'}');
const city=0, firm=10, actor='isolated-stale-reader', shopper='isolated-last-buyer';
assert.equal(isMarketStock(firm),true);
assert.equal(address(city,firm).id,'district-0-10');
function fixture(issue){
 const state=create(Date.UTC(1995,0,2)), shop=state.firms[firm], requests=[];
 shop.stock=1;
 const old=quote(shop), doc=()=>({nodes:[],contains(node){return this.nodes.includes(node)}});
 const node=(type,text)=>({type,textContent:text,disabled:false});
 const pending=issue==='failed-read';
 const c={world63OwnerPlay:true,city,towns:['喜乐城'],isMarketStock,industries,tab:5,dialog:{open:true},
  body:doc(),el(parent,type,label){const n=node(type,label);parent.nodes.push(n);return n},
  card(name,detail){
   const row=doc();row.name=name;row.nodes.push(node('p',detail));
   row.querySelector=tag=>row.nodes.find(n=>n.type===tag);
   c.body.nodes.push(row);return row
  },
  button(row,title,onclick,disabled){const b=node('button',title);b.disabled=disabled;b.onclick=onclick;row.nodes.push(b);return b},
  action(){assert.fail('formal path must use the original guarded quote action')},
  render(){c.body.nodes=[];draw(c)},
  get firms(){const current=[];current[firm]=c.data.firms[firm];return current},
  async sync(command){
   requests.push(command?.type??'GET');
   if(command){
    assert.deepEqual(command,{type:'shop',firm,price:old},'original action and pricing unchanged');
    try{act(state,actor,command)}catch(e){assert.ok(e instanceof RuleError);return {error:e.message}}
    assert.fail('stale buy should be rejected by the existing rules')
   }
   if(pending)return {error:'连接失败'};
   c.data=view(state,actor,[city]);c.render();return c.data
  }};
 c.data=view(state,actor,[city]);c.render();
 if(issue==='requote') shop.stock=5;
 else if(issue==='closed')shop.open=false;
 else assert.equal(act(state,shopper,{type:'shop',firm,price:old}),-old,'another client bought the actual last unit');
 const row=c.body.nodes.find(x=>x.name===shop.name), buy=row.querySelector('button');
 return {c,row,buy,shop,requests,state};
}
test('formal 市集→商铺 refreshes after the original shop rule rejects a stale quote; it never orders again',async()=>{
 const f=fixture('sold-out'),cash=f.shop.cash;
 assert.match(f.row.querySelector('p').textContent,/余 1 份/);
 assert.equal(f.buy.disabled,false);
 await f.buy.onclick();assert.deepEqual(f.requests,['shop','GET']);
 const fresh=f.c.body.nodes.find(x=>x.name===f.shop.name);
 assert.match(fresh.querySelector('p').textContent,/余 0 份/);
 assert.equal(fresh.querySelector('button').textContent,'已售罄');
 assert.equal(fresh.querySelector('button').disabled,true);
 assert.equal(f.shop.cash,cash);assert.equal(f.state.people[actor].bag[firm]??0,0);
});
test('closed shops disappear after the original read; read failure does not invent a sold-out result',async()=>{
 const c=fixture('closed');await c.buy.onclick();assert.deepEqual(c.requests,['shop','GET']);
 assert.equal(c.c.body.nodes.some(x=>x.name===c.shop.name),false);
 const fail=fixture('failed-read');await fail.buy.onclick();await fail.buy.onclick();
 assert.deepEqual(fail.requests,['shop','GET']);
 assert.equal(fail.buy.disabled,true);
 assert.equal(fail.buy.textContent,'报价待确认');
 assert.match(fail.row.querySelector('p').textContent,/未确认/);
 assert.doesNotMatch(fail.row.querySelector('p').textContent,/售罄|余 1/);
});

test('changed quote is shown from the same shop read with no automatic confirmation',async()=>{
 const f=fixture('requote'), cash=f.shop.cash;
 await f.buy.onclick();assert.deepEqual(f.requests,['shop','GET']);
 const fresh=f.c.body.nodes.find(x=>x.name===f.shop.name);
 assert.match(fresh.querySelector('p').textContent,/余 5 份/);
 assert.equal(fresh.querySelector('button').disabled,false);
 assert.equal(fresh.querySelector('button').textContent,'购买 · '+quote(f.shop)+' 元');
 assert.equal(f.shop.cash,cash);
 assert.equal(f.state.people[actor].bag[firm]??0,0);
});
