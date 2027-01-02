import{createHash}from 'node:crypto';import assert from 'node:assert/strict';
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
export async function extractOriginalTelecomSideCandidates({parentSource,strongSource,airportCampusSource,mapRoot,sourceRoot,districtIds,progress}){
 assert.equal(blob(parentSource),'30da2357179b43a129b932250c471f231f2f5cbf','exact independent #2715 V2 native nationwide algorithm');
 const edits=[
 ['const target=s=>s?.kind===\'service\'||s?.kind===\'housing\'&&s.type===\'tower\';','const target=s=>s?.kind===\'service\'&&s.type===\'telecom\';'],
 ["if(r.type==='shop'&&r.levels>2)legacyTall.push(r);","if(r.type==='telecom'&&r.proposal?.oldFloorLocalOffset[0]>=48)legacyTall.push(r);"],
 ["scope:'all-original-service-and-housing-towers'","scope:'all-original-telecom-only'"]
 ];let src=parentSource;for(const [a,b] of edits){assert.equal(src.split(a).length,2);src=src.replace(a,()=>b);}let inverse=src;for(const [a,b] of edits.slice().reverse()){assert.equal(inverse.split(b).length,2);inverse=inverse.replace(b,()=>a);}assert.equal(inverse,parentSource);
 const m=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const q=await m.auditOriginalSameParcelExpansion({mapRoot,sourceRoot,strongSource,airportCampusSource,districtIds,progress});
 assert.equal(q.districts.length,296);assert.equal(new Set(q.districts.map(d=>d.district)).size,296);const by=q.byType.telecom;assert.equal(by.buildings,12863);assert.equal(by.proposalCount,12736);assert.equal(by.boundedBlocked,127);assert.equal(by.depthGainAtLeast2M,12671);assert.equal(q.legacyTall.length,20);assert.ok(q.legacyTall.length<=by.widthGainAtLeast2M);
 return {...q,schema:'original-telecom-side48-parcel-candidate-projection-v1',originalParentGitBlob:blob(parentSource),originalNativeTelecomSideRows:q.legacyTall,legacyTall:undefined};
}
