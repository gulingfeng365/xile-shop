export const detention = {
 spawn:[420,330],
 hall:[186,108,468,360],
 desk:[555,268],
 gate:[420,437]
};
export const detentionRoom=city=>'detention-'+city;
export const confinement=file=>file?.stage==='criminalHold'||file?.stage==='sentence';
export const inCustody=file=>file?.stage==='custody'||confinement(file);
// A game case is not an intake receipt, a dispatch attestation, or a verdict.
export function fieldCaseStatusText(file,currentRoom){
 if(!['dispatch','pursuit'].includes(file?.stage))return '';
 const pursuing=file.stage==='pursuit';
 const category=file.criminal===true?'刑事案件':file.criminal===false||file.criminal===undefined?'违法事件':'游戏案件';
 const level=Number.isSafeInteger(file.level)&&file.level>=1&&file.level<=3
  ?' · '+(pursuing?'通缉':'处置等级')+' '+file.level+' 级':'';
 const separate=typeof file.room==='string'&&typeof currentRoom==='string'&&file.room!==currentRoom;
 const phase=pursuing?'处置进行中':'已登记，等待现场处置';
 return category+level+' · '+phase+(separate?'（不在当前场景）':'');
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
