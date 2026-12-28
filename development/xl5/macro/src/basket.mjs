import poland from '../fixtures/poland.json' with {type:'json'};
import {add,cents,prorate} from './money.mjs';

export const minimum=cents(poland.grossWages.minimum.pln);
export const median=cents(poland.grossWages.median.pln);
export const foods=Object.freeze(poland.retail.items.map(([id,name,unit,price,n,d,legacy,pack])=>
  Object.freeze({id,name,unit,pack,sourceCents:cents(price),n,d,legacyCents:legacy*100,baseCents:prorate(cents(price),n,d)})));
export const foodPrice=add(...foods.map(f=>f.baseCents));
export const oldFood=add(...foods.map(f=>f.legacyCents));
const p=poland.retail.prices,s=poland.householdSurvey,w=s.weightsPerThousand;
// Polish HBS expenditure shares proxy quantities, not a statutory CPI.
// The energy share is inside housing. Never count it twice. All weights
// remain frozen across places, price changes, and scenario comparisons.
export const basket=Object.freeze([
  ['food',w.food,foodPrice,'one each, five comparable packs'],
  ['rent',w.housingIncludingEnergy-w.ofWhichEnergy,cents(p.oneBedroomOutskirts),'1-bedroom flat outside centre/month'],
  ['utilities',w.ofWhichEnergy,cents(p.utilities85m2),'85 m² heat, water, power and waste/month'],
  ['goods',w.householdGoods,prorate(cents(poland.paper.pln),poland.paper.gamePack,poland.paper.pack),'four ply × 6 rolls'],
  ['transport',w.transport,cents(p.monthlyTransit),'local transit pass/month'],
  ['communications',w.communications,cents(p.broadband60MbpsUnlimitedMonthly),'unlimited 60 Mbps+/month']
].map(([id,weight,baseCents,unit])=>Object.freeze({id,weight,baseCents,unit,
  quantityNumerator:cents(s.averageSpendPerPersonMonthly)*weight,quantityDenominator:1000*baseCents})));
export const basePrices=Object.freeze(Object.fromEntries(basket.map(r=>[r.id,r.baseCents])));

// Integer price relatives at original fixed quantities. Missing categories
// stay missing and aggregate coverage is explicitly measured in permille.
export function compareBasket(prices){
  const lines=basket.map(q=>{
    const current=prices[q.id]??null;
    if(current!==null&&(!Number.isSafeInteger(current)||current<=0))throw RangeError('price');
    const ratio=current===null?null:current/q.baseCents;
    return {...q,current,ratio,flag:ratio!==null&&Math.abs(ratio-1)>.25};
  });
  const known=lines.filter(r=>r.ratio!==null);
  const coverage=known.reduce((n,q)=>n+q.weight,0);
  const polishCents=prorate(cents(s.averageSpendPerPersonMonthly),coverage,1000);
  const units=known.reduce((n,q)=>n+q.quantityNumerator*q.current/q.quantityDenominator,0);
  return {kind:'fixed-sample',weightYear:2025,coverage,missing:lines.filter(r=>r.ratio===null).map(r=>r.id),
    polishCents,gameCents:Math.round(units),ratio:coverage?known.reduce((n,q)=>n+q.weight*q.ratio,0)/coverage:null,lines};
}
