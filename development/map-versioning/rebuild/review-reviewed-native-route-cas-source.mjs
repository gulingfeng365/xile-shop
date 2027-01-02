// Pure source audit: extracts fixed trusted Git source templates, never
// imports the actor, starts a game, contacts a site or executes DML.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const sha=x=>createHash('sha256').update(x).digest('hex');
const check=(x,msg)=>{if(!x)throw Error(msg)};
const base='79052135b83247c6519afdefe25cfb01a5815b93';
const actorPath='development/map-versioning/rebuild/official/actor.mjs';
const journeyPath='development/map-versioning/rebuild/official/journey-revision.mjs';
const pins={
  "development/map-versioning/rebuild/official/actor.mjs": "028567bf2ec424e307ea7322373ce73a5e044447c907a30ec0adbb0c3a89915c",
  "development/map-versioning/rebuild/official/entry.mjs": "ef4ef8ef0d95aa7f07bf58070709c361e87df46af02c026d15cbd412aee929fd",
  "development/map-versioning/rebuild/worker-bundle-map.mjs": "6f0cb64f97b089a00a0c598c57e8073235e56bde6aaa465cd1da7aefd0b7c116",
  "site/city2d-reviewed-map-gate.js": "2eb7763e8f36e0bb48a2caed6c2443b7b477ac40e820825baa076b96b286f784",
  "original-actor": "059579977b4cbc8885973a343b3b0f533070fcb85422482ddc6ed60b33939050",
  "official/journey-revision.mjs": "f113c16c25be4cfe30e9caab7205424945bcb758d4a65bc56ec0a7d9a5306d4a"
};
export function reviewedRouteCasSourceAudit(root){
 const exact=(path,key=path)=>{const s=readFileSync(join(root,path),'utf8');check(sha(s)===pins[key],'source changed: '+path);return s};
 const a=exact(actorPath),j=exact(journeyPath,'official/journey-revision.mjs');
 const old=execFileSync('git',['-C',root,'show',base+':'+actorPath],{encoding:'utf8'});
 check(sha(old)===pins['original-actor'],'original source changed');
 const gate=exact('site/city2d-reviewed-map-gate.js');
 exact('development/map-versioning/rebuild/official/entry.mjs');
 exact('development/map-versioning/rebuild/worker-bundle-map.mjs');
 check(gate.includes('const REVIEWED_NATIVE_ROUTE_ATOMIC_FENCE_READY=false;')&&
 gate.includes('const REVIEWED_STREET_RETENTION_MANIFEST=null;'),'activation must stay disabled');
 const sections=[
 ['ordinary movement guards','const ordinaryBodySQL','const atFoot'],
 ['ordinary foot and initial formal motion/presence/birth guards','const ordinaryFootGuard','const current='],
 ['registered and observed native parking source','async function stageParkFoot','let currentPark=null'],
 ['ordinary/stable initial motion/presence/birth classification','const validBuilding=','const presenceArgs=firstPresence?']];
 const ordinary=sections.map(([name,start,end])=>{
  const one=s=>s.slice(s.indexOf(start),s.indexOf(end));
  const before=one(old);let after=one(a);
  if(name.startsWith('ordinary foot'))after=after.slice(0,after.indexOf('// Only a NEW reviewed-route mutation'));
  check(before===after,'ordinary source changed: '+name);return {name,exact:true,bytes:Buffer.byteLength(before)};
 });
 const inverse=a.replace("import {reviewedNativeRouteWitness,reviewedRetentionLeaseFingerprint,configuredRetentionManifest} from '../worker-bundle-map.mjs';\n","")
  .replace(/\/\/ Only a NEW reviewed-route mutation[\s\S]*?(?=const current=`SELECT revision)/,"")
  .replace(/\/\/ Pure classification of ORIGINAL server-validated before\/after states\.[\s\S]*?(?=\/\/ The caller is createReviewedMapAssets)/,"")
  .replace("redirects,onJourneyHold,reviewedRouteLease=null,readReviewedRouteLease=null})","redirects,onJourneyHold})")
  .replace(/ const routeFingerprint=reviewedRetentionLeaseFingerprint\(reviewedRouteLease\);[\s\S]*?(?= return async function openActor\(env,context\))/,"")
  .replace(/    \/\/ Only new route authorizations enter the extra D1 typed-map fence\.[\s\S]*?(?=     if\(firstPresence\)\{)/,"    if(branch){\n")
  .replace("const prepare=sql=>db.prepare(reviewedRoute?sql.replace(ownerGuard,transport?reviewedRouteFootGuard:reviewedRouteOwnerGuard):firstPresence?","const prepare=sql=>db.prepare(firstPresence?")
  .replace("const commitArgs=reviewedRoute?[...routeArgs,key,pin.revision]:firstPresence?","const commitArgs=firstPresence?");
 check(inverse===old,'original actor inverse must be byte-identical');
 const classify=Function(a.slice(a.indexOf('function reviewedRouteMutationKind'),a.indexOf('// The caller is createReviewedMapAssets'))+'return reviewedRouteMutationKind;')();
 // Abstract, source-only branch classification: no game, original owner
 // or official receipt is fabricated or executed.
 const idle={guide:null,ground:{pose:{seq:7}},transit:{saved:null}},ground=seq=>({pose:{seq}}),
 hold=(mode,stage,paid=false)=>({...idle,...(mode==='metro'?{transit:{saved:{stage}},...(paid?{metroMeter:{receipt:{id:'prior'}}}:{})}:mode==='air'?{air:{trip:{stage,...(paid?{receipt:{id:'prior'}}:{})}}}:{link:{trip:{stage,...(paid?{receipt:{id:'prior'}}:{})}}})});
 const cases=[
 ['new guide',{action:'guide',prior:idle,next:{...idle,guide:'new'}},'new-guide'],
 ['clear existing guide',{action:'guide',prior:{...idle,guide:'old'},next:idle,branchMigrating:true},null],
 ['new metro entry',{action:'metro',transport:true,prior:idle,next:hold('metro','entry')},'new-transport'],
 ['new air',{action:'air',transport:true,prior:idle,next:hold('air','board')},'new-transport'],
 ['new link',{action:'link',transport:true,prior:idle,next:hold('link','wait')},'new-transport'],
 ['idle route child activation',{action:'metro',transport:true,prior:idle,next:idle,branchMigrating:true},'idle-route-activation'],
 ['first ordinary birth',{action:'pose',prior:null,next:idle,ordinary:true},null],
 ['ordinary walking',{action:'pose',prior:idle,next:{...idle,ground:ground(8)}},null],
 ['registered parking',{action:'pose',prior:idle,next:idle,parkArrival:true},null],
 ['old unpaid metro waits to board',{action:'metro',transport:true,prior:hold('metro','wait'),next:hold('metro','ride',true)},null],
 ['old paid metro ride progress',{action:'metro',transport:true,prior:hold('metro','ride',true),next:hold('metro','transfer',true)},null],
 ['old air paid trip progress',{action:'air',transport:true,prior:hold('air','board',true),next:hold('air','flying',true)},null],
 ['old rail paid trip progress',{action:'link',transport:true,prior:hold('link','ride',true),next:hold('link','arrive',true)},null],
 ['old metro arrival lands',{action:'metro',transport:true,prior:hold('metro','outside',true),next:{...idle,ground:ground(8)}},null],
 ['legacy original recovery',{action:'link',transport:true,prior:idle,next:hold('link','ride'),originalRecovery:true},null],
 ['legacy active state continuation',{action:'link',transport:true,prior:idle,next:hold('link','ride'),legacy:true},null],
 ['occupied actor',{action:'air',transport:true,prior:idle,next:hold('air','board'),occupied:true},null],
 ['unrelated search',{action:'search',prior:idle,next:idle,branchMigrating:true},null],
 ['old saved route child migration',{action:'metro',transport:true,prior:hold('metro','wait'),next:hold('metro','wait'),branchMigrating:true},null],
 ['old guide unchanged route child activation',{action:'guide',prior:{...idle,guide:'same'},next:{...idle,guide:'same'},branchMigrating:true},'idle-route-activation']];
 const classification=cases.map(([name,input,expected])=>{const actual=classify(input);check(actual===expected,'route classification '+name);return {name,expected,actual,pass:true}});
 // Evaluate only the above pinned immutable string constants/functions;
 // this is neither importing nor invoking a Worker or game module.
 const names=['epoch','active','ownerGuard','atFoot','reviewedRouteFence','reviewedRouteOwnerGuard','reviewedRouteFootGuard','insert','update','readGuard'];
 const fragment=names.map(name=>{const i=a.indexOf('const '+name+'=');check(i>=0,'missing '+name);return a.slice(i,a.indexOf(';\n',i)+1)}).join('\n');
 const sql=Function(fragment+'\nreturn {ownerGuard,reviewedRouteOwnerGuard,reviewedRouteFootGuard,insert,update,readGuard};')();
 let p=j.slice(j.indexOf('const table='),j.indexOf('async function resume'));
 p=p.slice(0,p.indexOf('\n//'))+'\n'+p.slice(p.indexOf('function prepared'));
 const prepare=Function(p+'return prepared;')(),plans=[];
 const add=(mode,op,q)=>{const max=Math.max(...[...q.matchAll(/\?(\d+)/g)].map(m=>+m[1]));check(max<=21,'extra bind');plans.push({mode,op,queryDigest:sha(q),binds:max,query:'EXPLAIN QUERY PLAN '+q})};
 for(const [mode,guard] of [['guide',sql.reviewedRouteOwnerGuard],['transport',sql.reviewedRouteFootGuard]]){
  for(const [op,v] of [['root-insert',sql.insert],['root-update',sql.update],['root-read',sql.readGuard]])add(mode,op,v.replace(sql.ownerGuard,guard));
  for(const lineage of [false,true])for(const [op,v] of Object.entries(prepare(guard,lineage)))add(mode,(lineage?'lineage-':'child-')+op,v);
 }
 check(plans.length===18,'expected 18 plans');
 return {sourceOnly:true,actualActivation:false,base,ordinary,inverseActorExact:true,classification,plans};
}
if(process.argv[2])console.log(JSON.stringify(reviewedRouteCasSourceAudit(process.argv[2]),null,2));
