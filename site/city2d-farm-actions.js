import {outdoorFarmTrial,indoorFarmTrialId} from './city2d-farm-sites.js';
import {farmCropStage} from './city2d-farm-visual.js';

// Render a server snapshot. Never advance the clock or change the bag here.
export function outdoorFarmView(data){
 const site=outdoorFarmTrial.id,trial=data?.farmTrial,plot=trial?.plot;
 const unknown={message:'暂时无法核对田地，请刷新。',command:null};
 if(!trial||trial.outdoor?.id!==site||!Number.isSafeInteger(data.now)||data.now<0||
    typeof data.paused!=='boolean')return unknown;
 const paused=data.paused?' 世界时钟已暂停。':'';
 if(plot===null){
  if(trial.plotSite!==null||!Number.isSafeInteger(trial.seed)||trial.seed<0||
     !Number.isSafeInteger(trial.growMs)||trial.growMs<=0)return unknown;
  return {message:(trial.seed?'背包有小麦 '+trial.seed+' 份。播种用 1 份，约 '+Math.ceil(trial.growMs/60000)+' 游戏分钟后回到这里收获。':'背包里没有小麦，播种需要 1 份。')+paused,
   command:!data.paused&&trial.seed?{type:'farmTrial',site,op:'sow'}:null};
 }
 const stage=farmCropStage({plot,worldMs:data.now});
 if(!stage||plot.readyAt-plot.startedAt!==trial.growMs)return unknown;
 if(trial.plotSite===indoorFarmTrialId)return {message:'这批小麦种在农场一楼，请回展示台旁收获。'+paused,command:null};
 if(trial.plotSite!==site)return unknown;
 const seconds=Math.ceil((plot.readyAt-data.now)/1000);
 const message=stage==='ripe'?'小麦已成熟。':(stage==='sprout'?'小麦刚出苗。':'小麦正在生长。')+
  ' 距成熟还剩 '+Math.floor(seconds/60)+' 分 '+seconds%60+' 秒（游戏时间）。';
 return {message:message+paused,command:!data.paused&&stage==='ripe'?
  {type:'farmTrial',site,op:'harvest',plotStartedAt:plot.startedAt}:null};
}
