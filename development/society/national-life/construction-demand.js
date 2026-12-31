// Development only. Calculate missing physical units, without selecting a
// household, creating an asset, or treating an unknown dwelling as vacant.
import {settlements} from './city2d-national-homes.js';

const zero = () => [0,0,0,0];
const total = bins => bins.reduce((a,b)=>a+b,0);
const nat = n => Number.isSafeInteger(n) && n>=0;
function check(ok,field) {
  if (!ok) throw new Error('补建需求校验失败 · '+field);
}
function checkBins(a,field) {
  check(Array.isArray(a) && a.length===4 && zero().every((_,i)=>nat(a[i])) && nat(total(a)),field);
}
function combine(rows) {
  return zero().map((_,i)=>rows.reduce((n,r)=>n+r.bySize[i],0));
}

// Surplus from larger units carries down. A deficit cannot be covered by
// smaller units. The sum is the maximum cumulative deficit over all sizes.
function missing(demand,supply) {
  const result=zero();
  let spare=0;
  for (let i=3;i>=0;i--) {
    spare+=supply[i]-demand[i];
    if (spare<0) {
      result[i]=-spare;
      spare=0;
    }
  }
  return result;
}

// Largest remainders within each size bin. Stable ties follow archive order.
// Districts are apportioned first, then their settlements; neither may
// receive more units of any type than its own household target.
function apportion(gaps,rows) {
  const parts=rows.map(zero);
  for (let i=0;i<4;i++) {
    if (!gaps[i]) continue;
    const weight=rows.reduce((n,r)=>n+r.bySize[i],0);
    check(gaps[i]<=weight,'区内户型');
    let remaining=gaps[i];
    const order=rows.map((r,j)=>{
      const product=gaps[i]*r.bySize[i];
      check(nat(product),'户型分摊精度');
      parts[j][i]=Math.floor(product/weight);
      remaining-=parts[j][i];
      return {j,remainder:product%weight};
    }).sort((a,b)=>b.remainder-a.remainder || a.j-b.j);
    for (let k=0;k<remaining;k++) parts[order[k].j][i]++;
  }
  return parts;
}

export function constructionDemand(city,street,ruralRows) {
  const {homes}=city;
  check(nat(city.city) && city.city===homes.city && city.id===homes.cityId,'城市');
  checkBins(street.byBeds,'城镇存量');
  checkBins(homes.urban.bySize,'城镇需求');
  check(street.units===undefined || total(street.byBeds)===street.units,'城镇套数');
  const urban=missing(homes.urban.bySize,street.byBeds);
  check(total(urban)===street.minimumShortage,'城镇最小缺口');

  const districts=new Map();
  for (const d of homes.districts) {
    check(!districts.has(d.district),'区重复');
    districts.set(d.district,{urban:[],rural:[]});
  }
  const supply=new Map(),seen=new Set();
  for (const s of settlements(homes)) {
    checkBins(s.bySize,s.settlementId);
    const area=districts.get(s.district);
    check(area && !seen.has(s.settlementId),'聚居点');
    seen.add(s.settlementId);
    area[s.locality].push(s);
    if (s.locality==='rural') supply.set(s.settlementId,zero());
  }
  const doors=new Set();
  for (const [door,id,beds] of ruralRows) {
    check(nat(door) && door>0 && !doors.has(door),'农村独立门牌');
    doors.add(door);
    check(supply.has(id),'农村门牌归属');
    if (beds===null) continue;
    check(nat(beds) && beds>0,'农村床位');
    // Even a six-bed dwelling contributes at most one four-person home.
    supply.get(id)[Math.min(4,beds)-1]++;
  }

  const rows=[];
  for (const locality of ['urban','rural']) {
    const targets=homes.districts.map(d=>d[locality]);
    const cityBins=combine(targets);
    check(cityBins.every((n,i)=>n===homes[locality].bySize[i]),'全市户型');
    const shares=locality==='urban' ? apportion(urban,targets) : null;
    for (const [j,{district}] of homes.districts.entries()) {
      const places=districts.get(district)[locality];
      const target=targets[j];
      check(combine(places).every((n,i)=>n===target.bySize[i]) &&
        total(target.bySize)===target.households && nat(target.tenantTarget) &&
        target.tenantTarget<=target.households,'分区需求');
      const deficits=shares ? apportion(shares[j],places) :
        places.map(p=>missing(p.bySize,supply.get(p.settlementId)));
      const sites=places.map(({settlementId,center},i)=>({
        settlementId,center,bySize:deficits[i],units:total(deficits[i])
      })).filter(s=>s.units);
      if (!sites.length) continue;
      const bySize=combine(sites),units=total(bySize);
      // Tenant quota includes rent-free housing. This is a mix for construction
      // only, without assuming any existing address has a particular tenure.
      const rental=Math.round(units*target.tenantTarget/target.households);
      rows.push({district,locality,bySize,units,rental,owned:units-rental,sites,
        tenureIsPlan:true,mayAllocate:false,actualOwnership:null,actualTenancy:null});
    }
  }
  const rural=combine(rows.filter(r=>r.locality==='rural'));
  return {city:city.city,urban,rural,units:total(urban)+total(rural),rows};
}
