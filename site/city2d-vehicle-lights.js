// Local lighting state; never used for ownership, damage or authoritative traffic.
export const lightModes=Object.freeze(['自动灯','近光灯','远光灯','关闭车灯']);
export function vehicleLights(mode,{driving=false,reverse=false,brake=false,dark=false}={}){
 return {
  beam:!driving?'off':mode===2?'high':mode===1||mode===0&&dark?'low':'off',
  reversing:Boolean(driving&&reverse),
  brake:Boolean(driving&&brake)
 }
}
export function beamFootprint(mode,length,width){
 if(mode!=='low'&&mode!=='high')return null;
 const high=mode==='high';
 return {start:length-1,end:length+(high?305:151),spread:high?28:40,near:width*.72,far:width*(high?1.3:1.6),opacity:high?'#fff6d7dd':'#fff192bd'};
}
