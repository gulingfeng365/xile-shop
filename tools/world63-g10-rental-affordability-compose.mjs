import {createRentalAffordabilityView} from '../development/society/world63-c38-rental-affordability-view.mjs';
export const societyAnchor="export function appendFormalInitialIncome(host,{city,cityName,endpoint,active,fetcher=globalThis.fetch.bind(globalThis)}){",reportAnchor="make(report,'p','真实正式家庭收入、失业率和财富分布：尚无完整权威记录。住房参考月租不构成实际支付能力或交易授权。');",reportReplacement="make(report,'p','真实正式家庭收入、失业率和财富分布：尚无完整权威记录。住房参考月租不构成实际支付能力或交易授权。');\n g10RentalAffordabilityView.append(report,v,{area:q.get('area'),...(q.has('city')?{city:Number(q.get('city'))}:{}),...(q.has('district')?{district:q.get('district')}:{})},()=>id===serial&&valid());";
export const initialSocietySHA='b1243e2c26d5512f43df81c387ae087a9cf61d5c457876b24ffe4b919ba8f902';
const enc=new TextEncoder(),sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export function rentalViewInsertion(){return 'const g10RentalAffordabilityView=('+createRentalAffordabilityView.toString()+')();\n'}
export function patchRentalIncomeSource(society){
 check(typeof society==='string'&&society.split(societyAnchor).length===2&&society.split(reportAnchor).length===2&&!society.includes('g10RentalAffordabilityView'),'changed or ambiguous income panel');
 return society.replace(societyAnchor,()=>rentalViewInsertion()+societyAnchor).replace(reportAnchor,()=>reportReplacement);
}
export async function composeRentalAffordabilityAssets(assets,pins){
 const {society,city,shell}=assets;
 check(pins?.society===initialSocietySHA&&typeof city==='string'&&typeof shell==='string'&&await sha(society)===pins.society&&await sha(city)===pins.city&&await sha(shell)===pins.shell,'exact verified asset pins required');
 const readRefs=(text,re)=>[...text.matchAll(re)].map(x=>x[0]);
 const sRefs=readRefs(city,/\.\/city2d-society\.js\?v=[^'"]+/g),cRefs=readRefs(shell,/\/world63-assets\/city2d\.js\?v=[^'"]+/g);
 check(sRefs.length===1&&cRefs.length===1&&sRefs[0].includes(pins.society.slice(0,12))&&cRefs[0].includes(pins.city.slice(0,12)),'exact cache-loader chain missing');
 const nextSociety=patchRentalIncomeSource(society),sHash=await sha(nextSociety),newSocietyRef=sRefs[0]+'-g10rent-'+sHash.slice(0,12);
 const nextCity=city.replace(sRefs[0],()=>newSocietyRef),cHash=await sha(nextCity),newCityRef=cRefs[0]+'-g10rent-'+cHash.slice(0,12);
 const nextShell=shell.replace(cRefs[0],()=>newCityRef),next={society:nextSociety,city:nextCity,shell:nextShell};
 const rollback=current=>{
  check(current?.society===next.society&&current?.city===next.city&&current?.shell===next.shell,'assets changed after candidate');
  const restored={society:current.society.replace(rentalViewInsertion()+societyAnchor,()=>societyAnchor).replace(reportReplacement,()=>reportAnchor),city:current.city.replace(newSocietyRef,()=>sRefs[0]),shell:current.shell.replace(newCityRef,()=>cRefs[0])};
  check(restored.society===society&&restored.city===city&&restored.shell===shell,'inexact asset rollback');return restored;
 };
 rollback(next);
 return {assets:next,rollback,report:{before:pins,after:{society:sHash,city:cHash,shell:await sha(nextShell)},changedSlots:3,readOnly:true,serverWrites:0}};
}
