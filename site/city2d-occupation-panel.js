// Read-only occupation directory. Browser labels cannot create a roster,
// approve an application or turn a modeled headcount into formal employment.
export const occupationReadoutSchema='world63-occupation-readout-v1';
const nfmt=new Intl.NumberFormat('zh-CN');
const clockFmt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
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
  const jobs=count(v?.slots),workers=count(v?.workers);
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
 // A planned occupation is discoverable without an invented hiring post.
 const hasCleaner=[...options.values()].some(x=>x.occupation==='保洁员');
 if(!hasCleaner&&industries[9]?.name==='建筑地产')options.set(key(9,'保洁员'),{sector:9,occupation:'保洁员',label:'保洁员 · 建筑地产（候选目录）',planned:true});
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
  select.style.cssText='box-sizing:border-box;width:100%;min-width:0;max-width:100%;min-height:2.75rem';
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
    modelJobs:row?.modelJobs??aggregate?.modelJobs??null,
    modelWorkers:row?.modelWorkers??aggregate?.modelWorkers??null
   });
   add(doc,result,'small',choice.occupation?'模型人口为全市口径，不是该职业人数；行业岗位不得当作这个职业的岗位。':'模型人口为全市口径，不在行业之间重复相加。模型岗位与就业不代表正式记录。');
   add(doc,result,'h4',snapshot?.scope==='isolated'?'隔离试点记录（非官网）':'正式用工记录');
   if(!row?.verified)add(doc,result,'p','该行业或职业暂无已核验的用工记录。未知不等于零。');
   else add(doc,result,'p',(snapshot.scope==='isolated'?'试点来源：':'来源：')+row.origin+' · 修订 '+row.revision+' · 游戏时间 '+clockFmt.format(new Date(snapshot.asOfWorldMs)));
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
  // Keep the user's search, selected row and cursor across periodic host draws.
  return {input,select,updateSnapshot(packet){
   snapshot=normalize(packet);ext=occupationChoices(industries,snapshot);filter();
  }};
 };
}
