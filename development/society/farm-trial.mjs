// Fictional, isolated demonstration plot at the existing Xile farm service point.
// This is not a nationwide agronomy estimate or an entitlement to real land.
export const farmTrialConfig=Object.freeze({
 id:'xile-demo-wheat-1',room:'district-0-10:1',city:0,x:420,y:250,radius:62,
 item:10,seedUnits:1,harvestUnits:2,cropMs:720000
});
const safe=v=>Number.isSafeInteger(v)&&v>=0;
export function projectFarmTrial(state,id){
 const p=state.people[id],plot=p?.farmTrial;
 return {plot:plot?{startedAt:plot.startedAt,readyAt:plot.readyAt}:null,growMs:farmTrialConfig.cropMs,
  seed:p?.bag?.[farmTrialConfig.item]??0};
}
export function fieldTrial(s,p,a,spot,check){
 const c=farmTrialConfig;
 check(spot?.room===c.room&&Math.hypot(spot.x-c.x,spot.y-c.y)<=c.radius,'请徒步走到喜乐城农场一楼展示台旁');
 check(['sow','harvest'].includes(a.op),'请选择播种或收获');
 const owned=p.bag[c.item]??0,lot=p.farmTrial;
 check(safe(owned)&&safe(s.now),'示范田的库存或时钟待核对');
 if(a.op==='sow'){
  check(!lot&&owned>=c.seedUnits,'已有一批正在生长，或没有可用小麦种源');
  const readyAt=s.now+c.cropMs;
  check(safe(readyAt),'示范田的世界时间待核对');
  p.bag[c.item]=owned-c.seedUnits;
  p.farmTrial={startedAt:s.now,readyAt};
  return [0,'已播种一份小麦，12 游戏分钟后可回展示台旁收获'];
 }
 check(lot&&safe(lot.startedAt)&&lot.readyAt===lot.startedAt+c.cropMs&&safe(lot.readyAt)&&s.now>=lot.readyAt,'没有成熟的小麦可收');
 check(safe(owned+c.harvestUnits),'背包暂无法接收收成');
 p.bag[c.item]=owned+c.harvestUnits;
 delete p.farmTrial;
 return [0,'收获小麦 '+c.harvestUnits+' 份，已经放入背包，可按原规则出售'];
}
