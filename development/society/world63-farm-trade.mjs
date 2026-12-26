import {beds,cropInfo,farmSeedSource,farmDesk,farmTime,outdoorFarm,farmLotSite,atOutdoorFarm} from '../../site/city2d-farm-crops.js';

const count=n=>Number.isSafeInteger(n)&&n>=0;
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const roomOf=city=>'district-'+city+'-10:1';
const actions=['plant','reap','deliver'];
export const farmAction=a=>a?.type==='produce'&&actions.includes(a.op);

// Only a server-controlled rollout setting can enable trading.
export async function farmAllowed(env,user){
 // Session and existing-character scope are checked by the national Worker.
 if(env.XILE_FARM_ACCESS==="formal-role-v1")return typeof user==="string"&&user.trim().length>0;
 const expected=env.XILE_FARM_PILOT_SHA256;
 if(!user||typeof user!=='string'||typeof expected!=='string'||!(/^[a-f0-9]{64}$/).test(expected))return false;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('xile-farm-v1:'+user));
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')===expected;
}

// The existing society transaction owns the version check, bank posting and receipt.
// Individual plots live with the character. Items stay in the shared food basket.
export function farmTrade(s,p,a,spot,check){
 const {city,item,op,slot,revision}=a,f=s.firms[city*12+10],c=cropInfo(item);
 check(farmAction(a)&&count(city)&&city<63&&f?.city===city&&f.sector===10&&c,'农场或作物无效');
 const site=a.site===undefined?'indoor':a.site,outside=site===outdoorFarm.id;
 check(site==='indoor'||(outside&&city===outdoorFarm.city),'农场田块位置无效');
 check(outside?atOutdoorFarm(spot):spot?.room===roomOf(city)&&!spot.vehicle&&Number.isFinite(spot.x)&&Number.isFinite(spot.y)&&
  Math.hypot(spot.x-farmDesk.x,spot.y-farmDesk.y)<=farmDesk.radius,'请步行到对应农场田块或柜台旁');
 // Outdoor farming uses owned seeds. The formal buyback/seed-sale counter remains indoors.
 check(!outside||op==='reap'||(op==='plant'&&a.source==='basket'),'请到农场柜台办理购种或收购');
 check(count(s.now)&&count(revision)&&revision=== (p.farmRevision??0)&&count(revision+1),'农场记录已更新，请刷新');
 const plots=p.farmBeds??{},basket=p.basket??{},stock=f.farmProduce??{};
 check(record(plots)&&record(basket)&&record(stock),'农场库存待核对');
 const held=basket[item]??0,stored=stock[item]??0;
 check(count(held)&&count(stored),'作物数量待核对');
 let delta=0,message;
 if(op!=='reap')check(f.open&&!f.sealed&&count(f.cash),'农场暂停交易');
 if(op==='deliver'){
  const qty=a.quantity;
  check(count(qty)&&qty>0&&qty<=20&&held>=qty&&held===a.expected,'菜篮数量已变，请刷新');
  check(a.price===c.bid&&count(stored+qty),'收购报价或库容已变');
  delta=qty*c.bid;
  check(f.cash>=delta,'农场收购资金不足，本次未出售');
  f.cash-=delta;stock[item]=stored+qty;f.farmProduce=stock;
  basket[item]=held-qty;
  message='出售'+item+' × '+qty+'，银行存款 +'+delta+' 联邦币';
 }else{
  check(count(slot)&&slot<beds,'田块无效');
  const lot=plots[slot];
  if(op==='plant'){
   check(lot===undefined,'请先收获原有作物');
   const readyAt=s.now+c.minutes*60000;
   check(count(readyAt),'成熟时间超出范围');
   if(a.source==='basket'){
    check(held>0&&held===a.expected&&a.price===0,'留种数量已变');
    basket[item]=held-1;
   }else{
    check(a.source==='farm'&&a.price===c.cost&&count(f.cash+c.cost),'种苗报价已变');
    const supply=farmSeedSource(f,item);
    check(supply,'农场缺少种苗，可改用菜篮留种');
    if(supply.kind==='same')stock[item]--;
    else if(supply.kind==='loose')f.farmSeeds--;
    else{
     if(supply.kind==='reserve')stock[supply.item]-=5;
     else f.stock--;
     f.farmSeeds=4;
    }
    delta=-c.cost;f.cash+=c.cost;
   }
   plots[slot]={city,item,startedAt:s.now,readyAt,batch:revision+1,...(outside?{site}:{})};
   message='已种下'+item+'，'+c.minutes+' 游戏分钟后可收获';
  }else{
   check(record(lot)&&lot.city===city&&farmLotSite(lot)===site&&lot.item===item&&count(lot.batch)&&lot.batch===a.batch,'请回原农场重新核对批次');
   check(farmTime(lot,s.now)?.stage===4,'作物尚未成熟或记录异常');
   check(count(held+c.yieldUnits),'菜篮容量不足');
   basket[item]=held+c.yieldUnits;
   delete plots[slot];
   message='已收获'+item+' × '+c.yieldUnits+'，放入菜篮';
  }
 }
 p.basket=basket;p.farmBeds=plots;p.farmRevision=revision+1;
 return [delta,message];
}
