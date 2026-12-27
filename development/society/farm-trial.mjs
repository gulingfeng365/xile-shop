import {national} from '../../site/city2d-grid.js';
import {indoorFarmTrialId,indoorFarmTrialRoom,outdoorFarmTrial,inOutdoorFarmTrial} from '../../site/city2d-farm-sites.js';

// Fictional, isolated demonstration plot at the existing Xile farm service point.
// This is not a nationwide agronomy estimate or an entitlement to real land.
export const farmTrialConfig=Object.freeze({
 id:indoorFarmTrialId,room:indoorFarmTrialRoom,city:0,x:420,y:250,radius:62,
 item:10,seedUnits:1,harvestUnits:2,cropMs:720000
});
const safe=v=>Number.isSafeInteger(v)&&v>=0;
export const farmPlotSite=plot=>plot?.site??indoorFarmTrialId;
export function projectFarmTrial(state,id){
 const p=state.people[id],plot=p?.farmTrial;
 return {plot:plot?{startedAt:plot.startedAt,readyAt:plot.readyAt}:null,growMs:farmTrialConfig.cropMs,
  seed:p?.bag?.[farmTrialConfig.item]??0,plotSite:plot?farmPlotSite(plot):null,
  ...(national?{outdoor:outdoorFarmTrial}:{})};
}
export function fieldTrial(s,p,a,spot,check){
 const c=farmTrialConfig;
 const site=a.site===undefined?c.id:a.site;
 check(site===c.id||national&&site===outdoorFarmTrial.id,'这里没有开放的示范田');
 check(site===c.id?spot?.room===c.room&&Math.hypot(spot.x-c.x,spot.y-c.y)<=c.radius:inOutdoorFarmTrial(spot),
  site===c.id?'请徒步走到喜乐城农场一楼展示台旁':'请沿原路步行进入室外小麦示范田范围');
 check(['sow','harvest'].includes(a.op),'请选择播种或收获');
 const owned=p.bag[c.item]??0,lot=p.farmTrial;
 check(safe(owned)&&safe(s.now),'示范田的库存或时钟待核对');
 if(a.op==='sow'){
  check(!lot&&owned>=c.seedUnits,'已有一批正在生长，或没有可用小麦种源');
  const readyAt=s.now+c.cropMs;
  check(safe(readyAt),'示范田的世界时间待核对');
  p.bag[c.item]=owned-c.seedUnits;
  p.farmTrial={startedAt:s.now,readyAt,...(site===c.id?{}:{site})};
  return [0,'已播种一份小麦，12 游戏分钟后可回'+(site===c.id?'展示台旁':'该室外地块')+'收获'];
 }
 check(lot&&farmPlotSite(lot)===site,'请到这批小麦原来的示范田收获');
 // Bind a freshly issued outdoor harvest request to the observed crop, not
 // whichever mature crop happens to occupy the plot when a stale tab submits.
 if(site===outdoorFarmTrial.id)
  check(safe(a.plotStartedAt)&&a.plotStartedAt===lot.startedAt,'这批小麦已更新，请重新查看示范田');
 check(safe(lot.startedAt)&&lot.readyAt===lot.startedAt+c.cropMs&&safe(lot.readyAt)&&s.now>=lot.readyAt,'没有成熟的小麦可收');
 check(safe(owned+c.harvestUnits),'背包暂无法接收收成');
 p.bag[c.item]=owned+c.harvestUnits;
 delete p.farmTrial;
 return [0,'收获小麦 '+c.harvestUnits+' 份，已经放入背包，可按原规则出售'];
}
