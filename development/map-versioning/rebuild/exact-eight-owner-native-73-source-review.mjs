
import {retainedWorld,surveyTiles,hydrography as ownerHydro,verifyWalkLimit} from './settlement-audit.mjs';
import {readArtifact as ownerRead} from './artifact.mjs';
import {openDistrict as ownerView} from '../../../site/city2d-rebuild-district.js';
import {streetGround as ownerGround} from '../../../site/city2d-rebuild-ground.js';
import {originalTerminal,originalTerminalGate} from '../../../site/city2d-rebuild-transit-station.js';
import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{isDeepStrictEqual as same}from'node:util';import{routeMetres}from'../../../site/city2d-map-contract.js';import{streetRow}from'../../../site/city2d-grid.js';import{compileMetroLine,nextMetroDeparture}from'../../../site/city2d-rebuild-metro.js';import{readArtifact,hash}from'./artifact.mjs';import{nationalIndex}from'./build.mjs';import{hydrography}from'./settlement-audit.mjs';import{routeParentPin,routeJointProofV3,verifyExactRouteInventory}from'./joint-reblock-route-receipts.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),ck=(a,b)=>{if(!a)throw Error(b)},SUP='834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e';
const exact=(p,pin)=>{const b=readFileSync(p);ck(sha(b)===pin,'exact input bytes differ');return JSON.parse(b)};
async function exactNarrowSource(){
 const url=new URL('./existing-passage-route-alternatives.mjs',import.meta.url),b=readFileSync(url);ck(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')==='f8f1cc822ca025d3e5498fd2a6ea9d8f9545875c','pinned original narrow source');
 const s=b.toString('utf8').replace(/from '((?:\.\.\/|\.\/)[^']+)'/g,(_,p)=>"from '"+new URL(p,url).href+"'").replace(/new URL\('((?:\.\.\/|\.\/)[^']+)',import\.meta\.url\)/g,(_,p)=>"new URL('"+new URL(p,url).href+"')")+'\nexport {metroRows};';
 return import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
}

