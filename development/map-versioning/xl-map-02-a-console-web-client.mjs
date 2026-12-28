import {createPinnedShardClient} from '/shard-client.mjs';
const $=id=>document.getElementById(id);
let districts=[],nextOffset=null,busy=false,connected=false,lastHandoff=null,spatialNextOffset=null,spatialSelected=null,spatialFullBox=null,spatialCurrentBox=null,overlayCurrent=null,spatialEntries=new Map(),spatialPageInfo=null,spatialPageDetail=null,spatialGeneration=0,areaSummaryView=null,areaChoices=[],areaIndexView=null;
const status=s=>{$('status').textContent=s};
const output=(id,value)=>{$(id).textContent=JSON.stringify(value,null,2)};
const option=(text,value)=>{const o=document.createElement('option');o.textContent=text;o.value=value;return o};
const fill=(id,rows)=>{$(id).replaceChildren(...rows.map(r=>option(r.label,r.value)))};
const renderDistricts=()=>{const filter=$('districtFilter').value.trim().toLowerCase();const rows=districts.filter(r=>[r.districtId,r.cityId,r.stateId].join(' ').toLowerCase().includes(filter));
 fill('district',rows.map(r=>({label:r.districtId+' / '+r.cityId,value:r.districtId})));$('districtCount').textContent=rows.length+' / '+districts.length+' 区'};
