// Static map/model reconciliation, not occupancy, legal parking, or a game runtime.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const sha=x=>createHash('sha256').update(x).digest('hex');
const check=(x,m)=>{if(!x)throw Error(m)};
const exact=(bytes,h)=>{check(sha(bytes)===h,'source digest mismatch '+h);return JSON.parse(bytes)};
const total=(ls,f)=>ls.reduce((n,x)=>n+f(x),0);
const pin=Object.freeze({world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'});
const inputPins=Object.freeze({income:'284e23a29802487885af6347a95f7be4fdce675bd94cfd39050e87c936602dd9',reference:'e9fea4063e3db704456a543f86c92c2f3fe00cbc046c88811153a86f69496025',physical:'322f94619a1b75899d6c55945074865cd78a8eb72f8879b5ef3174922cf2ea33'});
const logistic=x=>1/(1+Math.exp(-x)),natural=x=>Number.isSafeInteger(x)&&x>=0;
const close=(a,b)=>Math.abs(a-b)<1e-5;
const utility=(group,size,transit,income,median)=>.20*(group-2)+.70*Math.min(3,size-1)-1.15*transit+.55*Math.log(Math.max(.001,income/median));
function fit(target,expected){let low=-50,high=50;for(let i=0;i<55;i++){const m=(low+high)/2;if(expected(m)<target)low=m;else high=m}check(close(expected(high),target),'unreachable benchmark');return high}
function cells(area,reference,median,district){const out=[];check(area?.groups?.length===6,'income cells missing '+district);
 for(const [group,raw] of area.groups.entries()){
  const g=raw.households===0&&raw.people===0&&raw.singleHouseholds==null&&raw.multiHouseholds==null?{...raw,singleHouseholds:0,multiHouseholds:0}:raw;
  check([g.households,g.people,g.singleHouseholds,g.multiHouseholds].every(natural)&&g.singleHouseholds+g.multiHouseholds===g.households&&g.people>=g.singleHouseholds+2*g.multiHouseholds&&Number.isFinite(g.householdTotal)&&g.householdTotal>=0,'income group malformed '+district);
  for(const single of [true,false]){const households=single?g.singleHouseholds:g.multiHouseholds;if(!households)continue;const people=single?households:g.people-g.singleHouseholds,score=utility(group,people/households,reference.referenceTransit,g.householdTotal/g.households,median);out.push({district,group,single,households,people,score});}
 }
 check(total(out,x=>x.people)===area.people&&total(out,x=>x.households)===area.households,'income totals '+district);return out;
}
function demand(c,first,second){const any=logistic(c.score+first),multi=c.single?0:any*logistic(c.score+second);return [c.households*(1-any),c.households*(any-multi),c.households*multi,c.people*multi]}
function project(rows,reference,median){
 const all=rows.flatMap(r=>cells(r.area,reference,median,r.district));
 const first=fit(reference.householdsWithCar*total(all,x=>x.households),x=>total(all,c=>c.households*logistic(c.score+x)));
 const second=fit(reference.peopleWithMultiple*total(all,x=>x.people),x=>total(all,c=>c.single?0:c.people*logistic(c.score+first)*logistic(c.score+x)));
 const byDistrict=new Map(rows.map(r=>[r.district,[0,0,0,0]]));
 for(const c of all){const d=demand(c,first,second),v=byDistrict.get(c.district);d.forEach((n,i)=>v[i]+=n);}
 return {first,second,byDistrict};
}
export async function reconcileResidentialMobility({sourceRoot,parentRoot,incomeEncoded,referenceBytes,physicalBytes}){
 const nativePins={'site/city2d-rebuild-area.js':'3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed','site/city2d-map-contract.js':'b5fb659b3b19babed9d2c2d8f9157244ae706a1ff4eb75c83070b2645509bebe','site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb','site/city2d-nation-data.js':'f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604','site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d','site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98','site/city2d-rebuild-district.js':'006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942','development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'};
 for(const [p,h] of Object.entries(nativePins))check(sha(readFileSync(sourceRoot+'/'+p))===h,'original native pin '+p);
 const native=p=>import(pathToFileURL(resolve(sourceRoot,p)).href);
 const {readArtifact}=await native('development/map-versioning/rebuild/artifact.mjs'),{readBlock}=await native('site/city2d-rebuild-district.js');
 const income=exact(gunzipSync(Buffer.from(incomeEncoded,'base64')),inputPins.income),old=exact(referenceBytes,inputPins.reference),physical=exact(physicalBytes,inputPins.physical);
 const forecast=old.nativeCalibration.forecast,ref=old.nativeCalibration.benchmarks,median=income.target.median;
 check(income.population===25000000&&income.households===13227834&&median===528&&income.districts.length===296&&forecast.scenarioExpected===13240996.999581369&&old.nativeCalibration.compact.total===67422,'historic scope');
 const parent=readArtifact(parentRoot,pin),manifest=parent.manifest;check(physical.manifestSHA256===pin.manifestDigest&&physical.fullNational.districts.length===296,'physical audit pin');
 const model=new Map(income.districts.map(d=>[d.district,d])),prev=new Map(physical.fullNational.districts.map(d=>[d.district,d]));
 check(model.size===296&&prev.size===296,'district coverage');
 const projection={};for(const a of ['urban','rural'])projection[a]=project(income.districts.map(d=>({district:d.district,area:d[a]})),ref[a],median);
 const rows=[];
 for(const m of manifest.districts){
  const c=model.get(m.id),o=prev.get(m.id),h=m.summary.housing;
  check(c&&o?.parkingParity===true&&o.areaParity===true&&c.all.households===h.households&&c.all.people===h.people&&o.units===h.units,'source alignment '+m.id);
  const shard=parent.district(m.id),byType={},r={district:m.id,shardSHA256:m.digest,households:h.households,people:h.people,physicalHousingUnits:h.units,originalAllCurbBays:m.summary.streets.parking,originalResidentialCurbBays:0,originalResidentialBuildings:0,priorUnsignedOffStreetDrawings:o.drawStalls,byType};
  let n=0,homes=0,units=0;
  for(const p of shard.places)for(const b of p.blocks){const block=readBlock(shard,p,b);
   for(const lot of block.lots){n+=lot.bays.length;if(lot.spec.kind!=='housing')continue;
    homes++;units+=lot.spec.units;r.originalResidentialCurbBays+=lot.bays.length;
    const t=byType[lot.spec.type]??={buildings:0,units:0,curbBays:0};t.buildings++;t.units+=lot.spec.units;t.curbBays+=lot.bays.length;
   }
  }
  check(n===r.originalAllCurbBays&&homes===h.buildings&&units===h.units,'original residential curb parity '+m.id);
  r.originalResidentialBuildings=homes;r.originalOtherUseCurbBays=n-r.originalResidentialCurbBays;
  r.reference={};
  for(const a of ['urban','rural']){const d=projection[a].byDistrict.get(m.id);check(d&&close(d[0]+d[1]+d[2],c[a].households),'projection household conservation '+m.id);r.reference[a]={people:c[a].people,households:c[a].households,zero:d[0],one:d[1],twoOrMore:d[2],peopleWithMultiple:d[3],twoCarEquivalent:d[1]+2*d[2]};}
  r.modelTwoCarEquivalent=r.reference.urban.twoCarEquivalent+r.reference.rural.twoCarEquivalent;
  r.modelMinusOriginalResidentialCurb=r.modelTwoCarEquivalent-r.originalResidentialCurbBays;
  rows.push(r);
 }
 check(total(rows,x=>x.originalResidentialCurbBays)===10011446&&total(rows,x=>x.originalAllCurbBays)===10581662&&total(rows,x=>x.physicalHousingUnits)===14287935&&total(rows,x=>x.priorUnsignedOffStreetDrawings)===882849,'national physical parity');
 for(const a of ['urban','rural']){const r=ref[a];check(close(total(rows,x=>x.reference[a].households-x.reference[a].zero),r.householdsWithCar*total(rows,x=>x.reference[a].households))&&close(total(rows,x=>x.reference[a].peopleWithMultiple),r.peopleWithMultiple*total(rows,x=>x.reference[a].people)),'national reference margin');}
 return {scope:'private anonymous C38 historical planning, original map geometry; district refit of same #990 formula to exact district income cells (not R816 national-cell projection)',pin,inputPins,oldNationalTwoCarEquivalent:forecast.scenarioExpected,benchmark:ref,referenceVehiclePriceHistoricalOnly:67422,currentVehiclePrice:null,fit:Object.fromEntries(Object.entries(projection).map(([k,v])=>[k,{first:v.first,second:v.second}])),districts:rows,totals:{households:total(rows,x=>x.households),physicalHousingUnits:total(rows,x=>x.physicalHousingUnits),originalAllCurbBays:total(rows,x=>x.originalAllCurbBays),originalResidentialCurbBays:total(rows,x=>x.originalResidentialCurbBays),originalOtherUseCurbBays:total(rows,x=>x.originalOtherUseCurbBays),modelTwoCarEquivalent:total(rows,x=>x.modelTwoCarEquivalent),positiveDistrictDifference:total(rows,x=>Math.max(0,x.modelMinusOriginalResidentialCurb)),districtsPositive:rows.filter(x=>x.modelMinusOriginalResidentialCurb>0).length,priorUnsignedOffStreetDrawings:total(rows,x=>x.priorUnsignedOffStreetDrawings)},actualRegisteredVehicles:null,actualHouseholdParkingRights:null,actualVacantBays:null,actualHouseholdDemand:null,actualRoadAccess:null,actualAdditionalStalls:null,sourceOnly:true,mayActivate:false};
}
