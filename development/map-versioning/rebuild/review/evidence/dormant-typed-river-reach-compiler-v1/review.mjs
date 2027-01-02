// Actual source-only replay and adversarial shape/geometry checks.
import assert from 'node:assert/strict';
import {compileRiverReachPreview,resolveRiverReachNative,surveyBridgeAlignment} from '../../../river-reach-compiler.mjs';
export function reviewReach({raw,grid,block,legacy,hydrology,profile}){
 const source={scope:profile.scope,hydrologyGitBlob:profile.source.hydrologyGitBlob,hydrology};
 const c=compileRiverReachPreview(profile,source),before=structuredClone(legacy.surface(9560,11562));
 assert.equal(before.wet.length,48);assert.equal(legacy.roads.size,29);assert.equal(legacy.water.size,22);
 assert.equal(legacy.surface(9558,11572),null);
 for(const unverified of [null,profile,{verified:true,ownerReceiptDigest:'a'.repeat(64)}]){
  const g=resolveRiverReachNative(legacy,unverified);assert.equal(g.surfaceOwner,legacy);assert.equal(g.reachActive,false);
  assert.deepEqual(g.surfaceOwner.surface(9560,11562),before);assert.equal(g.surfaceOwner.surface(9558,11572),null);
 }
 const center=profile.sections[1].leftBank.map((v,i)=>(v+profile.sections[1].rightBank[i])/2),normal=profile.sections[1].leftBank.map((v,i)=>(v-center[i])/(30*12));
 const at=m=>center.map((v,i)=>v+normal[i]*m*24),near=(a,b)=>Math.abs(a-b)<1e-8;
 assert.equal(c.widthAt(profile.sections[1].chainageM),30);assert.equal(c.widthAt(profile.sections[0].chainageM-1),null);
 assert.equal(c.measure(at(0)).wet,true);assert.equal(c.measure(at(14)).wet,true);assert.equal(c.measure(at(16)).wet,false);assert.equal(c.measure(at(19)).withinBankMargin,true);assert.equal(c.measure(at(21)).withinBankMargin,false);
 assert.equal(c.waterHits(at(-25),at(25),8),true);assert.equal(c.waterHits(at(25),at(-25),24),true);
 assert.equal(c.waterHits(at(0),at(0),8),true);assert.equal(c.waterHits(at(30),at(31),8),false);
 assert.equal(c.screenAdditionalWater(at(30),at(31),8,false),false);assert.equal(c.screenAdditionalWater(at(30),at(31),8,true),true);assert.equal(c.screenAdditionalWater(at(-25),at(25),8,true),false);
 const surface=c.previewSurface([9558*840,grid.streetTop(11572),840,560+grid.streetInset(11572)],null);
 assert(surface.proposedWet.length>0);assert.deepEqual(surface.proposedDecks,[]);assert.equal(surface.mayActivate,false);
 const bridgeSurface=c.previewSurface([9560*840,grid.streetTop(11562),840,560+grid.streetInset(11562)],before);
 assert.deepEqual(bridgeSurface.oldSurface,before);assert.deepEqual(bridgeSurface.proposedDecks,[]);assert(bridgeSurface.proposedWet.length>0);
 // Width may be explicitly variable, never inferred from category.
 const varying=structuredClone(profile),widths=[12,30,40];
 for(let i=0;i<3;i++){const q=varying.sections[i],mid=q.leftBank.map((v,k)=>(v+q.rightBank[k])/2);
  q.widthM=widths[i];q.leftBank=mid.map((v,k)=>v+normal[k]*q.widthM*12);q.rightBank=mid.map((v,k)=>v-normal[k]*q.widthM*12)}
 const v=compileRiverReachPreview(varying,source);
 assert(near(v.widthAt((profile.sections[0].chainageM+profile.sections[1].chainageM)/2),21));assert(near(v.widthAt((profile.sections[1].chainageM+profile.sections[2].chainageM)/2),35));
 const reference=structuredClone(profile);reference.status='owner-survey-reference';reference.ownerReceiptDigest='b'.repeat(64);
 assert.equal(compileRiverReachPreview(reference,source).actualOwnerVerified,false);assert.equal(resolveRiverReachNative(legacy,reference).surfaceOwner,legacy);
 const invalid=[
  p=>p.sections[0].widthM=31,
  p=>p.sections[0].leftBank[0]+=1,
  p=>p.sections[0].leftBank=p.sections[0].rightBank,
  p=>p.sections[0].chainageM=p.sections[1].chainageM,
  p=>p.sections[0].chainageM=-1,
  p=>p.source.segmentIndex++,
  p=>p.source.channel[0][0]+=1,
  p=>p.scope.revision='other',
  p=>p.category='guess-width',
  p=>delete p.sections[0].widthM,
  p=>p.ownerReceiptDigest='1'.repeat(64),
  p=>p.status='owner-survey-reference',
  p=>p.mayActivate=true,
  p=>p.formalWriteAuthorized=true,
  p=>p.bridgeSurvey.authorityVerified=true,
  p=>p.bridgeSurvey.constructionReceipt='a'.repeat(64),
  p=>p.boundary.start='trusted'
 ];
 for(const mutate of invalid){const r=structuredClone(profile);mutate(r);assert.throws(()=>compileRiverReachPreview(r,source))}
 const wrongEdges=structuredClone(profile);wrongEdges.bridgeSurvey.roadEdges.reverse();assert.throws(()=>surveyBridgeAlignment(compileRiverReachPreview(wrongEdges,source),raw,block.streetX,block.streetY));
 const wrongBridge=structuredClone(profile);wrongBridge.bridgeSurvey.roadEdges[0]=[9559,11562,0];assert.throws(()=>surveyBridgeAlignment(compileRiverReachPreview(wrongBridge,source),raw,block.streetX,block.streetY));
 const bridgeAlignment=surveyBridgeAlignment(c,raw,block.streetX,block.streetY);
 assert.equal(bridgeAlignment.oppositeDryBanks,true);assert.equal(bridgeAlignment.measures[1].wet,true);assert.equal(bridgeAlignment.parallel.from.wet,true);assert.equal(bridgeAlignment.parallel.to.wet,true);assert.equal(bridgeAlignment.wetSubtractionAuthorized,false);
 const ps=c.wetPolygons.flat(),min=[0,1].map(i=>Math.min(...ps.map(q=>q[i]))),max=[0,1].map(i=>Math.max(...ps.map(q=>q[i]))),rows=[],old=new Set(raw.footways.bridges.flatMap(e=>[e.edge.slice(0,2).join(','),[e.edge[0]+1-e.edge[2],e.edge[1]+e.edge[2]].join(',')]));
 for(let j=grid.streetRow(min[1]);j<=grid.streetRow(max[1]);j++)for(let i=Math.floor(min[0]/840);i<=Math.floor(max[0]/840);i++){const bounds=[i*840,grid.streetTop(j),840,560+grid.streetInset(j)],wet=c.bands(bounds);if(wet.length)rows.push({i,j,bounds,wetCount:wet.length,bridgeEndpoint:old.has([i,j].join(','))})}
 const area=p=>{let a=0,o=p[0];for(let i=0;i<p.length;i++){let x=p[i],y=p[(i+1)%p.length];a+=(x[0]-o[0])*(y[1]-o[1])-(x[1]-o[1])*(y[0]-o[0])}return Math.abs(a)/2/576};
 const unionArea=rs=>{let xs=[...new Set(rs.flatMap(r=>[r[0],r[0]+r[2]]))].sort((a,b)=>a-b),area=0;for(let i=1;i<xs.length;i++){let a=xs[i-1],b=xs[i],spans=rs.filter(r=>r[0]<b&&r[0]+r[2]>a).map(r=>[r[1],r[1]+r[3]]).sort((x,y)=>x[0]-y[0]);let t=0,last=-Infinity;for(let [l,u]of spans){if(l>=last)t+=u-l;else if(u>last)t+=u-last;last=Math.max(last,u)}area+=(b-a)*t}return area};
 let by=new Map(rows.map(r=>[[r.i,r.j].join(','),r])),checks=0,maxDelta=0;
 for(const a of rows)for(const [dx,dy]of [[1,0],[0,1]]){
  const b=by.get([a.i+dx,a.j+dy].join(','));if(!b)continue;
  const bb=[Math.min(a.bounds[0],b.bounds[0]),Math.min(a.bounds[1],b.bounds[1]),Math.max(a.bounds[0]+a.bounds[2],b.bounds[0]+b.bounds[2])-Math.min(a.bounds[0],b.bounds[0]),Math.max(a.bounds[1]+a.bounds[3],b.bounds[1]+b.bounds[3])-Math.min(a.bounds[1],b.bounds[1])];
  const whole=c.bands(bb),parts=[...c.bands(a.bounds),...c.bands(b.bounds)],A=unionArea(whole),B=unionArea(parts),U=unionArea([...whole,...parts]);const delta=U-Math.min(A,B);maxDelta=Math.max(maxDelta,delta);assert(delta<1e-3,'wet seam differs');checks++;
 }
 const result={tileCount:rows.length,nonBridgeTiles:rows.filter(r=>!r.bridgeEndpoint).length,bridgeEndpointTiles:rows.filter(r=>r.bridgeEndpoint).length,seamPairs:checks,maxSeamSymmetricDifferenceU2:maxDelta,wetPolygonAreaM2:c.wetPolygons.reduce((s,q)=>s+area(q),0),planningCorridorPolygonAreaM2:c.reservePolygons.reduce((s,q)=>s+area(q),0),tiles:rows,bridgeAlignment,shapeDenials:invalid.length+2,legacyWetCount:before.wet.length,legacyRoads:legacy.roads.size,legacyWaterTiles:legacy.water.size,originalNativeMode:resolveRiverReachNative(legacy,profile).reason,actualOwnerVerified:false,mayActivate:false};
 assert.equal(result.tileCount,71);assert.equal(result.nonBridgeTiles,68);assert.equal(result.seamPairs,100);assert(Math.abs(result.wetPolygonAreaM2-30000)<1e-5);assert(Math.abs(result.planningCorridorPolygonAreaM2-40000)<1e-5);assert.equal(result.maxSeamSymmetricDifferenceU2,0);
 return result;
}
