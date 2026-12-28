// Decorative canvas pass only. Neither return individual positions nor
// register any figure as an actor, aiming target or collision body.
const palette=['#3e6577','#855553','#596447','#75628f','#376969'];
export function drawDensity(ctx,tiles,cam,metre,stand,time){
 if(![cam?.left,cam?.right,cam?.top,cam?.bottom,metre,time].every(Number.isFinite)||
   cam.left>=cam.right||cam.top>=cam.bottom||metre<=0)return 0;
 let represented=0;
 for(const {x,y,count,vx,vy,kind,alias} of tiles){
  const half=alias?.startsWith('rt-density.20m.')?10:5;
  if(kind!=='density'||!Number.isSafeInteger(count)||count<1||![x,y].every(Number.isFinite)||
    x<cam.left-half*metre||x>cam.right+half*metre||y<cam.top-half*metre||y>cam.bottom+half*metre)continue;
  const n=Math.min(count,12),radius=metre*Math.min(.85*half,.7*Math.sqrt(count));
  const seed=Math.floor(Math.abs(x+3*y))%37;
  ctx.save();
  ctx.translate(x,y);
  ctx.fillStyle='rgba(36,51,64,.14)';
  ctx.beginPath();ctx.ellipse(0,0,radius,radius*.76,0,0,Math.PI*2);ctx.fill();
  for(let i=0;i<n;i++){
   const angle=seed+i*2.3999632,r=radius*Math.sqrt((i+.25)/n);
   const stride=vx||vy?Math.sin(time*.008+i):0;
   ctx.save();ctx.translate(r*Math.cos(angle),r*.72*Math.sin(angle));stand(ctx);
   ctx.globalAlpha*=.8;
   ctx.fillStyle='#303a47';
   ctx.fillRect(-4-stride,-8,3,8);ctx.fillRect(1+stride,-8,3,8);
   ctx.fillStyle=palette[(i+seed)%palette.length];
   ctx.beginPath();ctx.roundRect(-6,-21+stride,12,14,4);ctx.fill();
   ctx.fillStyle='#d9ad8c';ctx.beginPath();ctx.arc(0,-24+stride,4,0,Math.PI*2);ctx.fill();
   ctx.restore();
  }
  ctx.save();stand(ctx);
  ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  const label='约 '+count+' 人',width=ctx.measureText(label).width+18;
  ctx.fillStyle='rgba(24,44,54,.86)';
  ctx.beginPath();ctx.roundRect(-width/2,-51,width,20,10);ctx.fill();
  ctx.fillStyle='#fbf6dd';ctx.fillText(label,0,-41);
  ctx.restore();ctx.restore();
  represented+=count;
 }
 return represented;
}
