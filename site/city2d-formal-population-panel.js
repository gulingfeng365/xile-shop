// Official read-only nationwide population panel. No local fake data,
// accounts, jobs, identities, or writes. Render only validated responses.
const fmt=new Intl.NumberFormat('zh-CN'),nat=n=>Number.isSafeInteger(n)&&n>=0;
const epoch=r=>r&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(r.epochId)&&nat(r.epochAt)&&nat(r.worldVersion)&&r.worldVersion>0;
const validAggregate=r=>r&&['population','employed','seeking','unclassified','jobs'].every(k=>nat(r[k]))&&r.employed<=r.jobs&&r.population===r.employed+r.seeking+r.unclassified&&r.source==='formal-saved-aggregate-labour-ledger'&&r.registeredEmployment===null;
const text=v=>nat(v)?fmt.format(v):'未知';
function add(doc,host,tag,label=''){const node=doc.createElement(tag);if(label)node.textContent=label;host.append(node);return node}
function metrics(doc,host,pairs){
 const dl=add(doc,host,'dl');dl.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr));gap:.4rem .75rem;min-width:0';
 for(const [label,value] of pairs){const div=add(doc,dl,'div');add(doc,div,'dt',label);const dd=add(doc,div,'dd',text(value));dd.style.cssText='margin:0;font-weight:600;overflow-wrap:anywhere'}
}
function showOpening(doc,node,r,district=null){
 const a=r.openingEmployment,source=district?r.district:r.index;
 if(a?.source!=='world63-pop-index-v1'||a.modelOnly!==true||a.actualAssignment!==false||
    a.district!==district||a.population!==source?.population||![a.units,a.employed,a.jobs,a.vacant].every(nat)||
    a.employed>a.population||a.employed+a.vacant!==a.jobs||
    !Array.isArray(a.sectors)||a.sectors.length!==12||
    !a.sectors.every((s,i)=>s?.sector===i&&typeof s.name==='string'&&s.name.length<=40&&
      [s.units,s.jobs,s.employed].every(nat)&&s.employed<=s.jobs)||
    !['units','jobs','employed'].every(k=>a.sectors.reduce((n,s)=>n+s[k],0)===a[k]))return;
 const count=district?source.baselineEmployed:source.districts.reduce((n,s)=>n+s?.baselineEmployed,0);
 if(count!==a.employed)return;
 add(doc,node,'h4',district?'本区开局就业模型':'全国开局就业模型');
 metrics(doc,node,[['开局已有工作',a.employed],['开局空缺',a.vacant],['岗位总数',a.jobs],['用工单位',a.units]]);
 const detail=add(doc,node,'details');
 add(doc,detail,'summary','查看 12 个行业的开局就业和空缺');
 for(const s of a.sectors)add(doc,detail,'p',s.name+' · 已就业 '+text(s.employed)+' 人 · 空缺 '+text(s.jobs-s.employed)+' 个');
 add(doc,node,'small','开局人数已包含在基础人口中。正式任职和当天出勤另行核验。');
}
// This is a simulation address, independent of the formal resident form.
// Only district populations are shared. Never pass the model number as an
// identity lookup, or guess a settlement when a new day has just closed.
function modelFinder(doc,node,report,locate){
 const ranges=[];
 let first=1;
 for(const d of report.index.districts){
  if(!nat(d.population)||!d.population||typeof d.district!=='string')return;
  const end=first+d.population;
  ranges.push({district:d.district,first,end});first=end;
 }
 if(first!==25000001||new Set(ranges.map(r=>r.district)).size!==296)return;
 const form=add(doc,node,'form');
 form.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 20px;align-items:center;padding:12px;background:#e9f3ef;color:#153f38;border-radius:12px';
 const label=add(doc,form,'strong','查全国模拟家庭');
 label.style.flex='1 1 100%';
 const input=add(doc,form,'input');
 input.type='text';input.inputMode='numeric';input.maxLength=8;input.autocomplete='off';
 input.setAttribute('aria-label','全国模拟居民序号');
 input.placeholder='1–25000000';
 input.style.cssText='flex:1 1 110px;min-width:0;max-width:100%;min-height:42px;box-sizing:border-box;padding:6px;font-size:16px;border:1px solid #86a39a;border-radius:8px';
 const go=add(doc,form,'button','定位家庭');
 go.type='submit';go.style.cssText='min-height:42px;padding:6px 12px;border-radius:8px;background:#145b50;color:white;border:0;cursor:pointer';
 const help='输入全国生活模型序号，可直接查看该户的工作、收支和街面日程。序号与正式人口编号无关。';
 const status=add(doc,form,'small',help);
 status.style.flex='1 1 100%';
 form.onsubmit=e=>{
  e.preventDefault();
  const value=input.value.trim(),n=Number(value);
  const range=/^[1-9][0-9]{0,7}$/.test(value)&&ranges.find(d=>d.first<=n&&n<d.end);
  if(!range){status.textContent='请输入 1 到 25000000 之间的整数。';input.focus();return}
  status.textContent=help;
  return locate(range.district,{number:n,offset:n-range.first,seal:report.modelDay.seal,day:report.modelDay.day,
   epochAt:report.epochAt,epochId:report.epochId});
 };
}
function careerAndFood(doc,node,q){
 const items=[['今日入职',q.newHires],['晋升',q.promotions],['转岗',q.transfers],['离职',q.separations],
  ['参加培训',q.trained],['获薪班次',q.paidShifts],['零售服务代班',q.retailSupport],
  ['单位资金不足停工',q.underfunded],['路线不通停工',q.unreachable],
  ['购入餐包',q.bought],['其中合购',q.jointPacks],['邻里分享份数',q.sharedPortions],
  ['进餐份数',q.portions],['缺餐份数',q.unmet],['买不起的份数',q.unaffordable],['缺货份数',q.stockGap]];
 if(items.some(([,n])=>!nat(n))||q.retailSupport>q.temporary||q.temporary>q.worked||
  q.worked>q.paidShifts||q.paidShifts>2*q.worked||q.unmet!==q.stockGap+q.unaffordable||
  q.unmet+q.portions!==2*q.population-q.minor||q.newHires+q.promotions+q.transfers>q.employedNow)return;
 const section=add(doc,node,'details');
 const title=add(doc,section,'summary','职业变化与家庭消费');
 title.style.cssText='cursor:pointer;min-height:2.75rem;display:flex;align-items:center';
 metrics(doc,section,items);
 add(doc,section,'small','代班计入出勤，保留轮休者的原岗位。每包两份，未成年每日需一份，其他居民需两份。缺餐按份记录，未进餐按人记录。');
}

