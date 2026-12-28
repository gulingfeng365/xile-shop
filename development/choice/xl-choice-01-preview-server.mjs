import {readSplitPreview} from './xl-choice-01-split-preview.mjs';
// Local development fixture only. Original owner functions are exercised with
// explicitly synthetic stock/identity/quotes. Never mounted in a Worker.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {choiceReadAuthority,createChoiceReader} from './xl-choice-01-core.mjs';
import {readMealChoice,readJobChoice,readPublicRentalChoice,readLastMileChoice} from './xl-choice-01-adapters.mjs';
import {address,frontage} from '../../site/city2d-jobs.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {planLastMile} from '../society/world63-occupation-commute.mjs';
const scope=Object.freeze({epochId:'explicit-isolated-fixture',worldVersion:7,worldMs:3600000,regionId:'fixture-apricot-scope'});
const queries={shopping:'city-commodity:6',jobs:'fixture-job',housing:'fixture-rent',transport:'fixture-walk'};
const map=expand(region(simulate(0)),0,()=>{});
function actualApproach(){
 const city=0,sector=4,a=address(city,sector),door=map.at(a.i*width,originY(a.j)).stops[a.id].slice(0,2),id='test-work-approach';
 const start=[[0,36],[-36,0],[36,0],[0,-36],[-30,30],[30,30],[-16,0],[0,16]].map(([dx,dy])=>[door[0]+dx,door[1]+dy]).find(p=>!blocker('street',...p,map,true)&&pedestrianRoadPlace(map.at(...p),...p)!=='road')??door;
 const member={ok:true,epochId:scope.epochId,worldVersion:7,sampleWorldMs:scope.worldMs,sceneRevision:3,assignmentRevision:2,employerRevision:11,shiftStart:3000000,roleKey:'base:0',id,cid:'explicit-isolated-actor',generation:1,city,room:'street',x:start[0],y:start[1],employerId:'firm:0:4',intent:'work',state:'away'};
 const source={source:'authoritative-scene',epochId:member.epochId,worldVersion:7,id,cid:member.cid,generation:1,city,room:'street',position:start,sampleWorldMs:scope.worldMs,motionMs:10000,sceneRevision:3};
 const station={employerId:member.employerId,city,sector,plotId:a.id,floor:1,assignmentRevision:2};
 return planLastMile(map,{member,station,source,worldMs:scope.worldMs,worldVersion:7,assignmentRevision:2,journeyId:'fixture-trip-0'});
}
export function createChoicePreview({benchmarkReader=null}={}){
 const fixtureScope=scope,state={version:1,prices:[18,23,12],unavailable:false};
 const actualPlan=actualApproach();
 function options(domain,scope=fixtureScope,budget=100){
  const version='fixture-'+state.version,expiresAt=scope.worldMs+60000;
  if(domain==='shopping'){
   const originId=address(0,6).id,ids=[originId,frontage(0,0).id,frontage(0,1).id],firms=[];
   return ids.map((doorId,i)=>{
    const index=i?756+i:6,metres=[0,45,110][i];firms[index]={city:0,sector:6,open:true,price:state.prices[i],stock:state.unavailable?0:5,sites:i?[i-1]:[]};
    const lot={plotId:doorId,city:0,use:'retail',sector:6,name:'合成餐柜 '+(i+1),firm:index};
    const route={reachable:true,originId,doorId,worldVersion:7,metres,arrivalMs:scope.worldMs+(metres?10000*i:0)};
    const o=readMealChoice({scope,city:0,originId,doorId,lot,firms,kind:'firm',route,hours:{opensAt:scope.worldMs-1000,closesAt:scope.worldMs+50000},version,expiresAt,budget,sku:queries.shopping});
    return o?{...o,label:'合成餐柜 '+(i+1)+' · '+o.label}:null
   }).filter(Boolean);
  }
  if(domain==='jobs')return [0,1,2].map(i=>readJobChoice({scope,version,expiresAt,view:{ok:true,scope:'formal-game-job-opportunity-v1',worldVersion:7,writes:0,authorizesEmployment:false,firmKey:String(i),roleIndex:1,roleTitle:['合成零售岗位','合成技术岗位','合成医疗岗位'][i],advertisedRecruitment:i!==2,postedGeneratedShiftVerified:i===0,wageQuote:[30,50,80][i],budgetCanCoverQuote:i!==2&&budget>=[30,50,80][i]}}));
  if(domain==='housing'){
   const offers=[1,2,3].map(i=>({authorityVerified:true,epochId:scope.epochId,worldVersion:7,district:scope.regionId,kind:'public-authorized-lease',
     authorizesWrite:false,offerId:'fixture-rent-'+i,homeId:'合成合法住房门牌 '+i,currentVerifiedGeometry:true,legalLayoutVerified:true,
     quote:{currency:'联邦币',priceVerified:true,offerId:'fixture-rent-'+i,homeId:'合成合法住房门牌 '+i,amount:i*20,periodShifts:44},
     consent:{offerOpen:true,allowLease:true},rights:{noCompetingClaim:true}}));
   return readPublicRentalChoice({scope,version,expiresAt,periodShifts:44,listing:{status:'read-only-offers',writes:0,authorizesLease:false,notReservations:true,offers}});
  }
  if(domain==='transport'){const o=readLastMileChoice({scope,plan:actualPlan,version,expiresAt});return o?[o]:[]}
  return [];
 }
 // Completeness can only describe this fixture's enumerated choices; nonmatching
 // queries and unmapped domains must not claim zero supply.
 const reader=createChoiceReader({readSnapshot:async({domain,scope:q,query})=>({authorized:true,scope,query,version:'fixture-'+state.version,complete:query===queries[domain],options:query===queries[domain]?options(domain):[]}),
 readCurrentOption:async({domain,query,id})=>({authorized:true,option:query===queries[domain]?options(domain).find(o=>o.id===id):null})},choiceReadAuthority);
 const files=new Map([['/',['xl-choice-01-preview.html','text/html; charset=utf-8']],['/xl-choice-01-panel.css',['xl-choice-01-panel.css','text/css; charset=utf-8']],
 ['/xl-choice-01-panel.mjs',['xl-choice-01-panel.mjs','text/javascript; charset=utf-8']],['/xl-choice-01-interaction.mjs',['xl-choice-01-interaction.mjs','text/javascript; charset=utf-8']],['/xl-choice-01-split-panel.mjs',['xl-choice-01-split-panel.mjs','text/javascript; charset=utf-8']],['/xl-choice-01-split-interaction.mjs',['xl-choice-01-split-interaction.mjs','text/javascript; charset=utf-8']]]);
 const respond=(res,status,data,type='application/json; charset=utf-8')=>{res.writeHead(status,{'content-type':type,'cache-control':'no-store','x-content-type-options':'nosniff'});res.end(type.startsWith('application/json')?JSON.stringify(data):data)};
 const server=createServer(async(req,res)=>{
  const ctl=new AbortController();res.on('close',()=>{if(!res.writableEnded)ctl.abort()});
  if(req.method!=='GET')return respond(res,405,{ok:false,reason:'preview-read-only'});
  try{
   if(!req.url||req.url.length>12000)return respond(res,400,{ok:false});
   const u=new URL(req.url,'http://127.0.0.1'),f=files.get(u.pathname);
   if(f)return respond(res,200,await readFile(new URL(f[0],import.meta.url)),f[1]);
   if(u.pathname==='/api/perf'&&benchmarkReader)return respond(res,200,await benchmarkReader(JSON.parse(u.searchParams.get('q')??'{}'),ctl.signal));
   if(u.pathname==='/api/split-preview')return respond(res,200,await readSplitPreview(JSON.parse(u.searchParams.get('q')??'{}')));
   if(!['/api/scope','/api/search','/api/details','/api/validate'].includes(u.pathname))return respond(res,404,{ok:false,reason:'preview-route-denied'});
   const q=JSON.parse(u.searchParams.get('q')??'{}');
   if(!Object.hasOwn(queries,q.domain))return respond(res,400,{ok:false});
   if(u.pathname==='/api/scope')return respond(res,200,scope);
   // Client scope is never authority; fixed local fixture must agree exactly.
   const match=Object.keys(scope).every(k=>q.scope?.[k]===scope[k]);
   if(!match)return respond(res,403,{ok:false,reason:'fixture-scope'});
   const data=u.pathname==='/api/search'?await reader.search({...q,signal:ctl.signal},choiceReadAuthority):u.pathname==='/api/details'?await reader.getOptionDetails(q,choiceReadAuthority):await reader.validateSelection(q,choiceReadAuthority);
   if(!ctl.signal.aborted)respond(res,200,data)
  }catch{return respond(res,400,{ok:false,reason:'malformed-preview-read'})}
 });
 return {server,state,scope,readFixtureOptions:options};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const {server}=createChoicePreview();server.listen(Number(process.env.PORT??4179),'127.0.0.1',()=>console.log('read-only preview http://127.0.0.1:'+server.address().port));
}
