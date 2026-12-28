// Pure pricing consequence engine. Callers supply authoritative prices,
// demand baselines and scene conditions. Nothing here reads a clock, a
// client hint or a scripted cutscene timetable.

export const protestTiers=Object.freeze({
 none:0,gather:1,throwObjects:2,assault:3
});
export const protestTierNames=Object.freeze(['none','gather','throwObjects','assault']);

const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
const unit=n=>clamp(finite(n,0),0,1);

export const sectorProfiles=Object.freeze({
 transit:Object.freeze({elasticity:-1.45,dependence:0.92,baselineDemand:100,label:'公共交通'}),
 meal:Object.freeze({elasticity:-1.15,dependence:0.55,baselineDemand:40,label:'餐饮'}),
 lodging:Object.freeze({elasticity:-0.95,dependence:0.4,baselineDemand:24,label:'住宿'}),
 clinic:Object.freeze({elasticity:-0.7,dependence:0.62,baselineDemand:18,label:'诊所'}),
 tuition:Object.freeze({elasticity:-0.85,dependence:0.48,baselineDemand:16,label:'补习'}),
 retail:Object.freeze({elasticity:-1.05,dependence:0.5,baselineDemand:36,label:'零售'})
});

export function sectorProfile(kind){
 if(typeof kind==='string'&&sectorProfiles[kind])return sectorProfiles[kind];
 if(kind===0)return sectorProfiles.lodging;
 if(kind===1)return sectorProfiles.meal;
 if(kind===2)return sectorProfiles.clinic;
 if(kind===3)return sectorProfiles.tuition;
 return sectorProfiles.retail;
}

export function demandAfterPrice({
 baselinePrice,price,baselineDemand,elasticity
}={}){
 const base=Math.max(1,finite(baselinePrice,1));
 const next=Math.max(0,finite(price,base));
 const qty=Math.max(0,finite(baselineDemand,100));
 const e=finite(elasticity,-1.2);
 if(next===0)return {baselineDemand:qty,demand:qty,ratio:1,priceRatio:0,lost:0};
 const priceRatio=next/base;
 const ratio=clamp(priceRatio**e,0,2.5);
 const demand=qty*ratio;
 return {baselineDemand:qty,demand,ratio,priceRatio,lost:Math.max(0,qty-demand)};
}

export function complaintIndex({
 baselinePrice,price,dependence,previous,demandRatio
}={}){
 const base=Math.max(1,finite(baselinePrice,1));
 const next=Math.max(0,finite(price,base));
 const dep=unit(dependence??0.6);
 const prior=clamp(finite(previous,0),0,100);
 const priceRatio=next/base;
 const over=Math.max(0,priceRatio-1);
 const drop=Math.max(0,1-finite(demandRatio,1));
 const shock=over*dep*38+drop*dep*42+(priceRatio>=8?18:0)+(priceRatio>=20?16:0);
 const cooled=prior*0.35;
 return clamp(Math.round(cooled+shock),0,100);
}

function protestTier({
 complaint,crowdSize,securityLevel,ceoPresent,priceRatio,dependence
}){
 const crowd=Math.max(0,finite(crowdSize,0));
 const security=unit(securityLevel);
 const dep=unit(dependence);
 if(complaint<28||crowd<6||priceRatio<=1.25||dep<0.25)return protestTiers.none;
 if(complaint<52||crowd<12||priceRatio<=1.6)return protestTiers.gather;
 if(complaint<74||crowd<20||security>=0.72||priceRatio<3)return protestTiers.throwObjects;
 if(!ceoPresent||security>=0.4||crowd<24||complaint<80||priceRatio<4)return protestTiers.throwObjects;
 return protestTiers.assault;
}

export function injuryHook({tier,ceoPresent,securityLevel,ceoHealth}={}){
 const security=unit(securityLevel);
 const health=clamp(finite(ceoHealth,100),0,100);
 if(tier!==protestTiers.assault||!ceoPresent||security>=0.4||health<=1){
  return Object.freeze({
   apply:false,targetRole:'ceo',severity:null,healthDelta:0,minHealth:1,
   knockout:false,lethal:false,reason:null
  });
 }
 const raw=security<0.18?22:14;
 const next=Math.max(1,health-raw);
 return Object.freeze({
  apply:true,targetRole:'ceo',severity:next<=40?'major':'minor',
  healthDelta:next-health,minHealth:1,knockout:false,lethal:false,
  reason:'pricing-protest-assault'
 });
}

export function securityHook({tier,securityLevel,complaint}={}){
 const security=unit(securityLevel);
 const needed=tier>=protestTiers.gather;
 return Object.freeze({
  needed,
  recommendedLevel:tier>=protestTiers.assault?0.75:tier>=protestTiers.throwObjects?0.55:tier>=protestTiers.gather?0.35:0,
  hqLockdown:tier>=protestTiers.throwObjects,
  dispatchGuard:needed&&security<0.5,
  currentLevel:security,
  complaint:clamp(finite(complaint,0),0,100)
 });
}

export function evaluatePricingConsequences(input={}){
 const profile=sectorProfile(input.sector??input.kind);
 const baselinePrice=Math.max(1,finite(input.baselinePrice,1));
 const price=Math.max(0,finite(input.price,baselinePrice));
 const demand=demandAfterPrice({
  baselinePrice,price,
  baselineDemand:input.baselineDemand??profile.baselineDemand,
  elasticity:input.elasticity??profile.elasticity
 });
 const complaints=complaintIndex({
  baselinePrice,price,
  dependence:input.dependence??profile.dependence,
  previous:input.previousComplaint??0,
  demandRatio:demand.ratio
 });
 const crowdSize=Math.max(0,finite(input.crowdSize,0));
 const securityLevel=unit(input.securityLevel??0.25);
 const ceoPresent=input.ceoPresent===true;
 const priceRatio=demand.priceRatio;
 const tier=protestTier({
  complaint:complaints,crowdSize,securityLevel,ceoPresent,priceRatio,
  dependence:input.dependence??profile.dependence
 });
 const injury=injuryHook({tier,ceoPresent,securityLevel,ceoHealth:input.ceoHealth});
 const security=securityHook({tier,securityLevel,complaint:complaints});
 const protest=Object.freeze({
  triggered:tier>protestTiers.none,
  tier,tierName:protestTierNames[tier],
  crowdSize,
  shouting:tier>=protestTiers.gather,
  throwing:tier>=protestTiers.throwObjects,
  assault:tier>=protestTiers.assault,
  location:'hq-exterior'
 });
 return Object.freeze({
  baselinePrice,price,priceRatio,sector:profile.label,
  demand:Object.freeze(demand),
  complaintIndex:complaints,
  protest,injury,security,
  reasonable:priceRatio<=1.25&&complaints<28&&tier===protestTiers.none
 });
}

export function applyInjuryHook(actor,hook){
 if(!actor||!hook?.apply)return {applied:false,health:actor?.health??null};
 const health=Number.isFinite(actor.health)?actor.health:100;
 const next=Math.max(hook.minHealth??1,health+(hook.healthDelta??0));
 actor.health=next;
 actor.injury=hook.severity;
 return {applied:true,health:next,severity:hook.severity,lethal:false};
}

export function demandAcceptsSale(reaction,roll=1){
 const ratio=reaction?.demand?.ratio??1;
 const priceRatio=reaction?.priceRatio??1;
 if(ratio>=0.97)return true;
 if(ratio<=0.2||priceRatio>=4)return false;
 return finite(roll,1)<=ratio;
}
