import{createHash}from 'node:crypto';import assert from 'node:assert/strict';
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
export async function extractOriginalLodgingParcelCandidates({parentSource,strongSource,airportCampusSource,mapRoot,sourceRoot,districtIds,progress}){
 assert.equal(blob(parentSource),'30da2357179b43a129b932250c471f231f2f5cbf','exact independent #2715 V2 native nationwide algorithm');
 const edits=[
 ['const target=s=>s?.kind===\'service\'||s?.kind===\'housing\'&&s.type===\'tower\';','const target=s=>s?.kind===\'service\'&&s.type===\'lodging\';'],
 ["if(r.type==='shop'&&r.levels>2)legacyTall.push(r);","if(r.type==='lodging')legacyTall.push(r);"],
 ["scope:'all-original-service-and-housing-towers'","scope:'all-original-lodging-only'"]
 ];let src=parentSource;for(const [a,b] of edits){assert.equal(src.split(a).length,2);src=src.replace(a,()=>b);}let inverse=src;for(const [a,b] of edits.slice().reverse()){assert.equal(inverse.split(b).length,2);inverse=inverse.replace(b,()=>a);}assert.equal(inverse,parentSource);
 const m=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const q=await m.auditOriginalSameParcelExpansion({mapRoot,sourceRoot,strongSource,airportCampusSource,districtIds,progress});
 assert.equal(q.districts.length,296);assert.equal(new Set(q.districts.map(d=>d.district)).size,296);const by=q.byType.lodging;assert.equal(by.buildings,52);assert.equal(by.proposalCount,50);assert.equal(by.boundedBlocked,2);assert.equal(by.depthGainAtLeast2M,48);assert.equal(q.legacyTall.length,52);
 return {...q,schema:'original-lodging-parcel-candidate-projection-v1',originalParentGitBlob:blob(parentSource),originalNativeLodgingRows:q.legacyTall,legacyTall:undefined};
}
