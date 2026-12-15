export const models = {
 comet: {name:'彗星', color:'#8359bc', cost:320, parts:2},
 flare: {name:'晚霞', color:'#dc7948', cost:460, parts:3}
};
export const finishes = ['原色','青瓷','莓果','金杏'];
export const market = {room:'street',x:160,y:200};
export const seconds = 50000;
export function nearMarket(spot){
 return spot?.room===market.room && Math.hypot(spot.x-market.x,spot.y-market.y)<=85;
}
export function officerAt(caseFile,now){
 const elapsed = Math.max(0,(now-caseFile.arrival)/seconds);
 const fraction = Math.min(1,elapsed/5);
 const dx=caseFile.target.x-caseFile.origin.x;
 const dy=caseFile.target.y-caseFile.origin.y;
 const distance=Math.hypot(dx,dy);
 const approach=fraction*Math.max(0,distance-23)/Math.max(1,distance);
 return {x:caseFile.origin.x+dx*approach,y:caseFile.origin.y+dy*approach};
}
export function drawSidearm(ctx,item,time=0){
 const model=models[item.model];
 if(!model)return;
 ctx.save();
 ctx.translate(-Math.max(0,1-time/160)*2,0);
 ctx.lineWidth=1.3;
 ctx.strokeStyle='#342841';
 ctx.fillStyle='#533952';
 ctx.beginPath();ctx.roundRect(2,0,6,10,2);ctx.fill();ctx.stroke();
 ctx.fillStyle=[model.color,'#378c85','#b84872','#e3b756'][item.finish]||model.color;
 ctx.beginPath();ctx.roundRect(-1,-5,item.trim?23:19,9,4);ctx.fill();ctx.stroke();
 ctx.fillStyle='#fff4c7';
 ctx.beginPath();ctx.arc(13,-1,2,0,Math.PI*2);ctx.fill();
 ctx.restore();
}

export function drawMuzzleFlash(ctx,radius){
 const halo=ctx.createRadialGradient(0,0,0,0,0,radius*2.4);
 halo.addColorStop(0,'#fff4b9d9');halo.addColorStop(.45,'#ff9f3e80');halo.addColorStop(1,'#ff9f3e00');
 ctx.fillStyle=halo;
 ctx.beginPath();ctx.arc(0,0,radius*2.4,0,Math.PI*2);ctx.fill();
 for(const [scale,color] of [[1,'#f77c34'],[.58,'#fff6ce']]){
  ctx.fillStyle=color;ctx.beginPath();
  for(let i=0;i<12;i++){
   const angle=i*Math.PI/6;
   const r=radius*scale*(i%2?.38:1);
   const x=Math.cos(angle)*r,y=Math.sin(angle)*r*.8;
   if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.closePath();ctx.fill();
 }
}

export function throwRange(fitness=50){
 return 35+Math.min(100,Math.max(0,fitness))*1.7;
}
