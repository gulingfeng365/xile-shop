// Complete only the 92 previously unverified current local bridge layer rows.
// Source-only geometry, no game runtime or whole-route/authority claim.
import {createHash} from 'node:crypto';
import {sweep} from './canonical-original-bridge-deck-local.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),hash=x=>sha(JSON.stringify(x)+'\n'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(x,m)=>{if(!x)throw Error(m)};
export const priorProofSHA='12e08c4fbf62999cca5a1f014004e632a398f8cb075012fe3e4aa93e3e993717',ledgerSHA='130a70a0f825dc4fef82237ce1b9984dd977665c3db4f39be1754c7f308b33a8';
export function inspectCurrentBridgeEvidence(g,priorRaw,ledgerRaw,candidates){
 ck(sha(priorRaw)===priorProofSHA&&sha(ledgerRaw)===ledgerSHA,'exact original evidence and canonical measured ledger');
 const prior=JSON.parse(priorRaw),ledger=JSON.parse(ledgerRaw);
 ck(prior.sourceOnly===true&&prior.mayActivate===false&&prior.actualFormalAuthority===null&&prior.actualCompleteBankPath===null&&prior.counts.bridgeDeclarations===127&&prior.counts.actualCurrentCandidateLocalLayer===35&&ledger.sourceOnly===true&&ledger.mayActivate===false&&ledger.rows.length===296,'original source boundary');
 const missing=prior.districts.filter(q=>q.actualCurrentCandidateLayer===null),need=prior.rows.filter(q=>q.actualCurrentCandidateDeckSweep===null);
 ck(missing.length===22&&need.length===92&&candidates.size===22,'exact outstanding scope, no original re-run or overlap');
 const result=[],districts=[];
 for(const d of missing){
  const c=candidates.get(d.district),l=ledger.rows.find(q=>q.district===d.district);ck(c&&c.ok===true&&l,'actual reconstructed source missing '+d.district);
  for(const k of ['originalSHA','baseSHA','compactSHA'])ck(l[k]===d[k],'canonical measured source lineage '+k+' '+d.district);
  ck((l.mask?.maskSHA??null)===d.draftMaskSHA&&c.baseSHA===d.baseSHA&&c.compactSHA===d.compactSHA&&c.maskSHA===d.draftMaskSHA&&c.footwayGeometrySHA===d.footwayGeometrySHA&&hash({roads:c.roads,bridges:c.bridges})===d.footwayGeometrySHA,'exact actual local current bridge layer '+d.district);
  const local=g.settlementStreets({roads:c.roads,bridges:c.bridges});
  districts.push({district:d.district,originalSHA:d.originalSHA,baseSHA:d.baseSHA,compactSHA:d.compactSHA,maskSHA:d.draftMaskSHA,typedOperationsSHA:l.typedOperationsSHA,originalRouteImpactSHA:l.originalRouteImpactSHA,footwayGeometrySHA:d.footwayGeometrySHA,actualCurrentRawBytes:c.rawBytes,sourceMethod:c.method,selectedOriginalBlockKeys:c.selected,localBridgeDeclarations:d.reviewedBridges,actualWholeCandidateGroundClearance:null,actualCompleteBankPath:null});
  for(const q of need.filter(r=>r.district===d.district)){
   const bridge=c.bridges[q.ordinal];ck(bridge&&hash(bridge)===q.originalRecordSHA&&same(bridge.edge,q.edge)&&bridge.water===q.water&&c.roads.filter(r=>same(r,bridge.edge)).length===1&&same(g.bridgeDeckRect(bridge.edge),q.deckRect),'exact original locator in actual current layer '+q.district+'/'+q.ordinal);
   // Prior exact immutable points are reused. Recompute only the actual current geometry on both sides.
   const tracks=q.tracks.map(t=>({side:t.side,cornerToCorner:sweep(g,local,bridge,...t.cornerToCorner.points,8),wholeApron:sweep(g,local,bridge,...t.wholeApron.points,8)}));
   ck(same(tracks,q.tracks),'current local native sweep differs from prior exact original '+q.district+'/'+q.ordinal);
   result.push({district:q.district,ordinal:q.ordinal,originalRecordSHA:q.originalRecordSHA,edge:q.edge,localClassification:q.localClassification,actualCurrentCandidateLocalLayer:true,actualCurrentCompactSHA:c.compactSHA,currentLocalTrackSHA:hash(tracks),originalLocalTrackSHA:hash(q.tracks),exactLocalGeometryEqual:true,cornerTracks:2,cornerLocallyClear:tracks.filter(t=>t.cornerToCorner.physicalLocalDeckSweep).length,cornerStrictLocalCrossings:tracks.filter(t=>t.cornerToCorner.localCrossingEvidence).length,apronLocallyClear:tracks.filter(t=>t.wholeApron.physicalLocalDeckSweep).length,apronStrictLocalCrossings:tracks.filter(t=>t.wholeApron.localCrossingEvidence).length,actualWholeCandidateGroundClearance:null,actualCompleteBankPath:null,actualSurfaceAuthority:null,actualOfficialTravel:null});
  }
 }
 ck(result.length===92&&new Set(result.map(q=>q.district+'/'+q.ordinal)).size===92,'exact 92 outstanding bridge locators');
 const sum=k=>result.reduce((n,x)=>n+x[k],0),categories={};for(const r of result)categories[r.localClassification]=(categories[r.localClassification]??0)+1;
 return{format:'xl-current-bridge-local-deck-source-completion-v1',sourceOnly:true,mayActivate:false,signedMap:false,authorizesWrite:false,priorProofSHA,ledgerSHA,counts:{newCurrentDistricts:22,newCurrentBridgeDeclarations:92,priorCurrentBridgeDeclarations:35,totalCurrentLocalBridgeDeclarations:127,actualReconstructedCandidateBytes:districts.reduce((n,d)=>n+d.actualCurrentRawBytes,0),cornerTracks:sum('cornerTracks'),cornerLocallyClear:sum('cornerLocallyClear'),cornerStrictLocalCrossings:sum('cornerStrictLocalCrossings'),apronLocallyClear:sum('apronLocallyClear'),apronStrictLocalCrossings:sum('apronStrictLocalCrossings'),categories},districts,rows:result,actualCompleteBankPath:null,actualWholeCandidateGroundClearance:null,actualSurfaceAuthority:null,actualOfficialTravel:null,fullSweptClearance:null};
}
