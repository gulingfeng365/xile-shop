import {mountPublicServicePanel} from './city2d-public-service-panel.js?v=public-services707v1';
import {mountFormalPopulationPanel} from './city2d-formal-population-panel.js?v=world63-formal-pop-v2';
import {additionalOccupationCatalog} from './city2d-occupation-catalog.js';
// Read-only occupation directory. Browser labels cannot create a roster,
// approve an application or turn a modeled headcount into formal employment.
export const occupationReadoutSchema='world63-occupation-readout-v1';
const nfmt=new Intl.NumberFormat('zh-CN');
const labelKeys=[['modelPopulation','模型人口','人'],['modelJobs','模型岗位','个'],['modelWorkers','模型就业','人']];
const rosterKeys=[['rosterCount','正式名册','人'],['employedCount','实际就业','人'],['scheduledCount','当前排班','人'],['onDutyCount','实际在岗','人'],['unemployedCount','登记失业','人']];
const maxWorldMs=8_640_000_000_000_000;
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
const validMs=n=>count(n)!==null&&n<=maxWorldMs;
const clean=s=>typeof s==='string'&&s.trim().length>0&&s.trim().length<=120?s.trim():null;

export function cityOccupationModel(rows=[],scale=x=>x){
 const out={modelPopulation:null,bySector:new Map()};
 const districts=new Map(), seen=new Set();
 for(const r of rows){
  if(!r||!Number.isInteger(r.sector)||r.sector<0||typeof r.id!=='string'||!r.id)continue;
  const key=JSON.stringify([r.sector,r.id]);
  if(seen.has(key))continue;
  seen.add(key);
  // District population repeats across sectors: include the canonical row once.
  if(r.sector===0&&count(r.population)!==null)districts.set(r.id,r.population);
  const v=scale(r);
  const rawJobs=count(v?.slots),rawWorkers=count(v?.workers);
  const valid=rawJobs!==null&&rawWorkers!==null&&rawWorkers<=rawJobs;
  const jobs=valid?rawJobs:null,workers=valid?rawWorkers:null;
  const a=out.bySector.get(r.sector)??{modelJobs:0,modelWorkers:0};
  a.modelJobs=a.modelJobs===null||jobs===null||count(a.modelJobs+jobs)===null?null:a.modelJobs+jobs;
  a.modelWorkers=a.modelWorkers===null||workers===null||count(a.modelWorkers+workers)===null?null:a.modelWorkers+workers;
  out.bySector.set(r.sector,a);
 }
 if(districts.size)out.modelPopulation=count([...districts.values()].reduce((a,b)=>a+b,0));
 return out;
}

export function normalizeOccupationReadout(raw,{city,officialOnly=false,sectors=12}={}){
 // This consumes only the host's current same-origin, admitted society GET.
 // Provenance is a display gate, not a client-created authorization token.
 if(!raw||raw.schema!==occupationReadoutSchema||raw.city!==city||!['official','isolated'].includes(raw.scope)||
   (officialOnly&&raw.scope!=='official')||!Array.isArray(raw.rows)||raw.rows.length>256)return null;
 const provenance=raw.origin&&typeof raw.origin==='object'?raw.origin:raw;
 const origin=clean(provenance.source)??clean(raw.source)??clean(raw.origin);
 const revision=count(provenance.revision)??clean(provenance.revision)??count(raw.revision)??clean(raw.revision);
 const envelopeVerified=provenance.verified===true||raw.verified===true;
 let verified=false;
 const rows=new Map(), duplicates=new Set();
 for(const r of raw.rows){
  if(!r||!Number.isInteger(r.sector)||r.sector<0||r.sector>=sectors)continue;
  const rawOccupation=r.occupation??r.occupationLabel;
  if(rawOccupation!=null&&!clean(rawOccupation))continue;
  const occupation=clean(rawOccupation);
  const sectorLabel=clean(r.sectorLabel);
  const key=JSON.stringify([r.sector,occupation===sectorLabel?null:occupation]);
  if(rows.has(key)){rows.delete(key);duplicates.add(key);continue}
  if(duplicates.has(key))continue;
  const rowOrigin=clean(r.source)??origin;
  const rowRevision=count(r.revision)??clean(r.revision)??revision;
  const rowVerified=(r.verified===true||(r.verified!==false&&envelopeVerified))&&rowOrigin!==null&&rowRevision!==null&&validMs(raw.asOfWorldMs);
  const values={sector:r.sector,occupation:occupation===sectorLabel?null:occupation,verified:rowVerified,origin:rowVerified?rowOrigin:null,revision:rowVerified?rowRevision:null};
  for(const [k] of labelKeys)values[k]=count(r[k]);
  for(const [k] of rosterKeys)values[k]=rowVerified?count(r[k]):null;
  rows.set(key,values);
 }
 verified=[...rows.values()].some(r=>r.verified);
 return {rows,scope:raw.scope,verified,origin,revision:verified?revision:null,asOfWorldMs:verified?raw.asOfWorldMs:null};
}

