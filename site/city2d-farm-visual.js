// Paint only a projected plot; neither this painter nor frame clock owns crops.
export const farmVisualRoom='district-0-10:1';
export function farmCropStage(sample){
 const {plot,worldMs}=sample??{};
 const {startedAt,readyAt}=plot??{};
 if(![worldMs,startedAt,readyAt].every(n=>Number.isSafeInteger(n)&&n>=0)||readyAt<=startedAt||worldMs<startedAt)return null;
 if(worldMs>=readyAt)return 'ripe';
 return worldMs-startedAt<(readyAt-startedAt)/3?'sprout':'green';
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
