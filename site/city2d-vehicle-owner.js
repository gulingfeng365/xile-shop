import {areaAt,wards,residentsAt} from './city2d-atlas.js';
import {towns,industries,address} from './city2d-jobs.js';

// These keys identify simulated households, never player account IDs.
// Ownership follows the vehicle's home block even when its driver changes.
export function npcHousehold(i,j,city,seed){
 let area=areaAt(i,j);
 if(!area||!towns[area.city]){
  const local=Number.isInteger(city)&&towns[city]?city:seed%towns.length;
  area=wards[local*30+seed%30];
  i=area.i+(seed>>>6)%12-6;j=area.j+(seed>>>10)%12-6
 }
 return {kind:'household',city:area.city,i,j,family:(seed>>>16)%3}
}

const publicTransit=new Set(['v-coach','v-taxibus']);
const special=new Set(['v-crane','v-repair','v-water','v-sweep','v-cycle','v-patrol','v-police','v-med']);
export function ownershipLabel(v){
 if(v.bus)return '公共交通';
 const a=v.owner;
 if(!a)return publicTransit.has(v.shape)?'公共交通':special.has(v.shape)||v.special?'特种车辆':'';
 if(!Number.isInteger(a.city)||!towns[a.city])return '';
 if(a.kind==='household'){
  const {i,j,family}=a;
  if(![i,j,family].every(Number.isInteger)||a.firm!=null)return '';
  const area=areaAt(i,j);
  if(!area||area.city!==a.city||!residentsAt(area,i,j,0).some(r=>r.family===family&&r.home===i))return '';
  const district=area.name.startsWith(towns[a.city])?area.name:towns[a.city]+area.name;
  return '家庭 · '+district+' '+i+' · '+j+' 第'+(family+1)+'户'
 }
 if(!Number.isSafeInteger(a.firm)||a.firm<0||a.family!=null||Math.floor(a.firm/12)!==a.city)return '';
 const sector=a.firm%12;
 if(!industries[sector])return '';
 const institution=sector===4||sector===5;
 if(a.kind!==(institution?'institution':'enterprise'))return '';
 return (institution?'事业单位':'企业')+' · '+address(a.city,sector).name
}
