// Paint only a projected plot; neither this painter nor frame clock owns crops.
export const farmVisualRoom='district-0-10:1';
export function farmCropStage(sample){
 const {plot,worldMs}=sample??{};
 const {startedAt,readyAt}=plot??{};
 if(![worldMs,startedAt,readyAt].every(n=>Number.isSafeInteger(n)&&n>=0)||readyAt<=startedAt||worldMs<startedAt)return null;
 if(worldMs>=readyAt)return 'ripe';
 return worldMs-startedAt<(readyAt-startedAt)/3?'sprout':'green';
}
export function outdoorFarmAdmissionText({official,trial,worldMs,paused,site}={}){
 if(official?.source==='official-farm-read'){
  const stage=official.status==='recorded'&&official.site===site?farmCropStage(official):null;
  const crop=stage==='ripe'?'本田小麦已成熟。':
   stage==='sprout'?'本田小麦刚出苗，尚未成熟。':
   stage==='green'?'本田小麦正在生长，尚未成熟。':
   official.status==='empty'?'本账号暂无室外作物记录。':
   official.status==='recorded'&&official.site&&official.site!==site?'本账号的作物记录在另一处示范田。':
   '暂不能确认本田作物状态。';
  return crop+(official.paused?' 世界时钟已暂停。':'')+
   ' 本田尚未接通正式小麦种源，无法判定你的可播库存。正式地图暂不开放播种或收获。';
 }
 if(!trial)return '暂时无法核对示范田。';
 const stage=trial.plot&&trial.plotSite===site?farmCropStage({plot:trial.plot,worldMs}):null;
 let status;
 if(trial.plot){
  status=trial.plotSite!==site?'已有一批种在另一处示范田，请回原地块；本田暂不能播种。':
   stage==='ripe'?(paused?'本田小麦已成熟。':'本田小麦已成熟，可以采收。'):
   stage?'本田小麦尚未成熟，暂不能采收。':'暂时无法核对本田小麦成熟状态。';
 }else{
  const known=Number.isSafeInteger(trial.seed)&&trial.seed>=0;
  status=known&&trial.seed>0?'有可播的小麦 '+trial.seed+' 份。播种用 1 份，12 游戏分钟后回到本田采收。':
   known?'示范库存不足：没有可播的小麦。':'暂时无法核对可播小麦库存。';
 }
 return paused?'世界时钟已暂停，暂不能播种或采收。'+status:status;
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