async function command(action,params={},confirmed=false){
 const r=await fetch('/api/command',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+$('token').value},
  body:JSON.stringify({command:{action,...params},confirmed})});
 const value=await r.json();if(!r.ok||!value.ok)throw Error(value.error??'候选请求失败');return value.value;
}
let shardScopeEpoch=null,shardGeneration=0,expectedShardScope=null;
// Same-origin local console tabs share one server-side selected scope. A
// notification carries no token, pin, geometry or owner data; it only clears
// other tabs' display/cache. Independent sessions use independent consoles.
const scopeChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('xl-map-candidate-scope-clear-v1'):null;
const notifyScopeChange=()=>scopeChannel?.postMessage('clear-scope');
scopeChannel?.addEventListener('message',e=>{if(e.data==='clear-scope')clearShardScope()});
let footwayCache=new Map(),footwayBytes=0,footwayGeneration=0,footwayAbort=null;
function clearFootway({door=false,cache=true}={}){
 footwayGeneration++;footwayAbort?.abort();footwayAbort=null;if(cache){footwayCache.clear();footwayBytes=0}
 if(door)$('footwayDoor').value='';
 $('footwayStatus').textContent='尚未读取；实际导航未知。';
 for(const key of ['footwayPoint','footwayRun','footwayGap'])$(key).textContent='未知';
 $('footwayVisual').textContent='未读取；非导航';$('footwayDetail').textContent='';
}
function putFootwayCache(key,value,etag){
 const size=new TextEncoder().encode(JSON.stringify(value)).length,old=footwayCache.get(key);
 if(old){footwayCache.delete(key);footwayBytes-=old.bytes}
 if(size>512*1024)return;
 footwayCache.set(key,{value,etag,bytes:size});footwayBytes+=size;
 while(footwayCache.size>8||footwayBytes>512*1024){const first=footwayCache.keys().next().value;footwayBytes-=footwayCache.get(first).bytes;footwayCache.delete(first)}
}
function renderFootway(v,door){
 $('footwayStatus').textContent='原owner静态状态：'+v.status+(v.reason?' / '+v.reason:'')+'；实际导航未知';
 if(!door){output('footwayDetail',{mode:v.mode,status:v.status,reason:v.reason,scope:v.scope,sourcePin:v.sourcePin,sourcePointDistrictReviewDigest:v.sourcePointDistrictReviewDigest,districtContinuityDigest:v.districtContinuityDigest,sampleOnly:v.sampleOnly});return}
 $('footwayPoint').textContent=v.pointEvidence?'已核原静态单点 / '+v.pointEvidence.distanceMetres+' 米':'原单点未知';
 $('footwayRun').textContent=v.runEvidence?'已核原连续静态区间 '+v.runEvidence.run.join('–')+'（原world单位）':'原完整连续区间未知';
 $('footwayGap').textContent=v.oldFullRunUnknown?'旧完整区间未知；独立子段 '+(v.survivingSubrunEvidence?.intervals??[]).map(x=>x.interval.join('–')+' '+x.status).join(' / '):'无此原缺口证据；不推断通行';
 $('footwayVisual').textContent=v.visualReview?'候选标线阻塞；非导航 / '+v.visualReview.reason:'未核此候选标线；非导航';
 // Do not render the owner's static path as a route or navigation graphic.
 output('footwayDetail',{sourcePin:v.sourcePin,id:v.id,requestedMode:v.requestedMode,status:v.status,reason:v.reason,queryDigest:v.queryDigest,
  pointProofDigest:v.pointEvidence?.proofDigest??null,runReviewDigest:v.runEvidence?.reviewDigest??null,oldGapReviewDigest:v.oldGapReviewDigest??null,
  visualReviewDigest:v.visualReview?.reviewDigest??null,path:null,actualAccessPermission:null,actualTravelTime:null,formalArrival:false,activationEligible:false});
}
async function readFootway(door){
 const selection=shardClient.readSelection(),scope=expectedShardScope;
 clearFootway({cache:false});const generation=footwayGeneration;footwayAbort=new AbortController();const signal=footwayAbort.signal;
 if(!selection||!scope||scope.districtId!==$('district').value||selection.districtId!==scope.districtId)throw Error('先读取当前区精确分片与层pin');
 if(door&&(!spatialSelected||spatialSelected.kind!=='public-entrance'||spatialSelected.id!==$('footwayDoor').value))throw Error('先选择本页原公开门');
 const shard=selection.shards.find(s=>s.districtId===scope.districtId);if(!shard)throw Error('缺当前原区摘要');
 const verifyScope=async()=>{
  const r=await fetch('/api/shard-source-pin',{headers:{authorization:'Bearer '+$('token').value},cache:'no-store',signal});if(!r.ok)throw Error('原层授权已变化');
  const v=await r.json();if(generation!==footwayGeneration||expectedShardScope!==scope||v.accessEpoch!==scope.accessEpoch||v.layerPin?.layerPinDigest!==scope.layerPin?.layerPinDigest)throw Error('原layer scope已变化');
 };
 try{
  const q={accessEpoch:scope.accessEpoch,layerPinDigest:scope.layerPin.layerPinDigest,districtId:scope.districtId,mode:$('footwayMode').value,sourceRevision:scope.pin.sourceRevision,manifestDigest:scope.pin.manifestDigest,registryDigest:scope.layerPin.source.registryDigest,shardDigest:shard.digest};
  if(door)Object.assign(q,{id:$('footwayDoor').value,axis:$('footwayAxis').value,side:$('footwaySide').value,runFrom:$('footwayFrom').value,runTo:$('footwayTo').value});
  const key='/shadow-footway-evidence/'+(door?'door':'district')+'?'+new URLSearchParams(q),prior=footwayCache.get(key),headers={authorization:'Bearer '+$('token').value};
  if(prior)headers['if-none-match']=prior.etag;
  await verifyScope();const response=await fetch(key,{headers,cache:'no-store',signal});await verifyScope();
  let value;
  const etag=response.headers.get('etag');
  if(response.status===304){if(!prior||etag!==prior.etag)throw Error('不匹配原B条件读取');value=prior.value}
  else if(response.status===200){value=await response.json();if(!/^"[a-f0-9]{64}"$/.test(etag??''))throw Error('缺原B ETag')}
  else throw Error('原B source 未核 / 拒绝：'+response.status);
  await verifyScope();
  if(value?.activationEligible!==false||value.recommendationEligible!==false||value.actualAccessPermission!==null||value.actualTravelTime!==null||door&&(value.path!==null||value.id!==q.id))throw Error('原B结果不属于只读静态证据');
  putFootwayCache(key,value,etag);renderFootway(value,door);
 }catch(error){if(generation===footwayGeneration){clearFootway();$('footwayStatus').textContent='拒绝 / 原证据未知：'+error.message}throw error}
}
click('footwayUseSelected',async()=>{if(spatialSelected?.kind!=='public-entrance')throw Error('先在本页选择原公开门');clearFootway();$('footwayDoor').value=spatialSelected.id});
click('footwayDistrict',()=>readFootway(false));click('footwayRead',()=>readFootway(true));
for(const key of ['footwayMode','footwayAxis','footwaySide','footwayFrom','footwayTo'])$(key).addEventListener('change',()=>clearFootway({cache:false}));
function renderShardScope(value){
 $('shardRows').replaceChildren(...(value?.shards??[]).map(row=>{
   const el=document.createElement('li');el.textContent=row.districtId;el.dataset.digest=row.digest;return el
 }));
 $('shardLayerPin').textContent=value?JSON.stringify(expectedShardScope?.layerPin??null,null,2):'';
 $('shardStatus').textContent=value?'已读取 '+value.shards.length+' 个原分片；版本 '+value.pin.sourceRevision+'；实际导航未知':'尚未读取。';
}
const shardClient=createPinnedShardClient({
 readHeaders:()=>({authorization:'Bearer '+$('token').value}),
 readCurrentPin:async()=>{
   const r=await fetch('/api/shard-source-pin',{headers:{authorization:'Bearer '+$('token').value},cache:'no-store'});
   if(!r.ok)throw Error('原分片授权或选定版本已变化');const v=await r.json();if(!expectedShardScope||v.accessEpoch!==expectedShardScope.accessEpoch||v.districtId!==expectedShardScope.districtId||v.destinationDistrictId!==expectedShardScope.destinationDistrictId||v.layerPin?.layerPinDigest!==expectedShardScope.layerPin?.layerPinDigest)throw Error('原分片选择已变化');shardScopeEpoch=v.accessEpoch;return v.pin;
 },
 readAccessEpoch:()=>shardScopeEpoch,
 onChange:renderShardScope
});
function clearShardScope(){shardGeneration++;shardScopeEpoch=null;expectedShardScope=null;shardClient.clear();clearFootway({door:true})}
for(const id of ['district','shardDestination','version','token'])$(id).addEventListener(id==='token'?'input':'change',clearShardScope);
async function clearExactServerScope(expectedAccessEpoch){
 if(!expectedAccessEpoch)return;
 const result=await command('shardClientClearIfCurrent',{expectedAccessEpoch});if(result.cleared)notifyScopeChange();
}
$('shardClear').addEventListener('click',async()=>{const expected=expectedShardScope?.accessEpoch;clearShardScope();try{await clearExactServerScope(expected)}catch{/* no local geometry remains */}});
click('shardLoad',async()=>{
 const g=++shardGeneration;renderShardScope(null);clearFootway({cache:false});
 try{
  const destinationDistrictId=$('shardDestination').value||null;
  const priorEpoch=shardScopeEpoch,scope=await command('shardClientScope',{destinationDistrictId});
  if(g!==shardGeneration||scope.districtId!==$('district').value||scope.destinationDistrictId!==destinationDistrictId){await clearExactServerScope(scope.accessEpoch);throw Error('原分片选择已改变')}
  expectedShardScope=scope;shardScopeEpoch=scope.accessEpoch;if(scope.accessEpoch!==priorEpoch){clearFootway({door:true});notifyScopeChange()}
  await shardClient.select({districtId:scope.districtId,destinationDistrictId});
 }catch(error){if(g===shardGeneration){clearShardScope();$('shardStatus').textContent='拒绝 / 未完成：'+error.message}throw error}
});
function click(id,fn){$(id).addEventListener('click',async()=>{if(busy)return;busy=true;status('处理中：'+id);
 try{if(id!=='connect'&&!connected)throw Error('请先连接本地会话');await fn();status('完成：'+id)}
 catch(e){status('拒绝 / 未完成：'+e.message)}finally{busy=false}})}
