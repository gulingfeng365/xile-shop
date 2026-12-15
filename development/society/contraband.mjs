import {npcTradeNotice} from './npc-property.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {market,seconds} from '../../site/city2d-armory.js';
import {goodsPrice,illegalGoods,qualities} from '../../site/city2d-law.js';
import {reportHealthIncident} from './armory-law.mjs';

const nearby=spot=>spot?.room==='street'&&Math.hypot(spot.x-market.x,spot.y-market.y)<=64;
const spend=(actor,value)=>{actor.energy=Math.max(0,(actor.energy??70)-value)};
const illicit=(s,p,spot,label,evidence,extra=1)=>reportHealthIncident(s,p,spot,{
 law:'contraband',label,level:3,loss:8+extra*2,severity:extra,evidence
});
export const contrabandOps=new Set(['contact','illicitBuy','illicitSell','illicitMaterials','illicitMake']);
export function contrabandAction(s,p,a,command,spot,check){
 check(nearby(spot),'请走到银杏路街坊的交易点');
 const {op,goods,quality}=command;
 check(!inCustody(s.npcs[32]?.armory?.case),'这位街坊当前不在街区');
 if(op==='contact'){
  a.contactUntil=s.now+90*seconds;
  return [0,'已向街坊打听，交易和抽象制作选项已显示'];
 }
 check(a.contactUntil>s.now,'请先向这位街坊打听');
 const inventory=a.goods??={};
 if(op==='illicitMaterials'){
  check((a.materials||0)<10,'材料已满');
  a.materials=(a.materials||0)+1;
  return [-45,'已购入 1 份通用材料'];
 }
 const spec=Object.hasOwn(illegalGoods,goods)?illegalGoods[goods]:null;
 check(spec&&Number.isInteger(quality)&&qualities[quality],'请选择编号和纯度');
 const slots=inventory[goods]??=[0,0,0];
 const mode=qualities[quality];
 const name=spec.name+' · '+mode.name;
 if(op==='illicitMake'){
  check(!(a.nextMake>s.now)&&p.energy>=9&&(a.materials||0)>=mode.materials,'需要材料、体力并等待上次尝试结束');
  check(slots[quality]<8,'随身持有数量已满');
  a.materials-=mode.materials;spend(p,9);
  a.nextMake=s.now+4*seconds;
  const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
  const ability=(36+(a.craftSkill||0)*2)+p.energy*.19;
  const chance=Math.max(.08,Math.min(.92,.63+(ability-spec.difficulty-mode.challenge)/85));
  const success=random()<chance;
  const hazardous=spec.risk!=='一般'&&random()<(success?.14:.48)+quality*.1;
  if(success)slots[quality]++;
  a.craftSkill=Math.min(18,(a.craftSkill||0)+(success?2:1));
  if(hazardous){
   const health=p.health??100;
   p.health=Math.max(Math.min(30,health),health-(spec.risk==='剧毒'?20:14)-quality*3);
   spend(p,10+quality*2);
  }
  illicit(s,p,spot,'尝试制作'+name,{goods,quality,hazard:hazardous?spec.risk:null},quality+1);
  return [0,(success?'制成':'未制成')+name+(hazardous?' · 触发'+spec.risk+'风险，生命和体力下降':'')];
 }
 const bank=s.illicitMarket??={funds:920,stock:{a:[10,6,3],b:[8,5,2],c:[7,3,2]}};
 if(op==='illicitBuy'){
  check(bank.stock[goods][quality]>0&&slots[quality]<8,'该批库存已售完或随身持有数量已满');
  const price=goodsPrice(goods,quality,'buy');
  slots[quality]++;bank.stock[goods][quality]--;bank.funds+=price;
  npcTradeNotice(s,spot,goods,quality,op);
  illicit(s,p,spot,'买入'+name,{goods,quality,price},quality+1);
  return [-price,'买入'+name+'，交易已被记录'];
 }
 check(op==='illicitSell'&&slots[quality]>0,'你没有这批物品');
 const price=goodsPrice(goods,quality,'sell');
 check(bank.funds>=price,'对方资金不足');
 slots[quality]--;bank.stock[goods][quality]++;bank.funds-=price;
 npcTradeNotice(s,spot,goods,quality,op);
 illicit(s,p,spot,'卖出'+name,{goods,quality,price},quality+1);
 return [price,'卖出'+name+'，交易已被记录'];
}
