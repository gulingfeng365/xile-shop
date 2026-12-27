// The names are the existing market basket keys. Timings are game minutes.
// Prices are in federal coins. The buyback stays below every retail booth quote.
export const crops=Object.freeze([
 ['小白菜',12,3,4,2],['油菜',16,3,4,2],['番茄',21,4,5,2],['青椒',24,4,5,2],
 ['青梨',55,5,9,3],['苹果',60,5,9,3],['蜜橘',50,5,9,3],['桃子',45,5,8,3],
 ['土豆',25,4,7,3],['芋头',32,4,7,3],['南瓜',40,5,9,3],['玉米',30,4,7,3],
 ['黄豆',38,4,8,4],['红豆',42,4,9,4],['小米',48,5,10,4],['糯米',55,5,11,4]
].map(([name,minutes,yieldUnits,cost,bid])=>Object.freeze({name,minutes,yieldUnits,cost,bid})));
export const beds=4;
export const farmDesk=Object.freeze({x:420,y:250,radius:62});
// The existing mapped, walkable field; only city 0 currently has this verified outdoor site.
export const outdoorFarm=Object.freeze({id:'plot-ginkgo-1440',city:0,room:'street',minX:7893185,maxX:7893395,minY:8350937,maxY:8351048});
export const farmLotSite=plot=>plot?.site===undefined?'indoor':plot.site;
export const atOutdoorFarm=spot=>Boolean(spot&&!spot.vehicle&&spot.room===outdoorFarm.room&&Number.isFinite(spot.x)&&Number.isFinite(spot.y)&&spot.x>=outdoorFarm.minX&&spot.x<=outdoorFarm.maxX&&spot.y>=outdoorFarm.minY&&spot.y<=outdoorFarm.maxY);
export const cropInfo=name=>crops.find(c=>c.name===name);
export function farmTime(plot,now){
 const c=cropInfo(plot?.item);
 if(!c||!Number.isSafeInteger(now)||!Number.isSafeInteger(plot.startedAt)||plot.startedAt<0||
    now<plot.startedAt||!Number.isSafeInteger(plot.readyAt)||plot.readyAt-plot.startedAt!==c.minutes*60000)return null;
 const left=Math.ceil(Math.max(0,plot.readyAt-now)/1000);
 const stage=Math.min(4,Math.floor((now-plot.startedAt)*4/(c.minutes*60000)));
 return {left,stage,label:['萌芽','幼苗','生长','结实','成熟'][stage]};
}

// The same full crate of five portions used by the produce counter.
// Use a local buyback crate only once normal seed supply has run out.
export function farmSeedSource(farm,item){
 if(!farm||!cropInfo(item))return null;
 const stock=farm.farmProduce??{},loose=farm.farmSeeds??0,held=stock[item]??0;
 if(typeof stock!=='object'||Array.isArray(stock)||!Number.isSafeInteger(loose)||loose<0||loose>4||
    !Number.isSafeInteger(held)||held<0)return null;
 if(held)return {kind:'same',item};
 if(loose)return {kind:'loose'};
 if(!Number.isSafeInteger(farm.stock)||farm.stock<0)return null;
 if(farm.stock)return {kind:'wholesale'};
 let best=null;
 for(const c of crops){
  const n=stock[c.name];
  if(Number.isSafeInteger(n)&&n>=5&&(!best||n>stock[best]))best=c.name;
 }
 return best?{kind:'reserve',item:best}:null;
}
