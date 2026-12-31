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

// Read-only case presentation for reviewed scenes that bypass the old main
// update. The overview owner still owns every case action and state change.
export function createReviewedLawHud(){
 let role=null,prior=null,completed=null;
 const paint=(node,hidden,text)=>{
  if(!node)return;
  if(node.hidden!==hidden)node.hidden=hidden;
  if(node.textContent!==text)node.textContent=text;
 };
 return function render({snapshot,scope,expected,accepted,wanted,status}){
  const me=snapshot?.me,generation=me?.generation??snapshot?.life?.generation;
  const key=typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)&&scope===expected&&
   snapshot?.visualReturnScope===scope&&typeof me?.cid==='string'&&!!me.cid&&
   Number.isSafeInteger(generation)&&generation>0?JSON.stringify([scope,me.cid,generation]):null;
  const hadVisible=!!(wanted&&!wanted.hidden||status&&!status.hidden);
  // An unverified response may briefly omit the entire own-role snapshot.
  // Hide private details, but retire the last confirmed identity only when
  // another exact own role has itself been accepted.
  if(accepted&&key&&key!==role){role=key;prior=null;completed=null}
  const armory=me?.armory,record=armory?.case;
  // A confirmed full owner overview may omit armory for a clean role.
  // This is an empty display, never a completion of a prior known case.
  if(accepted&&key&&armory===undefined&&!prior&&!completed){
   paint(wanted,true,'');paint(status,true,'');return;
  }
  const validArmory=armory&&typeof armory==='object'&&!Array.isArray(armory);
  const active=record&&typeof record==='object'&&!Array.isArray(record);
  const stars=active&&['dispatch','pursuit'].includes(record.stage)&&
   Number.isSafeInteger(record.level)&&record.level>=1&&record.level<=5?record.level:null;
  const custody=active?(record.stage==='custody'?'游戏内行政拘留':record.stage==='criminalHold'?'游戏内刑事拘留':record.stage==='sentence'?'游戏内服刑':null):null;
  // Absence is authoritative only on a confirmed full own-role overview.
  // A rejected, incomplete or stale response is not a resolved case.
  if(!accepted||!key||!validArmory||(record!=null&&!stars&&!custody)){
   paint(wanted,true,'');
   paint(status,!(hadVisible||prior||completed),'本人案件状态待核验');
   return;
  }
  if(stars||custody){
   prior=stars?'wanted':'custody';completed=null;
   paint(wanted,!stars,stars?'★'.repeat(stars)+'☆'.repeat(5-stars):'');
   paint(status,false,custody||('游戏内通缉 '+stars+' 星 · 已登记'));
   return;
  }
  if(prior){completed=prior;prior=null}
  paint(wanted,true,'');
  paint(status,!completed,completed?'本人当前无在办'+(completed==='wanted'?'通缉':'羁押')+'，既有记录保留':'');
 };
}
