// Build exact source-equivalent municipal inline read-only host patch input.
// No dependency on old offsets, local credentials or production writes.
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const strip=s=>s.replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
const formal=strip(read('development/society/world63-municipal-formal.mjs'));
const duty=strip(read('development/society/world63-municipal-duty-view.mjs'));
const source=read('site/city2d-society.js'),panel=read('site/city2d-municipal-panel.js');
const take=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);if(i<0||j<=i||source.split(a).length!==2)throw Error('source anchor '+a);return source.slice(i,j)};
const inline=`
const XileFormalMunicipal=(()=>{
 // Existing canonical city/unit room IDs and already installed role/catalogue
 // and housing authority. No new geometry, roster, proof issuer or writer.
 const towns={length:63},address=(city,sector)=>({id:'district-'+city+'-'+sector}),shiftMs=14400000,jobAt=U0,wards=X0,housingAccess=Housing352.housingAccess;
 const readWorld63Epoch=z1,legacyNpcRegistryAuthority=Symbol('host-only'),formalPopDurableAuthority=Symbol('host-only'),generatedAdmissionAuthority=Symbol('host-only'),formalPublicDutyAuthority=Symbol('no motion owner');
 const readLegacyNpcRegistryIdentity=async(db,q)=>{const M=await import('./pop-formal-legacy-runtime.mjs');return M.readLegacyNpcRegistryIdentity(db,q,M.legacyNpcRegistryAuthority)};
 const readFormalPopMember=async(db,q)=>{const M=await XileFormalPop600k();return M.readFormalPopMember(db,q,M.formalPopDurableAuthority)};
 const readFormalPopDurableCounts=async(db,q)=>{const M=await XileFormalPop600k();return M.readFormalPopDurableCounts(db,q,M.formalPopDurableAuthority)};
 const readGeneratedAdmissionCounts=async(db,q)=>{const M=await XileFormalPop600k();return M.readGeneratedAdmissionCounts(db,q,M.generatedAdmissionAuthority)};
 // An actual production physical-motion receipt owner has not been bound.
 // Source read path with no motion readers deliberately never calls these.
 const readFormalPublicDutyPlan=async()=>({ok:false}),readFormalPublicDutyStatus=async()=>({ok:false,confirmedOnDuty:false});
 ${formal}\n${duty}
 return {municipalAction,municipalFormalAct,municipalView,municipalDutyRequest,readAuthorizedMunicipalDutyCoverage,municipalDutyReadAuthority};
})();
`;
if(inline.includes('issueFormalPublicAppointment')||inline.includes('issueGeneratedMunicipal'))throw Error('unexpected population writer');
console.log(JSON.stringify({inline,panel,load:take(' async function loadMunicipalDuty(',' function render(){'),render:take('    if(world63OwnerPlay&&sector===0){','    s.jobs.forEach')}));
