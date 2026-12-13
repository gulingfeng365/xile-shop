// V2 candidate. Feature inputs must come from a verified fictional game snapshot.
// Do not use for real people, derive identity from behavior, or publish per-NPC votes.
export const NPC_POLITICAL_PROFILE_VERSION='xile-fictional-political-profile-v2';
export const ISSUE_AXES=Object.freeze([
 'education','transport','health','tax','green','privacy','housing','labor','governance','justice','redistribution','business',
 'cultureAccess','expression','equalRights','heritage',
]);
const allowedJobs=new Map(Object.entries({
 '零售':['labor','tax'],'制造':['labor','business'],'物流':['transport','business'],'公共交通':['transport','labor'],
 '设计':['business','housing'],'餐饮':['business','labor'],'建筑':['housing','business'],'教育':['education','labor'],
 '临床':['health','education'],'研究':['education','privacy'],'公共服务':['governance','justice'],
 '法律':['justice','privacy'],'软件':['privacy','business'],'农业':['green','redistribution'],
 '自由职业':['business','labor'],'在校':['education','housing'],'退休':['health','transport'],
}));
const ID=/^PN[0-9]{9}$/;
const ROOT=/^[a-f0-9]{64}$/;
const VALUES=['danmeiAffinity','creativeFreedom','socialProgress','pluralism','heritageAttachment'];
const bounded=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fixed=x=>Math.round(x);
const must=(b,msg)=>{if(!b)throw new Error('npc-profile-v2:'+msg);};
const scalar=v=>bounded(v,-10_000,10_000);
const mid=v=>bounded(v,0,10_000);
function mix(x){x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;}
const centered=(seed,n)=>(mix(seed+Math.imul(n,0x9e3779b9))%10001)-5000;
const capEvent=x=>x===undefined?0:(must(bounded(x,-3000,3000),'invalid-memory-delta'),x);

