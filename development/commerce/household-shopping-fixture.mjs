// Test-only map fixture; execute the exact original planner body and source
// owner functions against SQLite sample rows. No live geometry or ownership.
import {readFileSync} from 'node:fs';
const planner=readFileSync(new URL('./household-shopping.mjs',import.meta.url),'utf8');
const site=readFileSync(new URL('../../site/city2d-enterprise.js',import.meta.url),'utf8');
const model=readFileSync(new URL('../society/model.mjs',import.meta.url),'utf8');
function exactFunction(s,anchor){
 const a=s.indexOf(anchor);
 if(a<0||s.indexOf(anchor,a+1)>=0)throw Error('owner function anchor changed');
 const b=s.indexOf('\n}\n',a);if(b<0)throw Error('function end');
 return s.slice(a,b+2);
}
const prefix=`const mapCities=[{id:'XL-XLC'}]; const byDoor=new Map([['plot-e',{city:0}]]);const licences=[{}, {office:'market',item:'简餐'}];
const towns=['喜乐城'];const industries=Array.from({length:12},(_,i)=>({product:'item-'+i}));const isMarketStock=n=>n===6;const address=(city,sector)=>({id:'district-'+city+'-'+sector});const frontage=(city,n)=>({id:'front-'+city+'-'+n});
`+exactFunction(site,'export function shopDoorNotice').replace('export function','function')+'\n'+exactFunction(model,'export function quote(f)')+'\n';
const a=planner.indexOf('\n\nexport const consumptionCategories');if(a<0)throw Error('planner anchor changed');
const m=await import('data:text/javascript,'+encodeURIComponent(prefix+planner.slice(a)));
export const {quote,firmFoodOffer,enterpriseFoodOffer,householdShoppingNeeds,planHouseholdShopping}=m;