function showReceipt(r){$('handoffStage').value=r.stageId;$('stageId').value=r.stageId;$('snapshot').value=r.candidateSnapshotDigest;output('candidatePlan',r)}
async function reloadDistricts(){districts=(await command('districts')).districts;renderDistricts();
 const old=$('shardDestination').value;fill('shardDestination',[{label:'无',value:''},...districts.map(r=>({label:r.districtId+' / '+r.cityId,value:r.districtId}))]);if(districts.some(r=>r.districtId===old))$('shardDestination').value=old;
}
function clearSelection(){ $('disclosureView').textContent='';clearShardScope();clearAreaReview(true);clearOverlay();fill('overlayOwnerId',[]);clearSpatialPage(true);fill('object',[]);fill('candidate',[]);fill('ownerReviewLink',[]);$('ownerReview').textContent='';$('source').textContent='';$('candidatePlan').textContent='';$('confirm').checked=false}
click('connect',async()=>{
 clearShardScope();clearAreaReview(true);clearSpatialPage(true);
 const versions=await command('versions');const view=await command('status');connected=true;
 fill('version',versions.versions.map(r=>({label:r.key+(r.current?'（当前）':'（只读）'),value:r.key})));
 $('version').value=view.version;for(const k of ['prepareBinding','commitBinding','readBinding','bindingPage','bindingReviews','bindingReviewRead','bindingRollback'])$(k).disabled=!view.registryBindingAvailable;for(const k of ['handoffPointer','handoffReport','handoffExport'])$(k).disabled=!view.activationHandoffAvailable;for(const k of ['packageCreate','packageRead','packageCompare','packageExport'])$(k).disabled=!view.handoffPackagesAvailable;for(const k of ['spatialIndex','spatialLoad','spatialNext','spatialZoomObject','spatialZoomIn','spatialZoomOut','spatialReset'])$(k).disabled=!view.spatialReviewAvailable;$('spatialFilter').disabled=!view.spatialReviewAvailable;for(const k of ['areaIndex','areaUseSelected','areaSummary','areaBuildingId'])$(k).disabled=!view.buildingAreaReviewAvailable;for(const k of ['overlayBound','overlaySummary','overlayOwnerList','overlayOwner','overlayBase','overlayCandidate','overlayBoth','overlayWithdraw'])$(k).disabled=!view.spatialComparisonAvailable;for(const k of ['shardDestination','shardLoad','shardClear'])$(k).disabled=!view.shardClientAvailable;for(const k of ['footwayUseSelected','footwayMode','footwayAxis','footwaySide','footwayFrom','footwayTo','footwayDistrict','footwayRead'])$(k).disabled=!view.footwayEvidenceAvailable;$('listReviews').disabled=!view.ownerReviewsAvailable;$('readReview').disabled=!view.ownerReviewsAvailable;$('disclosurePreflight').disabled=!view.disclosurePreflightAvailable;await reloadDistricts();
 if(view.districtId)$('district').value=view.districtId;
 if(view.phase==='staged')showReceipt(await command('receipt'));
 if(view.bindingDigest){$('bindingDigest').value=view.bindingDigest;output('bindingReview',await command('readRegistryBinding',{bindingDigest:view.bindingDigest}));}
});
click('versionSelect',async()=>{clearShardScope();clearAreaReview(true);clearSpatialPage(true);$('spatialIndexSummary').textContent='';await command('selectVersion',{key:$('version').value});notifyScopeChange();clearSelection();await reloadDistricts()});
$('districtFilter').addEventListener('input',renderDistricts);
click('districtSelect',async()=>{clearShardScope();clearAreaReview(true);clearSpatialPage(true);const r=await command('selectDistrict',{districtId:$('district').value});notifyScopeChange();clearSelection();output('source',r)});
async function list(offset){const r=await command('objects',{kind:$('kind').value,offset});nextOffset=r.nextOffset;fill('object',r.records.map(x=>({label:x.id,value:x.id})));output('source',{districtId:r.districtId,total:r.total,offset:r.offset,nextOffset:r.nextOffset})}
click('listObjects',()=>list(0));click('nextPage',async()=>{if(nextOffset===null)throw Error('无下一页');await list(nextOffset)});
click('objectSelect',async()=>{clearShardScope();output('source',await command('selectObject',{kind:$('kind').value,id:$('object').value}));notifyScopeChange();fill('candidate',[])});
click('listReviews',async()=>{const r=await command('ownerReviews');fill('ownerReviewLink',r.links.map(x=>({label:x.owner+' / '+x.label,value:x.linkId})))});
click('readReview',async()=>output('ownerReview',await command('ownerReview',{linkId:$('ownerReviewLink').value})));
click('listCandidates',async()=>{const r=await command('candidates');fill('candidate',r.candidates.map(c=>({label:c.owner+' / '+c.candidateId+' / '+c.evidenceDigest,value:c.candidateId})))});
click('plan',async()=>{if(!$('requestId').value)$('requestId').value='ui-'+crypto.randomUUID();output('candidatePlan',await command('choose',{candidateId:$('candidate').value,requestId:$('requestId').value}));$('confirm').checked=false});
click('validate',async()=>output('candidatePlan',await command('validate')));
for(const action of ['stage','retry'])click(action,async()=>{if(!$('confirm').checked)throw Error('必须明确确认临时候选暂存');clearShardScope();showReceipt(await command(action,{},true));notifyScopeChange();$('confirm').checked=false});
click('cancel',async()=>{clearShardScope();await command('cancel');notifyScopeChange();clearSelection();$('requestId').value=''});
click('snapshotDistrict',async()=>output('review',await command('snapshotDistrict',{snapshotDigest:$('snapshot').value})));
click('snapshotObject',async()=>output('review',await command('snapshotObject',{snapshotDigest:$('snapshot').value,id:$('snapshotId').value})));
click('archive',async()=>output('review',await command('archiveById',{stageId:$('stageId').value})));
click('rollback',async()=>output('review',await command('rollbackById',{stageId:$('stageId').value})));

function showBinding(value){$('overlayBinding').value=value.bindingDigest;$('handoffBinding').value=value.bindingDigest;if(value.receipt)$('handoffPin').value=value.receipt.lifecyclePin;$('bindingDigest').value=value.bindingDigest;output('bindingReview',value)}
click('prepareBinding',async()=>{clearShardScope();showBinding(await command('prepareRegistryBinding'));notifyScopeChange();$('confirmBinding').checked=false});
click('commitBinding',async()=>{if(!$('confirmBinding').checked)throw Error('必须明确确认临时候选公共引用');clearShardScope();showBinding(await command('commitRegistryBinding',{bindingDigest:$('bindingDigest').value},true));notifyScopeChange();$('confirmBinding').checked=false});
click('readBinding',async()=>{clearShardScope();showBinding(await command('readRegistryBinding',{bindingDigest:$('bindingDigest').value}));notifyScopeChange()});
const bindingQuery=()=>({bindingDigest:$('bindingDigest').value,districtId:$('bindingDistrict').value||$('district').value,side:$('bindingSide').value});
click('bindingPage',async()=>output('bindingReview',await command('boundRegistryDistrict',bindingQuery())));
click('bindingReviews',async()=>{const value=await command('boundRegistryReview',bindingQuery());fill('bindingOwnerLink',value.links.map(x=>({label:x.owner+' / '+x.label,value:x.linkId})));output('bindingReview',value)});
click('bindingReviewRead',async()=>output('bindingReview',await command('boundRegistryReviewRead',{...bindingQuery(),linkId:$('bindingOwnerLink').value})));
click('bindingRollback',async()=>output('bindingReview',await command('registryRollback',{bindingDigest:$('bindingDigest').value})));

