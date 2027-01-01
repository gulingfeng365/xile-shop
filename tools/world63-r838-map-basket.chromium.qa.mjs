import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {patchMapBasketAsset} from './world63-r838-map-basket-asset-slot.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
export function basketDomain({market,farm,marketUI,jobs,crops}){
 const check=(ok,message)=>{if(!ok)throw Error(message)};
 const buyer={bag:{6:1},basket:{},energy:80},state={tick:0,now:3600000,npcs:[],firms:[]};
 state.firms[10]={city:0,sector:10,open:true,stock:100,cash:1000};
 for(let i=50;i<54;i++)state.npcs[i]={funds:100,energy:80,loyalty:80};
 const snapshots=[],record=label=>snapshots.push({label,snapshot:JSON.parse(JSON.stringify({me:buyer}))});
 const marketBuy=()=>{
  const offer=market.bazaars(state,[0])[0][1],counter=marketUI.counters[1];
  const spot={room:jobs.address(0,10).id+':1',x:counter.x,y:counter.y};
  const [delta]=market.produceTrade(state,buyer,{type:'produce',op:'buy',city:0,index:1,item:offer.item,price:offer.price},spot,check);
  assert.equal(delta,-offer.price);return offer.item;
 };
 const spot={room:'district-0-10:1',x:420,y:250};
 const run=a=>farm.farmTrade(state,buyer,{type:'produce',city:0,revision:buyer.farmRevision??0,...a},spot,check);
 const crop=crops.cropInfo('南瓜');
 record('initial');
 const fruit=marketBuy();assert.equal(buyer.basket[fruit],1);assert.equal(buyer.bag[6],1);record('purchase');
 run({op:'plant',item:crop.name,slot:0,source:'farm',price:crop.cost});
 const plot=buyer.farmBeds[0];state.now=plot.readyAt;run({op:'reap',item:crop.name,slot:0,batch:plot.batch});
 assert.equal(buyer.basket[ crop.name],crop.yieldUnits);assert.equal(buyer.bag[6],1);record('harvest');
 assert.equal(marketBuy(),fruit);assert.equal(buyer.basket[fruit],2);record('second-purchase');
 market.produceTrade(state,buyer,{type:'produce',op:'eatFruit',item:fruit},spot,check);
 assert.equal(buyer.basket[fruit],1);record('fruit-used');
 market.produceTrade(state,buyer,{type:'produce',op:'cook',ingredients:[fruit,crop.name]},spot,check);
 assert.equal(buyer.bag[6],2);assert.equal(buyer.basket[fruit],0);assert.equal(buyer.basket[crop.name],crop.yieldUnits-1);record('cooked');
 run({op:'deliver',item:crop.name,quantity:crop.yieldUnits-1,price:crop.bid,expected:crop.yieldUnits-1});
 assert.equal(buyer.basket[crop.name],0);record('sold');
 assert.equal(crops.crops.length,16);
 const all={bag:{},basket:{}};
 for(const [i,c] of crops.crops.entries()){
  const perform=a=>farm.farmTrade(state,all,{type:'produce',city:0,revision:all.farmRevision??0,...a},spot,check);
  perform({op:'plant',item:c.name,slot:i%4,source:'farm',price:c.cost});
  const lot=all.farmBeds[i%4];state.now=lot.readyAt;perform({op:'reap',item:c.name,slot:i%4,batch:lot.batch});
  assert.equal(all.basket[c.name],c.yieldUnits);
 }
 snapshots.push({label:'all16',snapshot:JSON.parse(JSON.stringify({me:all}))});
 return {snapshots,fruit,marketGoods:marketUI.counters.flatMap(c=>c.goods),industries:JSON.parse(JSON.stringify(jobs.industries))};
}

