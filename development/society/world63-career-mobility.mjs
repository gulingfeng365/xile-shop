// Unmaterialized POP cohorts only. Inputs are loaded by the simulation authority, never by a browser.
// A district's modeled capacity is a ceiling, not evidence of a vacancy, wage, or appointment.
import {occupationScope, occupationRole, movePopulationGroup} from './world63-occupation-roster.mjs';
export const careerScope = 'isolated-world63-career-mobility-v1';
const int = (v,min=0,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v>=min && v<=max;
const str = v => typeof v==='string' && v.length>0 && v.length<=160;
const match = (a,b) => a.city===b.city && a.districtId===b.districtId;
const key = i => 'employed:'+i;
const kinds = ['minor','retired','unemployed','otherInactive','unclassified',...Array.from({length:12},(_,i)=>key(i))];
const bad = reason => ({ok:false,reason});
const cmp = (a,b) => a<b?-1:a>b?1:0;
const unique = arr => new Set(arr).size===arr.length;
const validGroup = g => g?.scope===occupationScope && g.formal===false && int(g.city,0,62) && str(g.districtId) &&
  int(g.revision) && int(g.population) && Array.isArray(g.jobs) && g.jobs.length===12 &&
  kinds.every(k=>int(g.counts?.[k])&&int(g.pinned?.[k],0,g.counts[k])) &&
  kinds.reduce((n,k)=>n+g.counts[k],0)===g.population && g.jobs.every((n,i)=>int(n,g.counts[key(i)]));
function validPolicy(p) {
  return p && int(p.minAge,0,120) && int(p.minEducation,0,20) && int(p.minExperience) && int(p.rank) &&
    int(p.openings) && int(p.capacity,p.openings) && Array.isArray(p.certificates) && p.certificates.every(str);
}
function validEmployer(e,catalog=[]){
  return e?.scope===occupationScope && e.kind==='employer' && e.existing===true && typeof e.open==='boolean' && str(e.id) &&
    int(e.city,0,62) && str(e.districtId) && int(e.sector,0,11) && int(e.revision,1) && e.currency==='联邦币' &&
    int(e.capacity) && int(e.availableVacancies,0,e.capacity) && Array.isArray(e.approvedRoles) && unique(e.approvedRoles) &&
    e.approvedRoles.every(k=>str(k)&&occupationRole(e,k,catalog)&&int(e.wageOffers?.[k])&&validPolicy(e.careerRoles?.[k]) &&
      e.careerRoles[k].capacity<=e.capacity &&
      (e.roleLimits?.[k]===undefined||int(e.roleLimits[k],e.careerRoles[k].capacity,e.capacity)));
}
function valid(s){
  const catalog=s?.roleCatalog??[];
  if(!Array.isArray(catalog)||catalog.some(r=>!r||!str(r.key)||!r.key.startsWith('extra:')||!int(r.sector,0,11)||r.proposed!==true||!str(r.title)||!str(r.duty))||
     !unique(catalog.map(r=>JSON.stringify([r.sector,r.key])))) return false;
  if(s?.scope!==careerScope || s.formal!==false || !str(s.epoch)||!int(s.revision)||!int(s.workingAge,1,120)||
     !int(s.retirementAge,s.workingAge+1,120)||!Array.isArray(s.groups)||!s.groups.length||!s.groups.every(validGroup)||
     !unique(s.groups.map(g=>JSON.stringify([g.city,g.districtId])))||!Array.isArray(s.employers)||
     !s.employers.every(e=>validEmployer(e,catalog))||!unique(s.employers.map(e=>e.id))||!Array.isArray(s.cohorts)||
     !s.cohorts.every(c=>c&&str(c.id))||!unique(s.cohorts.map(c=>c.id))) return false;
  const counts=new Map(),filled=new Map(),roles=new Map(); // Source cohort mass and materialized residents are disjoint.
  for(const c of s.cohorts){
    const g=s.groups.find(g=>match(g,c));
    if(!g||!str(c.id)||!int(c.revision,1)||!int(c.count,1)||!int(c.age,0,120)||!int(c.education,0,20)||
       !int(c.experience)||!int(c.minWage)||!kinds.includes(c.status)||!Array.isArray(c.certificates)||!c.certificates.every(str)||
       !Array.isArray(c.preferences)||!c.preferences.every(x=>Number.isSafeInteger(x)&&Math.abs(x)<=10000)||c.preferences.length!==12) return false;
    const k=JSON.stringify([c.city,c.districtId,c.status]);
    const n=(counts.get(k)||0)+c.count; counts.set(k,n);
    if(n+g.pinned[c.status]>g.counts[c.status])return false;
    if(c.status.startsWith('employed:')){
      const e=s.employers.find(x=>x.id===c.job?.employerId);
      if(!e||!match(e,c)||c.status!==key(e.sector)||!e.approvedRoles.includes(c.job.roleKey)||!int(c.job.wage))return false;
      const ek=JSON.stringify([e.id,c.job.roleKey]); const r=(roles.get(ek)||0)+c.count; roles.set(ek,r);
      const f=(filled.get(e.id)||0)+c.count;filled.set(e.id,f);
      if(f>e.capacity-e.availableVacancies||r>e.careerRoles[c.job.roleKey].capacity-e.careerRoles[c.job.roleKey].openings)return false;
    }else if(c.job!==null)return false;
  }
  return true;
}
function candidates(s,c,group,old){
  const offers=[];
  for(const e of s.employers){
    if(!e.open||!match(e,c))continue;
    const sectorRoom=c.status===key(e.sector)?c.count:group.jobs[e.sector]-group.counts[key(e.sector)];
    for(const roleKey of e.approvedRoles){
      const p=e.careerRoles[roleKey], wage=e.wageOffers[roleKey],role=occupationRole(e,roleKey,s.roleCatalog);
      const count=Math.min(c.count,sectorRoom,p.openings,e===old?c.count:e.availableVacancies);
      if(!role || (old?.id===e.id&&c.job.roleKey===roleKey) || count<1 ||
         c.age<Math.max(s.workingAge,p.minAge)||c.age>=s.retirementAge || c.education<p.minEducation ||
         c.experience<Math.max(role.requires??0,p.minExperience)||!p.certificates.every(q=>c.certificates.includes(q))||wage<c.minWage)continue;
      const score=wage+c.preferences[e.sector];
      if(!Number.isSafeInteger(score)||(old&&score<=c.job.wage+c.preferences[old.sector]))continue;
      offers.push({e,roleKey,wage,score,rank:p.rank,count});
    }
  }
  return offers.sort((a,b)=>cmp(b.score,a.score)||cmp(b.wage,a.wage)||cmp(a.e.id,b.e.id)||cmp(a.roleKey,b.roleKey));
}
// Requests contain intent only. Cohort ages, qualifications, wages, ranks, vacancies and approvals belong
// to the trusted snapshot. Employee, job and cohort changes are one all-or-nothing isolated transition.
export function planCareerTransition(snapshot,intent){
  if(!valid(snapshot))return bad('invalid-authority-snapshot');
  if(!intent||intent.epoch!==snapshot.epoch||intent.expectedRevision!==snapshot.revision)return bad('stale-world');
  const s=structuredClone(snapshot), source=s.cohorts.find(x=>x.id===intent.cohortId);let c=source;
  if(!c||c.revision!==intent.cohortRevision)return bad('stale-cohort');
  const g=s.groups.find(q=>match(c,q)), old=c.job&&s.employers.find(e=>e.id===c.job.employerId),before=c.status;
  let n=c.count;const ev={scope:occupationScope,kind:'cohort-transition',approved:true,eligibilityVerified:true}; let reason,to,offer;
  switch(intent.action){
    case 'seek':
      if(!old&&before!=='unemployed')return bad('not-in-labor-market');
      offer=candidates(s,c,g,old)[0]; if(!offer)return bad('no-eligible-improving-vacancy');
      n=offer.count;
      if(n<source.count){
        // Keep the remainder's stable cohort ID, make one new homogeneous cohort, never a new person.
        const id='~career-split:'+s.epoch+':'+(s.revision+1);
        if(!str(id)||s.cohorts.some(x=>x.id===id))return bad('split-id-unavailable');
        c={...structuredClone(source),id,count:n};delete c.relocation;source.count-=n;source.revision++;
        s.cohorts.push(c);
      }
      reason=!old?'hire':old.id===offer.e.id&&offer.rank>old.careerRoles[c.job.roleKey].rank?'promotion':'transfer';to=key(offer.e.sector);
      Object.assign(ev,{qualificationVerified:true,employerVerified:true,city:c.city,districtId:c.districtId,sector:offer.e.sector,
        wagePerShift:offer.wage,currency:'联邦币',openings:offer.e.careerRoles[offer.roleKey].openings});break;
    case 'separate':
      if(!old || old.open && c.authorizedSeparation!==true)return bad('no-confirmed-separation');
      reason='separation';to='unemployed';break;
    case 'retire':
      if(c.age<s.retirementAge||(!old&&before!=='unemployed'))return bad('retirement-ineligible');
      reason=ev.reason='retirement';to='retired';break;
    case 'enter':
      if(c.age<s.workingAge||c.age>=s.retirementAge||!['minor','otherInactive'].includes(before))return bad('entry-ineligible');
      reason=ev.reason=before==='minor'?'adult-eligibility':'labor-entry';to='unemployed';break;
    case 'relocate': {
      const dest=s.groups.find(x=>x.city===intent.city&&x.districtId===intent.districtId);
      const permit=c.relocation;
      if(!dest||dest===g||before!=='unemployed'||!permit||permit.approved!==true||!match(permit,dest)||
         permit.revision!==c.revision||!int(dest.housingVacancies,n)||!int(g.housingVacancies)||
         !int(g.housingVacancies+n)||!int(dest.population+n)||!int(dest.counts[before]+n))return bad('relocation-not-authorized');
      // Home population moves; a different job district alone never moves a resident.
      dest.housingVacancies-=n;g.housingVacancies+=n;g.counts[before]-=n;dest.counts[before]+=n;g.population-=n;dest.population+=n;
      dest.revision++;g.revision++;c.city=dest.city;c.districtId=dest.districtId;delete c.relocation;
      reason='relocation';to=before;break;
    }
    default:return bad('unknown-action');
  }
  if(to!==before){
    const moved=movePopulationGroup(g,{from:before,to,count:n,expectedRevision:g.revision},ev,g.pinned[before]);
    if(!moved)return bad('population-transition-refused');
    Object.assign(g,moved);
  }else if(offer)g.revision++;
  if(old){
    old.availableVacancies+=n;old.careerRoles[c.job.roleKey].openings+=n;old.revision++;
    c.job=null;delete c.authorizedSeparation;
  }
  if(offer){
    delete c.authorizedSeparation;
    const {e,roleKey,wage}=offer;e.availableVacancies-=n;e.careerRoles[roleKey].openings-=n;if(e!==old)e.revision++;
    c.job={employerId:e.id,roleKey,wage};
  }
  c.status=to;c.revision++;s.revision++;
  if(!valid(s))return bad('invariant-violation');
  // A shared host must compare *all* source versions and consume any vacancy in the same transaction;
  // this informational manifest is not itself permission to change payroll, employment, housing or identity.
  const groupRefs=s.groups.filter((x,i)=>x.revision!==snapshot.groups[i].revision)
    .map(x=>({city:x.city,districtId:x.districtId,expectedRevision:snapshot.groups.find(y=>match(y,x)).revision,nextRevision:x.revision}));
  const employerRefs=s.employers.filter((x,i)=>x.revision!==snapshot.employers[i].revision)
    .map(x=>({id:x.id,expectedRevision:snapshot.employers.find(y=>y.id===x.id).revision,nextRevision:x.revision}));
  const transfer={people:n,from:old?{employerId:old.id,roleKey:snapshot.cohorts.find(x=>x.id===source.id).job.roleKey}:null,
    to:offer?{employerId:offer.e.id,roleKey:offer.roleKey,wageOffer:offer.wage,currency:'联邦币'}:null};
  const guard={epoch:s.epoch,marketRevision:snapshot.revision,sourceCohortId:source.id,sourceCohortRevision:intent.cohortRevision,
    groups:groupRefs,employers:employerRefs};
  return {ok:true,next:s,receipt:{scope:careerScope,formal:false,epoch:s.epoch,revision:s.revision,guard,transfer,
    sourceCohortId:source.id,remainingSource:c===source?0:source.count,cohortId:c.id,cohortRevision:c.revision,count:n,reason,from:before,to,city:c.city,districtId:c.districtId,
    employerId:c.job?.employerId??null,roleKey:c.job?.roleKey??null,wageOffer:c.job?.wage??null,paid:0}};
}
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
// Dedicated, isolated SQL only. No connection to live employer accounts, payroll or player storage.
// One small local labor market per store; never serialize the nationwide population into this table.
export function isolatedCareerMarket(db,seed){
  if(!valid(seed))throw Error('invalid isolated market seed');
  const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
  if(tables.some(t=>!['isolated_career_market','isolated_career_receipts'].includes(t.name)))throw Error('not a dedicated career database');
  db.exec('CREATE TABLE IF NOT EXISTS isolated_career_market (id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,state TEXT NOT NULL); CREATE TABLE IF NOT EXISTS isolated_career_receipts (id TEXT PRIMARY KEY,command TEXT NOT NULL,receipt TEXT NOT NULL)');
  db.prepare('INSERT OR IGNORE INTO isolated_career_market VALUES(1,?,?)').run(seed.revision,JSON.stringify(seed));
  const read=()=>JSON.parse(db.prepare('SELECT state FROM isolated_career_market WHERE id=1').get().state);
  if(read().epoch!==seed.epoch)throw Error('market epoch mismatch');
  return {read,apply(intent){
    if(!intent||!str(intent.eventId))return bad('missing-event-id');
    const fields=['action','epoch','expectedRevision','cohortId','cohortRevision','eventId',...(intent.action==='relocate'?['city','districtId']:[])];
    if(Object.keys(intent).some(k=>!fields.includes(k))||fields.some(k=>!Object.hasOwn(intent,k)))return bad('unexpected-command-shape');
    const command=JSON.stringify(canon(intent));
    db.exec('BEGIN IMMEDIATE');
    try{
      const prev=db.prepare('SELECT command,receipt FROM isolated_career_receipts WHERE id=?').get(intent.eventId);
      if(prev){db.exec('ROLLBACK');return prev.command===command?{ok:true,replay:true,receipt:JSON.parse(prev.receipt)}:bad('event-id-conflict')}
      const res=planCareerTransition(read(),intent);if(!res.ok){db.exec('ROLLBACK');return res}
      const wrote=db.prepare('UPDATE isolated_career_market SET revision=?,state=? WHERE id=1 AND revision=?').run(res.next.revision,JSON.stringify(res.next),intent.expectedRevision);
      if(wrote.changes!==1){db.exec('ROLLBACK');return bad('stale-world')}
      db.prepare('INSERT INTO isolated_career_receipts VALUES(?,?,?)').run(intent.eventId,command,JSON.stringify(res.receipt));
      db.exec('COMMIT');return {ok:true,replay:false,receipt:res.receipt};
    }catch(e){db.exec('ROLLBACK');throw e}
  }};
}

// Bridge from a trusted, same-snapshot economic service. A quote can reduce visible openings
// but cannot create employment authority, increase capacity, issue wages, or approve a hire.
export function employerFromCareerQuotes(employer,rolePolicies,quotes,roleCatalog=[]){
  if(!employer||!Array.isArray(employer.approvedRoles)||!Array.isArray(quotes)||
     quotes.length!==employer.approvedRoles.length||!unique(quotes.map(q=>q?.evidence?.roleKey)))return null;
  const e={...structuredClone(employer),careerRoles:{}};
  for(const roleKey of e.approvedRoles){
    const q=quotes.find(x=>x?.evidence?.roleKey===roleKey),v=q?.evidence,p=rolePolicies?.[roleKey];
    if(!q||q.formal!==false||!validPolicy(p)||v.scope!==occupationScope||v.kind!=='cohort-transition'||
       v.employerVerified!==true||v.employerId!==e.id||v.employerRevision!==e.revision||q.employerRevision!==e.revision||
       v.city!==e.city||v.districtId!==e.districtId||v.sector!==e.sector||v.wagePerShift!==e.wageOffers?.[roleKey]||
       v.currency!=='联邦币'||!int(q.vacancies)||!int(q.affordableShifts)||!int(v.openings,0,e.availableVacancies))return null;
    e.careerRoles[roleKey]={...structuredClone(p),openings:Math.min(p.openings,v.openings,q.vacancies,q.affordableShifts)};
  }
  return Array.isArray(roleCatalog)&&validEmployer(e,roleCatalog)?e:null;
}

// Requiring *both* sources is deliberate. Known sample rows are a lower bound, never zero registered.
// The current national identity reader explicitly returns complete:false / registeredEmployment:null.
// A future full census adapter must account for all five unworked states as well as all twelve sectors.
export function admitCareerDistrict(identityReport,certifiedDistrict,{epochId,worldVersion}={}){
  const r=identityReport,g=certifiedDistrict;
  if(!str(epochId)||!int(worldVersion)||!r?.ok||r.scope!=='world63-occupation-identity-v1'||
     r.epochId!==epochId||r.worldVersion!==worldVersion)return bad('identity-snapshot-mismatch');
  if(r.coverage?.complete!==true||r.registeredEmployment==null)return bad('registered-employment-unknown');
  if(!g||g.authority!=='complete-district-labor-census'||g.epochId!==epochId||g.worldVersion!==worldVersion||
     !match(r,g)||!validGroup(g)||r.model?.population!==g.population||r.model?.formal!==false)return bad('full-census-required');
  if(Array.from({length:12},(_,i)=>key(i)).some(k=>!int(r.registeredEmployment[k])||r.registeredEmployment[k]!==g.pinned[k]))
    return bad('materialized-count-mismatch');
  return {ok:true,group:structuredClone(g),formal:false};
}
