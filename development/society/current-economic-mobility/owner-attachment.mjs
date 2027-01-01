// Attachment candidate only: no route registration. Call from existing
// authorized statistics/household owner before its final response serialization.
import {createCurrentEconomicMobilityFactoryFromEncoded} from './current-plan.mjs';
import {currentMobilityReadAuthority as A} from './current-coverage.mjs';
const ORIGIN='https://xn--fjqs1p.shop',STATS='/api/world/world63/society',HOUSE='/api/world/world63/household-economy';
const N=x=>Number.isSafeInteger(x)&&x>=0;
const validActor=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x===x.trim()&&!/\s/.test(x);
const sameOriginGet=(r,env)=>{
 const u=new URL(r.url),origin=r.headers.get('origin'),site=r.headers.get('sec-fetch-site');
 return u.origin===ORIGIN&&!u.hash&&r.method==='GET'&&
   (!origin||origin===u.origin)&&(!site||site==='same-origin')&&
   r.headers.get('X-Xile-Map-Mode')==='national-63'&&
   env?.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1';
};
// Exact existing occupation-initial-income gate from pop-formal-income-runtime.
// No authorization expansion; every request must still have the verified bridge.
function c38Valid(p){
 return p?.manifestId==='abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde'&&
  p.sourceCatalogManifest==='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e'&&
  p.sourceIdentityRoot==='4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274'&&
  p.allocationHash==='59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280'&&
  p.population===25000000&&p.aliasOnly===true&&p.authorizesAssets===false&&p.authorizesEmployment===false;
}
function existingStats(r,report){
 const u=new URL(r.url),p=u.searchParams,as=report?.asOf;
 return u.pathname===STATS&&[...p.keys()].length===2&&p.getAll('feed').length===1&&
  p.getAll('section').length===1&&p.get('feed')==='national-statistics'&&p.get('section')==='economy'&&
  !r.headers.get('Accept')?.includes('text/html')&&report?.ok===true&&report.schema==='world63-statistics-v1'&&
  report.section==='economy'&&report.readOnly===true&&N(as?.version)&&N(as?.worldMs)&&N(as?.elapsedMs)&&typeof as?.paused==='boolean';
}
function existingHousehold(r,self){
 const u=new URL(r.url);
 return u.pathname===HOUSE&&!u.search&&!r.headers.has('X-Xile-Housing-View')&&!r.headers.has('X-Xile-Housing-City')&&
  self?.ok===true&&self.formal===true&&self.readOnly===true&&self.source==='native-world63-authenticated-self'&&
  self.membership?.ownFormalLife===true&&self.permissions?.sharedWallet===false&&N(self.version);
}
// The only cache is one immutable archive's verified aggregate. Never cache a
// DB binding, request, auth, report, head, private self or formal table counts.
export function createCurrentMobilityOwnerAdapter({authorize,readProcessedHead,readIncomeSource,proof}={},authority){
 if(authority!==A||![authorize,readProcessedHead,readIncomeSource].every(f=>typeof f==='function'))throw Error('trusted owner adapter required');
 let cached=null,pending=null;
 async function factoryFor(env,request){
  const source=await readIncomeSource(env,request);
  if(!c38Valid(source?.c38Summary)||typeof source?.incomeEncoded!=='string'||source.incomeEncoded.length>1000000)return null;
  const encoded=source.incomeEncoded.trim();if(!encoded)return null;
  if(cached?.encoded===encoded)return cached.factory;
  if(pending)return pending.encoded===encoded?pending.result:null;
  const job={encoded,result:null};
  job.result=createCurrentEconomicMobilityFactoryFromEncoded({encoded,proof},A).then(factory=>{
    cached={encoded,factory};return factory;
  }).catch(()=>null).finally(()=>{if(pending===job)pending=null});
  pending=job;return job.result;
 }
 async function read(env,request,withCoverage){
  const factory=await factoryFor(env,request);if(!factory)return null;
  const reader=factory.bind({db:env.XILE_DB,readHead:()=>readProcessedHead(env)},A);
  const view=await (withCoverage?reader.read():reader.readModelOnly());
  return view.ok===true?view:null;
 }
 async function auth(r,env,actor){return validActor(actor)&&await authorize(r,env)===actor}
 return Object.freeze({
  // Caller passes exact existing owner report, not request body or arbitrary
  // JSON. Null means omit optional attachment and keep original valid report.
  async forStatistics({request,env,actor,report}={}){
   try{
    if(!sameOriginGet(request,env)||!existingStats(request,report)||!validActor(env.XILE_OWNER_UID)||
      actor!==env.XILE_OWNER_UID||!await auth(request,env,actor))return null;
    const view=await read(env,request,true);
    if(!view||report.asOf.version!==view.clock.worldVersion||report.asOf.worldMs!==view.clock.processedWorldMs||
      report.asOf.elapsedMs!==view.clock.elapsedMs||report.asOf.paused!==view.clock.paused||
      !await auth(request,env,actor)||actor!==env.XILE_OWNER_UID)return null;
    return view;
   }catch{return null}
  },
  // No cohort counts, district numbers, private fields, source identity IDs
  // or actual rights are returned to ordinary household readers. No coverage
  // SQL is executed. Caller supplies original WeakMap sameCurrentHouseholdReadLife
  // check (bound to exact view), performed both before and after the read.
  async forHousehold({request,env,actor,self,verifyOwnLife}={}){
   try{
    if(!sameOriginGet(request,env)||!existingHousehold(request,self)||typeof verifyOwnLife!=='function'||
      !await auth(request,env,actor)||await verifyOwnLife(env.XILE_DB,actor,self)!==true)return null;
    const view=await read(env,request,false);
    if(!view||self.version!==view.clock.worldVersion||!await auth(request,env,actor)||
      await verifyOwnLife(env.XILE_DB,actor,self)!==true)return null;
    return {ok:true,model:true,scope:'anonymous-national-current-opening-scenario',
     sourceSHA:view.sourceSHA,elapsedMs:view.clock.elapsedMs,planningHorizonMs:view.clock.currentPlanEndWorldMs-view.clock.currentPlanStartWorldMs,
     national:view.national,actual:{householdCarOwnership:null,householdIncome:null,householdTrips:null,
      authorizesPurchase:false,authorizesPay:false},writes:0,historyReplay:false};
   }catch{return null}
  }
 });
}
