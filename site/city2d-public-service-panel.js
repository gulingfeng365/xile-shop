// Independent official read-only municipal/education panel. No mutations.
const add=(d,p,k,t)=>{const n=d.createElement(k);if(t!==undefined)n.textContent=t;p.append(n);return n};
const count=n=>Number.isSafeInteger(n)&&n>=0?n.toLocaleString('zh-CN'):'未知';
const valid=(r,city)=>r?.definition==='formal-public-service-read-v1'&&r.readOnly===true&&r.city===city&&Number.isSafeInteger(r.worldVersion)&&r.writes===0&&r.authorizesEmployment===false&&r.authorizesPay===false&&r.authorizesDispatch===false&&Array.isArray(r.education?.facilities)&&r.education.facilities.length<=19&&r.population&&r.municipal;
const metric=(d,p,label,value)=>add(d,p,'p',label+'：'+count(value));
const records=(d,p,r)=>{for(const [k,label] of [['playerSelf','玩家本人学籍记录'],['playerChild','玩家子女学籍记录'],['legacyNPCSelf','既有NPC本人学籍记录'],['legacyNPCChild','既有NPC子女学籍记录']])metric(d,p,label,r?.[k]);};
export function mountPublicServicePanel(host,{guard=()=>true,endpoint='/api/world/world63/society',fetcher=fetch,city=0,cityNames=[]}={}){
 const d=host.ownerDocument,detail=add(d,host,'details');detail.dataset.formalPublicServices='';detail.style.cssText='min-width:0;overflow-wrap:anywhere;margin:.55rem 0';
 const title=add(d,detail,'summary','实际公共服务 · 市政 / 教育');title.style.minHeight='2.75rem';
 const select=add(d,detail,'select');select.setAttribute('aria-label','公共服务城市');select.style.cssText='width:100%;min-width:0;min-height:2.75rem';
 for(let i=0;i<63;i++){const opt=add(d,select,'option',cityNames[i]||('城市 '+(i+1)));opt.value=i;} select.value=Number.isSafeInteger(city)&&city>=0&&city<63?city:0;
 const btn=add(d,detail,'button','刷新公共服务');btn.type='button';btn.style.minHeight='2.75rem';const body=add(d,detail,'div');body.setAttribute('aria-live','polite');
 let seq=0;const active=()=>detail.open&&detail.isConnected&&guard();
 const load=async()=>{if(!active())return;const token=++seq,city=+select.value;body.textContent='正在读取正式单位、学籍与人口需求…';
 try{const q=new URLSearchParams({feed:'occupation-public-services',city});const res=await fetcher(endpoint+'?'+q,{method:'GET',credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}});const packet=res.ok?await res.json():null;if(!active()||seq!==token)return;
 const r=packet?.publicServices;body.replaceChildren();if(!valid(r,city)){body.textContent='正式公共服务暂不可核验。未知不等于零。';return;}
 add(d,body,'h3',r.cityName+' · 正式世界版本 '+r.worldVersion);
 metric(d,body,'本城正式准入生成身份',r.population.admittedWithinCity);metric(d,body,'基础人口模型（不等于新增）',r.population.baselinePopulation);
 const a=r.population.ageEvidence;
 if(a&&a.notLiveClockReceipt===true&&a.notEmploymentQualification===true&&Number.isSafeInteger(a.worldVersion)&&a.worldVersion<=r.worldVersion){
 add(d,body,'h4','人口潜在教育需求 · 历史处理快照 v'+a.worldVersion);add(d,body,'p','这是截至该权威处理时刻的年龄推算，不是当前实时报名、学籍、任职或到岗。');
 for(const [k,label] of [['admitted','快照正式准入人数'],['primary','6–11岁潜在小学需求'],['lowerSecondary','12–14岁潜在初中需求'],['upperSecondary','15–17岁潜在高中需求'],['tertiaryAgeBand','18–22岁高等教育年龄段'],['unknownAge','未知年龄']])metric(d,body,label,a[k]);
 }else add(d,body,'p','同一正式范围年龄快照不可核验，潜在需求未知。');
 add(d,body,'h4','市政办件及现有单位');metric(d,body,'待审核正式玩家办件记录',r.municipal.actualPendingPlayerCaseRecords);metric(d,body,'实际物理工作人员位置',r.municipal.facility?.physicalStaffWorkstations);metric(d,body,'正式单位记录岗位容量',r.municipal.facility?.explicitStaffCapacity);metric(d,body,'已核证实际在岗位置（仅有限岗位）',r.municipal.verifiedAtWorkstation);metric(d,body,'全城实际NPC在岗',r.municipal.actualNpcOnDuty);
 add(d,body,'small','几何位置与经济岗位不等于已聘用；当前读取不会任用、调派或发薪。');add(d,body,'h4','教育学籍记录及校园场所');records(d,body,r.education.actualExistingSchoolingRecords);metric(d,body,'实际唯一学生人数',r.education.actualUniqueStudentPeople);metric(d,body,'生成NPC实际学籍',r.education.actualGeneratedEnrollment);metric(d,body,'核证地图建成校园/大学',r.education.facilities.filter(f=>f.verifiedBuiltFacility).length);
 for(const f of r.education.facilities){const section=add(d,body,'details');add(d,section,'summary',f.kind==='education-fixed-university-unit'?'现有大学单位':'校园 '+(f.school??'未知'));metric(d,section,'物理工作人员位置',f.physicalStaffWorkstations);metric(d,section,'正式单位岗位容量',f.explicitStaffCapacity);metric(d,section,'实际在岗',f.actualOnDuty);if(f.currentSchoolingRecords)records(d,section,f.currentSchoolingRecords);}
 }catch{if(active()&&seq===token)body.textContent='正式公共服务暂不可核验，点击刷新重试。';}};
 detail.ontoggle=()=>{if(detail.open)void load();else ++seq;};btn.onclick=select.onchange=()=>void load();return {detail};
}