export function buildNpcPoliticalProfile({character,pin,memory={}}={}){
 const c=character;
 must(pin?.scope==='fictional-npc-only'&&typeof pin.identityRoot==='string'&&ROOT.test(pin.identityRoot)
   &&typeof pin.snapshotRoot==='string'&&ROOT.test(pin.snapshotRoot)&&bounded(pin.frozenWorldMs,1767225600000,253402271999999),'unverified-world-pin');
 must(c?.scope==='fictional-npc-only'&&c.snapshotRoot===pin.snapshotRoot&&c.identityRoot===pin.identityRoot
   &&typeof c.cid==='string'&&ID.test(c.cid)&&bounded(c.incomeBand,0,4)
   &&bounded(c.educationLevel,0,5)&&bounded(c.age,18,10000)&&allowedJobs.has(c.occupation)&&mid(c.trustBp)
   &&mid(c.serviceBp)&&mid(c.participationBp)&&typeof c.party==='object'&&c.party!==null,'unverified-npc-profile');
 must(c.party.scope==='fictional-party'&&typeof c.party.affinity==='object'&&
   ISSUE_AXES.every(k=>scalar(c.party.affinity[k]))&&mid(c.party.identificationBp),'unverified-fictional-party');
 must(c.values?.scope==='fictional-values'&&VALUES.every(k=>mid(c.values[k])),'unverified-fictional-values');
 must(memory&&typeof memory==='object'&&!Array.isArray(memory)&&Object.keys(memory).every(k=>ISSUE_AXES.includes(k)),'invalid-memory-axis');
 must(!Object.hasOwn(c,'userId')&&!Object.hasOwn(c,'email')&&!Object.hasOwn(c,'realWorldIdentity'),'real-person-input');
 const occupationFocus=allowedJobs.get(c.occupation), raw=Number(c.cid.slice(2));
 const seed=mix(raw^0x29619f3);
 // Positive means increased provision/protection; tax is explicitly higher burden.
 // Personal variation dominates. Income adjusts tax exposure and social protection modestly;
 // an occupation changes issue salience, not the direction of an individual's beliefs.
 const exposure=(2-c.incomeBand)*400;
 const incomeTilt={housing:exposure,labor:exposure/2,redistribution:exposure,tax:exposure/2,business:-exposure/2};
 const {danmeiAffinity,creativeFreedom,socialProgress,pluralism,heritageAttachment}=c.values;
 const offset=(bp,gain)=>(bp-5000)*gain;
 // Fandom, tolerance, free expression, and progress are independent dimensions.
 // Attachment to heritage gives no automatic support for a ban on a different culture.
 const valuesTilt={
   cultureAccess:offset(danmeiAffinity,.38)+offset(pluralism,.18)+offset(socialProgress,.18),
   expression:offset(creativeFreedom,.56)+offset(pluralism,.21)+offset(socialProgress,.19),
   equalRights:offset(socialProgress,.55)+offset(pluralism,.28),
   heritage:offset(heritageAttachment,.60),
 };
 const valueFocus={cultureAccess:Math.abs(danmeiAffinity-5000)/3,expression:Math.abs(creativeFreedom-5000)/4,
   equalRights:Math.abs(socialProgress-5000)/4,heritage:Math.abs(heritageAttachment-5000)/4};
 const salience=Object.create(null), stance=Object.create(null);
 for(const [i,k] of ISSUE_AXES.entries()){
   const base=centered(seed,i+1);
   const partyTilt=c.party.affinity[k]*c.party.identificationBp/50_000;
   const civilExperience=(k==='governance'||k==='justice')?(c.trustBp-5000)/12:0;
   const impact=capEvent(memory[k]);
   stance[k]=clamp(fixed(base+partyTilt+(incomeTilt[k]??0)+civilExperience+impact+(valuesTilt[k]??0)),-10_000,10_000);
   const workWeight=occupationFocus.includes(k)?1300:0;
   const schooling=k==='education'?c.educationLevel*105:0;
   salience[k]=clamp(fixed(4500+Math.abs(centered(seed,70+i))/3+workWeight+schooling+Math.abs(impact)/5+(valueFocus[k]??0)),2500,9500);
 }
 return Object.freeze({version:NPC_POLITICAL_PROFILE_VERSION,scope:'fictional-npc-only',stance:Object.freeze(stance),
  salience:Object.freeze(salience),turnoutBaseBp:clamp(fixed(2000+c.participationBp*.43+c.trustBp*.13+c.serviceBp*.08+Math.min(55,c.age-18)*19),1000,9000)});
}

// structured verified policy outcomes only; no guessing from unknown player text.
// Movement magnitude in [-2,2]. Non-binding statements or vague clauses are reviewed separately.
export function scoreNpcPolicy(profile,effects){
 must(profile?.version===NPC_POLITICAL_PROFILE_VERSION&&profile.scope==='fictional-npc-only','unverified-scoring-profile');
 must(Array.isArray(effects)&&bounded(effects.length,1,ISSUE_AXES.length),'unknown-policy');
 const seen=new Set();let alignment=0,total=0,personalImportance=0;
 for(const fx of effects){
   must(ISSUE_AXES.includes(fx?.axis)&&bounded(fx.change,-2,2)&&fx.change!==0&&!seen.has(fx.axis)&&fx.verified===true,'unknown-policy-effect');
   seen.add(fx.axis);
   const weight=profile.salience[fx.axis]*Math.abs(fx.change);
   alignment+=profile.stance[fx.axis]*Math.sign(fx.change)*weight; total+=weight; personalImportance+=profile.salience[fx.axis];
 }
 const yesBp=clamp(fixed(5000+0.42*alignment/total),800,9200);
 const turnoutBp=clamp(fixed(profile.turnoutBaseBp+(personalImportance/effects.length-4500)/6),800,9600);
 return Object.freeze({yesBp,turnoutBp});
}
