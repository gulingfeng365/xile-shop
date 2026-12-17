// Fictional profiles. Only the active street population needs a model.
// Dates use the same game clock as careers and school, never wall time.
const day=86400000,year=365*day;
export const builds=['纤细','匀称','结实','圆润'];
export const hairstyles=['短发','发髻','齐肩','卷发','双辫','侧分','长发'];
export const outfits=['日常衫','奶油条纹衫','灯芯绒背带裤','银杏围巾','棒球外套','格纹马甲'];
export const genders=['男','女'];
export const ageGroup=age=>age<12?'儿童':age<18?'少年':age<40?'青年':age<60?'中年':'长者';
export const heightBand=age=>age<18?[Math.min(142,75+age*4),Math.min(213,101+age*7)]:[135,215];
export const profileLine=q=>q?[q.gender,ageGroup(q.age),q.age+' 岁',q.height+' 厘米',builds[q.build]].join(' · '):'';
function hash(key){
 let seed=2166136261;
 for(let i=0;i<key.length;i++)seed=Math.imul(seed^key.charCodeAt(i),16777619);
 seed=Math.imul(seed^(seed>>>16),0x45d9f3b);
 return (seed^(seed>>>16))>>>0
}
export function profileAt(record,now=0){
 const elapsed=Math.max(0,Math.floor((now-record.since)/year));
 const {gender,build,hair}=record,age=record.age+elapsed;
 const growth=Math.min(elapsed,Math.max(0,18-record.age));
 const height=Math.min(215,record.height+Math.min(growth*5,Math.max(0,177-record.height)));
 return {age,height,gender,build,hair,...(record.outfit?{outfit:record.outfit}:{})}
}
// Procedural profiles take elapsed world time, not the authoritative absolute
// clock used by persisted avatar dates. A missing origin means baseline age.
export function npcAgeElapsed(worldMs,originMs){
 return Number.isFinite(worldMs)&&Number.isSafeInteger(originMs)&&originMs>=0&&worldMs>=originMs
  ?Math.round(worldMs)-originMs:0
}
export function residentProfile(id,elapsedMs=0,child=false,stage){
 const n=hash(String(id)),m=hash('shape-'+id);
 const gender=genders[n%2],worker=/^(staff|civic|ginkgo)-/.test(id);
 const range=[[6,6],[12,3],[15,3],[18,5],[22,6],[24,12]][stage];
 const age=range?range[0]+m%range[1]:child?6+(m%12):18+m%(worker?45:66);
 const height=age<18?Math.round(84+age*5+(n>>>3)%13):145+((n>>>6)%24)+((m>>>8)%22);
 return profileAt({age,height,gender,build:(n>>>16)%4,outfit:(m>>>19)%outfits.length,hair:(m>>>12)%hairstyles.length,since:-(m%365)*day},elapsedMs)
}
export function playerProfile(id,record,generation,now=0){
 if(record)return profileAt(record,now);
 // A placeholder has no recorded birth date. It stays at baseline until
 // the actual avatar is created, then uses its own authoritative timestamp.
 return residentProfile('civic-player-'+(generation||1)+'-'+id)
}
export function saveProfile(p,a,now,check){
 const {age,height,gender,build,hair,outfit=0}=a;
 check(Number.isInteger(outfit)&&outfits[outfit],'请选择已有服装');
 check(Number.isInteger(age)&&age>=6&&age<=100,'游戏角色年龄须为 6 至 100 岁');
 const [lo,hi]=heightBand(age);
 check(Number.isInteger(height)&&height>=lo&&height<=hi,'身高范围为 '+lo+' 至 '+hi+' 厘米');
 check(genders.includes(gender)&&Number.isInteger(build)&&builds[build]&&Number.isInteger(hair)&&hairstyles[hair],'请选择人物外形');
 const old=p.avatar;
 const since=old&&profileAt(old,now).age===age?now-((now-old.since)%year):now;
 p.avatar={age,height,gender,build,hair,outfit,since};
 return '人物资料已保存 · '+profileLine(p.avatar)
}
export function proportions(q){
 const child=q.age<12,teen=q.age<18,elder=q.age>=60;
 const size=q.height/170*.76;
 const width=[.83,1,1.13,1.25][q.build];
 return {size,width,head:child?1.21:teen?1.08:1,legs:child?.76:teen?.93:elder?.91:1,
  shoulders:width*(q.gender==='女'?.96:1.04),stride:child?.72:elder?.67:1,
  lean:elder?1.5:0,elder}
}

// Crown-to-sole height excludes headwear. Keep labels clear of a bun or cap.
export function crown(q,hat=false){
 if(!q)return 32;
 const {size,head}=proportions(q);
 return (42+head*(hat?4:q.hair===1?7:q.hair===3?2:0))*size
}
const heightsKey='ginkgo.showHeights.v1';
export let showHeights=false;
try{showHeights=localStorage.getItem(heightsKey)==='on'}catch{}
export function toggleHeights(){
 showHeights=!showHeights;
 try{localStorage.setItem(heightsKey,showHeights?'on':'off')}catch{}
}
