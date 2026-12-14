import {publicStationProgress} from './official-station-progress.mjs';
// Integration adapter. Does not self-register routes or open any real contest.
const ID='([A-Za-z0-9][A-Za-z0-9._-]{0,79})';
const RESULT=new RegExp('^/api/governance/referendums/'+ID+'/result$');
const PUBLISH=new RegExp('^/api/admin/governance/referendums/'+ID+'/publish$');
const PHASES=new Set(['scheduled','open','awaiting-close','counting','certified','cancelled']);
const RESULT_OUTCOMES=new Set(['pass','does-not-pass','no-valid-ballots']);
const KEYS=['registered','cast','valid','yes','no','invalid','blank','abstain'];
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const emit=(data,status=200,extra={})=>Response.json(data,{status,headers:{'Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff',...extra}});
function tally(c){
 if(!c||!KEYS.every(k=>nat(c[k])&&c[k]<=200_000_000)||c.yes+c.no!==c.valid||c.valid+c.invalid+c.blank!==c.cast||c.cast+c.abstain!==c.registered)
   throw Error('uncertified public tally');
 return Object.fromEntries(KEYS.map(k=>[k,c[k]]));
}
export function buildOfficialReferendumHttp({origin,loadOfficialStatus,authenticateWrite,publisher}={}){
 if(typeof origin!=='string'||new URL(origin).origin!==origin||!origin.startsWith('https://')
  ||typeof loadOfficialStatus!=='function'||typeof authenticateWrite!=='function'||typeof publisher?.publish!=='function')
   throw TypeError('official referendum bindings unavailable');
 return async function handle(request){
  const u=new URL(request.url), result=RESULT.exec(u.pathname), publish=PUBLISH.exec(u.pathname);
  if(!result&&!publish)return null;
  if(u.origin!==origin||u.search)return emit({error:'not-found'},404);
  if(result){
    if(request.method!=='GET')return emit({error:'method'},405,{Allow:'GET'});
    try {
     const s=await loadOfficialStatus(result[1]);
     if(!s||s.id!==result[1]||s.source!=='official'||!PHASES.has(s.phase))return emit({error:'not-found'},404);
     const x={id:s.id,phase:s.phase};
     for(const k of ['opensAt','closesAt'])if(nat(s[k]))x[k]=s[k];
     x.stations=s.phase==='cancelled'?null:publicStationProgress(s.stations,s.phase);
     if(s.phase==='certified'){
        if(s.certified!==true||!RESULT_OUTCOMES.has(s.outcome))throw Error('missing certification');
        x.player=tally(s.player);x.politicalNpc=tally(s.politicalNpc);x.combined=tally(s.combined);
        if(!KEYS.every(k=>x.player[k]+x.politicalNpc[k]===x.combined[k]))throw Error('source tally mismatch');
        const derived=x.combined.valid===0?'no-valid-ballots':x.combined.yes>x.combined.no?'pass':'does-not-pass';
        if(s.outcome!==derived)throw Error('outcome mismatch');
        x.outcome=derived;
     }
     return emit(x);
    }catch{return emit({error:'verified-result-unavailable'},503);}
  }
  if(request.method!=='POST')return emit({error:'method'},405,{Allow:'POST'});
  if(request.headers.get('Origin')!==origin||request.headers.get('Sec-Fetch-Site')==='cross-site')
     return emit({error:'not-authorized'},403);
  if(request.body!==null)return emit({error:'unexpected-publish-body'},400);
  try{
    // Must validate the application's existing authenticated session and anti-CSRF context.
    const session=await authenticateWrite(request);
    if(!session)return emit({error:'not-authorized'},403);
    const s=await publisher.publish(session,publish[1]);
    if(!s?.published||s.id!==publish[1]||!nat(s.opensAt)||!nat(s.closesAt)||s.opensAt>=s.closesAt)
       return emit({error:'publication-not-approved'},409);
    return emit({id:s.id,opensAt:s.opensAt,closesAt:s.closesAt,replayed:s.replayed===true},s.replayed?200:201);
  }catch{return emit({error:'publication-unavailable'},503);}
 };
}