// Older settled days report only packs. Never interpret absent channels
// as zero, or a household discount as a second cash receipt.
const foodLabels={workMeals:'单位食堂（份）',schoolMeals:'学校食堂（份）',homeCooked:'买菜自炊（份）',
 restaurantMeals:'餐厅堂食（份）',deliveryMeals:'外卖（份）',communityMeals:'社区简餐（份）',
 mealOrders:'晚餐订单',deliveries:'外卖订单',packSales:'餐包金额',mealSales:'其他餐食及食材',
 mealAid:'餐费抵扣',aidHomes:'获得抵扣的家庭'};
const foodFields=Object.keys(foodLabels);
function hasDining(q){return foodFields.some(k=>Object.hasOwn(q,k))}
function validDining(q){
 return foodFields.every(k=>nat(q[k]))&&nat(q.bought)&&q.packSales>=q.bought*15&&q.packSales<=q.bought*24&&
  nat(q.packSales+q.mealSales)&&q.packSales+q.mealSales===q.spent+q.mealAid&&
  q.workMeals<=q.worked&&q.schoolMeals<=q.population&&q.mealOrders<=q.households&&q.aidHomes<=q.households&&
  q.deliveries<=q.mealOrders&&q.deliveries<=q.deliveryMeals&&q.deliveryMeals<=4*q.deliveries&&
  q.aidHomes<=q.mealAid&&q.mealAid<=64*q.aidHomes&&q.homeCooked%2===0;
}
function showDining(doc,node,q){
 const detail=add(doc,node,'details');
 detail.dataset.lifeDining=q.district??'national';
 add(doc,detail,'summary','用餐渠道与实付').style.cssText='cursor:pointer;min-height:2.75rem;display:flex;align-items:center';
 metrics(doc,detail,[...foodFields.map(k=>[foodLabels[k],q[k]]),['家庭实付',q.spent]]);
 add(doc,detail,'small','各渠道按购得份数统计，另购餐包按包计。库存和分享会影响实际进餐份数。家庭实付为餐包、其他餐食和食材金额之和减餐费抵扣，单位为联邦币。');
 add(doc,detail,'p','C38 模拟居民的开局钱包按波兰收入分布目标校准（基尼系数 0.249，S80/S20 为 3.63）。此后余额随收支变化，不按日重置，也不涉及玩家账户。');
}

const incomeLabels={pensions:'养老金',incomeSupport:'收入补助',contributions:'缴费'};
const incomeFields=Object.keys(incomeLabels);
const hasIncome=q=>incomeFields.some(k=>Object.hasOwn(q,k));
function validIncome(q,pooled){
 if(!incomeFields.every(k=>nat(q[k]))||!nat(q.retired)||!nat(q.households)||!nat(q.earned)||
  q.pensions>6*q.retired||q.incomeSupport>20*q.households||q.contributions>20*q.households||
  q.contributions>q.earned)return false;
 // Each district funds its own pool. Individual settlements may receive
 // more than they pay, so never impose this identity below district level.
 return !pooled||q.contributions===q.pensions+q.incomeSupport&&q.contributions<=Math.floor(q.earned*12/100);
}
function showIncomeDistribution(doc,detail,q){
 const box=add(doc,detail,'section');
 box.dataset.lifeDistribution='national';
 add(doc,box,'h5','全国家庭等价可支配收入');
 add(doc,box,'p','开局参照 · 基尼系数 0.249，最高与最低各 20% 人口的收入比为 3.63。');
 const p=q.lastMonth;
 if(q.day<30){add(doc,box,'small','满 30 个游戏日后显示首月结算。');return}
 if(!p||p.day!==q.day-q.day%30||p.people!==q.population||p.households!==q.households||
   !nat(p.periodIncome)||!p.periodIncome||!nat(p.zeroIncomePeople)||p.zeroIncomePeople>=p.people||
   ![p.median,p.mean,p.gini,p.poverty].every(n=>Number.isFinite(n)&&n>=0)||
   p.gini>1||p.poverty>1||p.mean<=0||
   !(p.s80s20===null?p.zeroIncomePeople>=p.people/5:Number.isFinite(p.s80s20)&&p.s80s20>=1&&p.zeroIncomePeople<p.people/5)){
  add(doc,box,'small','本期全国收入尚未核实。');return;
 }
 const ratio=p.s80s20===null?'最低组收入为零，无法计算':p.s80s20.toFixed(2);
 add(doc,box,'p','第 '+(p.day-29)+' 至 '+p.day+' 天 · 基尼系数 '+p.gini.toFixed(4)+'，S80/S20 收入比 '+ratio+'。');
 add(doc,box,'p','中位数 '+fmt.format(p.median)+'，平均数 '+fmt.format(p.mean)+' 联邦币。低于当月中位数 60% 的人口占 '+
  (100*p.poverty).toFixed(2)+'%。');
 metrics(doc,box,[['覆盖人数',p.people],['家庭户数',p.households],['全月家庭收入为零的人数',p.zeroIncomePeople]]);
 add(doc,box,'small','工资、养老金、补助和税费返还扣除缴费后，按家庭人数与年龄折算，按人统计。开局余额、餐费优惠和购物支出不计入月收入。');
}

function showIncome(doc,node,q){
 const detail=add(doc,node,'details');
 detail.dataset.lifeIncome=q.district??'national';
 add(doc,detail,'summary','养老金与收入补助').style.cssText='cursor:pointer;min-height:2.75rem;display:flex;align-items:center';
 metrics(doc,detail,incomeFields.map(k=>[incomeLabels[k],q[k]]));
 if(q.district===null)showIncomeDistribution(doc,detail,q);
 add(doc,detail,'small','单位为联邦币。每区从当日工资中筹集的缴费全部用于本区养老金和收入补助，缴费总额不超过本区工资的 12%。开局收入分布用于初始化，每月可支配收入随实际模拟收支变化。');
}

