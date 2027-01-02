// Source-only bridge deck/sidewalk geometry, not route clearance or game acceptance.
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex'),hash=x=>sha(JSON.stringify(x)+'\n'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(v,m)=>{if(!v)throw Error(m)};
export const sourceRef='0aa2aa5ea4ee1c5f0192d77ca75ccc0f35b245c4',originalRef='3f8337f05e92cbd448813c92dc3ef54f8463a970',priorManifestSHA='ba808f67c5fa036f08fa1ce18fddf0f6d4fb1bc8979326b982d6f2983910305f';
export const sourcePins=Object.freeze({'site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb','site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98','site/city2d-rebuild-links.js':'42955b9f0835a6cf73ce3f1c5c5d60eac9a320ee21e01ca8487234f5dee7055f','site/city2d-rebuild-physics.js':'da549375f6f5f247389088101fd3bd26faebe20db6011f3e09f197b320482744','site/city2d-map-contract.js':'b5fb659b3b19babed9d2c2d8f9157244ae706a1ff4eb75c83070b2645509bebe','site/city2d-rebuild-streets.js':'85e605b4db9e42de889d9ac5dd722231c8597fd95bfc37d60c0bf06951c40e02'});
// Evaluate only immutable original static geometry modules. No renderer, actor, event loop, game runtime, fixtures, or network is started.
function unpack(s,imports,exports){return new Function(...Object.keys(imports),s.replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'')+'\nreturn {'+exports.join(',')+'}')( ...Object.values(imports));}
export function nativeGeometry(sources,seats){
  for(const [p,h] of Object.entries(sourcePins))ck(sha(sources[p])===h,'native source changed '+p);
  ck(process.env.CITY_NATIONAL==='1','static coordinate frame');
  ck(seats.length===63&&seats[0].center[0]===328.89426&&seats[0].center[1]===347.903846,'exact geographic origin');
  const g=unpack(sources['site/city2d-grid.js'],{seats},['metre','pixelsPerKm','blockKey','streetTop','streetInset','streetRow','across','deep','localLane','coreJ']);
  const b=unpack(sources['site/city2d-rebuild-block.js'],g,['streetX','streetY','streetRect','verge','contains','walkLine','pavement','parkingLength','parkingDepth','frontSetback','directions','fromFloor','overlaps','lane','crossingWidth']);
  const c=unpack(sources['site/city2d-map-contract.js'],{...g,...b},['rectangle','segmentId','streetSegment','routeMetres']);
  const phys=unpack(sources['site/city2d-rebuild-physics.js'],{contains:b.contains,rectangle:c.rectangle},['clip','terrainClear']);
  const st=unpack(sources['site/city2d-rebuild-streets.js'],{blockKey:g.blockKey,streetRow:g.streetRow,metre:g.metre,across:g.across,deep:g.deep,streetX:b.streetX,streetY:b.streetY,lane:b.lane,walkLine:b.walkLine,pavement:b.pavement,crossingWidth:b.crossingWidth,contains:b.contains,clip:phys.clip,segmentId:c.segmentId,streetSegment:c.streetSegment,routeMetres:c.routeMetres},['streetId']);
  const l=unpack(sources['site/city2d-rebuild-links.js'],{...g,...b,...phys,...st},['bridgeDeckRect','bridgeRails','settlementStreets','crossesWater','channelHalf']);
  ck(g.metre===24&&g.pixelsPerKm===24000&&g.coreJ===11593&&b.verge===180&&b.walkLine===156&&l.channelHalf===48,'native unit/geometry mismatch');
  return{...g,...b,...phys,...st,...l};
}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const side=(a,b,p)=>((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/dist(a,b);
const intersects=(a,b,c,d)=>{
 const u=side(a,b,c),v=side(a,b,d),x=side(c,d,a),y=side(c,d,b);
 return u*v<0&&x*y<0; // strict finite segment crossing, not infinite-line proximity
};
const containsTile=(g,i,j)=>Number.isInteger(i)&&Number.isInteger(j)&&i>=0&&j>=0&&i<g.across&&j<g.deep;
export function sweep(g,local,bridge,a,b,radius){
  const i0=Math.floor(Math.min(a[0],b[0])/840),i1=Math.floor(Math.max(a[0],b[0])/840);
  const j0=g.streetRow(Math.min(a[1],b[1])),j1=g.streetRow(Math.max(a[1],b[1]));
  const cells=[];let terrainClear=true;
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
    ck(containsTile(g,i,j),'outside native grid');const s=local.surface(i,j);
    if(!s){cells.push({i,j,present:false});terrainClear=false;continue;}
    const terrain={solids:s.solids.map(rect=>({rect}))};
    const clearForward=g.terrainClear(terrain,a,b,{radius}),clearReverse=g.terrainClear(terrain,b,a,{radius});
    terrainClear&&=clearForward&&clearReverse;
    cells.push({i,j,present:true,wet:s.wet.length,rails:s.rails.length,clearForward,clearReverse,hitWet:s.wet.filter(r=>g.clip(r,a,b,radius)).length,hitRail:s.rails.filter(r=>g.clip(r,a,b,radius)).length});
  }
  const nativeWater=g.crossesWater(a,b),midI=Math.floor((a[0]+b[0])/1680),midJ=g.streetRow((a[1]+b[1])/2),
        nativeDeckForward=local.over(midI,midJ,a,b),nativeDeckReverse=local.over(midI,midJ,b,a);
  const deckRect=g.bridgeDeckRect(bridge.edge),deckRadiusContained=g.contains(deckRect,...a,radius)&&g.contains(deckRect,...b,radius);
  const [u,v]=bridge.channel,bankDistances=[side(u,v,a),side(u,v,b)];
  const bankMinimumDryDistance=g.channelHalf+radius*(Math.abs(v[0]-u[0])+Math.abs(v[1]-u[1]))/dist(u,v);
  const selectedFiniteChannelCrossed=intersects(u,v,a,b),strictDryOpposite=selectedFiniteChannelCrossed&&bankDistances[0]*bankDistances[1]<0&&bankDistances.every(x=>Math.abs(x)>bankMinimumDryDistance);
  const physicalLocalDeckSweep=terrainClear&&deckRadiusContained&&(!nativeWater||nativeDeckForward&&nativeDeckReverse);
  return {points:[a,b],distanceM:dist(a,b)/g.metre,cells,deckRadiusContained,nativeWater,nativeDeckForward,nativeDeckReverse,selectedFiniteChannelCrossed,bankDistances,bankMinimumDryDistance,strictDryOpposite,physicalLocalDeckSweep,localCrossingEvidence:physicalLocalDeckSweep&&nativeWater&&strictDryOpposite};
}
export const candidateSourceRef='4edac48e0d0d1311de7b216c5265403af9c051a1';
export const candidateDistrictIDs=Object.freeze(['YD-CG-01-D01','YD-QL-01-D05','YD-SY-01-D05','YD-XL-02-D04','YD-XL-XLC-YX']);
export function inspectBridgeScope(g,priorRows,originalDistricts,candidateDistricts=new Map()){
  const out=[],districts=[],seen=new Set();
  for(const q of priorRows){
    const rows=q.rows.filter(x=>x.kind==='bridges');if(!rows.length)continue;
    const doc=originalDistricts.get(q.district);ck(doc&&doc.sha===q.originalGitBlob&&doc.district===q.district,'original district source/identity '+q.district);
    const {roads,bridges}=doc;const local=g.settlementStreets({roads,bridges}),candidate=candidateDistricts.get(q.district);let localCurrent=null;if(candidate){ck(candidateDistrictIDs.includes(q.district)&&candidate.compactSHA===q.compactSHA&&candidate.baseSHA===q.baseSHA&&candidate.maskSHA===q.draftMaskSHA&&same(candidate.roads,roads)&&same(candidate.bridges,bridges),'actual unchanged candidate bridge layer '+q.district);localCurrent=g.settlementStreets({roads:candidate.roads,bridges:candidate.bridges});}districts.push({district:q.district,originalSHA:q.originalSHA,originalGitBlob:q.originalGitBlob,baseSHA:q.baseSHA,compactSHA:q.compactSHA,draftMaskSHA:q.draftMaskSHA,footwayGeometrySHA:hash({roads,bridges}),originalDeclaredRoads:roads.length,originalDeclaredBridges:bridges.length,reviewedBridges:rows.length,actualCurrentCandidateLayer:localCurrent?{compactSHA:candidate.compactSHA,baseSHA:candidate.baseSHA,maskSHA:candidate.maskSHA,originalFootwayGeometryEqual:true,actualBuildingAndStationClearance:null,actualCompleteBankPath:null}:null});
    for(const row of rows){
      const bridge=bridges[row.ordinal],id=q.district+'/'+row.ordinal;ck(!seen.has(id)&&bridge&&hash(bridge)===row.originalRecordSHA&&same(bridge,row.originalRecord)&&roads.filter(e=>same(e,bridge.edge)).length===1,'exact original bridge locator '+id);seen.add(id);
      ck(same(g.bridgeDeckRect(bridge.edge),row.details.worldDeckRect),'native deck extent '+id);
      const [i,j,axis]=bridge.edge,begin=[g.streetX(i),g.streetY(j)],end=[g.streetX(i+1-axis),g.streetY(j+axis)],length=dist(begin,end);
      ck(length>2*g.walkLine,'bridge sidewalk length '+id);
      const p=(offset,t)=>[begin[0]+axis*offset+(1-axis)*t,begin[1]+(1-axis)*offset+axis*t];
      const evaluate=(layer,record)=>[-1,1].map(sign=>({side:sign,cornerToCorner:sweep(g,layer,record,p(sign*g.walkLine,g.walkLine),p(sign*g.walkLine,length-g.walkLine),8),wholeApron:sweep(g,layer,record,p(sign*g.walkLine,0),p(sign*g.walkLine,length),8)})),tracks=evaluate(local,bridge);let actualCurrentCandidateDeckSweep=null;if(localCurrent){const checked=evaluate(localCurrent,candidate.bridges[row.ordinal]);ck(same(checked,tracks),'actual unchanged candidate local deck sweep '+id);actualCurrentCandidateDeckSweep={exactLocalGeometryEqual:true,trackedSides:checked.length,summary:{cornerCrossings:checked.filter(t=>t.cornerToCorner.localCrossingEvidence).length,apronCrossings:checked.filter(t=>t.wholeApron.localCrossingEvidence).length},fullCandidateGroundClearance:null};}
      out.push({district:q.district,ordinal:row.ordinal,originalRecordSHA:row.originalRecordSHA,originalRoadOrdinal:row.details.originalRoadOrdinal,edge:bridge.edge,water:bridge.water,originalChannelIntersectsDeck:row.details.channelIntersectsDeck,deckRect:g.bridgeDeckRect(bridge.edge),originalRoadLengthM:length/g.metre,tracks,actualCurrentCandidateDeckSweep,actualBuildingAndStationClearance:null,actualCompleteBankPath:null,actualSurfaceAuthority:null,actualOfficialTravel:null});
    }
  }
  ck(seen.size===127&&districts.length===27&&out.filter(q=>q.originalChannelIntersectsDeck).length===103&&candidateDistricts.size===5&&districts.filter(q=>q.actualCurrentCandidateLayer!==null).length===5&&out.filter(q=>q.actualCurrentCandidateDeckSweep!==null).length===35,'exact #2797 bridge scope');
  const categories={};
  for(const r of out){
    const c=r.tracks.filter(t=>t.cornerToCorner.localCrossingEvidence).length,w=r.tracks.filter(t=>t.wholeApron.localCrossingEvidence).length;
    r.localClassification=c?'native-corner-local-crossing-evidence':w?'apron-local-crossing-only-not-corner-route':r.originalChannelIntersectsDeck?'deck-overlap-only-not-proven-crossing':'near-water-declaration-only-not-proven-crossing';
    categories[r.localClassification]=(categories[r.localClassification]??0)+1;
  }
  return{format:'xl-original-bridge-local-deck-static-proof-v1',sourceOnly:true,mayActivate:false,signedMap:false,actualCurrentCandidateDeckSweep:{localLayerOnly:true,districts:5,bridgeDeclarations:35,fullGroundClearance:null},actualCompleteBankPath:null,actualFormalAuthority:null,actualOfficialTravel:null,fullSweptClearance:null,counts:{districts:districts.length,bridgeDeclarations:out.length,actualCurrentCandidateLocalLayer:35,channelIntersectsDeck:103,nearOnly:24,cornerTracks:254,cornerTracksLocallyClear:out.flatMap(r=>r.tracks).filter(t=>t.cornerToCorner.physicalLocalDeckSweep).length,cornerTracksActualLocalCrossing:out.flatMap(r=>r.tracks).filter(t=>t.cornerToCorner.localCrossingEvidence).length,apronTracksLocallyClear:out.flatMap(r=>r.tracks).filter(t=>t.wholeApron.physicalLocalDeckSweep).length,apronTracksActualLocalCrossing:out.flatMap(r=>r.tracks).filter(t=>t.wholeApron.localCrossingEvidence).length,categories},districts,rows:out};
}
