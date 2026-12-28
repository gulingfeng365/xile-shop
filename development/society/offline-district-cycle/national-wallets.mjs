// A model household holds its money exactly once. Its adult members
// each control their share and jointly cover costs for dependents.
import {child,check,upper} from './national-roster.mjs';
import {equivalenceScale} from '../world63-c38-income-distribution.mjs';

const urban=kind=>kind==='main'||kind==='satellite'||kind==='town';
const total=a=>a.reduce((n,v)=>n+v,0);
const natural=n=>Number.isSafeInteger(n)&&n>=0;

export function adultShare(balance,adults,index){
 check(natural(balance)&&natural(adults)&&adults>=1&&adults<=4&&natural(index)&&index<adults,'adult-share');
 return Math.floor(balance/adults)+Number(index<balance%adults);
}

// For each income band we know the number of single and multi-person
// households, and the exact population. If x is the number of four-person
// households, the counts of threes and pairs are extra-2x and multi-extra+x.
// Solve the one remaining degree of freedom inside the area-wide size quota.
export function bandSizes(groups,sizes){
 const bounds=groups.map(g=>{
  const {households,people}=g,empty=households===0&&people===0;
  const one=g.singleHouseholds??(empty?0:NaN),many=g.multiHouseholds??(empty?0:NaN);
  const extra=people-one-2*many;
  check([one,many,extra].every(natural)&&one+many===households&&extra<=2*many,'invalid-band');
  const low=Math.max(0,extra-many),room=Math.floor(extra/2)-low;
  return {one,many,extra,low,room};
 });
 const spare=sizes[3]-total(bounds.map(b=>b.low)),capacity=total(bounds.map(b=>b.room));
 check(natural(spare)&&spare<=capacity,'income-four-person-quota');
 let used=0,room=0;
 const rows=bounds.map(b=>{
  room+=b.room;
  const until=capacity?Math.floor(room*spare/capacity):0;
  const four=b.low+until-used;
  used=until;
  return [b.one,b.many-b.extra+four,b.extra-2*four,four];
 });
 check(sizes.length===4&&sizes.every((size,i)=>size===total(rows.map(r=>r[i]))),'income-by-size');
 return rows;
}

function bySize(counts){
 let total=0,step=367;
 const ends=counts.map(n=>total+=n);
 while(true){
  let a=step,b=total||1;
  while(b)[a,b]=[b,a%b];
  if(a===1)break;
  step+=2;
 }
 return {total,step,ends,used:0,counts};
}
function pool(d,income,city){
 const sizes=[0,0,0,0];
 for(const p of d.places)if(urban(p.kind)===city)for(let i=0;i<4;i++)sizes[i]+=p.sizes[i];
 const rows=bandSizes(income.groups,sizes);
 return sizes.map((_,i)=>bySize(rows.map(r=>r[i])));
}

// The C38 source exports the Lorenz calibration, area and band totals,
// not private household incomes. Stratify inside each size/band cell so
// that every locality gets the same national quantile curve. Cap rounding
// at the original six boundaries, including small rural cells.
const cut=[0,.6,.8,1.2,1.6,2.5,Infinity];
function percentile(ranks,band,part){
 const {a,b,median,bands}=ranks,[start,end]=bands[band];
 const x=start+(end-start)*part-.5;
 // The original score histogram had tied ranks at the median. The
 // continuous interpolation has a midpoint of exactly one half.
 const cents=Math.round(100*median*Math.exp(a*x+b*x*x*x));
 return Math.max(Math.round(100*median*cut[band]),Math.min(Math.round(100*median*cut[band+1])-1,cents));
}

export function openingWallets(d,book,income,observe){
 check(income.district===d.district&&income.ranks?.bands?.length===6,'missing-reserve-ranks');
 const pools=[pool(d,income.rural,false),pool(d,income.urban,true)];
 const {flags,families}=book,cash=new Float64Array(families.length-1);
 // Only the under-18 count is published. Split 14..17 out for the OECD
 // scale only, deterministically using four of every eighteen minors.
 // Their wallet, work and meal status remains that of a minor.
 let minors=0;
 for(const [k,{home,end}] of book.places.entries()){
  const side=+urban(d.places[k].kind);
  for(let h=home;h<end;h++){
   const first=families[h],size=families[h+1]-first;
   const row=pools[side][size-1],index=(row.used++*row.step+17)%row.total;
   const band=upper(row.ends,index),width=row.counts[band];
   const eq=percentile(income.ranks,band,(index-row.ends[band]+width+.5)/width);
   let adults=size,younger=0;
   for(let i=first;i<first+size;i++)if(flags[i]&child){
    adults--;
    if((minors++*7)%18<14)younger++;
   }
   const scale=equivalenceScale(size-younger,younger);
   // One quarter of a model month's budget is present at opening. This
   // is neither today's wage nor a recurring credit on subsequent days.
   cash[h]=Math.round(eq*scale/400);
   check(natural(cash[h])&&adults>0&&cash[h]>=adults,'empty-opening-wallet');
   if(observe)observe(h,side,band,size,adults,scale,eq,cash[h]);
  }
 }
 check(pools.every(a=>a.every(r=>r.used===r.total)),'income-household-count');
 return cash;
}
