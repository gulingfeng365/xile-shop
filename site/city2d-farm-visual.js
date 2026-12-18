import {indoorFarmTrialId,outdoorFarmTrial} from './city2d-farm-sites.js';
import {readPublicClock,readWorldCalendar} from './city2d-world-calendar.js';

// Paint only a projected plot; neither this painter nor frame clock owns crops.
export const farmVisualRoom='district-0-10:1';
export function farmCropStage(sample){
 const {plot,worldMs}=sample??{};
 const {startedAt,readyAt}=plot??{};
 if(![worldMs,startedAt,readyAt].every(n=>Number.isSafeInteger(n)&&n>=0)||readyAt<=startedAt||worldMs<startedAt)return null;
 if(worldMs>=readyAt)return 'ripe';
 return worldMs-startedAt<(readyAt-startedAt)/3?'sprout':'green';
}
// Last confirmed server sample only. The display calendar is optional and
// must come from the same response; neither date nor weather enables farming.
export function outdoorFarmReadout(sample,packet){
 const trusted=sample?.source==='official-farm-read'&&typeof sample.paused==='boolean'&&
  Number.isSafeInteger(sample.worldMs)&&sample.worldMs>=0;
 const stage=trusted&&sample.status==='recorded'&&sample.site===outdoorFarmTrial.id?farmCropStage(sample):null;
 let growth='暂无法确认本账号在这块田的作物记录。';
 if(stage){
  const {startedAt,readyAt}=sample.plot;
  const progress=stage==='ripe'?100:Math.min(99,Math.floor((sample.worldMs-startedAt)/(readyAt-startedAt)*100));
  const label=stage==='ripe'?'小麦已成熟（记录）':stage==='sprout'?'小麦刚出苗':'小麦在生长';
  growth=label+' · 截至同步 '+progress+'%'
 }else if(trusted&&sample.status==='empty')growth='本账号暂无这块田的种植记录。';
 else if(trusted&&sample.status==='recorded'&&sample.site===indoorFarmTrialId)
  growth='本账号的作物记录在农场一楼，不在这块室外田。';
 const lines=['喜乐城 · '+outdoorFarmTrial.name,growth];
 const clock=trusted&&packet?.officialFarm===sample&&readPublicClock(packet.trafficClock);
 const calendar=clock&&clock.worldMs===sample.worldMs&&clock.paused===sample.paused&&readWorldCalendar(packet.calendar);
 if(calendar)lines.push('游戏日期 '+calendar.localIso.slice(0,10));
 if(trusted&&sample.paused)lines.push('世界时钟已暂停。');
 lines.push('正式地图暂不开放播种或收获，此处不发放种子和作物。');
 return lines.join('\n')
}
const palettes={
 sprout:{color:'#276145',tip:'#a7c761',label:'刚出苗'},
 green:{color:'#36662d',tip:'#92b44a',label:'生长中'},
 ripe:{color:'#94612c',tip:'#f0cb57',label:'小麦已熟'}
};
export function drawFarmCrop(ctx,stage,bed){
 const look=palettes[stage];
 if(!look)return;
 ctx.save();
 // Projected tabletop bed at the existing demo point. No new collision,
 // doorway or site: this is the same harvest destination and asset.
 let x=452,y=275;
 const w=118,h=69;
 if(bed){
  ctx.translate(bed.minX+4,bed.minY+15);
  ctx.scale((bed.maxX-bed.minX-8)/w,(bed.maxY-bed.minY-19)/h);
  x=0;y=0;
 }
 ctx.fillStyle='#69463733';ctx.fillRect(x+3,y+4,w,h);
 ctx.fillStyle='#89603e';ctx.fillRect(x,y,w,h);
 ctx.fillStyle='#bd9364';ctx.fillRect(x+4,y+4,w-8,h-8);
 ctx.fillStyle='#714a36';ctx.fillRect(x+8,y+8,w-16,h-16);
 for(let row=0;row<3;row++){
  const bottom=y+24+row*15;
  ctx.fillStyle='#8e5e41';ctx.fillRect(x+11,bottom+1,w-22,2);
  for(let column=0;column<7;column++){
   const root=x+17+column*14+(row%2)*2;
   const height=(stage==='sprout'?5:stage==='green'?10:15)+(column%2);
   ctx.beginPath();ctx.strokeStyle=look.color;ctx.lineWidth=2;
   ctx.moveTo(root,bottom);ctx.lineTo(root-1,bottom-height);
   ctx.moveTo(root,bottom-3);ctx.lineTo(root+4,bottom-height+2);
   ctx.stroke();
   ctx.fillStyle=look.tip;
   if(stage==='ripe'){
    ctx.beginPath();ctx.ellipse(root-1,bottom-height,2.4,5,.1,0,Math.PI*2);ctx.fill();
   }else ctx.fillRect(root-3,bottom-height,4,2);
  }
 }
 ctx.fillStyle='#f6eacb';ctx.fillRect(x+23,y-19,72,17);
 ctx.font='11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#473926';
 ctx.fillText(look.label,x+w/2,y-10);
 ctx.restore();
}
