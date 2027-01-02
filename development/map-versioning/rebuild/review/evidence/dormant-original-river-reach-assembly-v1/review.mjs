// Pure original source replay of explicit contiguous join and typed gaps.
import assert from 'node:assert/strict';
import {compileRiverReachPreview} from '../../../river-reach-compiler.mjs';
import {assembleRiverReachPreviews,describeSourceWaterJoins} from '../../../river-reach-assembly.mjs';
export function reviewAssembly({hydrology,profile,priorProof}){
 const source={scope:profile.scope,hydrologyGitBlob:profile.source.hydrologyGitBlob,hydrology};
 const original=compileRiverReachPreview(profile,source);
 // Split on exact existing shared section; source record order is not authority.
 const left={...structuredClone(profile),profileId:'R1/4/xlc-left-preview',sections:structuredClone(profile.sections.slice(0,2))};
 const right={...structuredClone(profile),profileId:'R1/4/xlc-right-preview',sections:structuredClone(profile.sections.slice(1))};
 const a=assembleRiverReachPreviews([right,left],source),b=assembleRiverReachPreviews([left,right],source);
 assert.deepEqual(a.groups,b.groups);assert.deepEqual(a.acceptedPreviewJoins,b.acceptedPreviewJoins);
 assert.equal(a.acceptedPreviewJoins.length,1);assert.equal(a.groups.length,1);assert.equal(a.groups[0].runs.length,1);
 assert.equal(a.acceptedPreviewJoins[0].chainageM,profile.sections[1].chainageM);
 assert.deepEqual(a.acceptedPreviewJoins[0].section,profile.sections[1]);assert.equal(a.groups[0].runs[0].sectionCount,3);
 assert.equal(a.noProfileSegments.length,81);assert.equal(a.unknownIntervals.length,2);
 assert.equal(a.widthAt('R1/4',profile.sections[1].chainageM),30);
 assert.equal(a.widthAt('R1/4',profile.sections[0].chainageM-1),null);assert.equal(a.widthAt('R1/5',0),null);
 let equalTiles=0,equalSeamPairs=0;const by=new Map(priorProof.tiles.map(r=>[[r.i,r.j].join(','),r]));
 for(const t of priorProof.tiles){
  assert.deepEqual(a.bandsForSegment('R1/4',t.bounds),original.bands(t.bounds));
  assert.deepEqual(a.previewSurface(t.bounds).groups,[{segment:'R1/4',wet:original.bands(t.bounds)}]);
  equalTiles++;
  for(const [dx,dy]of [[1,0],[0,1]]){const q=by.get([t.i+dx,t.j+dy].join(','));if(!q)continue;
   const A=t.bounds,B=q.bounds,C=[Math.min(A[0],B[0]),Math.min(A[1],B[1]),Math.max(A[0]+A[2],B[0]+B[2])-Math.min(A[0],B[0]),Math.max(A[1]+A[3],B[1]+B[3])-Math.min(A[1],B[1])];
   assert.deepEqual(a.bandsForSegment('R1/4',C),original.bands(C));equalSeamPairs++;
  }
 }
 assert.equal(equalTiles,71);assert.equal(equalSeamPairs,100);
 const [p,q]=profile.source.channel,L=Math.hypot(q[0]-p[0],q[1]-p[1]),t=[(q[0]-p[0])/L,(q[1]-p[1])/L],n=[-t[1],t[0]],at=(s,w=30)=>{const m=p.map((x,i)=>x+s*24*t[i]);return {chainageM:s,leftBank:m.map((x,i)=>x+w*12*n[i]),rightBank:m.map((x,i)=>x-w*12*n[i]),widthM:w}};
 const joint=profile.sections[1].chainageM;
 const gapL={...structuredClone(left),sections:[left.sections[0],at(joint-10)]},gapR={...structuredClone(right),sections:[at(joint+10),right.sections[1]]};
 const gap=assembleRiverReachPreviews([gapL,gapR],source);
 assert.equal(gap.acceptedPreviewJoins.length,0);assert.equal(gap.groups[0].runs.length,2);assert.equal(gap.widthAt('R1/4',joint),null);
 assert(gap.unknownIntervals.some(r=>r.startM===joint-10&&r.endM===joint+10));
 const mid=p.map((x,i)=>x+joint*24*t[i]);assert.deepEqual(gap.bandsForSegment('R1/4',[mid[0]-12,mid[1]-12,24,24]),[]);
 const widthMismatch={...structuredClone(right),sections:[at(joint,40),right.sections[1]]};
 // The individual profile is valid, but an implicit width jump is not.
 assert.equal(compileRiverReachPreview(widthMismatch,source).widthAt(joint),40);
 const marginMismatch={...structuredClone(right),bankPerSideM:6};
 const overlap={...structuredClone(right),sections:[at(joint-1),right.sections[1]]};
 const duplicate={...structuredClone(right),profileId:left.profileId};
 const fakeActive={...structuredClone(right),mayActivate:true};
 const wrongSource=structuredClone(right);wrongSource.source.segmentIndex++;
 const malformedSource=structuredClone(source);malformedSource.hydrology.rivers[1].downstream='missing';
 const cycleSource=structuredClone(source);cycleSource.hydrology.rivers[1].downstream=cycleSource.hydrology.rivers[0].id;cycleSource.hydrology.rivers[0].downstream=cycleSource.hydrology.rivers[1].id;
 const tests=[()=>assembleRiverReachPreviews([left,widthMismatch],source),()=>assembleRiverReachPreviews([left,marginMismatch],source),()=>assembleRiverReachPreviews([left,overlap],source),()=>assembleRiverReachPreviews([left,duplicate],source),()=>assembleRiverReachPreviews([left,fakeActive],source),()=>assembleRiverReachPreviews([left,wrongSource],source),()=>describeSourceWaterJoins(malformedSource),()=>describeSourceWaterJoins(cycleSource),()=>a.bandsForSegment('R1/5',[0,0,10,10])];
 for(const f of tests)assert.throws(f);
 const altered=structuredClone(source),child=altered.hydrology.rivers.find(r=>r.id==='R1.4');child.path.at(-1)[0]+=.000001;
 const drift=describeSourceWaterJoins(altered).confluences.find(x=>x.riverId==='R1.4');assert.equal(drift.originalAxisPointExact,false);assert.equal(drift.downstreamVertexIndex,null);assert.deepEqual(drift.downstreamSegments,[]);
 const topology=a.topology;
 assert.equal(topology.segments.length,82);assert.equal(topology.bends.length,52);assert.equal(topology.confluences.length,26);assert.equal(topology.outlets.length,4);assert(topology.confluences.every(x=>x.originalAxisPointExact&&x.actualConfluenceAuthority===null));assert(topology.bends.every(x=>x.widthJoinAuthority===null));
 assert.equal(a.mayActivate,false);assert.equal(a.actualOwnerVerified,false);
 return {format:'dormant-river-reach-assembly-v1',topology,groups:a.groups,acceptedPreviewJoins:a.acceptedPreviewJoins,unknownIntervals:a.unknownIntervals,noProfileSegments:a.noProfileSegments,equalTiles,equalSeamPairs,explicitGap:{intervals:gap.unknownIntervals,groups:gap.groups,widthAtMiddle:null,midpointWetRects:0},negativeTests:tests.length,driftedConfluenceRejectedAsConnection:true,actualJoinedAuthority:null,formalWriteAuthorized:false,mayActivate:false};
}