function add(doc,parent,tag,label=''){
 const node=doc.createElement(tag);
 if(label)node.textContent=label;
 parent.append(node);
 return node;
}
function metrics(doc,host,keys,values,isolated=false){
 const grid=add(doc,host,'dl');
 grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%, 8.5rem),1fr));gap:.45rem .8rem;margin:.5rem 0;min-width:0';
 for(const [key,label,unit] of keys){
  const cell=add(doc,grid,'div');
  add(doc,cell,'dt',isolated?({'正式名册':'试点名册','实际就业':'试点就业','当前排班':'试点排班','实际在岗':'试点到岗','登记失业':'试点失业'}[label]??label):label);
  const n=count(values?.[key]),text=n===null?'未知':nfmt.format(n)+' '+unit;
  const value=add(doc,cell,'dd',text);
  value.style.cssText='margin:0;font-weight:600;overflow-wrap:anywhere';
  value.dataset.occupationMetric=key;
  if(isolated&&n!==null)value.setAttribute('aria-label','试点 · '+text);
 }
}

const key=(i,name=null)=>JSON.stringify([i,name]);
const keyword=s=>s.normalize('NFKC').trim().toLocaleLowerCase('zh-CN');
export function occupationChoices(industries,readout,query=''){
 const q=keyword(query);
 const options=new Map();
 industries.forEach((s,i)=>{
  options.set(key(i),{sector:i,occupation:null,label:s.name+' · 行业总计'});
  for(const job of s.jobs??[])if(clean(job?.title))options.set(key(i,job.title),{sector:i,occupation:job.title,label:job.title+' · '+s.name});
 });
 for(const row of readout?.rows.values()??[]){
  if(row.occupation&&row.occupation!==industries[row.sector].name)
   options.set(key(row.sector,row.occupation),{sector:row.sector,occupation:row.occupation,label:row.occupation+' · '+industries[row.sector].name});
 }
 // Candidate occupational definitions are not job openings or roster records.
 for(const role of additionalOccupationCatalog){
  const s=industries[role.sector],k=key(role.sector,role.title);
  if(s&&!options.has(k))options.set(k,{sector:role.sector,occupation:role.title,label:role.title+' · '+s.name+'（候选目录）',planned:true});
 }
 return [...options.values()].filter(x=>!q||keyword(x.label).includes(q));
}

