// P0-PLN reference only. 2027-01-02 04:18 abolishes every old fixed wage standard.
// Original roster index is a historical crosswalk, not a salary norm, recommendation or new quote.
// No formal wages, contract, receipt, or runtime route.
// Call only from an existing authorized private planning owner; never ordinary player UI.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const spec=JSON.parse(readFileSync(new URL('./world63-pln-wage-reference-summary.json',import.meta.url),'utf8'));
const fail=(m)=>{throw Error(m)};
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const prorate=(n,r,d)=>Number((2n*BigInt(n)*BigInt(r)+BigInt(d))/(2n*BigInt(d)));
const rate=x=>Math.round(x*10000), bps=(n,r)=>prorate(n,r,10000);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), weights=[35,25,20,15,5], gradeRatios=[6,7,8,9,10] /* dimensionless #1410 ratios, not FC amounts */, pays=[83,106,100,111];
const allocate=(n,w)=>{let used=0,cum=0,t=w.reduce((a,b)=>a+b,0);return w.map(x=>{cum+=x;let next=prorate(n,cum,t);let v=next-used;used=next;return v})};
const weightedMedian=(samples,total,key)=>{let n=0;for(const r of [...samples].sort((a,b)=>a[key]-b[key])){n+=r.people;if(n*2>=total)return r[key]}return fail('empty weighted population')};
const unknown=reason=>Object.freeze({kind:'reference-not-price',formal:false,publicOutput:false,known:false,reason,referenceGrossMonthlyCents:null,formalQuoteCents:null,newApprovedQuoteCents:null,oldContractCents:null,paidCents:null,contract:null});
export function makePrivateWageReference({regionsSource, citySourceById, authorizeExistingOwner, readCurrentSignedDistrictMapping}){
 if(typeof authorizeExistingOwner!=='function'||typeof readCurrentSignedDistrictMapping!=='function') return null;
 if(typeof regionsSource!=='string'||blob(regionsSource)!==spec.source.geoBlob)fail('exact geography source required');
 const geo=JSON.parse(regionsSource), cities=new Map();
 for(const c of geo.filter(x=>x.tier==='city')){
  const source=citySourceById(c.id);
  if(typeof source!=='string'||blob(source)!==spec.source.cityPins[c.id])fail('exact city source required '+c.id);
  const a=JSON.parse(source);if(a.version!=='XL-GEO-1.0-rc1'||a.status!=='candidate'||['id','name','population','parentId','capital','urbanRate'].some(k=>a.city[k]!==c[k]))fail('city lineage');
  cities.set(c.id,a.city);
 }
 if(cities.size!==63)fail('city coverage');
 const rows=[],samples=[];let employees=0,jobs=0;
 for(const d of geo.filter(x=>x.tier==='district')){
  const c=cities.get(d.parentId);if(!c)fail('district city');
  const local=rate(1+.048*Math.log(c.population/400000)+.08*(c.urbanRate-.74)+(c.capital?.03:0));
  const farm=Math.min(.45,d.farmJobs/d.employed);
  const agriculture=clamp(farm*.82+.02,.024,.39), manufacturing=/制造|工业|船舶|能源|矿业|盐业/.test(d.industry)?.31:.18, construction=.075+.025*d.urbanRate;
  const mix=[agriculture,manufacturing,1-agriculture-manufacturing-construction,construction].map(rate);
  const counts=allocate(d.employed,mix),open=allocate(d.jobs-d.employed,mix);
  employees+=counts.reduce((a,b)=>a+b,0);jobs+=counts.reduce((a,b)=>a+b,0)+open.reduce((a,b)=>a+b,0);
  const raw=counts.map((count,i)=>{let scale=clamp(Math.log(count/5000),-2,3),factor=rate(local/10000*pays[i]/100*(1+.011*scale+.065*(d.urbanRate-.72)));let rs=gradeRatios.map(g=>bps(757476,factor)*g/7);allocate(count,weights).forEach((people,j)=>samples.push({people,score:rs[j]}));return rs});
  rows.push({district:d.id,city:c.id,counts,raw});
 }
 const anchor=weightedMedian(samples,employees,'score'),bands=[],table=new Map();
 if(rows.length!==296||employees!==11791445||jobs!==12678963||anchor!==spec.anchor)fail('exact input scope');
 for(const row of rows){const monthly=row.raw.map(rs=>rs.map(v=>Math.max(480600,Math.round(v*757476/anchor))));table.set(row.district,{city:row.city,monthly});monthly.forEach((rs,i)=>rs.forEach((salary,j)=>bands.push({salary,people:allocate(row.counts[i],weights)[j]})))}
 const midpoint=weightedMedian(bands,employees,'salary'),amounts=[...table.values()].flatMap(x=>x.monthly.flat());
 if(table.size!==296||amounts.length!==5920||midpoint!==spec.median||Math.min(...amounts)!==spec.min||Math.max(...amounts)!==spec.max)fail('summary mismatch');
 return Object.freeze({
  async lookup(ownerContext, input){
   try {
    // Reject malformed input before any private provider call, including throwing getters.
    if(!input||typeof input!=='object'||Array.isArray(input))return null;
    const keys=Object.keys(input).sort();
    if(keys.join(',')!=='cityId,districtId,roleKey,sector')return null;
    const {districtId,cityId,sector,roleKey}=input;
    // No caller-supplied mapping, current revision or historical-id fallback.
    // Both injected callbacks belong to the existing private server owner.
    if(typeof districtId!=='string'||!districtId||typeof cityId!=='string'||!cityId||
       !Number.isInteger(sector)||typeof roleKey!=='string'||!roleKey)return null;
    const query=Object.freeze({cityId,districtId,sector,roleKey});
    let mapping;
    const result=await readCurrentSignedDistrictMapping(ownerContext,query);
    if(!result)return null;
    mapping=Object.freeze({kind:result.kind,verified:result.verified,current:result.current,
       cityId:result.cityId,districtId:result.districtId,historicalCityId:result.historicalCityId,
       historicalDistrictId:result.historicalDistrictId,mapRevision:result.mapRevision,
       mappingRevision:result.mappingRevision});
    if(mapping.kind!=='current-signed-district-reference-crosswalk'||
       mapping.verified!==true||mapping.current!==true||mapping.cityId!==query.cityId||
       mapping.districtId!==query.districtId||typeof mapping.historicalCityId!=='string'||
       !mapping.historicalCityId||typeof mapping.historicalDistrictId!=='string'||
       !mapping.historicalDistrictId||typeof mapping.mapRevision!=='string'||!mapping.mapRevision||
       typeof mapping.mappingRevision!=='string'||!mapping.mappingRevision)return null;
    // Final authority must revalidate this exact signed crosswalk/revision and
    // this exact query under current owner scope before disclosing anything.
    if(await authorizeExistingOwner(ownerContext,query,mapping)!==true)return null;
    const row=table.get(mapping.historicalDistrictId);
    if(!row||row.city!==mapping.historicalCityId)return unknown('unverified-historical-district-crosswalk');
    const role=typeof roleKey==='string'?/^base:([0-4])$/.exec(roleKey):null;
    if(!Number.isInteger(sector)||sector<0||sector>11||!role)return unknown('extended-or-unverified-role');
    const industry=spec.macroIndustryBySector[sector],i=spec.sectorKeys.indexOf(industry),j=Number(role[1]),monthly=row.monthly[i][j];
    return Object.freeze({kind:'reference-not-price',formal:false,publicOutput:false,known:true,referenceGrossMonthlyCents:monthly,shiftAverageCentsNumerator:monthly,shiftAverageCentsDenominator:44,hoursPerShift:4,unit:'cent-v2',currency:'联邦币',historicalBaseRole:spec.roles[sector].roleTitles[j],mappingKind:'original-base-index-reference-only',macroIndustry:industry,formalQuoteCents:null,newApprovedQuoteCents:null,oldContractCents:null,paidCents:null,contract:null});
   } catch { return null; }
  }
 })
}
