// Private P0-PLN employer-quote review preparation. No commands, approval,
// new owner, persisted policy, quote, hire or payment. #562 is definitions only.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createPrivateSystemBakeryWagePolicyPreflight} from './world63-private-system-bakery-wage-policy-preflight.mjs';
import {isPrivateOriginalWageDistrictMapReader} from './world63-private-original-wage-district-map-read.mjs';
export const originalWageReferencePins=Object.freeze({
 catalogRef:'835c485c3c208c1f8f43a92ab10f82eea234bf03',jobsBlob:'b9d89c93e0bea0663c36038a0b5fc228769fd23e',extendedBlob:'7dddf031d15824a770fe3500d96ab180e3232fe5',
 referenceReaderBlob:'56e50b1e0db4987959b762482a49b96d973c11e9',referenceSummaryBlob:'fd071e29945797cd460e7882252fd77c9063c69c',
 macroRef:'1c28eabcf4dcc7f8d8d93c6ab32f75ebcb770c5f',macroCalibrationBlob:'fe007dfa3e1d1db03faeeccd470362e803c39852',macroShiftWagesBlob:'8e6ce9b13c4f6d0956924c5cea1f96a04c21b13c',macroPayrollEvidenceBlob:'74f6f7dd3805a14980dfb74506ae4e032085bfe0',
 ruleBlob:'57c5f736ad5b0f5f72d0baa2e4d4d08719daf482'
});
const N=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const K=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const blob=s=>typeof s==='string'?createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex'):null;
const exact=(o,ks)=>{if(!o||Object.getPrototypeOf(o)!==Object.prototype)return null;const d=Object.getOwnPropertyDescriptors(o);if(Reflect.ownKeys(d).length!==ks.length||!ks.every(k=>Object.hasOwn(d,k)&&Object.hasOwn(d[k],'value')))return null;return Object.freeze(Object.fromEntries(ks.map(k=>[k,d[k].value])))};
const unknown=Object.freeze({formalQuote:null,modelActualPay:null,oldContract:null,actualPaid:null,actualEffectiveHours:null,actualPayrollBudget:null,actualVacancy:null});
const checklist=Object.freeze(['exact-current-signed-worksite-and-administrative-mapping','original-station-approved-wage-policy-receipt','actual-employer-approved-quote-and-post-receipts','actual-unit-demand-vacancy-worksite-and-payroll-envelope','actual-employer-and-applicant-accepted-contract','actual-attendance-and-accumulated-effective-hours','original-bank-payroll-atomic-CAS-idempotence-and-currency-approval']);
function literal(s,from,to){const a=s.indexOf(from),b=s.indexOf(to,a+from.length);if(a<0||b<a||s.lastIndexOf(from)!==a)throw Error('exact source literal missing');const data=s.slice(a+from.length,b+1);if(/[\\"]/.test(data))throw Error('unexpected catalog literal escape');return JSON.parse(data.replaceAll("'",'"'))}
// Exact pinned data-only literals; never load a game or use an ordinary
// player's role title or an extended index to infer a wage.
export function readOriginal204WageReferenceCoverage({jobsSource,extendedSource}={}){
 try{
  const summaryRaw=readFileSync(new URL('./world63-pln-wage-reference-summary.json',import.meta.url),'utf8');
  if(blob(jobsSource)!==originalWageReferencePins.jobsBlob||blob(extendedSource)!==originalWageReferencePins.extendedBlob||blob(summaryRaw)!==originalWageReferencePins.referenceSummaryBlob)return null;
  const m=JSON.parse(summaryRaw),base=literal(jobsSource,'export const industries=','].map(([name,place,use'),extra=literal(extendedSource,'const rows=','];\nexport const additionalOccupationCatalog');
  if(base.length!==12||extra.length!==12||m.roles.length!==12||m.macroIndustryBySector.length!==12||m.standardMonthShifts!==44||m.hoursPerShift!==4||m.min!==480600||m.median!==757476)return null;
  const rows=[];
  for(let sector=0;sector<12;sector++){
   const r=base[sector],titles=r[5].split(' '),x=extra[sector],macro=m.macroIndustryBySector[sector];
   if(titles.length!==5||m.roles[sector].industry!==r[0]||!titles.every((v,i)=>v===m.roles[sector].roleTitles[i])||
      !m.sectorKeys.includes(macro)||x[0]!==sector||x[1].length!==12)return null;
   for(let i=0;i<titles.length;i++)rows.push(Object.freeze({sector,roleKey:'base:'+i,title:titles[i],modelReferenceMapping:'original-#1316-base-role-explicit-index',macroIndustry:macro,modelGradeOrdinal:i,actualSeniority:null,requiresVerifiedCurrentDistrictAndEmployer:true,...unknown}));
   for(const [slug,title] of x[1]){
    if(!K(title)||typeof slug!=='string'||!/^[a-z0-9-]+$/.test(slug))return null;
    rows.push(Object.freeze({sector,roleKey:'extra:'+slug,title,modelReferenceMapping:null,macroIndustry:null,modelGradeOrdinal:null,actualSeniority:null,requiresVerifiedCurrentDistrictAndEmployer:true,...unknown}));
   }
  }
  if(rows.length!==204||new Set(rows.map(x=>JSON.stringify([x.sector,x.roleKey]))).size!==204||new Set(rows.map(x=>x.roleKey).filter(k=>k.startsWith('extra:'))).size!==144)return null;
  return Object.freeze({kind:'source-only-original-wage-reference-coverage-v1',sourceOnly:true,formal:false,publicOutput:false,roleDefinitions:204,modelMappedBaseDefinitions:60,modelUnmappedExtendedDefinitions:144,
   currentEmployerAuthorizedQuotes:null,actualEmployment:null,actualAttendance:null,modelReferenceBasis:Object.freeze({currency:'联邦币',unit:'cent-v2',minimumGrossMonthlyCents:480600,nationalMedianGrossMonthlyCents:757476,modelStandardShifts:44,hoursPerShift:4,modelStandardHours:176}),rows:Object.freeze(rows),maySign:false,authorizesHire:false,authorizesPay:false,writes:0});
 }catch{return null;}
}
const scopeKeys=['city','firmKey','sector','roleKey','plannedShiftsPerMonth','manualGrossPerShiftMajor'];
function reviewInput(input){const q=exact(input,scopeKeys);return q&&N(q.city,0,62)&&K(q.firmKey)&&N(q.sector,0,11)&&K(q.roleKey)&&N(q.plannedShiftsPerMonth,0,60)&&(q.manualGrossPerShiftMajor===null||N(q.manualGrossPerShiftMajor,1,10000000))?q:null}
// Pure rational arithmetic only. Reference uses model 44x4h, never actual
// paid hours. A manually entered amount is review input, never a quote,
// budget or employer approval. No rounding to an automatic major-v1 rate.
export function referenceReviewArithmetic(monthlyCents,plannedShifts,manualMajor){
 if(!N(monthlyCents,480600,1322041)||!N(plannedShifts,0,60)||!(manualMajor===null||N(manualMajor,1,10000000)))return null;
 const reference=Object.freeze({grossMonthlyCents:monthlyCents,perShiftGrossCents:Object.freeze({numerator:monthlyCents,denominator:44}),perHourGrossCents:Object.freeze({numerator:monthlyCents,denominator:176}),
  plannedGrossCents:Object.freeze({numerator:monthlyCents*plannedShifts,denominator:44}),modelHoursPerShift:4,modelStandardShifts:44,plannedShifts,plannedHours:plannedShifts*4,actualEffectiveHours:null});
 const manual=manualMajor===null?null:Object.freeze({kind:'manual-unapproved-review-input-only',unit:'major-v1',grossPerFourHourShiftMajor:manualMajor,
   plannedGrossTotalMajor:manualMajor*plannedShifts,proposedMinusReferencePerShiftCents:Object.freeze({numerator:manualMajor*100*44-monthlyCents,denominator:44}),approved:false});
 return Object.freeze({reference,manual,actualApprovedPolicy:null,actualApprovedQuote:null,actualPayrollBudget:null,oldContract:null,actualPaid:null,maySign:false,authorizesHire:false,authorizesPay:false,writes:0});
}
// Existing branded #2605 mapping reader is currently ONLY exact system bakery
// 18/base:0. No fabricated authorization for other 203 roles, no new reader.
export function createPrivateOriginalEmployerQuoteReview({db,jobsSource,extendedSource,regionsSource,citySourceById,readOriginalSignedMap,mappingReader,authorizeOriginalOwner}={}){
 if(!db?.prepare||!isPrivateOriginalWageDistrictMapReader(mappingReader,db))return null;
 const coverage=readOriginal204WageReferenceCoverage({jobsSource,extendedSource});if(!coverage)return null;
 const originalDb=db,original=createPrivateSystemBakeryWagePolicyPreflight({db:originalDb,regionsSource,citySourceById,readOriginalSignedMap,mappingReader,authorizeOriginalOwner});
 if(!original)return null;
 return Object.freeze({async lookup(owner,input,expectedDb){
  try{
   const q=reviewInput(input);
   if(expectedDb!==originalDb||!q||q.city!==1||q.firmKey!=='18'||q.sector!==6||q.roleKey!=='base:0'||!isPrivateOriginalWageDistrictMapReader(mappingReader,originalDb))return null;
   const originalScope=Object.freeze({city:q.city,firmKey:q.firmKey,roleKey:q.roleKey});
   // Last await preserves the original final branded station/D1/map check.
   const p=await original.lookup(owner,originalScope);
   if(!isPrivateOriginalWageDistrictMapReader(mappingReader,originalDb)||p?.kind!=='private-system-bakery-new-wage-policy-preflight'||p.privateOwnerOnly!==true||p.publicOutput!==false||p.maySign!==false||p.authorizesHire!==false||p.authorizesPay!==false||p.writes!==0||
     p.actualApprovedPolicy!==null||p.actualApprovedQuote!==null||p.actualPayrollBudget!==null||p.actualVacancy!==null)return null;
   const g=p.geometry,planning=p.planning,role=coverage.rows.find(r=>r.sector===q.sector&&r.roleKey===q.roleKey);
   if(!g||g.city!==q.city||g.firmKey!==q.firmKey||g.sector!==q.sector||g.roleKey!==q.roleKey||!role?.modelReferenceMapping||planning?.kind!=='private-unapproved-policy-row-suggestion'||planning.formal!==false||
     planning.referenceHoursPerShift!==4||planning.modelReferenceShiftsPerMonth!==44||planning.approvedRateRows!==null||planning.formalQuote!==null)return null;
   // Intentionally discard the older preflight's suggestedRateRow; no amount
   // is automatically set as a proposed floor, ceiling or formal quote.
   const arithmetic=referenceReviewArithmetic(planning.modelReferenceGrossMonthlyCents,q.plannedShiftsPerMonth,q.manualGrossPerShiftMajor);
   if(!arithmetic)return null;
   return Object.freeze({kind:'private-original-employer-wage-quote-review-only-v1',formal:false,sourceOnly:true,privateOwnerOnly:true,publicOutput:false,
     target:Object.freeze({city:q.city,firmKey:q.firmKey,sector:q.sector,roleKey:q.roleKey,districtId:g.districtId,mapRevision:g.mapRevision,worldVersion:g.worldVersion,firmRevision:g.firmRevision}),
     modelMapping:role,arithmetic,requiredOriginalOwnerProofs:checklist,actualApprovedPolicy:null,actualApprovedQuote:null,actualApprovedPost:null,actualPayrollBudget:null,actualVacancy:null,actualContract:null,
     mayInvokeLegacyFixedPayOffer:false,maySign:false,authorizesHire:false,authorizesPay:false,writes:0});
  }catch{return null;}
 }});
}
