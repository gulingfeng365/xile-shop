const $=id=>document.getElementById(id);
let districts=[],nextOffset=null,busy=false,connected=false,lastHandoff=null;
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
function click(id,fn){$(id).addEventListener('click',async()=>{if(busy)return;busy=true;status('处理中：'+id);
 try{if(id!=='connect'&&!connected)throw Error('请先连接本地会话');await fn();status('完成：'+id)}
 catch(e){status('拒绝 / 未完成：'+e.message)}finally{busy=false}})}
function showReceipt(r){$('handoffStage').value=r.stageId;$('stageId').value=r.stageId;$('snapshot').value=r.candidateSnapshotDigest;output('candidatePlan',r)}
async function reloadDistricts(){districts=(await command('districts')).districts;renderDistricts()}
function clearSelection(){fill('object',[]);fill('candidate',[]);fill('ownerReviewLink',[]);$('ownerReview').textContent='';$('source').textContent='';$('candidatePlan').textContent='';$('confirm').checked=false}
click('connect',async()=>{
 const versions=await command('versions');const view=await command('status');connected=true;
 fill('version',versions.versions.map(r=>({label:r.key+(r.current?'（当前）':'（只读）'),value:r.key})));
 $('version').value=view.version;for(const k of ['prepareBinding','commitBinding','readBinding','bindingPage','bindingReviews','bindingReviewRead','bindingRollback'])$(k).disabled=!view.registryBindingAvailable;for(const k of ['handoffPointer','handoffReport','handoffExport'])$(k).disabled=!view.activationHandoffAvailable;$('listReviews').disabled=!view.ownerReviewsAvailable;$('readReview').disabled=!view.ownerReviewsAvailable;await reloadDistricts();
 if(view.districtId)$('district').value=view.districtId;
 if(view.phase==='staged')showReceipt(await command('receipt'));
 if(view.bindingDigest){$('bindingDigest').value=view.bindingDigest;output('bindingReview',await command('readRegistryBinding',{bindingDigest:view.bindingDigest}));}
});
click('versionSelect',async()=>{await command('selectVersion',{key:$('version').value});clearSelection();await reloadDistricts()});
$('districtFilter').addEventListener('input',renderDistricts);
click('districtSelect',async()=>{const r=await command('selectDistrict',{districtId:$('district').value});clearSelection();output('source',r)});
async function list(offset){const r=await command('objects',{kind:$('kind').value,offset});nextOffset=r.nextOffset;fill('object',r.records.map(x=>({label:x.id,value:x.id})));output('source',{districtId:r.districtId,total:r.total,offset:r.offset,nextOffset:r.nextOffset})}
click('listObjects',()=>list(0));click('nextPage',async()=>{if(nextOffset===null)throw Error('无下一页');await list(nextOffset)});
click('objectSelect',async()=>{output('source',await command('selectObject',{kind:$('kind').value,id:$('object').value}));fill('candidate',[])});
click('listReviews',async()=>{const r=await command('ownerReviews');fill('ownerReviewLink',r.links.map(x=>({label:x.owner+' / '+x.label,value:x.linkId})))});
click('readReview',async()=>output('ownerReview',await command('ownerReview',{linkId:$('ownerReviewLink').value})));
click('listCandidates',async()=>{const r=await command('candidates');fill('candidate',r.candidates.map(c=>({label:c.owner+' / '+c.candidateId+' / '+c.evidenceDigest,value:c.candidateId})))});
click('plan',async()=>{if(!$('requestId').value)$('requestId').value='ui-'+crypto.randomUUID();output('candidatePlan',await command('choose',{candidateId:$('candidate').value,requestId:$('requestId').value}));$('confirm').checked=false});
click('validate',async()=>output('candidatePlan',await command('validate')));
for(const action of ['stage','retry'])click(action,async()=>{if(!$('confirm').checked)throw Error('必须明确确认临时候选暂存');showReceipt(await command(action,{},true));$('confirm').checked=false});
click('cancel',async()=>{await command('cancel');clearSelection();$('requestId').value=''});
click('snapshotDistrict',async()=>output('review',await command('snapshotDistrict',{snapshotDigest:$('snapshot').value})));
click('snapshotObject',async()=>output('review',await command('snapshotObject',{snapshotDigest:$('snapshot').value,id:$('snapshotId').value})));
click('archive',async()=>output('review',await command('archiveById',{stageId:$('stageId').value})));
click('rollback',async()=>output('review',await command('rollbackById',{stageId:$('stageId').value})));

function showBinding(value){$('handoffBinding').value=value.bindingDigest;if(value.receipt)$('handoffPin').value=value.receipt.lifecyclePin;$('bindingDigest').value=value.bindingDigest;output('bindingReview',value)}
click('prepareBinding',async()=>{showBinding(await command('prepareRegistryBinding'));$('confirmBinding').checked=false});
click('commitBinding',async()=>{if(!$('confirmBinding').checked)throw Error('必须明确确认临时候选公共引用');showBinding(await command('commitRegistryBinding',{bindingDigest:$('bindingDigest').value},true));$('confirmBinding').checked=false});
click('readBinding',async()=>showBinding(await command('readRegistryBinding',{bindingDigest:$('bindingDigest').value})));
const bindingQuery=()=>({bindingDigest:$('bindingDigest').value,districtId:$('bindingDistrict').value||$('district').value,side:$('bindingSide').value});
click('bindingPage',async()=>output('bindingReview',await command('boundRegistryDistrict',bindingQuery())));
click('bindingReviews',async()=>{const value=await command('boundRegistryReview',bindingQuery());fill('bindingOwnerLink',value.links.map(x=>({label:x.owner+' / '+x.label,value:x.linkId})));output('bindingReview',value)});
click('bindingReviewRead',async()=>output('bindingReview',await command('boundRegistryReviewRead',{...bindingQuery(),linkId:$('bindingOwnerLink').value})));
click('bindingRollback',async()=>output('bindingReview',await command('registryRollback',{bindingDigest:$('bindingDigest').value})));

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
 const blob=new Blob([JSON.stringify(lastHandoff,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download='candidate-handoff-'+lastHandoff.reportDigest+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
