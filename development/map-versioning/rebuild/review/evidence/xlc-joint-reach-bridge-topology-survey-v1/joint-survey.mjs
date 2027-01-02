// Static joint reach/bridge/topology survey proposal. The 30m width is a
// project design alternative, not a measured river or permission. No map
// object is created or changed by this function.
const ck=(ok,m)=>{if(!ok)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),
 point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),sum=(a,b)=>a.reduce((n,v,k)=>n+v*b[k],0),plus=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]),close=(a,b)=>Math.abs(a-b)<1e-7;
const METRE=24;
function polygon(o,t,n,normalWidthM,lengthM=1000){
 const d=normalWidthM*METRE/2,l=lengthM*METRE/2;
 const p=[plus(plus(o,t,-l),n,-d),plus(plus(o,t,l),n,-d),plus(plus(o,t,l),n,d),plus(plus(o,t,-l),n,d)];
 return [...p,[...p[0]]];
}
export function inspectJointReach(raw,river,native){
 const {ground,bridgeDeckRect,bridgeRails,hydrology}=native??{},p=river?.parent,l=river?.evaluation?.local,h=river?.designHierarchy?.xlcPreferred;
 ck(p?.revision==='xl-map-02-05f56dbbb7a3b6f9ac5af2f9'&&p.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&p.districtGitBlob==='cbc9c02ff8d2277e121fac2c047f41e82fa23de3'&&raw?.district===p.district&&raw.format?.unitsPerMetre===METRE,'wrong actual old source scope');
 ck(h?.waterM===30&&h.bankPerSideM===5&&h.totalCorridorM===40&&h.axisOffsetM===0&&h.fullWaterOwner===null&&river.designHierarchy.explicitlyNotAuthority===true&&river.evaluation.actualOperationalWater===null,'not exact unsigned planning alternative');
 const riverSource=river.evaluation.national.rivers.find(q=>q.name==='银杏江');
 ck(riverSource?.id==='R1'&&riverSource.sourceWidthM===null&&l.normalWetM===4,'nominal old geometry is not measured width');
 const wet=l.results.find(q=>q.widthM===30&&q.offsetM===0),corr=l.results.find(q=>q.widthM===40&&q.offsetM===0);
 ck(wet?.lengthM===1000&&corr?.lengthM===1000&&same(wet.counts,{})&&same(corr.counts,{roads:2,crossings:1,aprons:1})&&same(wet.roadEdges,corr.roadEdges),'original reach survey result drift');
 ck(l.blocks===174&&l.features===11836&&corr.regionalRouteAxes.length===1&&corr.regionalRouteAxes[0].id==='T0287'&&!corr.railTracks.length,'wrong reviewed original local coverage');
 const axis=l.bridge.channel,origin=l.origin,t=l.tangent,n=l.normal;
 const originalSource=hydrology?.rivers?.find(q=>q.id==='R1');
 ck(originalSource?.name==='银杏江'&&same(originalSource.path.slice(4,6).map(p=>p.slice(0,2).map(v=>v*24000)),axis),'wrong actual original hydrology segment index4');
 ck(axis.every(point)&&point(origin)&&point(t)&&point(n)&&close(sum(t,t),1)&&close(sum(n,n),1)&&close(sum(t,n),0),'invalid original reach frame');
 const d=axis[1].map((v,i)=>v-axis[0][i]),off=origin.map((v,i)=>v-axis[0][i]);
 ck(close(sum(d,n),0)&&Math.abs(sum(off,n))<1e-5&&sum(off,t)>=0&&sum(off,t)<=Math.hypot(...d),'widening must preserve exact original axis');
 ck(typeof ground?.segment==='function'&&typeof ground.clear==='function'&&typeof bridgeDeckRect==='function'&&typeof bridgeRails==='function','actual old native geometry required');
 const edges=[[9558,11561,0],[9559,11561,0],[9560,11561,0],[9561,11561,0],[9560,11561,1]],ids=['street/junction-240823627/junction-240823628','street/junction-240823628/junction-240823629','street/junction-240823629/junction-240823630','street/junction-240823630/junction-240823631','street/junction-240823629/junction-240844458'];
 const normalM=p=>sum(p.map((v,i)=>v-origin[i]),n)/METRE;
 const old=edges.map((edge,i)=>{
  const s=ground.segment(...edge),bridge=[1,2,4].includes(i);
  ck(s?.id===ids[i]&&!!s.bridge===bridge&&s.lanes.length===2&&s.points.every(point),'old graph identity drift');
  if(bridge)ck(raw.footways.bridges.some(b=>same(b.edge,edge)&&b.water===l.bridge.water&&same(b.channel,axis)),'old bridge source drift');
  const currentLaneClear=s.lanes.map(q=>ground.clear(...q.points,METRE));
  ck(currentLaneClear.every(Boolean),'existing old-mode lane sweep failed');
  return {edge,id:s.id,points:s.points.map(q=>[...q]),normalsM:s.points.map(normalM),currentLaneClear,oldDeck:bridge?bridgeDeckRect(edge):null,oldRails:bridge?bridgeRails(edge):null};
 });
 for(let i=1;i<4;i++)ck(same(old[i-1].points.at(-1),old[i].points[0]),'upper old route has discontinuity');
 ck(same(old[1].points.at(-1),old[4].points[0])&&old[4].normalsM.every(v=>Math.abs(v)<15),'submerged stub classification changed');
 for(const edge of [[9559,11562,0],[9560,11562,0],[9560,11562,1],[9560,11560,1]])ck(ground.segment(...edge)===null,'unexpected old missing arm; resurvey required');
 ck(old[0].normalsM.every(v=>v<-20)&&old[3].normalsM.every(v=>v>20),'existing dry approach centers not outside proposed corridor');
 const [a,b]=[old[1].oldDeck,old[2].oldDeck];
 ck(a[1]===b[1]&&a[3]===b[3]&&a[3]===360&&a[0]+a[2]>b[0],'old deck rectangle overlap drift');
 const union=[a[0],a[1],b[0]+b[2]-a[0],a[3]],xAt=(depth,y)=>origin[0]+(depth*METRE-n[1]*(y-origin[1]))/n[0];
 const y=[union[1],union[1]+union[3]],range=d=>{const q=y.flatMap(yy=>[-d,d].map(v=>xAt(v,yy)));return[Math.min(...q),Math.max(...q)]};
 const wetAlong=range(15),corridorAlong=range(20),oldEast=old[2].points.at(-1)[0],oldWest=old[1].points[0][0];
 ck(union[0]<=corridorAlong[0]&&union[0]+union[2]>=corridorAlong[1]&&oldWest<corridorAlong[0]&&oldEast<corridorAlong[1],'old envelope/approach projection drift');
 const rails=old[1].oldRails,rails2=old[2].oldRails;
 const gap=[rails[0][0]+rails[0][2],rails2[0][0]];
 ck(same(gap,[8030640,8031000]),'old central rail boundary drift');
 const edgeGaps=y.map((yy,k)=>{const a=xAt(-15,yy),b=xAt(15,yy);return {side:k?'south':'north',y:yy,oldGap:gap,plannedWetIntervalX:[a,b],
  overlapWithWetM:Math.max(0,Math.min(b,gap[1])-Math.max(a,gap[0]))/METRE,neighborDeck:k?'existing submerged old stub deck remains unresolved':'no original north segment/deck'}});
 ck(edgeGaps.every(q=>q.overlapWithWetM>0),'future rail-gap contact changed');
 return {format:'joint-xlc-reach-bridge-road-topology-survey-draft-v1',
  parent:p,reach:{sourceRiverId:riverSource.id,sourceRiverName:riverSource.name,sourceSegmentIndex:4,sourceAxis:axis,origin,tangent:t,normal:n,lengthM:1000,plannedWaterM:30,plannedBankEachM:5,plannedTotalM:40,measuredWidthM:null,authorityVerified:false,plannedWetPolygon:polygon(origin,t,n,30),plannedCorridorPolygon:polygon(origin,t,n,40),morphologyStillMissing:true},
  existingGraph:{old,existingCurrentLaneSweeps:10,theseAreOldFourMetreNativeGeometryOnly:true,oldDryApproachCenters:true,oldStubCentralAndEndInsidePlannedWater:true,absentLowerAndNorth:[[9559,11562,0],[9560,11562,0],[9560,11562,1],[9560,11560,1]],selectedNewRoad:null,retiredRoads:null},
  crossBankSurvey:{originalUpperBridgeIds:ids.slice(1,3),oldDeckUnion:union,oldDeckSizeM:[union[2]/METRE,union[3]/METRE],oldDeckOverlapU:a[0]+a[2]-b[0],
   plannedWetAlongX:wetAlong,plannedCorridorAlongX:corridorAlong,oldEnvelopeContainsProjectedCorridor:true,
   oldEastCenterEndpointX:oldEast,plannedCorridorExtendsPastOldEastCenterM:(corridorAlong[1]-oldEast)/METRE,
   otherActualEastApproachId:ids[3],centralOldRailingGaps:edgeGaps,newStructuralDeck:null,newRailContinuity:null,newLandAccess:null,structuralApproval:null},
  retainedContacts:{sampledBlocks:l.blocks,publicDesignFeatures:l.features,wet:wet.counts,fortyMetreCorridor:corr.examples,regionalRouteAxes:corr.regionalRouteAxes,regionalClearance:null,railYardFullClearance:null,oldLowerComparatorParkingRightUnknown:true},
  requirements:['original signed reach geometry/morphology and water mask owner','new continuous structural bridge and road/rail/crossing/footway survey','old stub retention/retirement decision only under exact original rights + position continuity','old land/parking/approach rights and adjacent corridor/rail/yard/native fixed constraints','new typed map compiler replay and original authenticated publisher with #32 actual owner scope'],
  nativeFullNewWidthCertification:false,actualOwnerVerified:false,selectedConstruction:null,mayActivate:false,formalWriteAuthorized:false,sourceOnly:true};
}