async function checkBasketView({oldRows,newRows,view,counts,fixture}){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox']});
 try{
  for(const [label,rowCode] of [['old',oldRows],['new',newRows]]){
   const page=await browser.newPage();
   await page.setContent('<meta charset=utf-8><dialog><ul id="items"></ul></dialog><output id="official">官网商品：独立 × 3</output>');
   await page.addScriptTag({content:'const accountScope=scope=>typeof scope==="string"&&/^[a-f0-9]{64}$/.test(scope);'+rowCode.replace(/export /g,'')+view.replace(/export /g,'')+';globalThis.rowFn=mapBackpackRows;globalThis.bindView=bindOfficialBackpackView;'});
   const result=await page.evaluate(async({label,fixture,counts})=>{
    const sheet=document.querySelector('dialog'),mapItems=document.querySelector('#items');
    let snapshot=null,scope='a'.repeat(64),hidden=false,reads=0;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
    const make=(host,tag,value)=>{const el=document.createElement(tag);el.textContent=value;host.append(el);return el};
    const countFn=Function('make',counts+';return counts;')(make);
    const values=()=>[...mapItems.querySelectorAll('li')].map(x=>x.textContent);
    let bag;
    const paint=()=>{if(!bag.current(bag.token()))return;reads++;
     const rows=label==='old'?rowFn(snapshot,fixture.industries):rowFn(snapshot,fixture.industries,fixture.marketGoods);
     countFn(mapItems,rows,snapshot?.me?'地图背包暂无物品。':'本次尚无可读取的角色物品，官网商品仍可查看。')};
    bag=bindView({sheet,identity:()=>scope,clear:()=>mapItems.replaceChildren(),refresh:paint,suspend:()=>{},renew:async()=>({visualReturnScope:scope})});
    sheet.showModal();const timeline=[];
    for(const entry of fixture.snapshots){
     snapshot=JSON.parse(JSON.stringify(entry.snapshot));bag.open();
     timeline.push({label:entry.label,rows:values()});
    }
    // A fresh valid role never retains the previous role's food.
    scope='b'.repeat(64);snapshot={me:{bag:{6:1},basket:{苹果:2}}};bag.reconcile();
    const afterSwitch=values();sheet.showModal();bag.open();const other=values();
    hidden=true;document.dispatchEvent(new Event('visibilitychange'));const slept=values();
    snapshot={me:{bag:{6:1},basket:{苹果:1}}};hidden=false;document.dispatchEvent(new Event('visibilitychange'));
    await new Promise(r=>setTimeout(r,20));const resumed=values();
    snapshot={me:{bag:{6:1},basket:{苹果:1,假食材:99,桃子:-1,红豆:1.25,青椒:0}}};bag.open();const invalid=values();
    return {timeline,afterSwitch,other,slept,resumed,invalid,official:document.querySelector('#official').textContent,reads};
   },{label,fixture,counts});
   await page.close();
   const expected=(record,which)=>{
    const me=record.snapshot.me,base=Object.entries(me.bag||{}).filter(([id,n])=>n>0).map(([id,n])=>fixture.industries[id].product+' × '+n);
    const basket=which==='new'?Object.entries(me.basket||{}).filter(([k,n])=>n>0).map(([k,n])=>'菜篮 · '+k+' × '+n):[];
    return [...base,...basket].length?[...base,...basket]:['地图背包暂无物品。']
   };
   for(let k=0;k<fixture.snapshots.length;k++)assert.deepEqual(result.timeline[k].rows,expected(fixture.snapshots[k],label),label+' '+fixture.snapshots[k].label);
   assert.deepEqual(result.afterSwitch,[]);assert.deepEqual(result.slept,[]);
   assert.deepEqual(result.other,label==='old'?['营养餐 × 1']:['营养餐 × 1','菜篮 · 苹果 × 2']);
   assert.deepEqual(result.resumed,label==='old'?['营养餐 × 1']:['营养餐 × 1','菜篮 · 苹果 × 1']);
   assert.deepEqual(result.invalid,result.resumed);assert.equal(result.official,'官网商品：独立 × 3');
   console.log(label,'timeline',result.timeline.map(x=>[x.label,x.rows.length]),'role',result.other,'resume',result.resumed);
  }
 }finally{await browser.close()}
}

if(process.argv[2]&&process.argv[3]){
 process.env.CITY_NATIONAL='1';
 const market=await import('../development/society/market.mjs');
 const farm=await import('../development/society/world63-farm-trade.mjs');
 const marketUI=await import('../site/city2d-market.js');
 const jobs=await import('../site/city2d-jobs.js');
 const crops=await import('../site/city2d-farm-crops.js');
 const oldHelper=readFileSync(process.argv[2],'utf8'),oldPocket=readFileSync(process.argv[3],'utf8');
 const newHelper=patchMapBasketAsset('/city2d-official-backpack.js',oldHelper);
 const newPocket=patchMapBasketAsset('/city2d-pocket.js',oldPocket);
 assert.equal(patchMapBasketAsset('/city2d-official-backpack.js',newHelper,{reverse:true}),oldHelper);
 assert.equal(patchMapBasketAsset('/city2d-pocket.js',newPocket,{reverse:true}),oldPocket);
 assert.ok(newPocket.includes("mapBackpackRows(data,industries,marketBasketGoods)"));
 // Test the exact existing rows renderer and scope view, not a reconstructed model.
 const between=(source,a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j)};
 const extractRows=s=>between(s,'export function mapBackpackRows','export const officialNutritionURL');
 const fixture=basketDomain({market,farm,marketUI,jobs,crops});
 await checkBasketView({oldRows:extractRows(oldHelper),newRows:extractRows(newHelper),view:between(oldHelper,'export function bindOfficialBackpackView','// A website notebook'),counts:between(oldPocket,'const counts=','function syncOwnerEquipment'),fixture});
}
