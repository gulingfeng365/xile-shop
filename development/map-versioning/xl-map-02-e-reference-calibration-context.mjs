// Comparison to official published examples, not changes to original scenario
// policies and not legal occupancy limits. Different alternatives may not be
// summed, and incomplete equipment/clinical/school evidence stays unknown.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t])),districts=territories.filter(t=>t.tier==='district'),anc=id=>[id,geo.get(id)?.parentId,geo.get(geo.get(id)?.parentId)?.parentId,'YD'];
const auth={actualBeds:null,actualPupilPlaces:null,actualStaff:null,actualEquipment:null,actualLegalCompliance:null,actualOperatingCapacity:null,formalWriteAuthorized:false,activationEligible:false};
const bedPolicy='specialized-additive:hospital-outpatient-and-ward:patient-room:scenario-bed-places',schoolPolicies=['primary-school','lower-secondary-school','upper-secondary-school'].map(k=>'specialized-additive:'+k+':classroom:scenario-pupil-places');
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
export function createReferenceCalibrationContext({revision,sourceArchiveManifestDigest,policyDigest,readCalibrationDistrict,verifyCalibrationDistrict,readOriginalPolicyDistrict,verifyOriginalPolicyDistrict,publicationProof=null,verifyPublicationProof=null}={}){
 if(!revision||![sourceArchiveManifestDigest,policyDigest].every(hex)||[readCalibrationDistrict,verifyCalibrationDistrict,readOriginalPolicyDistrict,verifyOriginalPolicyDistrict].some(f=>typeof f!=='function'))throw Error('D/E original owner read interfaces required');
 if(publicationProof!==null&&(typeof verifyPublicationProof!=='function'||verifyPublicationProof(publicationProof,publicationProof.verificationDigest)!==true))throw Error('D public publication verification unavailable');
 const publication=publicationProof?structuredClone(publicationProof):null;
 let rows=new Map(),refs=new Map(),sourcePin=null,references=null;const groups=new Map(),cache=new Map();
 for(const d of districts)for(const id of anc(d.id)){if(!groups.has(id))groups.set(id,[]);groups.get(id).push(d.id)}
 const api=Object.freeze({
  async refresh(manifest,expectedDigest){
   const {digest,...m}=manifest??{};
   if(!hex(digest)||digest!==expectedDigest||h(m)!==digest||m.scope!=='reference-calibration-national-index-v1'||m.sourceRevision!==revision||m.sourceArchiveManifestDigest!==sourceArchiveManifestDigest||m.districts?.length!==296||m.formalWriteAuthorized!==false||m.actualOperatingCapacity!==null||h(m.references)!==m.referenceDigest||publication&&publication.calibrationReferenceDigest!==m.referenceDigest)throw Error('calibration owner pin mismatch');
   const next=new Map(),nextRefs=new Map(),changed=[],touched=new Set();
   for(const ref of m.districts){
    const id=ref.districtId;if(geo.get(id)?.tier!=='district'||next.has(id)||!hex(ref.digest)||!hex(ref.sourceDistrictDigest))throw Error('D reference district mismatch');
    const key=h([ref.digest,ref.sourceDistrictDigest,m.referenceDigest,policyDigest]);nextRefs.set(id,key);
    let row=rows.get(id);
    if(refs.get(id)!==key){
     const raw=await readCalibrationDistrict({districtId:id,digest:ref.digest}),d=await verifyCalibrationDistrict({manifest,expectedManifestDigest:digest,districtId:id,json:raw});
     const oldBound=await readOriginalPolicyDistrict(id,sourceArchiveManifestDigest),old=oldBound?.row;
     if(!d||d.digest!==ref.digest||d.sourceDistrictDigest!==ref.sourceDistrictDigest||old?.scope!=='functional-room-capacity-district-v1'||old.revision!==revision||old.archiveDistrictDigest!==ref.sourceDistrictDigest||old.policyDigest!==policyDigest||old.districtId!==id||old.formalCapacity!==null||await verifyOriginalPolicyDistrict(oldBound,{districtId:id,expectedManifestDigest:sourceArchiveManifestDigest})!==true)throw Error('D/E scoped source district read mismatch');
     const bed=old.totals[bedPolicy],school=schoolPolicies.map(k=>old.totals[k]);
     if(!bed||school.some(v=>!v))throw Error('original policies unavailable');
     const sourceRooms=sum(d.hospital,x=>x.sourceCandidateRooms),suites=sum(d.hospital,x=>x.referenceSuites.length),classrooms=sum(d.school,x=>x.classroomCount),referenceClassrooms=sum(d.school,x=>x.classroomsWithinAreaReference),lab=d.school.filter(x=>x.sourceGeneralLabM2!==undefined),variants=lab.filter(x=>x.referenceAlternative);
     if(sourceRooms!==bed.matchedRooms||classrooms!==sum(school,x=>x.matchedRooms)||suites>sourceRooms||referenceClassrooms>classrooms||variants.length>lab.length)throw Error('original policy and calibrated source cohort mismatch');
     const core={districtId:id,dSourceDigest:d.digest,originalPolicyDigest:old.digest,hospitalSourceRooms:sourceRooms,hospitalSourceRoomAreaM2:sum(d.hospital,x=>x.sourceRoomAreaM2),oldGameAreaScenarioBedUnits:sourceRooms?bed.completeAreaScenarioUnits:null,referenceSingleBedSuiteConcepts:sourceRooms?suites:null,unresolvedSuiteRooms:sourceRooms-suites,referenceBedroomM2:sum(d.hospital,x=>sum(x.referenceSuites,s=>s.referenceBedRoomM2)),referenceEnsuiteReserveM2:sum(d.hospital,x=>sum(x.referenceSuites,s=>s.referenceEnsuiteReserveM2)),referenceUnallocatedM2:sum(d.hospital,x=>sum(x.referenceSuites,s=>s.unallocatedM2)),schoolSourceBuildings:d.school.length,schoolSourceClassrooms:classrooms,schoolClassroomsWithinAreaExamples:referenceClassrooms,oldGameAreaScenarioPupilUnits:classrooms&&school.every(x=>x.matchedRooms===0||x.completeAreaScenarioUnits!==null)?sum(school,x=>x.completeAreaScenarioUnits??0):null,explicitLabReferenceExamplePupilsPerRoom:lab.length?m.references.bb103.roomReferencePupils:null,labSourceFacilities:lab.length,labReferenceAlternatives:variants.length,labAdditionalFunctionalM2:sum(variants,x=>x.additionalGeneralLabM2),wholeSchoolGrossNetComparison:null,...auth};
     row={...core,digest:h(core)};changed.push(id);for(const a of anc(id))touched.add(a);
    }
    next.set(id,row);
   }
   if(next.size!==296)throw Error('incomplete calibration districts');
   rows=next;refs=nextRefs;references=structuredClone(m.references);sourcePin={revision,sourceArchiveManifestDigest,calibrationManifestDigest:digest,policyDigest,...(publication?{publicationVerificationDigest:publication.verificationDigest}:{})};for(const id of touched)cache.delete(id);
   return {changedDistricts:changed,touchedScopes:[...touched],unchangedDistricts:296-changed.length};
  },
  readScope(id,pin){
   if(!sourcePin||Object.keys(sourcePin).some(k=>sourcePin[k]!==pin?.[k])||rows.size!==296||!groups.has(id))return null;
   let g=cache.get(id);
   if(!g){
    const ds=groups.get(id).map(d=>rows.get(d)),total=k=>sum(ds,r=>r[k]),known=k=>{const v=ds.filter(r=>r[k]!==null);return {knownSubtotal:v.length?sum(v,r=>r[k]):null,knownDistricts:v.length,unknownDistricts:ds.length-v.length,completeTotal:v.length===ds.length?sum(v,r=>r[k]):null}};
    const core={scope:'reference-calibration-capacity-context-v1',id,districtCount:ds.length,references,...(publication?{publicationVerification:publication}:{}),hospital:{sourceRooms:total('hospitalSourceRooms'),sourceRoomAreaM2:total('hospitalSourceRoomAreaM2'),oldGameAreaScenarioBedUnits:known('oldGameAreaScenarioBedUnits'),referenceSingleBedSuiteConcepts:known('referenceSingleBedSuiteConcepts'),unresolvedSuiteRooms:total('unresolvedSuiteRooms'),referenceBedroomM2:total('referenceBedroomM2'),referenceEnsuiteReserveM2:total('referenceEnsuiteReserveM2'),referenceUnallocatedM2:total('referenceUnallocatedM2'),oldPolicyNotClinicalStandard:true,referenceSingleBedAlternativeMutuallyExclusive:true,actualBeds:null},school:{sourceBuildings:total('schoolSourceBuildings'),sourceClassrooms:total('schoolSourceClassrooms'),classroomsWithinAreaExamples:total('schoolClassroomsWithinAreaExamples'),oldGameAreaScenarioPupilUnits:known('oldGameAreaScenarioPupilUnits'),labSourceFacilities:total('labSourceFacilities'),labReferenceAlternatives:total('labReferenceAlternatives'),labAdditionalFunctionalM2:total('labAdditionalFunctionalM2'),publishedLabExamplePupilsPerRoom:ds.some(r=>r.labSourceFacilities)?references.bb103.roomReferencePupils:null,actualLabTeachingCapacity:null,wholeSchoolGrossNetComparison:null},sourceRefs:ds.map(r=>({districtId:r.districtId,digest:r.digest,dSourceDigest:r.dSourceDigest,originalPolicyDigest:r.originalPolicyDigest})),alternativesNeverSummedWithOriginal:true,...auth};
    g={...core,digest:h(core)};cache.set(id,g);
   }
   const core={id,...sourcePin,groupDigest:g.digest};return {group:structuredClone(g),binding:{...core,bindingDigest:h(core)}};
  },
  verifyScope(bound,{id,pin}){const current=api.readScope(id,pin);return !!current&&h(current)===h(bound)}
 });return api;
}
const PATH='/candidate-reference-calibration',pins=['revision','sourceArchiveManifestDigest','calibrationManifestDigest','policyDigest'],headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'"},deny=status=>new Response(null,{status,headers});
function html(g,pin){
 const esc=x=>String(x??'未知').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=x=>x===null?'未知':Math.round(x*100)/100,known=x=>fmt(x.knownSubtotal)+'（'+x.knownDistricts+'区有源，'+x.unknownDistricts+'区未知）',h=g.hospital,s=g.school;
 const source=(r,p)=>'<p><a href="'+esc(p?.canonicalDocumentUrl??r.officialPublicationUrl)+'">'+esc(r.title)+'</a> · '+r.year+' · '+esc(r.location)+'；仅设计参考。'+(p?' PDF SHA256 '+esc(p.pdfSha256)+'；原归档引文保留。':'')+'</p>';
 return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>公开设计参考校准</title><style>body{font:16px system-ui;max-width:900px;margin:1rem auto;box-sizing:border-box;padding:0 1rem}section{margin:1rem 0;padding:1rem;border:1px solid #ccc;overflow-wrap:anywhere}article{padding:.5rem;border-bottom:1px solid #ddd}select,button{max-width:100%}</style><h1>公开设计参考校准 · '+esc(g.id)+'</h1><p>候选面积参考，不是本地法定标准、实际学位床位、设备或人员。互斥方案不相加。</p><form method="get"><label>行政范围 <select name="scopeId">'+[{id:'YD',name:'全国'},...territories.filter(t=>['state','city','district'].includes(t.tier))].map(t=>'<option value="'+esc(t.id)+'"'+(t.id===g.id?' selected':'')+'>'+esc(t.name??t.id)+'</option>').join('')+'</select></label>'+Object.keys(pin).map(k=>'<input type="hidden" name="'+k+'" value="'+esc(pin[k])+'">').join('')+'<button>读取参考</button></form><a href="'+PATH+'/export?'+esc(new URLSearchParams({scopeId:g.id,...pin}))+'">导出候选比较</a><section><h2>成人住院房间 · NHS HBN 04-01</h2>'+source(g.references.hbnAdultWard,g.publicationVerification?.hbnAdultWard)+'<article>原游戏面积方案：'+known(h.oldGameAreaScenarioBedUnits)+'</article><article>互斥单人套间参考：'+known(h.referenceSingleBedSuiteConcepts)+'</article><article>原房面积 '+fmt(h.sourceRoomAreaM2)+'㎡，床间 '+fmt(h.referenceBedroomM2)+'㎡，卫生预留 '+fmt(h.referenceEnsuiteReserveM2)+'㎡，未分配 '+fmt(h.referenceUnallocatedM2)+'㎡。</article><p>原游戏三床参数并非HBN临床标准；管道、无障碍转弯、通风、实际人员设备及运营未知。</p></section><section><h2>中小学 · DfE BB103</h2>'+source(g.references.bb103,g.publicationVerification?.bb103)+'<article>'+s.sourceClassrooms+' 原候选教室，'+s.classroomsWithinAreaExamples+' 匹配公开面积例（非学籍或座位验证）</article><article>原游戏面积学位方案：'+known(s.oldGameAreaScenarioPupilUnits)+'</article><article>'+s.labReferenceAlternatives+' 初中实验室独立参考方案 80→83㎡，增加 '+s.labAdditionalFunctionalM2+'㎡功能面积；公开30人例不推真实课容量。</article><p>原整校净、毛面积定义不完整，不能直接对照整校比例；缺完整教学、体育食堂厨房、储藏设备、消防无障碍及原权利。</p></section></html>';
}
export function createReferenceCalibrationContextHandler({authorize,readCurrentPin,readScope,verifyScope}={}){
 if([authorize,readCurrentPin,readScope,verifyScope].some(f=>typeof f!=='function'))throw Error('D/E source-bound readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===PATH+'/preview',exp=u.pathname===PATH+'/export';
  if(!preview&&!exp&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
  const id=u.searchParams.get('scopeId'),requestedPins=[...pins,...(u.searchParams.has('publicationVerificationDigest')?['publicationVerificationDigest']:[])],pin=Object.fromEntries(requestedPins.map(k=>[k,u.searchParams.get(k)])),same=p=>p&&pins.every(k=>p[k]===pin[k])&&(p.publicationVerificationDigest??null)===(pin.publicationVerificationDigest??null);
  if([...u.searchParams.keys()].length!==requestedPins.length+1||['scopeId',...requestedPins].some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^[a-f0-9]{40}$/.test(pin.revision)||requestedPins.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{id,pin})!==true)return deny(403);if(!same(await readCurrentPin()))return deny(409);
   const bound=await readScope(id,pin);if(!same(await readCurrentPin()))return deny(409);if(await authorize(req,{id,pin})!==true)return deny(403);
   const g=bound?.group,b=bound?.binding;
   if(!g||g.id!==id||g.scope!=='reference-calibration-capacity-context-v1'||Object.entries(auth).some(([k,v])=>g[k]!==v)||!b||!same(b)||b.id!==id||b.groupDigest!==g.digest)return deny(503);
   const {digest,...core}=g,{bindingDigest,...bc}=b;
   if(h(core)!==digest||h(bc)!==bindingDigest||await verifyScope(bound,{id,pin})!==true)return deny(503);if(!same(await readCurrentPin()))return deny(409);
   return new Response(preview?html(g,pin):JSON.stringify(bound),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8',...(exp?{'Content-Disposition':'attachment; filename="reference-calibration-'+id+'.json"'}:{})}});
  }catch{return deny(503)}
 };
}
