// Compare two independent same-source planning measures: named-room area
// policy and geometric desk/chair envelopes. Neither is installed equipment,
// certified capacity, operational seats or employment.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t])),ds=territories.filter(t=>t.tier==='district'),anc=id=>[id,geo.get(id).parentId,geo.get(geo.get(id).parentId).parentId,'YD'];
const definitions=[{use:'classroom',policyId:'base:school:classroom:scenario-pupil-places',referenceUnit:'candidate-student-desk-and-chair-envelope'},{use:'workstations',policyId:'base:office:workstations:scenario-office-stations',referenceUnit:'candidate-office-desk-and-chair-envelope'}];
const serviceDefinitions=[
 {programme:'shop',use:'sales',policyId:null,referenceUnit:'candidate-retail-display-shelf-envelope'},
 {programme:'shop',use:'stock',policyId:null,referenceUnit:'candidate-retail-backroom-storage-shelf-envelope'},
 {programme:'shop',use:'counter',policyId:null,referenceUnit:'candidate-retail-service-counter-envelope'},
 {programme:'clinic',use:'waiting',policyId:'base:clinic:waiting:scenario-waiting-seats',referenceUnit:'candidate-waiting-seat-envelope'},
 {programme:'hospital',use:'waiting',policyId:null,referenceUnit:'candidate-waiting-seat-envelope'},
 {programme:'terminal',use:'waiting',policyId:'base:terminal:waiting:scenario-passenger-waiting-places',referenceUnit:'candidate-waiting-seat-envelope'},
 {programme:'airport',use:'waiting',policyId:'base:airport:waiting:scenario-passenger-waiting-places',referenceUnit:'candidate-waiting-seat-envelope'}
];
const auth={actualOperatingCapacity:null,actualJobs:null,actualEquipment:null,actualFireEgressVerified:null,actualAccessibilityVerified:null,formalWriteAuthorized:false,activationEligible:false};
export function createFixtureCapacityComparison(options={}){return createComparison(options,false)}
export function createServiceFixtureCapacityComparison(options={}){return createComparison(options,true)}
function createComparison({verifyFixtureReport}={},service=false){
 const defs=service?serviceDefinitions:definitions;
 if(typeof verifyFixtureReport!=='function')throw Error('D original fixture owner verifier required');
 const groups=new Map(),cache=new Map();for(const d of ds)for(const id of anc(d.id)){if(!groups.has(id))groups.set(id,[]);groups.get(id).push(d.id)}let rows=new Map(),pin=null;
 const api=Object.freeze({
  async refresh({report,expectedReportDigest,baseSource,expectedManifestDigest}){
   const {digest,...core}=report??{};
   if(!hex(digest)||digest!==expectedReportDigest||h(core)!==digest||report.scope!==(service?'national-candidate-retail-waiting-fixture-layout-summary-v1':'national-candidate-teaching-office-fixture-layout-summary-v1')||report.manifestDigest!==expectedManifestDigest||report.sourceRevision!==baseSource?.revision||baseSource?.manifestDigest!==expectedManifestDigest||baseSource?.kind!=='base'||report.districts?.length!==296||report.actualFixtures!==null||report.formalWriteAuthorized!==false||await verifyFixtureReport(report,expectedReportDigest)!==true)throw Error('D fixture/base source pin mismatch');
   const refs=new Map(baseSource.references().map(r=>[r.districtId,r])),next=new Map(),changed=[],touched=new Set();
   for(const d of report.districts){const ref=refs.get(d.districtId),prior=rows.get(d.districtId);if(!ref||next.has(d.districtId)||geo.get(d.districtId)?.tier!=='district')throw Error('fixture district source mismatch');if(prior?.fixtureDigest===d.digest&&prior?.baseReferenceDigest===ref.sourceDigest){next.set(d.districtId,prior);continue}
    const input={districtId:d.districtId,revision:baseSource.revision,sourceDigest:ref.sourceDigest,policyDigest:baseSource.policyDigest},r=await baseSource.readDistrict(input),bound=baseSource.bindVerifiedDistrict(r,{expectedManifestDigest});
    if(!bound||!baseSource.verifyBoundDistrict(bound,{districtId:d.districtId,expectedManifestDigest})||r.archiveDistrictDigest!==d.sourceDistrictDigest||d.actualFixtures!==null||d.formalWriteAuthorized!==false||d.variantsNeverAdditive!==true)throw Error('D fixture and E area policy source mismatch');
    const comparison=defs.map(p=>{const v=p.policyId?r.totals[p.policyId]:null,fixtureRows=d.rows.filter(x=>x.use===p.use&&(!service||p.programme===x.programme)),existing=fixtureRows.find(x=>x.variant==='existing-envelope')??null,unplaced=fixtureRows.find(x=>x.variant==='unplaced-alternative')??null;
     // Only a single matching complete variant at this district scope permits
     // numerical comparison. No min-of-totals is treated as a per-room bound.
     const sameRoomDenominator=!!(v&&v.matchedRooms>0&&fixtureRows.length===1&&fixtureRows[0].rooms===v.matchedRooms&&fixtureRows[0].layoutVerifiedRooms===v.matchedRooms);
     return {...p,areaScenarioUnits:v?.areaScenarioUnits??null,areaScenarioUnit:v?.policy?.unit??null,matchedAreaPolicyRooms:service&&!p.policyId?null:v?.matchedRooms??0,...(service?{areaPolicyAvailable:!!p.policyId}:{}),existingEnvelopeReference:existing,unplacedAlternativeReference:unplaced,sameRoomDenominator,referenceFixtureCountForComparison:sameRoomDenominator?fixtureRows[0].fixtureCount:null,actualOperatingCapacity:null,actualJobs:null};
    });
    const c={districtId:d.districtId,fixtureDigest:d.digest,baseReferenceDigest:ref.sourceDigest,areaPolicyRowDigest:r.digest,sourceDistrictDigest:r.archiveDistrictDigest,comparison},row={...c,digest:h(c)};next.set(d.districtId,row);changed.push(d.districtId);anc(d.districtId).forEach(x=>touched.add(x));
   }
   rows=next;pin={revision:baseSource.revision,manifestDigest:expectedManifestDigest,fixtureReportDigest:expectedReportDigest,policyDigest:baseSource.policyDigest};for(const g of touched)cache.delete(g);return {changedDistricts:changed,touchedScopes:[...touched]}
  },
  readScope(id,q){if(!pin||Object.keys(pin).some(k=>q?.[k]!==pin[k])||!groups.has(id))return null;let g=cache.get(id);if(!g){const rr=groups.get(id).map(d=>rows.get(d)),policies=defs.map(p=>{const v=rr.map(r=>r.comparison.find(x=>service?x.programme===p.programme&&x.use===p.use:x.policyId===p.policyId)),known=v.filter(x=>x.areaScenarioUnits!==null),comparable=v.filter(x=>x.sameRoomDenominator),sum=(a,k)=>a.length?a.reduce((n,r)=>n+r[k],0):null,variant=k=>{const vs=v.map(x=>x[k]).filter(Boolean);return vs.length?Object.fromEntries(['rooms','layoutVerifiedRooms','unknownLayoutRooms','fixtureCount','roomAreaM2','fixtureEnvelopeM2','circulationReserveM2','unallocatedAreaM2',...(service?['knownLayoutRoomAreaM2','unknownLayoutRoomAreaM2','zeroFixtureGeometryRooms']:[])].map(x=>[x,sum(vs,x)])):null};return {...p,areaScenarioUnitsObservedSubtotal:sum(known,'areaScenarioUnits'),matchedAreaPolicyRooms:service&&!p.policyId?null:sum(v,'matchedAreaPolicyRooms'),...(service?{areaPolicyAvailable:!!p.policyId}:{}),areaPolicyKnownDistricts:known.length,comparableDistricts:comparable.length,comparableAreaScenarioUnits:sum(comparable,'areaScenarioUnits'),comparableFixtureCount:sum(comparable,'referenceFixtureCountForComparison'),existingEnvelopeReference:variant('existingEnvelopeReference'),unplacedAlternativeReference:variant('unplacedAlternativeReference'),actualOperatingCapacity:null,actualJobs:null}});
   const core={scope:service?'candidate-service-fixture-area-policy-comparison-v1':'candidate-fixture-area-policy-comparison-v1',id,districtCount:rr.length,policies,measuresNotAdditive:true,geometryDoesNotVerifyEquipment:true,sourceRefs:rr.map(r=>({districtId:r.districtId,digest:r.digest,sourceDistrictDigest:r.sourceDistrictDigest,fixtureDigest:r.fixtureDigest,areaPolicyRowDigest:r.areaPolicyRowDigest})),...auth};g={...core,digest:h(core)};cache.set(id,g)}const core={id,...pin,groupDigest:g.digest};return {group:structuredClone(g),binding:{...core,bindingDigest:h(core)}}},
  verifyScope(b,{id,pin}){const x=api.readScope(id,pin);return !!x&&h(x)===h(b)}
 });return api;
}
const PATH='/candidate-fixture-capacity-comparison',keys=['revision','manifestDigest','fixtureReportDigest','policyDigest'];
export function createFixtureCapacityComparisonHandler(options={}){return createComparisonHandler(options,false)}
export function createServiceFixtureCapacityComparisonHandler(options={}){return createComparisonHandler(options,true)}
function createComparisonHandler({authorize,readCurrentPin,readScope,verifyScope}={},service=false){
 const PATH=service?'/candidate-service-fixture-capacity-comparison':'/candidate-fixture-capacity-comparison';
 if([authorize,readCurrentPin,readScope,verifyScope].some(f=>typeof f!=='function'))throw Error('source-bound readers required');
 const headers={'Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'"},deny=status=>new Response(null,{status,headers}),esc=s=>String(s??'未知').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 return async req=>{const u=new URL(req.url),preview=u.pathname===PATH+'/preview';if(!preview&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
 const id=u.searchParams.get('scopeId'),pin=Object.fromEntries(keys.map(k=>[k,u.searchParams.get(k)])),same=p=>keys.every(k=>p?.[k]===pin[k]);if([...u.searchParams].length!==keys.length+1||!['scopeId',...keys].every(k=>u.searchParams.getAll(k).length===1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^([a-f0-9]{40})$/.test(pin.revision)||!keys.slice(1).every(k=>hex(pin[k])))return deny(400);
 try{if(await authorize(req,{id,pin})!==true)return deny(403);if(!same(await readCurrentPin()))return deny(409);const b=await readScope(id,pin);if(!same(await readCurrentPin()))return deny(409);if(await authorize(req,{id,pin})!==true)return deny(403);if(!b||!same(b.binding)||b.group.id!==id||!Object.entries(auth).every(([k,v])=>b.group[k]===v)||await verifyScope(b,{id,pin})!==true)return deny(503);const {digest,...core}=b.group;if(h(core)!==digest||b.binding.groupDigest!==digest)return deny(503);
 const g=b.group,html=()=>'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>功能房面积与家具候选对照</title><style>body{font:16px system-ui;margin:1rem auto;padding:0 1rem;max-width:760px;overflow-wrap:anywhere}section{padding:1rem;border:1px solid #aaa;margin:1rem 0}select{max-width:100%}</style><h1>功能房面积与家具候选对照 · '+esc(id)+'</h1><p>面积政策单位与几何家具组不相加，也不是正式座位、设备、岗位或消防容量。实际运营未知。</p><form><select name="scopeId">'+[{id:'YD',name:'全国'},...territories.filter(t=>['state','city','district'].includes(t.tier))].map(t=>'<option value="'+esc(t.id)+'"'+(id===t.id?' selected':'')+'>'+esc(t.name??t.id)+'</option>').join('')+'</select>'+keys.map(k=>'<input type="hidden" name="'+k+'" value="'+esc(pin[k])+'">').join('')+'<button>读取</button></form>'+g.policies.map(p=>'<section><h2>'+(service?({shop:'商业',clinic:'诊所',hospital:'医院',terminal:'铁路',airport:'航空'}[p.programme]+' · '+({sales:'卖场货架',stock:'存储货架',counter:'服务柜台',waiting:'候诊或候车座位'}[p.use])):({classroom:'教学桌椅',workstations:'办公工位'}[p.use]))+'</h2><p>同源面积情景 '+esc(p.comparableAreaScenarioUnits)+'；几何家具组 '+esc(p.comparableFixtureCount)+'；可比较区 '+esc(p.comparableDistricts)+'。两个独立参考值不是实际容量，也不自动取较小值。</p><p>现包络参考组 '+esc(p.existingEnvelopeReference?.fixtureCount)+'；未放置候选家具组 '+esc(p.unplacedAlternativeReference?.fixtureCount)+'。实际设备与实际岗位未知。'+(service?'已有基础面积政策 '+(p.areaPolicyAvailable?'有':'无，保持未知')+'；未放置数学0房 '+esc(p.unplacedAlternativeReference?.zeroFixtureGeometryRooms)+'，几何未核房 '+esc(p.unplacedAlternativeReference?.unknownLayoutRooms)+'。':'')+'</p></section>').join('');
 return new Response(preview?html():JSON.stringify(b),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8'}})}catch{return deny(503)}};
}
