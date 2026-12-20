export const detention = {
 spawn:[420,330],
 hall:[186,108,468,360],
 desk:[555,268],
 gate:[420,437]
};
export const detentionRoom=city=>'detention-'+city;
export const confinement=file=>file?.stage==='criminalHold'||file?.stage==='sentence';
export const inCustody=file=>file?.stage==='custody'||confinement(file);
export const custodyExpired=(file,now)=>!!file&&(file.stage==='custody'||file.stage==='sentence')&&Number.isFinite(file.until)&&Number.isFinite(now)&&now>=file.until;
export const custodyHoldsMovement=(file,now)=>file?.stage==='custody'&&!custodyExpired(file,now);
const finitePoint=point=>Array.isArray(point)&&Number.isFinite(point[0])&&Number.isFinite(point[1]);
export function detentionReleaseStop(station,lookup){
 if(!station||!Number.isFinite(station.i)||!Number.isFinite(station.j)||!station.id||typeof lookup!=='function')return null;
 try{
  const stop=lookup(station);
  return finitePoint(stop)?[stop[0],stop[1]]:null;
 }catch{
  return null;
 }
}
export function nearestStreetFallback(candidates){
 for(const point of candidates||[])if(finitePoint(point))return [point[0],point[1]];
 return null;
}
export function weaponConfiscated(spec,armory){
 if(!spec||!['firearm','melee','throwable'].includes(spec.kind))return false;
 if(armory?.items?.[spec.id])return false;
 if(Array.isArray(armory?.confiscated)&&armory.confiscated.includes(spec.id))return true;
 if(Array.isArray(armory?.case?.seized)&&armory.case.seized.includes(spec.id))return true;
 return false;
}
export const illegalGoods={
 a:{name:'毒品 A',form:'扁匣',color:'#a474a6',buy:90,sell:65,difficulty:35,risk:'一般'},
 b:{name:'毒品 B',form:'封签瓶',color:'#4e9b83',buy:145,sell:100,difficulty:52,risk:'剧毒'},
 c:{name:'毒品 C',form:'方包',color:'#c78c45',buy:210,sell:145,difficulty:69,risk:'腐蚀'}
};
export const qualities=[
 {name:'低纯度',price:.8,challenge:0,materials:1},
 {name:'中纯度',price:1,challenge:13,materials:2},
 {name:'高纯度',price:1.4,challenge:27,materials:3}
];
export const goodsPrice=(goods,quality,side)=>Math.round(illegalGoods[goods][side]*qualities[quality].price);
