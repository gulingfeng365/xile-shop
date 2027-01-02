// Static public map source contract. No map writer, signer, service credential,
// rights mutation or production route. Returned preview stays in memory.
const ck=(v,m)=>{if(!v)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),
 clone=x=>JSON.parse(JSON.stringify(x)),point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),
 edgeKey=e=>Array.isArray(e)&&e.length===3&&e.slice(0,2).every(Number.isSafeInteger)&&[0,1].includes(e[2]),
 digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),
 cmp=(a,b)=>a<b?-1:a>b?1:0;
function exactKeys(o,keys){return o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys.slice().sort().join(',')}
function intersects(a,b,margin=0){return a[0]-margin<b[0]+b[2]&&a[0]+a[2]+margin>b[0]&&a[1]-margin<b[1]+b[3]&&a[1]+a[3]+margin>b[1]}
function oldScope(s){return s?.district==='YD-XL-XLC-YX'&&s?.revision==='xl-map-02-05f56dbbb7a3b6f9ac5af2f9'&&s?.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'}
export function riverSurveyShape(s,scope){
 // A shape-valid later morphology is not owner-authenticated and cannot
 // authorize a draft. No nominal width or river-axis reserve is a survey.
 if(!s||s.status==='missing-original-owner-survey')return {complete:false,authorityVerified:false,widthM:null,reason:'actual-original-river-owner-survey-required'};
 const exact=exactKeys(s,['status','sourceRevision','sourceArtifactDigest','ownerReceiptDigest','reach','widthM','profile','crossSections','explicitWaterMask','bridgeCrossing']);
 const sourceAxis=[[8016797.592,8384923.08],[8404422.959999999,6746692.296000001]],origin=[8030949.920378376,8325110.740744815],tangent=[0.23025452153099513,-0.9731304410584086],normal=[0.9731304410584086,0.23025452153099513];
 const nearReach=p=>point(p)&&Math.abs((p[0]-origin[0])*tangent[0]+(p[1]-origin[1])*tangent[1])<=12001&&Math.abs((p[0]-origin[0])*normal[0]+(p[1]-origin[1])*normal[1])<=24000;
 const projection=(p,v)=>((p[0]-origin[0])*v[0]+(p[1]-origin[1])*v[1])/24;
 ck(exactKeys(s.reach,['riverId','segmentIndex','sourceAxis','origin','tangent','lengthM'])&&s.reach.riverId==='R1'&&s.reach.segmentIndex===4&&same(s.reach.sourceAxis,sourceAxis)&&same(s.reach.origin,origin)&&same(s.reach.tangent,tangent)&&s.reach.lengthM===1000,'wrong original R1 segment/reach source');
 ck(exact&&s.status==='owner-survey-reference'&&oldScope(scope)&&s.sourceRevision===scope.revision&&digest(s.sourceArtifactDigest)&&digest(s.ownerReceiptDigest),'river survey must bind actual predecessor and external authority receipt');
 ck(Number.isFinite(s.widthM)&&s.widthM>0&&s.profile==='measured-bank-cross-sections','unmeasured river morphology');
 ck(Array.isArray(s.crossSections)&&s.crossSections.length>=2&&s.crossSections.length<=2048,'missing measured cross sections');
 let old=-1;
 for(const r of s.crossSections){
  ck(exactKeys(r,['chainageM','leftBank','rightBank','widthM'])&&Number.isFinite(r.chainageM)&&r.chainageM>old&&r.chainageM>=0&&r.chainageM<=1000&&nearReach(r.leftBank)&&nearReach(r.rightBank)&&Number.isFinite(r.widthM)&&r.widthM>0,'invalid cross section');
  ck(Math.abs(Math.hypot(r.leftBank[0]-r.rightBank[0],r.leftBank[1]-r.rightBank[1])/24-r.widthM)<0.01,'width not derived from bank coordinates');
  ck(Math.abs(projection(r.leftBank,tangent)-(r.chainageM-500))<.02&&Math.abs(projection(r.rightBank,tangent)-(r.chainageM-500))<.02&&projection(r.leftBank,normal)<0&&projection(r.rightBank,normal)>0,'banks do not straddle actual original reach at chainage');
  old=r.chainageM;
 }
 ck(s.crossSections.some(q=>Math.abs(q.widthM-s.widthM)<.01),'declared crossing width not measured');
 ck(exactKeys(s.explicitWaterMask,['coordinateFrame','polygons','sourceDigest'])&&s.explicitWaterMask.coordinateFrame==='XL-KM-SE-1'&&digest(s.explicitWaterMask.sourceDigest)&&Array.isArray(s.explicitWaterMask.polygons)&&s.explicitWaterMask.polygons.length>0,'missing authoritative water morphology source');
 for(const poly of s.explicitWaterMask.polygons)ck(Array.isArray(poly)&&poly.length>=4&&poly.every(nearReach)&&same(poly[0],poly.at(-1)),'water outline not closed');
 ck(exactKeys(s.bridgeCrossing,['edges','roadDeckPolygon','bankCrossSectionIndex','clearanceReceiptDigest'])&&same(s.bridgeCrossing.edges,[[9559,11561,0],[9560,11561,0]])&&Array.isArray(s.bridgeCrossing.roadDeckPolygon)&&s.bridgeCrossing.roadDeckPolygon.length>=4&&s.bridgeCrossing.roadDeckPolygon.every(nearReach)&&same(s.bridgeCrossing.roadDeckPolygon[0],s.bridgeCrossing.roadDeckPolygon.at(-1))&&Number.isSafeInteger(s.bridgeCrossing.bankCrossSectionIndex)&&s.bridgeCrossing.bankCrossSectionIndex>=0&&s.bridgeCrossing.bankCrossSectionIndex<s.crossSections.length&&digest(s.bridgeCrossing.clearanceReceiptDigest),'missing exact reviewed bridge morphology');
 ck(Math.abs(s.crossSections[s.bridgeCrossing.bankCrossSectionIndex].widthM-s.widthM)<.01,'bridge section does not match measured width');
 return {complete:true,authorityVerified:false,widthM:s.widthM,reason:'untrusted-preliminary-shape-only-external-owner-and-native-geometry-unverified'};
}
export function prepareDiagnosticOneEdge(raw,proposal,{streetId,openDistrict,parkingSpaces}){
 const g=proposal?.geometry,s=proposal?.scope;
 ck(proposal?.format==='single-reviewed-road-topology-amendment-draft-v1'&&oldScope(s)&&g.preferredOnly===false&&g.selectionStatus==='superseded-under-30m-water-planning-not-selected'&&proposal.sourceOnly===true&&proposal.authorizesWrite===false&&proposal.mayActivate===false,'not exact read-only proposal');
 ck(raw?.district===s.district&&raw?.format?.unitsPerMetre===24&&same(g.edge,[9559,11562,0]),'wrong original district/edge');
 ck(typeof streetId==='function'&&typeof openDistrict==='function'&&typeof parkingSpaces==='function','original geometry functions required');
 const key=e=>streetId(...e),wanted=key(g.edge),sort=(a,b)=>cmp(key(a),key(b));
 ck(wanted===g.expectedSegment&&edgeKey(g.edge)&&same(g.roadCorridor,[8029800,8324900,1200,360])&&same(g.counts,{beforeRoads:29,afterRoads:30,beforeBridges:16,afterBridges:17,pairs:7,transfers:3}),'wrong street/corridor or exact count identity');
 const old=raw.footways;
 ck(exactKeys(old,['roads','bridges','pairs','transfers'])&&Object.values(old).every(Array.isArray)&&old.roads.length===29&&old.bridges.length===16&&old.pairs.length===7&&old.transfers.length===3,'wrong native footway inventory');
 ck(old.roads.every(edgeKey)&&old.roads.every((e,i)=>!i||sort(old.roads[i-1],e)<0),'noncanonical original streets');
 ck(old.bridges.every((e,i)=>edgeKey(e.edge)&&(!i||sort(old.bridges[i-1].edge,e.edge)<0)),'noncanonical original bridges');
 ck(!old.roads.some(e=>key(e)===wanted)&&!old.bridges.some(e=>key(e.edge)===wanted)&&!raw.metro.links.some(e=>key(e)===wanted),'already present or alias of metro street');
 ck(exactKeys(g.bridge,['edge','water','channel'])&&same(g.bridge.edge,g.edge)&&old.bridges.some(e=>same(e,g.originalBridge))&&g.bridge.water===g.originalBridge.water&&same(g.bridge.channel,g.originalBridge.channel),'wrong original river source record');
 const prior=openDistrict(raw).locate(g.lot.id);
 ck(prior&&same(prior.point,g.lot.point)&&same(prior.approach,g.lot.approach),'original doorway drift');
 const originalBays=parkingSpaces(prior);
 ck(same(originalBays,g.lot.bays)&&originalBays.length===2&&originalBays.every((b,i)=>b.id==='bay/xlb-yd-xl-xlc-main-0001-27e0/'+(i+1)&&b.occupied===null&&b.assignedTo===null),'wrong public parking geometry; no occupancy may be inferred');
 ck(originalBays.every(b=>intersects(g.roadCorridor,b.rect))&&!intersects(g.roadCorridor,prior.approach)&&intersects(g.roadCorridor,prior.approach,8),'actual prior parking/approach conflict not retained');
 const next=clone(raw);next.footways.roads.push(clone(g.edge));next.footways.bridges.push({edge:clone(g.bridge.edge),water:g.bridge.water,channel:clone(g.bridge.channel)});
 next.footways.roads.sort(sort);next.footways.bridges.sort((a,b)=>sort(a.edge,b.edge));
 ck(next.footways.roads.length===30&&next.footways.bridges.length===17&&same(next.footways.pairs,old.pairs)&&same(next.footways.transfers,old.transfers),'unexpected topology mutation');
 for(const k of Object.keys(raw))if(k!=='footways')ck(same(raw[k],next[k]),'unrelated original bytes changed: '+k);
 const lot=openDistrict(next).locate(g.lot.id);
 ck(lot&&same(lot.point,prior.point)&&same(parkingSpaces(lot),originalBays),'physical parking records/door moved in diagnostic');
 const back=clone(next);back.footways.roads=back.footways.roads.filter(e=>key(e)!==wanted);back.footways.bridges=back.footways.bridges.filter(e=>key(e.edge)!==wanted);
 ck(same(back,raw),'non-exact diagnostic inverse');
 return {candidate:next,publicEvidence:{district:s.district,edge:g.edge,segment:wanted,counts:g.counts,lot:g.lot.id,bays:originalBays.map(b=>({id:b.id,rect:b.rect,occupied:null,assignedTo:null})),doorPoint:lot.point,strictBayContacts:2,approachMarginContact:8,oldMapNegativeComparatorOnly:true,selectedUnder30mPolicy:false,parkingRightsVerified:false,riverSurvey:riverSurveyShape(proposal.riverSurvey,s),nativeFullConstraintsVerified:false,actualOwnerVerified:false,releaseGateReady:false,mayActivate:false,authorizesWrite:false,sourceOnly:true,inverse:true}};
}