export function createOccupationDirectory(){
 const sessions=new Map();
 return function mount(host,params){
  const {city,cityName,sector=0,industries,officialOnly=false,readout,model}=params;
  const doc=host.ownerDocument, context=params.context??'city', stateKey=JSON.stringify([context,city,context==='recruitment'?sector:null]);
  const initial=key(industries[sector]?sector:0);
  const state=sessions.get(stateKey)??{q:'',selected:initial};
  sessions.set(stateKey,state);
  const input=add(doc,host,'input');
  input.type='search';input.maxLength=40;input.value=state.q;input.placeholder='医生、教师、司机、保洁员…';
  input.setAttribute('aria-label','搜索行业或职业');
  input.style.cssText='box-sizing:border-box;display:block;width:100%;min-width:0;max-width:100%;margin:.55rem 0 .35rem;min-height:2.75rem';
  const select=add(doc,host,'select');
  select.setAttribute('aria-label','选择行业或职业');
  select.style.cssText='box-sizing:border-box;width:100%;min-width:0;max-width:100%;min-height:2.75rem;margin-inline:0';
  const result=add(doc,host,'div');result.setAttribute('aria-live','polite');
  const normalize=packet=>normalizeOccupationReadout(packet,{city,officialOnly,sectors:industries.length});
  let snapshot=normalize(readout),ext=occupationChoices(industries,snapshot),choices=ext;
  const show=()=>{
   result.replaceChildren();
   const choice=choices.find(x=>key(x.sector,x.occupation)===select.value);
   if(!choice){add(doc,result,'p','没有匹配的职业；试试行业名称或其他关键词。');return}
   const row=snapshot?.rows.get(select.value)??(!choice.occupation?snapshot?.rows.get(key(choice.sector,industries[choice.sector].name)):null);
   add(doc,result,'h4',cityName+' · '+choice.label);
   if(params.firmName)add(doc,result,'small','正在查看 '+params.firmName+'；下列数字是全市行业或职业口径，不是该单位人数。');
   if(choice.planned)add(doc,result,'p','候选职业。这里只提供查询，不新增招聘、执照或职位权限。');
   add(doc,result,'p','模型依据：人口普查与产业岗位模型。');
   const aggregate=choice.occupation?null:model?.bySector.get(choice.sector);
   metrics(doc,result,labelKeys,{
    modelPopulation:model?.modelPopulation??row?.modelPopulation??null,
    modelJobs:row?row.modelJobs:aggregate?.modelJobs??null,
    modelWorkers:row?row.modelWorkers:aggregate?.modelWorkers??null
   });
   add(doc,result,'small',choice.occupation?'模型人口为全市口径，不是该职业人数；行业岗位不得当作这个职业的岗位。':'模型人口为全市口径，不在行业之间重复相加。模型岗位与就业不代表正式记录。');
   add(doc,result,'h4',snapshot?.scope==='isolated'?'隔离试点记录（非官网）':'正式用工记录');
   if(!row?.verified)add(doc,result,'p','该行业或职业暂无已核验的用工记录。未知不等于零。');
   else add(doc,result,'p',(snapshot.scope==='isolated'?'试点来源：':'来源：')+row.origin+' · 服务端快照版本 '+row.revision);
   if(row?.origin?.endsWith('/fixed-roster-only'))add(doc,result,'small','正式名册仅统计已核验的既有固定 NPC，不含其他尚未核验的人口，也不代表实际就业或在岗。');
   metrics(doc,result,rosterKeys,row,snapshot?.scope==='isolated');
   add(doc,result,'small','排班不等于已经到岗；登记失业不等于总人口减去模型就业。');
   add(doc,result,'p','找工作、查看职级或管理单位，仍使用原招聘和「我的」入口。');
   if(params.openRecruitment){
    const btn=add(doc,result,'button','查看该行业的现有招聘');btn.type='button';
    btn.onclick=()=>params.openRecruitment(choice.sector);
   }
  };
  const filter=()=>{
   state.q=input.value;
   choices=state.q.trim()?occupationChoices(industries,snapshot,state.q):ext;
   select.replaceChildren();
   for(const item of choices)add(doc,select,'option',item.label).value=key(item.sector,item.occupation);
   select.disabled=!choices.length;
   select.value=choices.some(item=>key(item.sector,item.occupation)===state.selected)
    ?state.selected:choices[0]?key(choices[0].sector,choices[0].occupation):'';
   show();
  };
  input.oninput=filter;
  select.onchange=()=>{state.selected=select.value;show()};
  filter();
  cityDetail(doc,host,params,state);
  if(officialOnly)mountFormalPopulationPanel(host,{guard:()=>host.isConnected&&host.closest('details')?.open!==false&&host.closest('dialog')?.open!==false});
  if(officialOnly)mountPublicServicePanel(host,{guard:()=>host.isConnected&&host.closest('details')?.open!==false&&host.closest('dialog')?.open!==false,city,cityNames:params.cityNames});
  // Keep the user's search, selected row and cursor across periodic host draws.
  return {input,select,updateSnapshot(packet){
   snapshot=normalize(packet);ext=occupationChoices(industries,snapshot);filter();
  }};
 };
}