export async function reviewExactNative73Shopping(input){
const {metroRows}=await exactNarrowSource();
const ownRoot=input.parentRoot,parentRoot=input.parentRoot,priorRoot=input.priorV3Root,supRoot=input.supplementRoot;
ck(sha(readFileSync(ownRoot+'/manifest.json'))===routeParentPin.manifestDigest&&sha(readFileSync(new URL('./settlement-audit.mjs',import.meta.url)))==='ad92604b6fdb16271898825c60f05bab29a3dea7bc1ba27ae2370ad80716c490','native owner source pin');
const parent=readArtifact(parentRoot,routeParentPin),artifact=ownerRead(ownRoot,routeParentPin),retained=retainedWorld(artifact),native=surveyTiles(retained),ownWater=ownerHydro(),water=hydrography(),{base}=nationalIndex(),prior=verifyExactRouteInventory(readFileSync(priorRoot+'/draft-inventory.json'),routeJointProofV3),sup=exact(supRoot+'/draft-inventory.json',SUP),rows=[];
const targets=[{d:'YD-FY-01-D01',path:input.districts['YD-FY-01-D01'].candidate,sha:'11a7ecc07be8654770b4f14306d182adda18669f37cfaefe7fb29dd7d46daca3',expect:33},{d:'YD-HT-01-D01',path:input.districts['YD-HT-01-D01'].candidate,sha:'7a4498bbe04a54f430d2e44050fa94e427c4cf600b37eb21c87861370d9aca08',expect:40}];
function ownerEntrance(line,id,view){
 const station=line.stations.find(s=>s.id===id||s.exits?.some(q=>q.id===id)),g=station?.id===id?station:station?.exits.find(q=>q.id===id);if(!g)return null;
 const l=g.plotId&&view.locate(g.plotId),sidewalk=l&&same(l.point,g.point)?l.sidewalk:g.point,accessM=g.depthM+Math.max(routeMetres(g.access),g.returnAccess?routeMetres(g.returnAccess):0);
 ck(Number.isFinite(accessM)&&accessM>0&&accessM<800,'gate access metric');
 return {id,stop:station.id,point:g.point,sidewalk,accessM,old:line.id.startsWith('xlt-')&&id.endsWith('-station')};
}
function ownerRoute(ground,view,doorId,gate){
 const h=view.locate(doorId);if(!h||!gate)return {pass:false,reason:'missing original owner door/gate'};
 const survey=gate.old?null:verifyWalkLimit(ground,[h],[gate],{water:ownWater,exact:true}),both=[];
 for(const [a,b] of [[h.point,gate.point],[gate.point,h.point]]){
  const q=ground.walk(a,b,{limit:6000});
  if(!q||!same(q.points[0],a)||!same(q.points.at(-1),b)||Math.abs(routeMetres(q.points)-q.distanceM)>1e-7){both.push({valid:false,reason:'original source path unavailable'});continue;}
  let clear=true;for(let i=1;i<q.points.length;i++){const p=q.points[i-1],t=q.points[i],x=Math.floor((p[0]+t[0])/1680),y=streetRow((p[1]+t[1])/2);if(!ground.clear(p,t)||!ground.clear(t,p)){clear=false;break}if(ownWater(p,t)){const tile=ground.lookup(x,y).tile;if(!ground.bridgeDeck(x,y,p,t)&&!tile?.avenue?.bridge&&!tile?.network?.bridge){clear=false;break}}}
  const totalM=q.distanceM+gate.accessM;both.push({valid:clear&&totalM<=800,totalM,pathM:q.distanceM,geometryClear:clear,pathDigest:hash(q)});
 }
 return {pass:both.every(x=>x.valid)&&(gate.old||survey.unresolved.length===0&&survey.over.length===0),gateOld:gate.old,gatePoint:gate.point,doorPoint:h.point,accessM:gate.accessM,both,surveyRecovered:survey?.recovered??null,surveyUnresolved:survey?.unresolved??null,actualTravel:null};
}
for(const t of targets){
 const row=sup.rows.find(x=>x.district===t.d),old=parent.district(t.d),priorCandidate=exact(supRoot+'/changed-districts/'+t.d+'.json',row.unsignedCandidateDigest),priorImpact=exact(supRoot+'/new-reviews/'+t.d+'.json',row.reviewDigest).review,final=exact(t.path,t.sha),boundary=base.shards.find(x=>x.districtId===t.d).payload.boundary;
 ck(same(old.metro,final.metro)&&same(old.shopping,final.shopping)&&same(old.footways,final.footways),'original native assignment altered');
 const n=metroRows(old,priorCandidate,priorImpact,boundary,water);ck(n.failed.length===t.expect,'precise original narrow subset differs '+t.d);
 const ov=ownerView(old),fv=ownerView(final),og=ownerGround(ov,native),fg=ownerGround(fv,native),caches=[new Map(),new Map()];
 function proof(shard,view,g,c,q){
  const [lineId,entry,exit,shop]=q.original,l=shard.metro.lines.find(z=>z.id===lineId),en=ownerEntrance(l,entry,view),ex=ownerEntrance(l,exit,view),compiled=compileMetroLine(l);
  const service=!!nextMetroDeparture(compiled,en.stop,ex.stop,0)&&!!nextMetroDeparture(compiled,ex.stop,en.stop,0);
  let protectedOwner=null;if(en.old||ex.old){
   const rec=shard.metro.terminals.find(z=>z.id===('metro-'+lineId.slice(4))),station=rec&&originalTerminal(retained,rec.id),gate=station&&originalTerminalGate(station,station.mode);
   protectedOwner=!!station&&same(station.point,rec.point)&&same(gate?.street,rec.point)&&same((en.old?en:ex).point,rec.point);
  }
  const home=ownerRoute(g,view,q.home,en),key=shop+'\0'+exit;let shopping=c.get(key);if(!shopping){shopping=ownerRoute(g,view,shop,ex);c.set(key,shopping);}
  return {home,shopping,service,protectedOwner,pass:home.pass&&shopping.pass&&service&&(protectedOwner!==false)};
 }
 for(const q of n.failed){
  const a=proof(old,ov,og,caches[0],q),b=proof(final,fv,fg,caches[1],q);
  rows.push({district:t.d,home:q.home,original:q.original,slot:q.slot,originalRecordDigest:q.originalRecordDigest,old:a,candidate:b,actualTravel:null,sourceOnly:true});
 }

}
ck(rows.length===73,'unexpected approved source scope');
const counts={total:rows.length,oldPass:rows.filter(q=>q.old.pass).length,finalPass:rows.filter(q=>q.candidate.pass).length,newlyFailed:rows.filter(q=>q.old.pass&&!q.candidate.pass).length,oldAndFinalFail:rows.filter(q=>!q.old.pass&&!q.candidate.pass).length,protectedOwner:rows.filter(q=>q.candidate.protectedOwner===true).length,protectedPass:rows.filter(q=>q.candidate.protectedOwner===true&&q.candidate.pass).length};
const slim=x=>({pass:x.pass,service:x.service,protectedOwner:x.protectedOwner,home:{pass:x.home.pass,doorPoint:x.home.doorPoint,gatePoint:x.home.gatePoint,accessM:x.home.accessM,both:x.home.both},shopping:{pass:x.shopping.pass,doorPoint:x.shopping.doorPoint,gatePoint:x.shopping.gatePoint,accessM:x.shopping.accessM,both:x.shopping.both}});const compact=rows.map(q=>({district:q.district,home:q.home,slot:q.slot,original:q.original,originalRecordDigest:q.originalRecordDigest,old:slim(q.old),candidate:slim(q.candidate),sourceRowDigest:hash(q),sameOwnerReceipts:same(q.old,q.candidate),sourceOnly:true,actualTravel:null}));const groups={};for(const q of rows){const k=q.district+'/'+q.original[0],g=groups[k]??={count:0,oldPass:0,finalPass:0,newFail:0,sameReceipt:0,maxCandidateM:0};g.count++;g.oldPass+=q.old.pass;g.finalPass+=q.candidate.pass;g.newFail+=q.old.pass&&!q.candidate.pass;g.sameReceipt+=same(q.old,q.candidate);g.maxCandidateM=Math.max(g.maxCandidateM,...[...q.candidate.home.both,...q.candidate.shopping.both].map(x=>x.totalM??0));}return {digest:hash(rows),counts,groups,compactDigest:hash(compact),rows:compact};

}
if(import.meta.main){console.log(JSON.stringify(await reviewExactNative73Shopping(JSON.parse(readFileSync(process.argv[2])))));}