click('disclosurePreflight',async()=>{const value=await command('disclosurePreflight',{requestedAction:$('disclosureAction').value});output('disclosureView',value)});
click('handoffPointer',async()=>{const value=await command('handoffPointer');$('handoffPin').value=value.lifecyclePin;output('handoffView',value)});
click('handoffReport',async()=>{lastHandoff=await command('handoffReport',{stageId:$('handoffStage').value,
  bindingDigest:$('handoffBinding').value||null,expectedLifecyclePin:$('handoffPin').value,expectedReportDigest:$('handoffPrevious').value||null});
  $('handoffPrevious').value=lastHandoff.reportDigest;output('handoffView',lastHandoff)});
click('handoffExport',async()=>{
 if(!lastHandoff)throw Error('请先重新核对候选报告');
 const old=lastHandoff;
 if($('handoffStage').value!==old.scope.stageId||($('handoffBinding').value||null)!==old.scope.registry.bindingDigest||$('handoffPin').value!==old.scope.registry.expectedLifecyclePin)throw Error('报告输入已改变，请重新核对');
 const fresh=await command('handoffReport',{stageId:old.scope.stageId,bindingDigest:old.scope.registry.bindingDigest,
   expectedLifecyclePin:old.scope.registry.expectedLifecyclePin,expectedReportDigest:old.reportDigest});
 lastHandoff=fresh;$('handoffPrevious').value=fresh.reportDigest;output('handoffView',fresh);
 if(fresh.previousReviewMatches!==true)throw Error('原报告已变更，请审阅新结果后重新导出');
 const downloadable=lastHandoff.scope.disclosureReview?{schema:'xl-map-02-local-review-handoff-aggregate-export-v1',reportDigest:lastHandoff.reportDigest,disclosureReview:lastHandoff.scope.disclosureReview,
  blockerCodes:[...new Set(lastHandoff.blockers.map(b=>b.code))].sort(),aggregateOnly:true,publicationApproved:false,externalDisclosureApproved:false,formalPublishAuthorized:false,activationEligible:false}:lastHandoff;
 const blob=new Blob([JSON.stringify(downloadable,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download='candidate-handoff-'+lastHandoff.reportDigest+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});

const receiptStatusLabel={'formal-acceptance-verified':'原正式验收回执已核','candidate-evidence-only':'仅候选研究证据','owner-blocked':'原持有方阻塞','missing-original-receipt':'缺原持有方回执','unverified-or-stale-receipt':'回执未核或过期','ambiguous-original-receipts':'原回执冲突'};
const authorityLabel={'map-owner':'地图原持有方','rights-holder':'原地址与权利持有方',publisher:'正式发布方',H:'独立验收 H',B:'道路与交通 B',C:'住宅 C',D:'非住宅 D',E:'容量与经济 E',F:'视觉 F'};
function showPackage(value){
 $('packageDigest').value=value.packageDigest;
 const t=value.totals;
 $('packageSummary').textContent='历史候选交接包 · '+value.status+'；原权威 '+t.authorities+'，正式原回执 '+t.formalVerified+'，仅候选 '+t.candidateOnly+'，未获正式验收 '+t.notFormallyAccepted+'，阻塞 '+t.blockerCount+'；签署路径清单 '+t.signedInventoryCount+'（不等于当前签署已核）';
 const rows=value.visibleReceipts.map(r=>[authorityLabel[r.authority]??r.authority,receiptStatusLabel[r.status]??r.status,[r.evidenceDigest??'原回执缺失',...r.originalReviews.map(x=>x.stage+': '+x.reason)].join(' / ')]);
 for(const p of value.visiblePriorEvidence)rows.push([p.authority,'旧snapshot候选研究（非当前验收）',p.stage+': '+p.reason]);
 const nodes=rows.map(r=>{const tr=document.createElement('tr');for(const x of r){const td=document.createElement('td');td.textContent=x;tr.appendChild(td)}return tr});
 $('packageRows').replaceChildren(...nodes);
 const p=value.publisherRequest;
 $('packagePublisherSummary').textContent='当前正式整合版本 '+(p.currentIntegrationRelease??'未知')+' / '+(p.currentIntegrationRevision??'未知')+'；当期 worker SHA '+(p.currentWorkerSha256??'待原发布方提供')+'；实际签署已核 '+p.verifiedSignedAssetCount+' / 66；制品 '+p.artifactDisposition+(p.observedUpstreamRelease?'；已观察上游'+p.observedUpstreamRelease.release+'公开部署回执，worker缩写 '+p.observedUpstreamRelease.workerShaPrefix+'（非当前完整pin、非A候选批准）':'');
 $('packageBlockers').replaceChildren(...value.visibleBlockers.map(x=>{const li=document.createElement('li');li.textContent=(authorityLabel[x.authority]??x.authority??'版本/制品')+'：'+x.code;return li}));
 output('packagePublisher',{publisherRequest:p,visibleBlockers:value.visibleBlockers});
 $('packageInventory').replaceChildren(...value.signedInventory.map(x=>{const li=document.createElement('li');li.textContent=x.path+' · '+x.status;return li}));
}
click('packageCreate',async()=>{if(!lastHandoff)throw Error('请先重新核对报告');
 const r=lastHandoff;
 if($('handoffStage').value!==r.scope.stageId||($('handoffBinding').value||null)!==r.scope.registry.bindingDigest||$('handoffPin').value!==r.scope.registry.expectedLifecyclePin)throw Error('报告输入已改变，请重新核对');
 const created=await command('handoffPackageCreate',{stageId:r.scope.stageId,bindingDigest:r.scope.registry.bindingDigest,
  expectedLifecyclePin:r.scope.registry.expectedLifecyclePin,expectedReportDigest:r.reportDigest});
 $('packageDigest').value=created.packageDigest;showPackage(await command('handoffPackageRead',{packageDigest:created.packageDigest,filter:$('packageFilter').value}));
});
click('packageRead',async()=>showPackage(await command('handoffPackageRead',{packageDigest:$('packageDigest').value,filter:$('packageFilter').value})));
click('packageCompare',async()=>{const value=await command('handoffPackageCompare',{beforePackageDigest:$('packagePrevious').value,afterPackageDigest:$('packageDigest').value});
 $('packageDiffSummary').textContent=(value.sameStage?'同一原stage':'不同原stage')+'；阻塞 '+value.beforeTotals.blockerCount+' → '+value.afterTotals.blockerCount+'；回执变化 '+value.receiptChanges.length+'：'+value.receiptChanges.map(x=>x.authority+' '+(x.before?.status??'无')+' → '+(x.after?.status??'无')).join('；');output('packageDiff',value)});
click('packageExport',async()=>{const saved=await command('handoffPackageExport',{packageDigest:$('packageDigest').value});const blob=new Blob([JSON.stringify(saved,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='historical-candidate-handoff-'+saved.packageDigest+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});

const SVG_NS='http://www.w3.org/2000/svg';
function svgEl(tag,attrs={}){const el=document.createElementNS(SVG_NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el}
const geoPath=(poly)=>poly.map(r=>r.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' ')+' Z').join(' ');
function makeShape(g,klass,radius){
 if(g.type==='Polygon'||g.type==='MultiPolygon')return svgEl('path',{d:(g.type==='Polygon'?[g.coordinates]:g.coordinates).map(geoPath).join(' '),'fill-rule':'evenodd',class:klass});
 if(g.type==='LineString')return svgEl('polyline',{points:g.coordinates.map(p=>p.join(',')).join(' '),class:klass});
 if(g.type==='Rectangle')return svgEl('rect',{x:g.coordinates[0],y:g.coordinates[1],width:g.coordinates[2],height:g.coordinates[3],class:klass});
 if(g.type==='Point')return svgEl('circle',{cx:g.coordinates[0],cy:g.coordinates[1],r:radius,class:klass});
 throw Error('未知显示几何');
}
function setSpatialBox(box){
 const graph=$('spatialGraph');spatialCurrentBox=box;graph.setAttribute('viewBox',box.join(' '));
 for(const el of graph.querySelectorAll('circle'))el.setAttribute('r',String(Math.max(box[2],box[3])*.005));
 $('spatialScale').textContent='视域 '+(box[2]*1000).toFixed(1)+'m × '+(box[3]*1000).toFixed(1)+'m；仅显示缩放，原几何未改。';
}
function clearSpatialPick(restoreDetail=true){
 clearFootway({door:true});
 if(spatialSelected&&$('overlayId').value===spatialSelected.id)$('overlayId').value='';
 for(const g of $('spatialGraph').querySelectorAll('.spatial-feature')){g.removeAttribute('data-selected');g.setAttribute('aria-pressed','false')}
 spatialSelected=null;
 if(restoreDetail&&spatialPageDetail)output('spatialObject',spatialPageDetail);
}
function renderSpatialChoices(){
 const filter=$('spatialFilter').value.trim(),lower=filter.toLowerCase(),choice=$('spatialChoice');
 const entries=[...spatialEntries.values()].filter(e=>e.id.toLowerCase().includes(lower));
 const previous=choice.value;fill('spatialChoice',[{label:spatialPageInfo?'请选择本页原ID':'先读取原对象页',value:''},...entries.map(e=>({label:e.id+(e.group?' · '+e.kind:' · 原ID已读，坐标未知'),value:e.id}))]);
 const exact=entries.find(e=>e.id===filter);
 if(spatialSelected&&entries.some(e=>e.id===spatialSelected.id))choice.value=spatialSelected.id;
 else if(exact)choice.value=exact.id;
 else if(entries.some(e=>e.id===previous))choice.value=previous;
 choice.disabled=!spatialPageInfo||entries.length===0;$('spatialChoose').disabled=!spatialPageInfo||!choice.value;
 if(!spatialPageInfo){$('spatialChoiceInfo').textContent='尚未读取原对象页；不查询未读页。';return}
 const {offset,total,recordCount}=spatialPageInfo,range=recordCount?String(offset+1)+'–'+String(offset+recordCount):'0';
 $('spatialChoiceInfo').textContent=(entries.length?'本页匹配 '+entries.length+' / 已读 '+recordCount+' 个原ID。':filter?'本页未找到该原ID；未读页未知。':'本页无原ID。')+
   ' 已读原目录 '+range+' / '+total+'。筛选只改变选择列表，不隐藏原图形。'+(spatialNextOffset!==null?' 可用“下一页原地图对象”继续读取。':' 当前没有下一页；未查其它页/区，不代表全国不存在。');
}
function selectSpatial(f,group){
 clearSpatialPick(false);spatialSelected=f;$('overlayId').value=f.id;if(['building','development-site'].includes(f.kind))$('overlayKind').value=f.kind;
 group.setAttribute('data-selected','true');group.setAttribute('aria-pressed','true');output('spatialObject',f);
 if(![...$('spatialChoice').options].some(o=>o.value===f.id)){$('spatialFilter').value=f.id;renderSpatialChoices()}
 $('spatialChoice').value=f.id;$('spatialChoose').disabled=false;
 $('spatialChoiceInfo').textContent='已精确选中本页 '+f.kind+' / '+f.id+'；原几何和源摘要未改变。可缩放至此对象。';
}
function clearSpatialPage(resetFilter=false){
 spatialGeneration++;clearSpatialPick(false);spatialEntries=new Map();spatialPageInfo=null;spatialPageDetail=null;
 $('spatialGraph').replaceChildren();$('spatialMeta').textContent='';$('spatialObject').textContent='';
 spatialNextOffset=null;spatialFullBox=null;spatialCurrentBox=null;$('spatialScale').textContent='';
 if(resetFilter)$('spatialFilter').value='';
 renderSpatialChoices();
}
$('spatialFilter').addEventListener('input',()=>{
 const query=$('spatialFilter').value.trim();
 if(spatialSelected&&(!spatialSelected.id.toLowerCase().includes(query.toLowerCase())||spatialEntries.has(query)&&query!==spatialSelected.id))clearSpatialPick();
 else if(!spatialSelected&&spatialPageDetail)output('spatialObject',spatialPageDetail);
 renderSpatialChoices();
});
$('spatialFilter').addEventListener('keydown',e=>{if(e.key==='Enter'&&!$('spatialChoose').disabled){e.preventDefault();$('spatialChoose').click()}});
$('spatialChoice').addEventListener('change',()=>{if(spatialSelected&&spatialSelected.id!==$('spatialChoice').value)clearSpatialPick();else if(!spatialSelected&&spatialPageDetail)output('spatialObject',spatialPageDetail);$('spatialChoose').disabled=!$('spatialChoice').value});
$('spatialKind').addEventListener('change',()=>clearSpatialPage(true));
$('spatialLimit').addEventListener('change',()=>clearSpatialPage(false));
click('spatialChoose',async()=>{
 const entry=spatialEntries.get($('spatialChoice').value);
 if(!spatialPageInfo||!entry)throw Error('该原ID不在已读页；请先实际读取该页');
 if(!entry.group){
   clearSpatialPick(false);
   output('spatialObject',{id:entry.id,kind:entry.kind,status:entry.status,sourceGeometry:null,activationEligible:false});
   $('spatialChoiceInfo').textContent='本页已读取 '+entry.id+' 原ID，但原坐标未知；不推测位置、不能缩放。';return;
 }
 selectSpatial(entry.feature,entry.group);
});
function renderSpatial(value){
 const graph=$('spatialGraph'),[minX,minY,maxX,maxY]=value.extentKm,span=Math.max(maxX-minX,maxY-minY),pad=span*.04,radius=span*.005;
 clearSpatialPick(false);spatialEntries=new Map();
 spatialFullBox=[minX-pad,minY-pad,maxX-minX+2*pad,maxY-minY+2*pad];graph.replaceChildren(makeShape(value.boundary,'spatial-boundary',radius));setSpatialBox(spatialFullBox);
 for(const f of value.features){
   const group=svgEl('g',{class:'spatial-feature','data-object-id':f.id,tabindex:'0',role:'button','aria-label':f.kind+' '+f.id,'aria-pressed':'false'});
   const title=svgEl('title');title.textContent=f.kind+' / '+f.id;group.appendChild(title);
   const shape=makeShape(f.geometryKm,f.kind==='road-segment'?'spatial-road':'spatial-object',radius);group.appendChild(shape);
   if(f.geometryKm.type==='Rectangle'){const [x,y,w,h]=f.geometryKm.coordinates;group.appendChild(svgEl('circle',{cx:x+w/2,cy:y+h/2,r:radius,class:'spatial-select-marker'}))}
   group.addEventListener('click',()=>selectSpatial(f,group));group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectSpatial(f,group)}});
   graph.appendChild(group);spatialEntries.set(f.id,{id:f.id,kind:f.kind,feature:f,group});
 }
 for(const f of value.unresolved)spatialEntries.set(f.id,{id:f.id,kind:f.kind,status:f.status,group:null});
 spatialNextOffset=value.nextOffset;
 spatialPageInfo={offset:value.offset,total:value.total,recordCount:value.features.length+value.unresolved.length};
 spatialPageDetail={sourceRevision:value.pin.revision,registryDigest:value.pin.registryDigest,shardDigest:value.shardDigest,unresolved:value.unresolved,sourceCompleteness:false};
 $('spatialMeta').textContent='原区 '+value.districtId+' · '+value.kind+' · 本页图形 '+value.features.length+' / 原目录 '+value.total+'；未核坐标 '+value.unresolved.length+'；行政候选范围 '+(value.candidateBoundaryM2/1e6).toFixed(2)+' km²，非正式地块/楼层面积';
 output('spatialObject',spatialPageDetail);renderSpatialChoices();
}
click('spatialIndex',async()=>{let value;try{value=await command('spatialIndex')}catch(e){$('spatialIndexSummary').textContent='';throw e}$('spatialIndexSummary').textContent=value.stateCount+' 州 / '+value.cityCount+' 市 / '+value.districtCount+' 区；原source '+value.pin.revision+'；当前正式integration '+(value.integrationBaseline?.release??'未知')+' '+(value.integrationBaseline?.revision??'')+'（图非正式）'});
async function spatialPage(offset){
 const generation=spatialGeneration,kind=$('spatialKind').value,limit=Number($('spatialLimit').value);
 try{
   const value=await command('spatialDistrict',{kind,offset,limit});
   if(generation!==spatialGeneration||kind!==$('spatialKind').value||limit!==Number($('spatialLimit').value))throw Error('原地图选择已变；请读取当前页');
   renderSpatial(value);
 }catch(e){clearSpatialPage(false);throw e}
}
click('spatialLoad',()=>spatialPage(0));click('spatialNext',async()=>{if(spatialNextOffset===null)throw Error('无下一页原source对象');await spatialPage(spatialNextOffset)});

function geoExtent(g){
 if(g.type==='Rectangle'){const [x,y,w,h]=g.coordinates;return [x,y,x+w,y+h]}
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 const visit=x=>{if(Array.isArray(x)&&x.length===2&&x.every(Number.isFinite)){minX=Math.min(minX,x[0]);minY=Math.min(minY,x[1]);maxX=Math.max(maxX,x[0]);maxY=Math.max(maxY,x[1])}else for(const p of x)visit(p)};
 visit(g.coordinates);return [minX,minY,maxX,maxY];
}
click('spatialZoomObject',async()=>{if(!spatialSelected)throw Error('先选择原几何对象');
 const [a,b,c,d]=geoExtent(spatialSelected.geometryKm),span=Math.max(c-a,d-b,.04),pad=span*.75;
 setSpatialBox([a-pad,b-pad,c-a+2*pad,d-b+2*pad])
});
click('spatialReset',async()=>{if(!spatialFullBox)throw Error('先读取原区地图');setSpatialBox(spatialFullBox)});
function scaleSpatial(ratio){if(!spatialCurrentBox)throw Error('先读取原区地图');const [x,y,w,h]=spatialCurrentBox,nw=w*ratio,nh=h*ratio;
 if(Math.max(nw,nh)>Math.max(spatialFullBox[2],spatialFullBox[3])*5||Math.min(nw,nh)<.0001)throw Error('已达显示缩放上限');
 setSpatialBox([x+(w-nw)/2,y+(h-nh)/2,nw,nh])}
click('spatialZoomIn',async()=>scaleSpatial(.5));click('spatialZoomOut',async()=>scaleSpatial(2));

const areaNumber=n=>n===null||n===undefined?'未知':n.toFixed(3)+'㎡';
const variantLabels={'original-floor-classification':'原楼层分类（实际未核）','existing-envelope-reference':'原外廓内候选参照','unplaced-alternative':'未放置功能候选','unplaced-roof-addition':'未放置屋顶增层参考','unplaced-low-rise-campus':'未放置低层综合体候选','unplaced-stacked-campus':'未放置叠层综合体候选'};
const metricLabels={grossM2:'楼面参考',exteriorM2:'外廓面积',voidM2:'空洞',privateEnvelopeM2:'私有外框参考',privateClearM2:'私有净参考',functionalRoomM2:'功能房参考',commonM2:'公共面积参考',equipmentM2:'设备面积参考',trafficSubsetM2:'交通子集（不另加）',verticalCoreSubsetM2:'垂直交通子集（不另加）',unassignedM2:'未分配',rectangleUpperBoundM2:'原矩形上界（非实测）'};
function clearAreaFloor(){ $('areaFloorMeta').textContent='';$('areaFloorDetail').textContent='';$('areaFloorGraph').replaceChildren();$('areaFloorGraph').setAttribute('viewBox','0 0 1 1')}
function clearAreaReview(resetInput=false){
 areaSummaryView=null;areaChoices=[];areaIndexView=null;fill('areaFloor',[]);$('areaFloor').disabled=true;$('areaReadFloor').disabled=true;
 $('areaSummaryMeta').textContent='';$('areaVariantRows').textContent='';$('areaComparisonCards').replaceChildren();$('areaIndexMeta').textContent='';$('areaIndexDetail').textContent='';clearAreaFloor();
 if(resetInput)$('areaBuildingId').value='';
}
function clearAreaBuilding(){
 areaSummaryView=null;areaChoices=[];fill('areaFloor',[]);$('areaFloor').disabled=true;$('areaReadFloor').disabled=true;
 $('areaSummaryMeta').textContent='';$('areaVariantRows').textContent='';$('areaComparisonCards').replaceChildren();clearAreaFloor();
}
$('areaBuildingId').addEventListener('input',clearAreaBuilding);
$('areaFloor').addEventListener('change',clearAreaFloor);
click('areaIndex',async()=>{
 try{
   const v=await command('buildingAreaIndex');areaIndexView=v;
   $('areaIndexMeta').textContent=v.stateCount+' 州 / '+v.cityCount+' 市 / '+v.districtCount+' 区；公开源建筑 '+v.uniquePublicSourceBuildings+' 个，区引用 '+v.publicBuildingDistrictRefs+'；原实际总面积未知。';
   const d=v.districts.find(x=>x.districtId===$('district').value);output('areaIndexDetail',d??{publicPin:v.publicPin,scope:v.scope});
 }catch(e){$('areaIndexMeta').textContent='';$('areaIndexDetail').textContent='';throw e}
});
click('areaUseSelected',async()=>{if(spatialSelected?.kind!=='building')throw Error('先在原公开空间图选择building');$('areaBuildingId').value=spatialSelected.id;clearAreaBuilding()});
click('areaSummary',async()=>{
 clearAreaBuilding();const buildingId=$('areaBuildingId').value.trim();
 try{
   const v=await command('buildingAreaSummary',{buildingId});if(v.buildingId!==$('areaBuildingId').value.trim())throw Error('建筑选择已变');
   areaSummaryView=v;
   $('areaSummaryMeta').textContent=v.buildingId+'；原地图占地 '+areaNumber(v.originalFootprintM2)+'（非楼面/地籍）；实际总楼面、实际可用面积和权利未知。'+(v.owners.length?'':'无原owner楼层证据。');
   const rows=[];
   for(const o of v.owners){
     if(o.referenceAvailability){rows.push(o.owner+' / 原owner叠层方案不适用：原候选功能组未跨多层；非0楼面，不是正式建造结论。'+(o.referenceAvailability.lowRiseLinkStatus==='exact-original-owner-alternative-link-verified'?' 已核同一原低层引用。':''));continue}
     for(const a of o.variants){
     const g=a.referenceTotals.grossM2,n=a.referenceTotals.privateClearM2,f=a.referenceTotals.functionalRoomM2;
     if(a.scope!=='original-floor-classification'&&(g.completeCandidateReferenceTotalM2!==null||a.campusReference)){
       const card=document.createElement('article');card.className='area-reference-card';card.dataset.areaVariant=a.variantId;
       const title=document.createElement('h4');title.textContent=o.owner+' / '+(variantLabels[a.scope]??a.scope);card.appendChild(title);
       const item=text=>{const p=document.createElement('p');p.textContent=text;card.appendChild(p)};
       item('候选完整参考楼面 '+areaNumber(g.completeCandidateReferenceTotalM2));
       item('功能房参考 '+areaNumber(f.completeCandidateReferenceTotalM2)+'；参考层 '+a.floorRefs.length);
       if(a.campusReference){item('局部建筑占地 '+areaNumber(a.campusReference.buildingGroundM2));item('局部综合体外廓 '+areaNumber(a.campusReference.envelopeM2));item(a.buildings.length+' 候选栋；仅屋顶参考，不另算楼层。');if(a.pairedReferenceDelta)item('与精确原低层参考：楼面差 '+areaNumber(a.pairedReferenceDelta.grossM2)+'；建筑占地差 '+areaNumber(a.pairedReferenceDelta.buildingGroundM2)+'；外廓差 '+areaNumber(a.pairedReferenceDelta.envelopeM2))}
       item('不同候选不相加；实际可用未知。');$('areaComparisonCards').appendChild(card);
     }
     rows.push(o.owner+' / '+(variantLabels[a.scope]??a.scope)+'；已提供 '+a.floorRefs.length+' 层 / '+(a.expectedFloorCount??'未知')+'；'+
       '候选完整引用楼面 '+areaNumber(g.completeCandidateReferenceTotalM2)+'；已供楼面小计 '+areaNumber(g.suppliedSubtotalM2)+
       '；私有净参考 '+areaNumber(n.completeCandidateReferenceTotalM2)+'；功能房参考 '+areaNumber(f.completeCandidateReferenceTotalM2));
     if(a.campusReference){
       const c=a.campusReference;rows.push('仅局部候选地面：建筑占地 '+areaNumber(c.buildingGroundM2)+'；综合体外廓 '+areaNumber(c.envelopeM2)+'；内部通道 '+areaNumber(c.internalAccessM2)+'；未分配 '+areaNumber(c.unallocatedLocalReserveM2)+'；不同方案互斥，不与楼面相加。');
       for(const b of a.buildings)rows.push('  候选栋 '+b.candidateBuildingId+'；局部占地 '+areaNumber(b.groundReferenceM2)+'；参考层 '+b.floorRefs.length+'；屋顶参考 '+areaNumber(b.roofReference?.areaM2)+'（不计新增楼层，实际可用未知）');
     }
     for(const r of a.floorRefs)areaChoices.push({owner:o.owner,variantId:a.variantId,floorId:r.floorId,floorDigest:r.floorDigest,label:o.owner+' / '+(variantLabels[a.scope]??a.scope)+' / '+(r.candidateBuildingId?r.candidateBuildingId+' / ':'')+r.floorId});
   }
   }
   $('areaVariantRows').textContent=rows.join('\n');
   fill('areaFloor',areaChoices.map((r,i)=>({value:String(i),label:r.label})));$('areaFloor').disabled=!areaChoices.length;$('areaReadFloor').disabled=!areaChoices.length;
 }catch(e){clearAreaBuilding();throw e}
});
click('areaReadFloor',async()=>{
 clearAreaFloor();const v=areaSummaryView,r=areaChoices[Number($('areaFloor').value)];
 if(!v||!r||v.buildingId!==$('areaBuildingId').value.trim())throw Error('先读取当前原建筑与精确owner楼层引用');
 try{
   const result=await command('buildingAreaFloor',{buildingId:v.buildingId,owner:r.owner,variantId:r.variantId,floorId:r.floorId,expectedFloorDigest:r.floorDigest,expectedSummaryDigest:v.summaryDigest});
   if(areaSummaryView!==v||areaChoices[Number($('areaFloor').value)]!==r)throw Error('原楼层选择已变');
   $('areaFloorMeta').textContent=result.owner+' / '+(result.candidateBuildingId?result.candidateBuildingId+' / ':'')+result.floorId+'；'+(variantLabels[result.variantScope]??result.variantScope)+'；实际可用面积、权益未知。\n'+
     Object.entries(metricLabels).map(([k,label])=>label+' '+areaNumber(result.metrics[k])).join('；');
   if(result.publicGrossOutline){const g=result.publicGrossOutline,[a,b,c,d]=geoExtent(g),span=Math.max(c-a,d-b,0.001),pad=span*.08,el=$('areaFloorGraph');
     el.setAttribute('viewBox',[a-pad,b-pad,c-a+2*pad,d-b+2*pad].join(' '));el.appendChild(makeShape(g,'area-floor-outline',span*.005))}
   output('areaFloorDetail',result);
 }catch(e){clearAreaFloor();throw e}
});

function clearOverlay(){overlayCurrent=null;$('overlayGraph').replaceChildren();$('overlayMeta').textContent='';$('overlayDetail').textContent=''}
function renderOverlay(value){
 const graph=$('overlayGraph'),old=value.original?.geometryKm??null,next=value.candidate?.geometryKm??null,extents=[old,next].filter(Boolean).map(geoExtent);
 if(!extents.length)throw Error('原候选未提供几何');
 const minX=Math.min(...extents.map(x=>x[0])),minY=Math.min(...extents.map(x=>x[1])),maxX=Math.max(...extents.map(x=>x[2])),maxY=Math.max(...extents.map(x=>x[3]));
 const span=Math.max(maxX-minX,maxY-minY,.03),pad=span*.7,radius=span*.018;
 graph.setAttribute('viewBox',[minX-pad,minY-pad,maxX-minX+2*pad,maxY-minY+2*pad].join(' '));graph.replaceChildren(makeShape(value.originalBoundary,'spatial-boundary',radius));
 const a=svgEl('g',{id:'overlayBaseLayer'}),b=svgEl('g',{id:'overlayCandidateLayer'});
 if(old)a.appendChild(makeShape(old,'overlay-original',radius));
 if(next){
   if(value.candidate.geometryScope==='owner-components-not-verified-union'&&next.type==='MultiPolygon'){
     next.coordinates.forEach((coords,i)=>{const el=makeShape({...next,type:'Polygon',coordinates:coords},'overlay-candidate',radius);el.setAttribute('data-component-index',String(i));b.appendChild(el)});
   }else b.appendChild(makeShape(next,'overlay-candidate',radius));
 }
 const road=value.currentRoadReview;
 if(road?.conflictedPiecesKm)for(const g of road.conflictedPiecesKm){
   const el=makeShape(g,'overlay-road-conflict',radius);el.setAttribute('fill','#c22');el.setAttribute('fill-opacity','.8');el.setAttribute('stroke','#9b1c1c');el.setAttribute('stroke-width',String(radius*.25));b.appendChild(el);
 }
 graph.append(a,b);
 if(value.originalDoor)graph.append(svgEl('circle',{cx:value.originalDoor.pointKm[0],cy:value.originalDoor.pointKm[1],r:radius,class:'overlay-door'}));
 overlayCurrent=value;
 const oldArea=value.original?.sourceRectangleM2,newArea=value.candidate?.sourceRectangleM2??value.candidate?.componentAreaM2??value.ownerSuppliedCandidateAreaM2??null;
 $('overlayMeta').textContent='原 '+(oldArea===null||oldArea===undefined?'未知':oldArea.toFixed(3)+'㎡')+' / 候选 '+(newArea===null?'未提供真实外廓':newArea.toFixed(3)+'㎡')+
  '；仅原矩形或原owner组件面积，非正式地块/楼面；'+value.placement+(value.currentCandidateReference===false?'；历史只读':'')+'；正式导航未改变'+(road?'；历史C观察冲突：'+(value.observedConflict===null?'未知':value.observedConflict?'有':'未观察到')+'；'+(road.status==='blocked-current-independent-road-conflict'?'当前B独立复核阻塞：'+road.footwayHits+'/'+road.groundSamples+'原步道样本，'+road.sampledTileKeys.length+'原tile，车辆'+road.vehicleTests+'次（紧急通行未知）':'当前B独立复核未知'):'');
 if(value.finiteUnplacedReview){const f=value.finiteUnplacedReview;
  $('overlayMeta').textContent+='；有限原地面 '+f.groundSamples+' 样本 / 原车体 '+f.validHullPoses+' 姿态，有限未观察冲突≠实际通行；当前B独立审查待核；未安放 / 未暂存 / 权利与消防未知';
 }
 output('overlayDetail',value);
}
async function overlayCommand(action,params){try{renderOverlay(await command(action,params))}catch(e){clearOverlay();throw e}}
click('overlayBound',async()=>overlayCommand('spatialBoundComparison',{bindingDigest:$('overlayBinding').value,kind:$('overlayKind').value,id:$('overlayId').value}));
click('overlaySummary',async()=>output('overlayDetail',await command('spatialOwnerSummary')));
click('overlayOwnerList',async()=>{const r=await command('spatialOwnerList');fill('overlayOwnerId',r.links.map(x=>({label:x.owner+' / '+x.sourceId+' / '+x.candidateId,value:x.candidateId})));output('overlayDetail',r)});
click('overlayOwner',async()=>overlayCommand('spatialOwnerComparison',{candidateId:$('overlayOwnerId').value}));
for(const [id,baseShow,candidateShow] of [['overlayBase',true,false],['overlayCandidate',false,true],['overlayBoth',true,true]])click(id,async()=>{
 if(!overlayCurrent)throw Error('先读取精确候选叠层');
 $('overlayBaseLayer').setAttribute('display',baseShow?'inline':'none');$('overlayCandidateLayer').setAttribute('display',candidateShow?'inline':'none');
});
click('overlayWithdraw',async()=>clearOverlay());