function showDailyLife(doc,node,r,district=null,readHousehold=null,readTraveller=null,initial=null){
 const q=r.modelDay,opening=r.openingEmployment;
 if(!q||q.source!=='national-settled-model-v1'||q.modelOnly!==true||q.actualAssignment!==false||
  q.district!==district||q.population!==(district?r.district:r.index)?.population||q.employed!==opening?.employed||
  !['day','through','population','households','employed','employedNow','temporary','worked','resting','underfunded',
    'unreachable','jobseekers','students','inactive','minor','retired','commuteLegs','busRiders','shoppers','earned',
    'spent','hungry'].every(k=>nat(q[k]))||!q.day||!nat(r.asOfWorldMs)||
  q.through!==Math.ceil((r.epochAt+28800000)/86400000)*86400000-28800000+q.day*86400000||
  r.asOfWorldMs<q.through||r.asOfWorldMs>=q.through+86400000||
  q.employedNow+q.temporary!==q.worked+q.resting+q.underfunded+q.unreachable||
  q.employedNow+q.temporary+q.jobseekers+q.students+q.inactive+q.minor+q.retired!==q.population||
  q.commuteLegs!==2*q.worked||q.busRiders>q.worked||q.shoppers>q.households||q.households>q.population||q.hungry>q.population)return;
 const dining=hasDining(q),income=hasIncome(q);
 if(dining&&!validDining(q)||income&&!validIncome(q,true))return;
 if(district&&income&&(!Array.isArray(q.places)||!q.places.length||
  !q.places.every(p=>p?.districtId===district&&p.day===q.day&&validIncome(p,false))||
  ![...incomeFields,'retired','households','earned'].every(k=>q.places.reduce((n,p)=>n+p[k],0)===q[k])))return;
 add(doc,node,'h4',(district?'本区':'全国')+'生活模拟 · 第 '+text(q.day)+' 天');
 metrics(doc,node,[['家庭户数',q.households],['当日在职',q.employedNow],['临时代班',q.temporary],['当天出勤',q.worked],
  ['轮休',q.resting],['正在求职',q.jobseekers],['通勤人次',q.commuteLegs],['乘公交人数',q.busRiders],
  [dining?'购买餐包的居民':'采购居民',q.shoppers],['工资合计',q.earned],[dining?'家庭实付':'消费合计',q.spent],['当日未进餐',q.hungry]]);
 add(doc,node,'small','按居住地统计已结算的完整工作日。工资和消费为模拟金额，代班单列。正式任职、交易和街面位置另按回执核验。');
 careerAndFood(doc,node,q);
 if(income)showIncome(doc,node,q);
 if(dining)showDining(doc,node,q);
 if(!district)return q.householdLookup===true&&typeof q.seal==='string'&&/^[a-f0-9]{64}$/.test(q.seal);
 if(!Array.isArray(q.places)||!q.places.length||!q.places.every(p=>p?.districtId===district&&p.day===q.day&&
    (income||!hasIncome(p))&&(dining?validDining(p):!hasDining(p)))||
   !['population','households','employed','employedNow','worked','shoppers','earned','spent','hungry',...(dining?['bought',...foodFields]:[])].every(k=>
    q.places.every(p=>nat(p[k]))&&q.places.reduce((n,p)=>n+p[k],0)===q[k]))return;
 const detail=add(doc,node,'details'),summary=add(doc,detail,'summary','查看本区 '+text(q.places.length)+' 个聚居点的街面回放');
 summary.style.cssText='cursor:pointer;min-height:2.75rem;display:flex;align-items:center';
 const view=add(doc,detail,'div');
 let dispose,revision=0;
 detail.ontoggle=async()=>{
  const token=++revision;
  dispose?.();dispose=null;
  if(!detail.open)return;
  view.textContent='正在加载已结算的街面分组…';
  try{
   const {mountNationalLifeStreet}=await import('./city2d-national-life-street.js');
   if(token!==revision||!detail.open||!detail.isConnected)return;
   view.replaceChildren();
   const canRead=q.householdLookup===true;
   dispose=mountNationalLifeStreet(view,q.day,q.places,canRead?readHousehold:null,canRead?readTraveller:null,initial);
   if(initial){summary.scrollIntoView?.({block:'start'});initial=null}
  }catch{
   if(token===revision&&detail.isConnected)view.textContent='街面回放暂不可用。';
  }
 };
 if(initial)detail.open=true;
 return ()=>{revision++;dispose?.();dispose=null};
}
function showOpeningJob(doc,node,r,p,ext){
 const a=r.openingOccupation,q=p.initialOccupation,extra=r.unifiedGeneratedAdmission?.resident;
 // Legacy responses may lack adultQualification. The title and workplace
 // must obey the same checks, including suppression by the server.
 if(extra?.admissionSource==='append-only-tranche-v1'&&!ext)return;
 if(p.materialized||ext?.materialized||p.current?.occupation||r.adultQualification?.adult===false)return;
 for(const person of [p,extra]){
  const history=person?.historicalC38Identity;
  if(history?.ageConflict||history?.qualification?.adultAgeGateSatisfied===false||
     nat(person?.current?.age)&&person.current.age<18)return;
 }
 if(q.status==='unclassified'&&a===null){
  add(doc,node,'p','开局模型未分类，不能据此判定失业。');
  return;
 }
 if(a?.source!=='world63-pop-index-v1'||a.modelOnly!==true||a.actualAssignment!==false||
    a.ordinal!==p.ordinal||a.district!==p.baselineDistrict||q.status!=='model-employed'||
    a.sector!==q.sector||a.role!==q.role||a.title!==q.roleTitle||!nat(a.post)||!a.post||
    ![a.title,a.positionTitle??a.title,a.duty,a.unit].every(v=>typeof v==='string'&&v.trim()&&v.length<96))return;
 add(doc,node,'p','初始模型职业：'+a.title);
 add(doc,node,'p','开局模型单位 · '+a.unit+' · 第 '+text(a.post)+' 个在编岗位');
 add(doc,node,'p','岗位任务 · '+(a.positionTitle??a.title)+' · '+a.duty);
 add(doc,node,'small','这里只显示开局分配。当前工作、出勤和工资以正式记录为准。');
}
function validFormal(r){
 const p=r?.formal?.players,n=r?.formal?.npcs,e=r?.formal?.employers;
 return epoch(r)&&r.schema==='world63-formal-pop-registry-v1'&&r.source==='official-society-entities-snapshot'&&r.readOnly===true&&r.model?.population===25000000&&r.model.addedPopulation===0&&
 p&&n&&e&&[p.records,p.verifiedCivilIdentity,p.identityUnverified,p.verifiedAppointments,p.noRecordedAppointment,p.assignmentUnverified,n.records,n.knownEconomicSlots,n.activeEconomicSlots,n.unverifiedEconomicSlots,n.verifiedCivilIdentity,n.identityUnverified,e.records,r.formal.knownUniqueCivilIdentity,r.formal.duplicateCidRecords].every(nat)&&
 p.records===p.verifiedCivilIdentity+p.identityUnverified&&n.records===n.knownEconomicSlots+n.unverifiedEconomicSlots&&n.records===n.verifiedCivilIdentity+n.identityUnverified&&p.verifiedCivilIdentity===p.verifiedAppointments+p.noRecordedAppointment+p.assignmentUnverified&&
 n.activeEconomicSlots<=n.knownEconomicSlots&&r.formal.knownUniqueCivilIdentity===p.verifiedCivilIdentity+n.verifiedCivilIdentity&&r.formal.registeredTotal===null&&r.formal.nationalEmploymentTotal===null&&r.formal.actualDutyTotal===null;
}
const validAdmission=a=>a&&a.population===25000000&&a.firstBatchTarget===600000&&[a.generatedRangeAdmitted,a.verifiedLinkedOldAtApproval,a.generatedStateMaterialized,a.unlinkedLegacyIdentityRecords,a.rawUnlinkedNpcSourceRows,a.legacySourceRows,a.legacyMappedRecords,a.legacyCurrentVerified,a.legacyPermanentOrdinalLinks,a.outsideFirstBatchBaseline,a.formalStateEvents,a.formalStateMaterializedAll].every(nat)&&a.generatedRangeAdmitted+a.verifiedLinkedOldAtApproval===a.firstBatchTarget&&a.generatedStateMaterialized<=a.generatedRangeAdmitted&&a.legacyCurrentVerified<=a.legacyMappedRecords&&a.legacyPermanentOrdinalLinks<=a.legacySourceRows&&a.formalStateMaterializedAll>=a.generatedStateMaterialized&&a.formalStateMaterializedAll<=a.population&&a.outsideFirstBatchBaseline+a.firstBatchTarget===a.population&&a.addedPopulation===0&&a.actualDuty===null;
const validUnifiedCounts=(u,total=25000000)=>u&&u.baselinePopulation===total&&[u.firstRangeAdmitted,u.appendRangeAdmitted,u.registeredRangeTotal,u.activeRangeTotal,u.retainedRangeTotal,u.outsideRegisteredRange,u.firstRangeMaterializedRows,u.appendMaterializedRows,u.rawGeneratedMaterializedRows,u.unclassifiedGeneratedMaterializedRows].every(nat)&&u.registeredRangeTotal===u.firstRangeAdmitted+u.appendRangeAdmitted&&u.retainedRangeTotal===u.registeredRangeTotal&&u.outsideRegisteredRange+u.registeredRangeTotal===total&&u.activeRangeTotal>=u.firstRangeAdmitted&&u.activeRangeTotal<=u.registeredRangeTotal&&u.firstRangeMaterializedRows<=u.firstRangeAdmitted&&u.appendMaterializedRows<=u.appendRangeAdmitted&&u.rawGeneratedMaterializedRows===u.firstRangeMaterializedRows+u.appendMaterializedRows+u.unclassifiedGeneratedMaterializedRows&&u.actualDuty===null;
const validUnified=u=>validUnifiedCounts(u)&&u.firstRangeAdmitted===600000&&typeof u.appendRevoked==='boolean'&&typeof u.appendMaterializationOpen==='boolean'&&u.appendMaterializationOpen!==u.appendRevoked&&u.activeRangeTotal===(u.appendMaterializationOpen?u.registeredRangeTotal:u.firstRangeAdmitted)&&u.addedPopulation===0&&u.writes===0&&/^[a-f0-9]{64}$/.test(u.scopeHash)&&/^[a-f0-9]{64}$/.test(u.bitmapRoot);
const validAppendResident=(r,n)=>{const u=r?.unifiedGeneratedAdmission,p=u?.resident;return validUnified(u)&&p?.ordinal===n&&p.admissionSource==='append-only-tranche-v1'&&p.registeredRangeAdmitted===true&&p.registeredGeneration===1&&typeof p.materialized==='boolean'&&typeof p.materializationOpen==='boolean'&&typeof p.formalRangeAdmitted==='boolean'&&p.addedPopulation===0&&p.materializationOpen===u.appendMaterializationOpen&&p.formalRangeAdmitted===(p.materializationOpen||p.materialized)&&(p.formalRangeAdmitted?/^npc-cid-[a-f0-9]{64}$/.test(p.registeredCid):p.registeredCid===undefined)?p:null};
const validHistory=h=>h&&h.population===25000000&&h.admitted===600000&&h.aliasOnly===true&&h.addedPopulation===0&&h.authorizesAssets===false&&h.authorizesEmployment===false&&h.currentRegistered===null&&typeof h.manifestId==='string'&&/^[0-9a-f]{64}$/.test(h.manifestId)&&(h.historicalRegistered===null||nat(h.historicalRegistered)&&h.historicalRegistered<=25000000&&h.registeredScope==='historical-verified-national-referendum-archive-only');
const validHistoricalResident=(h,p,summary)=>validHistory(summary)&&h&&h.manifestId===summary.manifestId&&h.source==='verified-signed-C38-archive-identity-allocation'&&typeof h.sourcePn==='string'&&/^PN[0-9]{9}$/.test(h.sourcePn)&&h.formalOrdinal===p.ordinal&&h.formalCid===p.registeredCid&&h.admitted===(p.formalRangeAdmitted===true)&&h.addedPopulation===0&&h.authorizesAssets===false&&h.authorizesEmployment===false&&h.authorizesVoting===false&&h.historicalRegisteredVoter===null&&h.currentRegisteredVoter===null&&nat(h.ageAtArchive)&&nat(h.ageAtAuthoritativeWorldMs)&&typeof h.birthDateUTC8==='string'&&h.qualification?.formalRoleEligible===null&&h.qualification?.votingEligible===null;
const validIndex=r=>epoch(r)&&r.definition==='world63-pop-index-v1'&&r.readOnly===true&&(r.identityBasis==='generated-frozen-baseline-not-registered-cid'||r.identityBasis==='frozen-index-and-approved-generated-range'&&validAdmission(r.formalGeneratedAdmission));
const admitted=q=>q?.formalRangeAdmitted===true&&typeof q.registeredCid==='string'&&/^npc-cid-[a-f0-9]{64}$/.test(q.registeredCid)&&q.registeredGeneration===1&&q.rangeRevision===1&&typeof q.materialized==='boolean'&&q.current&&typeof q.current==='object'&&(!q.materialized? q.current.occupation===null&&q.current.attendance===null&&q.current.household===null&&q.current.district===null : true);
function validNumber(raw,n){
 const q=raw?.resident;
 return validIndex(raw)&&q?.ordinal===n&&q.definition==='world63-pop-index-v1'&&q.generatedBase===true&&(admitted(q)&&validAdmission(raw.formalGeneratedAdmission)||q.registeredCid===null&&q.registeredGeneration===null&&q.materialized===false&&q.formalRangeAdmitted!==true)&&q.addedPopulation===0&&
 q.populationReference==='world63-pop-index-v1:'+raw.epochId+':'+raw.epochAt+':'+String(n).padStart(8,'0')&&
 typeof q.baselineDistrict==='string'&&nat(q.baselineCity)&&q.baselineCity<63&&q.initialOccupation?.actualAssignment===false&&
 ['unclassified','model-employed'].includes(q.initialOccupation?.status)&&nat(q.household?.modelSize)&&q.household.modelSize>0&&nat(q.household.position)&&q.household.position<q.household.modelSize&&q.household.actualHome===null;
}

