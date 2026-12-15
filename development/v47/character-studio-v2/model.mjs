export const groups=Object.freeze({
 '脸型':{faceWidth:'脸宽',faceHeight:'脸长',forehead:'额头宽度',cheekbones:'颧骨',cheeks:'脸颊饱满度',jaw:'下颌宽度',chin:'下巴长度'},
 '眼睛与眉毛':{eyes:'眼睛大小',spacing:'眼距',eyeHeight:'眼位高低',eyeTilt:'眼尾倾斜',brows:'眉峰',browHeight:'眉位高低',browWeight:'眉毛粗细'},
 '鼻子与嘴唇':{nose:'鼻梁突出度',noseWidth:'鼻翼宽度',noseTip:'鼻尖高低',mouth:'嘴宽',lip:'嘴唇厚度',smile:'嘴角高低'},
 '耳朵与身形':{ears:'耳朵大小',earFlare:'耳朵外张',height:'身高比例',shoulders:'肩宽',build:'身形宽度'}
});
export const morphKeys=Object.freeze(Object.values(groups).flatMap(Object.keys));
export const styles=Object.freeze({
 body:{balanced:'中性角色',woman:'女角色',man:'男角色'},
 hair:{crop:'清爽短发',part:'侧分短发',waves:'披肩微卷',bob:'齐颈短发',tail:'低马尾',bun:'盘发',shaved:'寸头'},
 hairTint:{ink:'墨黑',chestnut:'栗棕',copper:'铜棕',ash:'灰银',gold:'浅金'},
 iris:{dark:'深棕',honey:'琥珀',green:'灰绿',blue:'灰蓝',gray:'灰黑'},
 tone:{almond:'浅杏',peach:'蜜桃',warm:'暖棕',olive:'橄榄',bronze:'铜棕',deep:'深棕'},
 lipTint:{natural:'自然',rose:'玫粉',berry:'浆果',terra:'茶棕'},
 cloth:{teal:'苔绿',blue:'港蓝',amber:'琥珀',violet:'暮紫',slate:'石墨'}
});
export const paints={
 hairTint:{ink:'#22212a',chestnut:'#593d39',copper:'#7d4834',ash:'#9b999f',gold:'#b49460'},
 iris:{dark:'#43302b',honey:'#895830',green:'#4d685c',blue:'#536d87',gray:'#545460'},
 tone:{almond:'#eec5aa',peach:'#dc9f84',warm:'#bb805e',olive:'#b08762',bronze:'#955d43',deep:'#63413a'},
 lipTint:{natural:'#ae6965',rose:'#af5269',berry:'#853951',terra:'#965b4d'},
 cloth:{teal:'#5d8d80',blue:'#507ca2',amber:'#b58557',violet:'#7f6e9d',slate:'#535766'}
};
const baseMorph=()=>Object.fromEntries(morphKeys.map(k=>[k,0]));
const baseStyle=Object.freeze({body:'balanced',hair:'part',hairTint:'ink',iris:'dark',tone:'warm',lipTint:'natural',cloth:'teal'});
export function defaultLook(legacy={}){
 const morph=baseMorph();
 for(const k of ['jaw','eyes','spacing','brows','nose','mouth'])if(Number.isInteger(legacy?.[k])&&Math.abs(legacy[k])<=4)morph[k]=legacy[k]*5;
 return {v:2,style:{...baseStyle},morph};
}
export function preset(key){
 const l=defaultLook();
 if(key==='woman'){Object.assign(l.style,{body:'woman',hair:'waves',tone:'peach',lipTint:'rose'});Object.assign(l.morph,{jaw:-10,chin:-4,shoulders:-9,eyes:5,lip:5});}
 if(key==='man'){Object.assign(l.style,{body:'man',hair:'part',tone:'warm'});Object.assign(l.morph,{jaw:9,brows:4,browWeight:7,shoulders:10,chin:3});}
 return l;
}
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
export function validateLook(l){
 if(!exact(l,['v','style','morph'])||l.v!==2||!exact(l.style,Object.keys(styles))||!exact(l.morph,morphKeys))return null;
 if(Object.entries(styles).some(([k,v])=>typeof l.style[k]!=='string'||!Object.hasOwn(v,l.style[k])))return null;
 if(morphKeys.some(k=>!Number.isInteger(l.morph[k])||Math.abs(l.morph[k])>20))return null;
 return {v:2,style:Object.fromEntries(Object.keys(styles).map(k=>[k,l.style[k]])),morph:Object.fromEntries(morphKeys.map(k=>[k,l.morph[k]]))};
}
export function proportions(look){
 const m=look.morph,s=look.style.body,b=s==='woman'?-1:s==='man'?1:0;
 return {
  width:.61+m.faceWidth*.004+ b*.023,length:.78+m.faceHeight*.004+b*.014,forehead:1+m.forehead*.007,
  cheek:m.cheekbones*.004,full:m.cheeks*.004,jaw:1+m.jaw*.009+b*.045,chin:m.chin*.005,
  eyeScale:1+m.eyes*.014,eyeSpread:.247+m.spacing*.003,eyeY:.145+m.eyeHeight*.004,eyeTilt:m.eyeTilt*.017,
  browPeak:.038+m.brows*.0026,browY:.295+m.browHeight*.004,browWidth:.026+m.browWeight*.00075,
  bridge:.12+m.nose*.0032,noseW:.105+m.noseWidth*.0019,noseY:-.198+m.noseTip*.003,
  lipsW:.31+m.mouth*.005,lipsH:.068+m.lip*.0025,smile:m.smile*.0025,
  earSize:1+m.ears*.012,earOut:.025+m.earFlare*.0014,
  height:1+m.height*.006,shoulders:.78+m.shoulders*.007+b*.07,build:1+m.build*.008
 };
}
