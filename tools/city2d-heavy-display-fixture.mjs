import {displayFxReducedMotion,displayPigment,drawDisplayHaze} from '../site/city2d-armory-art.js';
const heavyDisplayLifetime=1400;
// Used by the isolated animated exhibit. This does not map to a world impact
// and never reads people, structures, ranges, or gameplay parameters.
export function drawHeavyDisplayCue(ctx,cue,{scale=1,reduced=displayFxReducedMotion()}={}){
 const {kind,age,key}=cue??{};
 if(kind!=='exhibit-burst'||typeof key!=='string'||!Number.isFinite(age)||age<0||
    age>=heavyDisplayLifetime||!Number.isFinite(scale)||scale<=0)return false;
 const p=age/heavyDisplayLifetime,drift=reduced?0:p;
 ctx.save();ctx.scale(Math.min(3,scale),Math.min(3,scale));
 if(age<210){
  ctx.globalAlpha=(1-age/210)*(reduced?.22:.83);
  const aura=ctx.createRadialGradient(0,-10,0,0,-10,31);
  aura.addColorStop(0,'#fff3c1');aura.addColorStop(.45,'#ffd489a8');aura.addColorStop(1,'#ffb56300');
  ctx.fillStyle=aura;ctx.beginPath();ctx.arc(0,-10,31,0,Math.PI*2);ctx.fill();
 }
 for(let i=0;i<(reduced?3:7);i++){
  const side=i%2?1:-1,u=displayPigment(key,i);
  drawDisplayHaze(ctx,side*(10+i*3+drift*(20+i*2)),-3-u*7-drift*(17+u*10),
   6+i*.7+drift*(11+u*6),Math.min(1,age/100)*(1-p)*(.28-i*.014),
   i%2?'#b3a18b':'#d8c6ad')
 }
 ctx.restore();return true
}