// City-detail feed is a bounded, same-version simulation and roster audit.
// It does not supply individual identities, jobs, qualifications or duty.
const citySchema='world63-city-pop-summary-v1';
const isCount=n=>count(n)!==null;
const countKeys=['matchedEmployers','storedRecords','validRecords','civilFieldsPresent','missingRecords'];
function cityRosterBucket(b){
 if(!b||countKeys.some(k=>!isCount(b[k]))||b.validRecords>b.storedRecords||
    b.civilFieldsPresent>b.validRecords||!Number.isSafeInteger(b.matchedEmployers*5)||
    b.storedRecords+b.missingRecords!==b.matchedEmployers*5)return null;
 return Object.fromEntries(countKeys.map(k=>[k,b[k]]));
}
export function normalizeCityOccupationSummary(raw,city,industryCount=12){
 if(!raw||raw.ok!==true||raw.scope!==citySchema||raw.city!==city||
    !['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(raw.epochId)||
    !isCount(raw.worldVersion)||raw.worldVersion===0||
    !isCount(raw.population)||!isCount(raw.districtCount)||raw.districtCount===0||raw.districtCount>32||
    raw.completePinnedCounts!==false||raw.formalPresence!==false||
    raw.registeredEmployment!==null||!raw.demographics||
    ['minor','retired','otherInactive'].some(k=>raw.demographics[k]!==null))return null;
 const {baseline,savedSimulation:s,roster:r}=raw;
 const basis=['jobs','employed'],model=['jobs','employed','seeking','unclassified'];
 if(!baseline||!s||basis.some(k=>!isCount(baseline[k]))||model.some(k=>!isCount(s[k]))||
    baseline.employed>baseline.jobs||s.employed>s.jobs||
    baseline.employed!==s.employed+s.seeking||raw.population!==s.employed+s.seeking+s.unclassified||
    !r||r.geographicBasis!=='registered-employer-city-not-residence'||r.assignmentVerified!==false||
    r.dispatchEligible!==false||r.verifiedNamedWorkers!==null||r.addedPopulation!==0||
    r.coverage?.complete!==false||r.coverage?.scope!=='known-economic-roster-index-window-only')return null;
 const fixed=cityRosterBucket(r.fixed),extended=cityRosterBucket(r.extended),coverage=r.coverage;
 if(!fixed||!extended||coverage.fixedExpectedEmployers!==industryCount||!isCount(coverage.fixedUnavailableEmployers)||
    fixed.matchedEmployers+coverage.fixedUnavailableEmployers!==industryCount||
    !Array.isArray(coverage.extendedWindow)||coverage.extendedWindow.length!==2||
    !coverage.extendedWindow.every(isCount)||coverage.extendedWindow[0]>coverage.extendedWindow[1]||
    !isCount(coverage.extendedUnavailableFirmIdsInWindow)||
    extended.matchedEmployers+coverage.extendedUnavailableFirmIdsInWindow>coverage.extendedWindow[1]-coverage.extendedWindow[0]+1)return null;
 const sectors=raw.sectors;
 if(!Array.isArray(sectors)||sectors.length!==industryCount)return null;
 const normalized=new Map();
 for(const q of sectors){
  const a=cityRosterBucket(q?.roster?.fixed),b=cityRosterBucket(q?.roster?.extended);
  if(!q||!Number.isInteger(q.sector)||q.sector<0||q.sector>=industryCount||normalized.has(q.sector)||
     ['baselineJobs','baselineEmployed','modelUnits','modelJobs','modelEmployed'].some(k=>!isCount(q[k]))||
     q.baselineEmployed>q.baselineJobs||q.modelEmployed>q.modelJobs||
     !a||!b||q.roster.verifiedNamedWorkers!==null)return null;
  normalized.set(q.sector,{sector:q.sector,baselineJobs:q.baselineJobs,baselineEmployed:q.baselineEmployed,
   modelUnits:q.modelUnits,modelJobs:q.modelJobs,modelEmployed:q.modelEmployed,fixed:a,extended:b});
 }
 const rows=[...normalized.values()];
 const sum=(k,source=null)=>rows.reduce((n,a)=>n+(source?a[source][k]:a[k]),0);
 if(sum('baselineJobs')!==baseline.jobs||sum('baselineEmployed')!==baseline.employed||
    sum('modelJobs')!==s.jobs||sum('modelEmployed')!==s.employed||
    countKeys.some(k=>sum(k,'fixed')!==fixed[k]||sum(k,'extended')!==extended[k]))return null;
 return {city,population:raw.population,districtCount:raw.districtCount,worldVersion:raw.worldVersion,
  baseline:{jobs:baseline.jobs,employed:baseline.employed},
  model:{jobs:s.jobs,employed:s.employed,seeking:s.seeking,unclassified:s.unclassified},
  roster:{fixed,extended,coverage:{fixedUnavailableEmployers:coverage.fixedUnavailableEmployers,
   extendedWindow:[...coverage.extendedWindow],extendedUnavailableFirmIdsInWindow:coverage.extendedUnavailableFirmIdsInWindow}},
  sectors:normalized};
}
function cityDetail(doc,host,params,state){
 const detail=add(doc,host,'details');detail.dataset.occupationCityDetail='';
 detail.style.cssText='margin:.55rem 0;min-width:0;overflow-wrap:anywhere';
 const summary=add(doc,detail,'summary','城市人口与经济名册');summary.style.minHeight='2.75rem';
 const body=add(doc,detail,'div');body.setAttribute('aria-live','polite');
 let pending=false,loaded=false;
 const rosterMetrics=[['matchedEmployers','已匹配单位','家'],['storedRecords','存量记录','条'],['validRecords','格式有效记录','条'],
  ['civilFieldsPresent','民事字段齐全（未验身份）','条'],['missingRecords','单位槽位缺记录','条']];
 function display(data){
  body.replaceChildren();
  if(!data){add(doc,body,'p','城市明细暂不可核验；模型求职、未分类和经济名册均未知。原职业目录可继续查看。');return}
  add(doc,body,'h4',params.cityName+' · 守恒人口模型');
  add(doc,body,'small','服务端快照版本 '+data.worldVersion+' · '+data.districtCount+' 区。以下为模型居民统计，不是实名登记。');
  metrics(doc,body,[['population','模型总人口','人'],['jobs','模型岗位','个'],['employed','模型就业','人'],
    ['seeking','模型求职池','人'],['unclassified','未分类人口','人']],{...data.model,population:data.population});
  add(doc,body,'small','模型就业＋模型求职池＋未分类人口＝全市模型人口。未分类可包含未核实的未成年、退休及其他非劳动力，不等于失业；正式就业、实名失业、真实到岗均未知。');
  add(doc,body,'h4','经济 NPC 名册 · 按单位注册地址');
  add(doc,body,'small','固定及扩展经济单位的持久记录，不是居民计数，也不代表正式在岗；两者都不新增人口。固定经济记录含特殊经济槽位 civic-32，上方普通固定 NPC 名册排除它，两种口径不可相加。扩展仅覆盖已核验索引范围，并非全量。');
  for(const [key,label] of [['fixed','固定经济单位'],['extended','扩展经济单位']]){
   const group=add(doc,body,'div');group.dataset.cityRoster=key;add(doc,group,'h4',label);
   metrics(doc,group,rosterMetrics,data.roster[key]);
  }
  add(doc,body,'small','固定不可核验单位 '+data.roster.coverage.fixedUnavailableEmployers+' 家；扩展索引窗口 '+data.roster.coverage.extendedWindow.join('–')+'，窗口内不可用索引 '+data.roster.coverage.extendedUnavailableFirmIdsInWindow+' 个。');
  const byIndustry=add(doc,body,'details');add(doc,byIndustry,'summary','按行业查看模型与单位记录');
  for(const [index,q] of data.sectors){
   const row=add(doc,byIndustry,'div');row.style.cssText='margin:.6rem 0;min-width:0';
   add(doc,row,'h4',params.industries[index]?.name??'行业 '+index);
   metrics(doc,row,[['modelJobs','模型岗位','个'],['modelEmployed','模型就业','人'],
    ['fixed','固定经济名册','条'],['extended','扩展经济名册','条']],
    {...q,fixed:q.fixed.storedRecords,extended:q.extended.storedRecords});
  }
 }
 detail.ontoggle=async()=>{
  if(!detail.isConnected)return;
  state.cityDetailOpen=detail.open;
  if(!detail.open||pending||loaded)return;
  if(!params.readCitySummary){display(null);return}
  pending=true;body.textContent='正在查询城市同版快照…';
  try{
   const result=await params.readCitySummary();
   // A changed city, closed modal or discarded host cannot receive this reply.
   if(!detail.isConnected||!detail.open)return;
   const data=normalizeCityOccupationSummary(result,params.city,params.industries.length);
   display(data);loaded=!!data;
  }catch{if(detail.isConnected&&detail.open)display(null)}
  finally{pending=false}
 };
 detail.open=!!state.cityDetailOpen;
}