// The directory is re-mounted on city changes. Keep no references to detached panels
// on the long-lived map dialog or document.
const watchedDocuments=new WeakSet(),closePanel=new WeakMap();
function watchPanel(doc,detail,close){
 if(!doc.addEventListener)return;
 closePanel.set(detail,close);
 if(watchedDocuments.has(doc))return;
 watchedDocuments.add(doc);
 const closeInside=root=>{
  for(const panel of root.querySelectorAll?.('[data-formal-population-panel]')??[])closePanel.get(panel)?.();
 };
 doc.addEventListener('close',event=>closeInside(event.target),true);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)closeInside(doc)});
}

export function mountFormalPopulationPanel(host,{guard=()=>true,endpoint='/api/world/world63/society',fetcher=fetch}={}){
 const doc=host.ownerDocument,detail=add(doc,host,'details');detail.dataset.formalPopulationPanel='';
 detail.style.cssText='min-width:0;overflow-wrap:anywhere;margin:.55rem 0';
 const title=add(doc,detail,'summary','全国人口与编号查询');title.style.minHeight='2.75rem';
 const bureau=add(doc,detail,'a','全国统计局 · 入住、在岗与出行 ↗');
 bureau.href='/api/world/world63/society?feed=national-statistics';bureau.target='_blank';bureau.rel='noopener noreferrer';
 bureau.style.cssText='display:inline-flex;align-items:center;min-height:2.75rem;font-weight:600;text-decoration:underline;text-underline-offset:.2em';
 const intro=add(doc,detail,'p','全国 2,500 万生成基础人口可逐个编号查询；正式存量身份、模型就业与实际在岗是不同口径。');
 const summary=add(doc,detail,'div');summary.setAttribute('aria-live','polite');
 const reload=add(doc,detail,'button','刷新全国统计');reload.type='button';reload.style.minHeight='2.75rem';
 const form=add(doc,detail,'form');form.style.cssText='display:flex;gap:.4rem;flex-wrap:wrap;min-width:0;margin:.5rem 0';
 const inp=add(doc,form,'input');inp.type='text';inp.inputMode='numeric';inp.maxLength=8;inp.placeholder='人口编号 1–25000000';inp.setAttribute('aria-label','人口编号');
 inp.style.cssText='flex:1 1 9rem;min-width:0;max-width:100%;box-sizing:border-box;min-height:2.75rem';
 const query=add(doc,form,'button','查询编号');query.type='submit';query.style.minHeight='2.75rem';
 const pnForm=add(doc,detail,'form');pnForm.hidden=true;pnForm.style.cssText='display:flex;gap:.4rem;flex-wrap:wrap;min-width:0;margin:.5rem 0';pnForm.style.display='none';
 const pnInput=add(doc,pnForm,'input');pnInput.type='text';pnInput.maxLength=11;pnInput.placeholder='历史PN，例如 PN000000003';pnInput.setAttribute('aria-label','历史PN');pnInput.style.cssText='flex:1 1 11rem;min-width:0;max-width:100%;box-sizing:border-box;min-height:2.75rem';
 const pnButton=add(doc,pnForm,'button','查历史PN');pnButton.type='submit';pnButton.style.minHeight='2.75rem';
 const district=add(doc,detail,'select');district.setAttribute('aria-label','按地区查询人口');district.style.cssText='width:100%;min-width:0;min-height:2.75rem;box-sizing:border-box';
 add(doc,district,'option','选择地区…').value='';
 const lookup=add(doc,detail,'div');lookup.setAttribute('aria-live','polite');
 let snapshot,searchRequest,clearStreet,pending=false,loaded=false;
 const active=()=>detail.isConnected&&detail.open&&!doc.hidden&&guard();
 const reset=()=>{
  clearStreet?.();clearStreet=null;
  snapshot?.abort();searchRequest?.abort();pending=false;loaded=false;
  summary.replaceChildren();lookup.replaceChildren();inp.value='';pnInput.value='';
  pnForm.hidden=true;pnForm.style.display='none';
  district.replaceChildren();add(doc,district,'option','选择地区…').value='';district.value='';
 };
 const current=signal=>{
  if(signal.aborted)return false;
  if(active())return true;
  reset();return false;
 };
 const beginSearch=()=>{
  if(!active()){reset();return null}
  clearStreet?.();clearStreet=null;
  searchRequest?.abort();lookup.replaceChildren();searchRequest=new AbortController();
  return searchRequest.signal;
 };
 const get=async(signal,feed,fields={})=>{
  if(!current(signal))return null;
  const search=new URLSearchParams({feed,...fields});
  const response=await fetcher(endpoint+'?'+search,{signal,method:'GET',credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}});
  if(!current(signal))return null;
  if(response.status===401||response.status===403){
   reset();summary.textContent='登录状态或查询权限待核验，请确认后刷新。';return null;
  }
  return response.ok?await response.json():null;
 };
 const showIndex=(node,r)=>{
  pnForm.hidden=true;pnForm.style.display='none';
  if(!validIndex(r)||r.index?.definition!=='world63-pop-index-v1'||r.index.population!==25000000||r.index.districtCount!==296||r.index.cityCount!==63||
  !Array.isArray(r.index.districts)||r.index.districts.length!==296){add(doc,node,'p','全国稳定编号与总量暂不可核验。');return}
  add(doc,node,'h4','生成基础人口 · '+r.worldVersion+' 版');
  metrics(doc,node,[['生成基础总人口',r.index.population],['稳定个体编号容量',r.index.nationalOrdinalLast??r.index.population],['城市',r.index.cityCount],['地区',r.index.districtCount]]);
  add(doc,node,'small','2,500万冻结编号是所有模型人口的稳定引用；正式准入是独立层，不能与基础人口相加，也不等于资产、工资或实际到岗。');
  showOpening(doc,node,r);
  if(showDailyLife(doc,node,r))modelFinder(doc,node,r,(id,target)=>{
   if(!active())return;
   district.value=id;
   return loadDistrict(target);
  });
  if(validAdmission(r.formalGeneratedAdmission)){
   const a=r.formalGeneratedAdmission;
   add(doc,node,'h4','首批正式范围准入');
   metrics(doc,node,[['首批已准入总身份',a.generatedRangeAdmitted+a.verifiedLinkedOldAtApproval],['生成身份已准入',a.generatedRangeAdmitted],['批准时已关联旧人',a.verifiedLinkedOldAtApproval],['现有NPC来源行',a.legacySourceRows],['旧人已登记映射',a.legacyMappedRecords],['旧人当前核证映射',a.legacyCurrentVerified],['旧人永久全国编号关联',a.legacyPermanentOrdinalLinks],['生成成员实际物化',a.generatedStateMaterialized],['全部成员权威状态物化',a.formalStateMaterializedAll],['正式状态事件记录',a.formalStateEvents],['其余基础人口',a.outsideFirstBatchBaseline],['全国实际在岗',a.actualDuty]]);
   add(doc,node,'small','正式范围内每个生成NPC具有持续CID和第1代；未发生实际业务的人员无需逐行物化。正式状态事件数不等于人数或在岗数；原NPC来源待关联不重复加入。');
  }else add(doc,node,'small','正式范围准入尚未启用或暂不可核验。');
  if(validUnified(r.unifiedGeneratedAdmission)){
   const u=r.unifiedGeneratedAdmission;
   add(doc,node,'h4','全国统一正式人口准入');
   metrics(doc,node,[['全国正式身份范围（含保留）',u.registeredRangeTotal],['其中首批',u.firstRangeAdmitted],['本次新增正式范围',u.appendRangeAdmitted],['当前允许新物化的范围',u.activeRangeTotal],['未准入基础人口',u.outsideRegisteredRange],['首批实际物化',u.firstRangeMaterializedRows],['新增范围实际物化',u.appendMaterializedRows],['全国实际在岗',u.actualDuty]]);
   add(doc,node,'small',u.appendRevoked?'新增范围已暂停新物化；已登记的保留范围和已有实际状态不会被删除。':'全国正式身份已准入；NPC具体位置、工作、资产仍由真实业务独立物化，不能把准入人数当实际在岗人数。');
  }
  if(validHistory(r.historicalC38Allocation)){
   const h=r.historicalC38Allocation;pnForm.hidden=false;pnForm.style.display='flex';
   add(doc,node,'h4','C38历史身份与新世界人口分配');
   metrics(doc,node,[['已核证历史身份总量（不重复增加人口）',h.population],['历史档登记选民总数',h.historicalRegistered],['原历史分配签名的首批准入',h.admitted],['当前登记选民',h.currentRegistered]]);
   add(doc,node,'small','旧PN身份作为历史来源，新世界CID不覆盖；旧政治站区不等于新出生或居住地区，历史投票不受影响。');
  }else{pnForm.hidden=true;pnForm.style.display='none';}
  if(validAggregate(r.currentAggregate))metrics(doc,node,[['现行全国模型就业',r.currentAggregate.employed],['模型求职池',r.currentAggregate.seeking],['未分类',r.currentAggregate.unclassified],['模型岗位',r.currentAggregate.jobs]]);
  else add(doc,node,'p','现行模型就业变化暂不可核验；编号仍保留。');
  const old=district.value;district.replaceChildren();add(doc,district,'option','选择地区…').value='';
  for(const d of r.index.districts)if(typeof d.district==='string'&&nat(d.population)){add(doc,district,'option',d.district+' · '+text(d.population)).value=d.district;}
  if([...district.options].some(o=>o.value===old))district.value=old;
 };
 const showFormal=(node,r)=>{
  if(!validFormal(r)){add(doc,node,'p','正式登记与实际用工暂不可核验。未知不等于零。');return}
  const {players:p,npcs:n,employers:e}=r.formal;
  add(doc,node,'h4','正式存量 · '+r.worldVersion+' 版');
  metrics(doc,node,[['玩家角色记录',p.records],['NPC经济名册记录',n.records],['已核证唯一CID/代际',r.formal.knownUniqueCivilIdentity],['重复CID记录（待处理）',r.formal.duplicateCidRecords],['真实双向岗位记录（玩家）',p.verifiedAppointments],['当前开放单位NPC经济槽位',n.activeEconomicSlots],['正式单位记录',e.records],['全国实际就业',r.formal.nationalEmploymentTotal],['全国实际在岗',r.formal.actualDutyTotal]]);
  const legacy=r.formal.legacyRegistry;
  if(legacy&&[legacy.sourceRecords,legacy.mapped,legacy.currentlyVerified,legacy.unverifiedSourceRecords].every(nat)&&legacy.sourceRecords===n.records&&legacy.currentlyVerified+legacy.unverifiedSourceRecords===n.records&&legacy.currentlyVerified<=legacy.mapped&&legacy.addedPopulation===0){
   add(doc,node,'h4','原经济 NPC 正式身份关联');metrics(doc,node,[['已登记固定来源映射',legacy.mapped],['当前核证旧NPC CID/代际',legacy.currentlyVerified],['尚待身份关联',legacy.unverifiedSourceRecords]]);
  }else add(doc,node,'small','原经济名册正式身份映射：尚未启用或不可核验。');
  add(doc,node,'small','经济槽位不等于实际到岗；正式身份与生成基础人口不能相加。本人任职：'+({'verified-appointment':'已核证现有岗位','identity-unverified':'身份待核证','assignment-unverified':'任职关系待核证','no-recorded-appointment':'未记录正式任职'}[r.own?.appointment]??'未知'));
 };
 const load=async()=>{
  if(!active()){reset();return}
  if(pending)return;
  reset();pending=true;snapshot=new AbortController();const {signal}=snapshot;
  summary.textContent='正在读取正式全国统计…';
  try{
   const [a,b]=await Promise.allSettled([get(signal,'occupation-formal'),get(signal,'occupation-population-index')]);
   if(!current(signal))return;
   summary.replaceChildren();const reg=a.status==='fulfilled'?a.value?.formalPopulationRegistry:null,idx=b.status==='fulfilled'?b.value?.populationIndex:null;
   showFormal(summary,reg);showIndex(summary,idx);
   if(validFormal(reg)&&validIndex(idx)&&reg.worldVersion!==idx.worldVersion)add(doc,summary,'small','两个查询为独立服务器版本，未进行总量合并。');
   loaded=!!(validFormal(reg)&&validIndex(idx));
  }catch{if(current(signal))summary.textContent='正式人口查询暂时失败，点击刷新重试。';}
  finally{if(!signal.aborted)pending=false}
 };
 detail.ontoggle=()=>{if(!active())reset();else if(!loaded)void load()};
 host.closest?.('details')?.addEventListener('toggle',detail.ontoggle);
 watchPanel(doc,detail,()=>{detail.open=false;reset()});
 reload.onclick=()=>void load();
 const renderResident=(r,n)=>{
   if(!validNumber(r,n)){lookup.textContent='人口编号暂不可核验。';return}
   const p=r.resident,ext=validAppendResident(r,n);lookup.replaceChildren();add(doc,lookup,'h4',(admitted(p)||ext?.formalRangeAdmitted?'正式准入生成NPC · ':'生成基础人口 · ')+p.ordinal);
   add(doc,lookup,'p','稳定身份引用：'+p.populationReference);add(doc,lookup,'p','基准地区：'+p.baselineDistrict);
   showOpeningJob(doc,lookup,r,p,ext);
   add(doc,lookup,'p','模型家庭：'+p.household.modelSize+'人；本人位置 '+(p.household.position+1)+'。正式亲缘、实际住址和权属尚未核证。');
   if(admitted(p)){
    add(doc,lookup,'p','正式 CID：'+p.registeredCid+' · 第'+p.registeredGeneration+'代');
    add(doc,lookup,'p',p.materialized?'权威事件已物化，状态由实际事件更新。':'已准入，尚未发生需物化的实际业务；身份仍稳定。');
    const c=p.current;
    add(doc,lookup,'p','实际居住地区：'+(typeof c.district==='string'?c.district:'未知'));
    add(doc,lookup,'p','实际家庭关联：'+(typeof c.household==='string'?c.household:'未知'));
    add(doc,lookup,'p','实际岗位：'+(c.occupation&&typeof c.occupation.roleKey==='string'?'已核证岗位 '+c.occupation.roleKey:'未记录／未知'));
    add(doc,lookup,'p','实际在岗：'+(c.attendance?.duty==='on-duty'?'最后核证事件：在岗':c.attendance?.duty==='off-duty'?'最后核证事件：离岗':'未知'));
    add(doc,lookup,'small','实际年龄、资产和权属仅在对应权威事件有记录时确认；模型职业及家庭不是已发生事实。');
   }else if(ext){
    if(ext.formalRangeAdmitted)add(doc,lookup,'p','正式 CID：'+ext.registeredCid+' · 第'+ext.registeredGeneration+'代');
    add(doc,lookup,'p',ext.materialized?'该居民已有正式状态记录。':ext.materializationOpen?'新增正式范围已准入，尚未发生需物化的实际业务。':'身份编号保留，新增范围已暂停新物化。');
    add(doc,lookup,'small','本次查询未提供实际岗位与出勤明细，不能据此判定失业或缺勤。住所和资产也未在此列出。');
   }else add(doc,lookup,'small','当前实际任职、居住、到岗与资产：未知。该模型编号尚未获得可核证正式 CID。');
   const h=ext?.historicalC38Identity??p.historicalC38Identity,identity=ext??p;
   if(validHistoricalResident(h,identity,r.historicalC38Allocation)){
    add(doc,lookup,'h4','已核证C38历史人口身份');
    add(doc,lookup,'p','历史PN：'+h.sourcePn+'（旧永久身份；不覆盖现有CID）');
    add(doc,lookup,'p','历史出生日期（UTC+8）：'+h.birthDateUTC8+'；当前权威时钟推算年龄：'+h.ageAtAuthoritativeWorldMs+'岁'+(h.ageConflict?'（与已记录年龄冲突，待核验）':''));
    add(doc,lookup,'p','历史职业／教育基础：'+h.historicalOccupationBaseline+'／'+h.historicalEducationBaseline+'；并非当前任职或学历登记。');
    add(doc,lookup,'p','成年年龄门槛：'+(h.qualification.adultAgeGateSatisfied===true?'达到18岁':h.qualification.adultAgeGateSatisfied===false?'未满18岁':'待核验')+'；不代表实际任职、入学或投票资格。');
    add(doc,lookup,'small',h.admitted?'历史PN与现有正式CID一一关联；正式家庭、住所和工作仍需真实事件。':'该历史身份属于25M既有人口，尚未正式准入新CID，不增加人口。');
   }else if(p.historicalC38IdentityStatus==='unverified-or-unavailable')add(doc,lookup,'small','历史人口身份暂不可核验；既有正式CID与状态保留。');

 };
  form.onsubmit=async event=>{
  event.preventDefault();const signal=beginSearch();if(!signal)return;
  const v=inp.value.trim(),n=Number(v);
  if(!/^[1-9][0-9]{0,7}$/.test(v)||n>25000000){lookup.textContent='请输入 1 至 25000000 的整数编号。';return}
  lookup.textContent='正在查询稳定人口编号…';
  try{
   const r=(await get(signal,'occupation-population-index',{resident:v,opening:'1'}))?.populationIndex;if(!current(signal))return;
   renderResident(r,n);
  }catch{if(current(signal))lookup.textContent='编号查询失败，请重试。';}
 };
 pnForm.onsubmit=async event=>{
  event.preventDefault();if(pnForm.hidden)return;
  const signal=beginSearch();if(!signal)return;
  const v=pnInput.value.trim().toUpperCase();
  if(!/^PN[0-9]{9}$/.test(v)){lookup.textContent='请输入格式 PN 加9位数字的历史身份。';return}
  lookup.textContent='正在核验已批准的历史人口身份…';
  try{const r=(await get(signal,'occupation-population-index',{pn:v}))?.populationIndex;if(!current(signal))return;
   if(!r?.resident||(r.unifiedGeneratedAdmission?.resident?.historicalC38Identity?.sourcePn??r.resident.historicalC38Identity?.sourcePn)!==v){lookup.textContent='历史PN暂不可核验。';return}
   renderResident(r,r.resident.ordinal);
  }catch{if(current(signal))lookup.textContent='历史PN查询失败。';}
 };
 const loadDistrict=async target=>{
  const signal=beginSearch(),v=district.value;if(!signal||!v)return;lookup.textContent='正在查询地区统计…';
  try{const r=(await get(signal,'occupation-population-index',{district:v}))?.populationIndex;
   if(!current(signal))return;
   if(!validIndex(r)||r.district?.district!==v||!nat(r.district.population)){lookup.textContent='地区统计暂不可核验。';return}
   lookup.replaceChildren();add(doc,lookup,'h4',v+' · 基准人口');metrics(doc,lookup,[['人口',r.district.population]]);
   showOpening(doc,lookup,r,v);
   const queryFamily=async(place,fields,request)=>{
    if(!current(signal)||request.aborted)return null;
    const day=r.modelDay.day;
    const reply=await get(request,'occupation-population-index',{district:v,modelPlace:place,modelDay:String(day),...fields});
    if(!current(signal)||request.aborted||district.value!==v)return null;
    const answer=reply?.populationIndex,m=answer?.modelDay;
    if(!validIndex(answer)||answer.district?.district!==v||answer.epochId!==r.epochId||answer.epochAt!==r.epochAt||
      answer.worldVersion<r.worldVersion||m?.source!==r.modelDay.source||m.modelOnly!==true||m.actualAssignment!==false||
      m.district!==v||m.day!==day||m.through!==r.modelDay.through||typeof m.seal!=='string'||
      m.seal!==r.modelDay.seal||m.household?.modelOnly!==true)return null;
    if(fields.modelGroup&&(m.journey?.group!==fields.modelGroup||m.journey.minute!==Number(fields.modelMinute)||
      m.journey.after!==Number(fields.modelAfter)))return null;
    return m.household;
   };
   const family=(place,local,request)=>queryFamily(place,{modelResident:String(local)},request);
   const traveller=({place,group,minute,after,signal})=>queryFamily(place,
    {modelGroup:group,modelMinute:String(minute),modelAfter:String(after)},signal);
   let initial=null;
   if(target){
    const m=r.modelDay;
    if(m?.householdLookup&&m.day===target.day&&m.seal===target.seal&&
     r.epochId===target.epochId&&r.epochAt===target.epochAt&&Array.isArray(m.places)){
     let offset=target.offset;
     for(const p of m.places){
      if(!nat(p.population)||p.districtId!==v)break;
      if(offset<p.population){initial={place:p.id,local:offset+1};break}
      offset-=p.population;
     }
    }
    if(!initial){
     lookup.textContent='结算日已变更或家庭暂不可查，请刷新全国统计。';
     lookup.scrollIntoView?.({block:'start'});return;
    }
    add(doc,lookup,'h4','全国模拟居民 '+text(target.number)+' · 本地序号 '+text(initial.local));
   }
   clearStreet=showDailyLife(doc,lookup,r,v,family,traveller,initial);
   const u=r.unifiedGeneratedAdmission,d=u?.district;if(validUnified(u)&&d?.originDistrict===v&&validUnifiedCounts(d,r.district.population))metrics(doc,lookup,[['正式范围准入（含保留）',d.registeredRangeTotal],['新增范围准入',d.appendRangeAdmitted],['当前允许新物化范围',d.activeRangeTotal],['实际物化',d.rawGeneratedMaterializedRows]]);
   if(validAggregate(r.currentAggregate))metrics(doc,lookup,[['模型就业',r.currentAggregate.employed],['模型求职池',r.currentAggregate.seeking],['未分类',r.currentAggregate.unclassified]]);
   else add(doc,lookup,'small','现行就业模型暂不可核验。');
  }catch{if(current(signal))lookup.textContent='地区查询失败，请重试。';}
 };
 district.onchange=()=>loadDistrict(null);
 return detail;
}

