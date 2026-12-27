// Immutable six-category population targets and whole-household quota. The
// source archive has no household urban/rural attribute. This is a prospective
// allocation constraint, never an assertion of past or current residence.
export const urbanQuotaAuthority=Symbol('signed initial housing allocation owner');
export const urbanQuotaPlanSha='d66fb01f2cbec3b28da486e3b99ae36fc4b6553f4652d0a22f461852f4a2e735';
const K=['main','satellite','town','village','hamlet','dispersed'],N=x=>Number.isSafeInteger(x)&&x>=0;
const sum=a=>a.reduce((s,x)=>s+x,0),sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export async function openVerifiedUrbanQuotaCatalogue(raw,authority){
 if(authority!==urbanQuotaAuthority||typeof raw!=='string'||await sha(raw)!==urbanQuotaPlanSha)return null;const q=JSON.parse(raw);
 if(q.definition!=='world63-c38-urban-rural-whole-household-quota-v1'||q.districts.length!==296||q.cities.length!==63||q.national.population!==25000000||q.national.households!==13227834||q.actualCurrentUrbanRate!==null||q.formalHousingAssignments!==0)return null;
 const d=new Map(),homes=new Map();let people=0,households=0;
 for(const r of q.districts){if(d.has(r.district)||r.classes.length!==6)return null;let p=0,h=0;for(let i=0;i<6;i++){const c=r.classes[i];if(c.kind!==K[i]||![c.people,c.households,c.firstPeople,c.firstHouseholds,c.appendPeople,c.appendHouseholds].every(N)||c.people!==c.firstPeople+c.appendPeople||c.households!==c.firstHouseholds+c.appendHouseholds)return null;
   for(const [a,n,b]of [[c.firstBySize,c.firstPeople,c.firstHouseholds],[c.appendBySize,c.appendPeople,c.appendHouseholds]])if(!Array.isArray(a)||a.length!==4||!a.every(N)||sum(a)!==b||sum(a.map((x,j)=>x*(j+1)))!==n)return null;p+=c.people;h+=c.households}
  if(p!==r.population||r.urban!==sum(r.classes.slice(0,3).map(x=>x.people)))return null;people+=p;households+=h;d.set(r.district,r)}
 if(people!==25000000||households!==13227834)return null;
 for(const [homeId,district,kind]of q.extraFloorClassifications){if(homes.has(homeId)||!d.has(district)||!K.includes(kind)&&!['unclassified','ambiguous'].includes(kind))return null;homes.set(homeId,{district,kind})}
 const get=(district,kind,cohort,size)=>{if(!K.includes(kind)||!['first','append'].includes(cohort)||!Number.isInteger(size)||size<1||size>4)return null;const x=d.get(district)?.classes[K.indexOf(kind)],limit=x?.[cohort+'BySize']?.[size-1];return N(limit)?{district,kind,cohort,size,limit,planSha:urbanQuotaPlanSha}:null};
 const classify=homeId=>{const h=homes.get(homeId);return h&&K.includes(h.kind)?{...h,homeId,planSha:urbanQuotaPlanSha}:null};
 return Object.freeze({get,classify,national:q.national,cityCount:q.cities.length,districtCount:d.size,proofSha:urbanQuotaPlanSha});
}
// The caller is the existing server-only signed residential owner. Return
// statements to execute in the SAME D1 batch before its assignment receipt.
// Deferred FK prevents any orphan quota charge after failed family commit.
export function createUrbanQuotaOwner({db,catalogue}={}){
 if(!db?.prepare||catalogue?.proofSha!==urbanQuotaPlanSha)throw Error('verified quota catalogue required');
 return Object.freeze({prepareQuotaUse(q,authority){
  if(authority!==urbanQuotaAuthority||!q||q.quotaPlanSha!==urbanQuotaPlanSha)return null;const h=catalogue.classify(q.homeId),v=catalogue.get(q.district,q.settlementClass,q.cohort,q.householdSize);
  if(!h||h.kind!==q.settlementClass||h.district!==q.district||!v||v.limit<1)return null;
  const stmts=[
   db.prepare('INSERT INTO world63_residential_urban_limit_v1 VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(epoch_id,epoch_at,district,settlement_class,cohort,household_size) DO NOTHING').bind(q.epochId,q.epochAt,q.district,q.settlementClass,q.cohort,q.householdSize,v.limit,urbanQuotaPlanSha),
   db.prepare('INSERT INTO world63_residential_urban_home_class_v1 VALUES(?,?,?,?,?,?) ON CONFLICT(epoch_id,epoch_at,home_id) DO NOTHING').bind(q.epochId,q.epochAt,q.homeId,q.district,q.settlementClass,urbanQuotaPlanSha),
   db.prepare('INSERT INTO world63_residential_urban_quota_use_v1 VALUES(?,?,?,?,?,?,?,?,?,?)').bind(q.epochId,q.epochAt,q.assignmentId,q.homeId,q.district,q.settlementClass,q.cohort,q.householdSize,v.limit,urbanQuotaPlanSha)
  ];return {statements:stmts,limit:v.limit};
 }});
}
