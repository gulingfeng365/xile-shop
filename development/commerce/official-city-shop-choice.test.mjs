import test from 'node:test';
import assert from 'node:assert/strict';
import {cityShopOfferGroups,renderCityShopOffers} from '../../site/city2d-society.js';
import {create,act,view,quote} from '../society/model.mjs';

const listing=(name,sector,price,stock,extra={})=>({city:0,sector,name,open:true,sealed:false,price,stock,...extra});
test('scope, comparable commodity, actual quote, stock and tied lowest rank are independent of names or frontage count',()=>{
 const firms=[
  listing('店一',6,25,4,{sites:[1,2,3]}),
  listing('同名店',6,18,1),listing('同名店',6,18,8),
  listing('其它商品',7,1,1),listing('未知库存',6,1,null),
  listing('未知报价',6,null,2),listing('售罄',6,3,0),
  listing('关闭',6,2,8,{open:false}),listing('查封',6,4,8,{sealed:true}),
  listing('异地',6,5,8,{city:1}),listing('非法价格',6,-1,3),
  listing('非商品',1,1,1)
 ];
 const groups=cityShopOfferGroups(firms,0);
 const meal=groups.find(g=>g.sector===6),other=groups.find(g=>g.sector===7);
 assert.ok(meal&&other);assert.equal(meal.lowest,18);assert.equal(other.lowest,1);
 assert.deepEqual(meal.rows.map(q=>q.index),[1,2,0,4,5,6,10]);
 assert.deepEqual(meal.rows.filter(q=>q.lowest).map(q=>[q.index,q.tied]),[[1,true],[2,true]]);
 assert.equal(meal.rows.filter(q=>q.index===0).length,1,'one official firm inventory despite several frontage sites');
 assert.deepEqual(meal.rows.filter(q=>!q.available).map(q=>q.index),[4,5,6,10]);
 assert.equal(cityShopOfferGroups(firms,1)[0].lowest,5);
 assert.deepEqual(cityShopOfferGroups(firms,9999),[]);
 assert.equal(firms[0].price,25,'snapshot remains unchanged');
});
function rendered(firms,city){
 const cards=[],actions=[],texts=[],body={};
 renderCityShopOffers(firms,city,{body,card(name,detail){let box={name,detail};cards.push(box);return box},
  action(box,label,type,args){actions.push({box,label,type,args})},el(_parent,tag,text){texts.push([tag,text])}});
 return {cards,actions,texts};
}
// Execute the real existing quote/view/act owner in an isolated world. A
// manual nonlowest choice is still allowed and binds the original exact firm
// index. No official world data or new financial interface is touched.
test('real owner snapshot supplies exact current quote; either ranked store can be manually chosen using original shop action',()=>{
 const s=create(0),index=s.firms.findIndex(f=>f.city===0&&f.sector===6),base=s.firms[index];
 assert.ok(index>=0);base.open=true;base.sealed=false;base.stock=16;base.cash=6500;
 const second=s.firms.length;
 s.firms.push({...structuredClone(base),name:'isolated actual other shop',stock:2,cash:100,staff:[]});
 const before=view(s,'isolated-shop-buyer',[0]);
 const selected=cityShopOfferGroups(before.firms,0).find(g=>g.sector===6);
 const a=selected.rows.find(q=>q.index===index),b=selected.rows.find(q=>q.index===second);
 assert.equal(a.price,quote(base));assert.equal(b.price,quote(s.firms[second]));
 assert.ok(a.lowest&&a.price<b.price);
 const panel=rendered(before.firms,0);
 assert.ok(panel.texts.some(([,text])=>text.includes('本市已核实有库存最低 '+a.price+' 联邦币/份')));
 const alternative=panel.actions.find(q=>q.args.firm===second),cheapest=panel.actions.find(q=>q.args.firm===index);
 assert.ok(alternative&&cheapest);assert.equal(alternative.type,'shop');
 assert.equal(base.stock,16);assert.equal(s.firms[second].stock,2,'render does not purchase');
 const oldBag=s.people['isolated-shop-buyer']?.bag?.[6]??0;
 assert.equal(act(s,'isolated-shop-buyer',{type:alternative.type,...alternative.args},null,null),-b.price);
 assert.equal(base.stock,16);assert.equal(s.firms[second].stock,1);
 assert.equal(s.people['isolated-shop-buyer'].bag[6],oldBag+1);
 base.stock=1;
 assert.throws(()=>act(s,'isolated-shop-buyer',{type:cheapest.type,...cheapest.args},null,null),/报价已变化/);
 assert.equal(base.stock,1);assert.equal(s.people['isolated-shop-buyer'].bag[6],oldBag+1);
});
test('unknown and empty inventory stay visible but cannot construct an original buy action',()=>{
 const panel=rendered([listing('未知报价',6,null,4),listing('未知库存',6,7,null),listing('空货架',6,1,0)],0);
 assert.equal(panel.cards.length,3);
 assert.deepEqual(panel.actions,[]);
 assert.ok(panel.texts.some(([,text])=>text.includes('暂无已核实有库存报价')));
});
