// Static source / rendering projection contract only. No game/browser/owner execution.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {stageR1260ShopComparison,originalSHA,candidateSHA} from './stage-r1260-city-shop-comparison.mjs';
const input=readFileSync(process.argv[2],'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(input),originalSHA);
const result=stageR1260ShopComparison(input);assert.equal(sha(result),candidateSHA);
assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:result}).status,0);
assert.throws(()=>stageR1260ShopComparison(input+'x'));
const take=s=>s.slice(s.indexOf('export function cityShopOfferGroups('),s.indexOf('// The original shop command'));
const oldGuard=input.slice(input.indexOf('// The original shop command'),input.indexOf('// The physical counter only opens'));
assert.ok(result.includes(oldGuard));
const load=async s=>import('data:text/javascript;base64,'+Buffer.from('const towns=["town"];const industries={6:{product:"food"},7:{product:"grain"}};const isMarketStock=n=>n===6||n===7;\n'+take(s)).toString('base64'));
const a=await load(input),b=await load(result);
// Deliberately invented isolated JS function fixture, no game/model or official data.
const firm=(sector,price,stock,other={})=>({city:0,sector,price,stock,open:true,name:'fixture',...other});
const firms=[firm(6,5,1),firm(6,5,2),firm(6,7,3),firm(6,1,0),firm(6,null,1),firm(6,2,1,{open:false}),firm(6,2,1,{sealed:true}),firm(6,1,2,{city:1}),firm(7,4,3),firm(7,1,null)];
assert.deepEqual(a.cityShopOfferGroups(firms,0),b.cityShopOfferGroups(firms,0));
function project(fn,comparison){
 const all=[],orders=[],routes=[],body={contains:n=>all.includes(n)&&n.isConnected};
 const el=(parent,tag,text='')=>{const n={tag,text,textContent:text,style:{display:''},dataset:{},hidden:false,isConnected:true,value:'',checked:false,setAttribute(){}};all.push(n);return n};
 const card=(name,text)=>el(body,'article',name+' '+text);
 const action=(box,label,type,args)=>orders.push([box.dataset.cityShopFirm,label,type,args]);
 const navigate=(box,index)=>routes.push(index);
 fn(firms,0,{body,card,action,el,originFirm:2,navigate,comparison});return{all,orders,routes,vis:()=>all.filter(n=>n.tag==='article'&&!n.hidden).map(n=>+n.dataset.cityShopFirm),select:all.find(n=>n.tag==='select'),check:all.find(n=>n.tag==='input')};
}
const old=project(a.renderCityShopOffers),state={sector:null,lowestOnly:false},newer=project(b.renderCityShopOffers,state);
assert.deepEqual(newer.orders,old.orders);assert.deepEqual(newer.routes,old.routes);assert.deepEqual(newer.vis(),old.vis());
assert.deepEqual(newer.orders.map(x=>x[3]),[{firm:0,price:5},{firm:1,price:5},{firm:2,price:7},{firm:8,price:4}]);
newer.select.value='6';newer.select.onchange();assert.deepEqual(newer.vis(),[0,1,2,3,4]);newer.check.checked=true;newer.check.onchange();assert.deepEqual(newer.vis(),[0,1]);
assert.deepEqual(state,{sector:6,lowestOnly:true});
const restored=project(b.renderCityShopOffers,state);assert.deepEqual(restored.vis(),[0,1]);restored.select.value='7';restored.select.onchange();assert.deepEqual(restored.vis(),[8]);restored.select.value='';restored.check.checked=false;restored.check.onchange();assert.deepEqual(restored.vis(),old.vis());
restored.select.isConnected=false;restored.select.value='6';restored.select.onchange();assert.equal(state.sector,null);
assert.deepEqual(restored.orders,old.orders);assert.deepEqual(restored.routes,old.routes);
assert.equal(project(b.renderCityShopOffers).select,undefined);
console.log('Original exact SHA, candidate SHA/inverse, syntax, grouping unchanged, tied lowest, valid manual alternatives, unknown/closed/sealed/cross-city/zero-stock, sticky filter, disconnected control, original purchase and navigation identical.');
