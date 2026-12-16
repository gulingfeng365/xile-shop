import {illegalGoods} from '../../site/city2d-law.js';

// Game-time milliseconds. A full meter stays full until relief or recovery.
// Durations and effects are fictional balance parameters.
const hour=3600000;
import {habits as specs,flip,lights} from '../../site/city2d-habits.js';
export function smoke(p){
 if(!(p.tobacco>0))throw Error('没有烟草');
 if(p.lighter>0)p.lighter--;
 else if(p.matches>0)p.matches--;
 else throw Error('需要打火机或火柴');
 p.tobacco--;
 (p.habits??={}).tobacco={level:0,elapsed:0,rising:true};
 return '吸烟后烟瘾暂时缓解，余 '+p.tobacco+' 份'
}
export function indulge(p,key,gain=specs[key].gain){
 const spec=specs[key];
 const map=p.habits??={};
 const h=map[key]??={level:0};
 const relieved=h.level===spec.limit;
 if(relieved)h.rising=true;
 h.level=relieved?Math.floor(spec.limit*.65):Math.min(spec.limit,h.level+gain);
 h.elapsed=0;
 return spec.name+' · 瘾力 '+h.level+'/'+spec.limit+(h.level===spec.limit?'，已经感到焦虑、难以集中。':relieved?'，不适暂时缓解。':'');
}
export function habitView(p){
 let mood=100;
 const meters=Object.entries(p.habits||{}).map(([key,h])=>{
  const active=h.level===specs[key].limit,stage=active?1+Math.floor(h.elapsed/hour):0;
  mood-=stage*18;
  return {key,name:specs[key].name,level:h.level,limit:specs[key].limit,stage,physical:specs[key].physical>0,
   status:!active?h.rising?'正在积累':'未满格':stage<3?'焦虑、难以集中':specs[key].physical?'强烈不适、体力和健康下降':'疲倦、烦躁、体力下降'}
 });
 return {mood:Math.max(0,mood),meters};
}
export function recover(p,amount){
 for(const [key,h] of Object.entries(p.habits||{})){
  h.rising=false;h.level-=amount;h.elapsed=0;
  if(h.level<=0)delete p.habits[key]
 }
}
export function passTime(p,dt){
 if(!(dt>0))return;
 for(const [key,h] of Object.entries(p.habits||{})){
  let t=dt;
  while(t>0){
   if(h.rising&&h.level<specs[key].limit){
    const interval=hour/10;
    const used=Math.min(t,interval-h.elapsed);
    t-=used;h.elapsed+=used;
    if(h.elapsed===interval){h.elapsed=0;h.level++}
    continue
   }
   const step=h.level===specs[key].limit?hour:12*hour;
   const next=(Math.floor(h.elapsed/step)+1)*step;
   const used=Math.min(t,next-h.elapsed);
   h.elapsed+=used;t-=used;
   if(h.elapsed<next)break;
   if(h.level===specs[key].limit){
    const stage=h.elapsed/hour;
    p.energy=Math.max(0,(p.energy??75)-stage*5);
    if(stage>=2&&specs[key].physical){
     const hp=p.health??100;
     p.health=Math.max(Math.min(20,hp),hp-specs[key].physical)
    }
    if(stage<6)continue;
    h.rising=false;
   }
   h.elapsed=0;h.level-=5;
   if(h.level<=0){delete p.habits[key];break}
  }
 }
}
export function heartbeat(p,now,spot){
 if(!p.habits)return;
 const dt=now-Math.max(p.habitAt??now,spot?.onlineSince??0);
 if(spot&&dt<=12*50000)passTime(p,dt);
 p.habitAt=spot?now:null;
}
export const dependent=p=>Object.entries(p.habits||{}).some(([key,h])=>h.level===specs[key].limit);
export function round(p,choice,other){
 const hands=['石头','布','剪刀'];
 const score=p.arcade??={plays:0,wins:0};
 const won=(choice-other+3)%3===1;
 score.plays++;
 if(won)score.wins++;
 score.last=hands[choice]+' 对 '+hands[other]+'，'+(won?'你赢了':choice===other?'平局':'你输了');
 return score.last
}
export function habitAction(p,a,check,now){
 if(a.key==='console'){
  const board=p.console??={level:0,mask:lights(0),moves:0,played:0};
  check(Number.isInteger(a.move)&&a.move>=0&&a.move<9&&board.moves===a.moves,'请按当前关卡选择灯格');
  const dt=now-(board.at??now);
  board.at=now;
  // A move after an idle period starts a new interval. Client time is ignored.
  const before=Math.floor(board.played/50000);
  if(dt>0&&dt<=5*50000)board.played+=dt;
  const seconds=Math.floor(board.played/50000)-before;
  board.moves++;
  board.mask=flip(board.mask,a.move);
  const solved=!board.mask;
  if(solved)board.mask=lights(++board.level);
  return (solved?'过关！':'灯光已切换')+(seconds?' · '+indulge(p,'console',seconds):'')
 }
 if(a.key==='game'){
  check(Number.isInteger(a.hand)&&a.hand>=0&&a.hand<3,'请选择出拳');
  return round(p,a.hand,Math.floor(Math.random()*3))
 }
 if(a.key==='coffee'){
  check(p.bag[6]>0,'需要一份营养餐');
  p.bag[6]--;p.energy=Math.min(100,p.energy+35);
  return '用餐并喝了'+indulge(p,a.key)
 }
 const slots=p.armory?.goods?.[a.key];
 check(Object.hasOwn(illegalGoods,a.key)&&Number.isInteger(a.quality)&&a.quality>=0&&a.quality<3&&slots?.[a.quality]>0,'没有这批物品');
 slots[a.quality]--;
 return '使用了'+indulge(p,a.key)
}
