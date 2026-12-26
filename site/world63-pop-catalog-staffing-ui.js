// This component must only mount with server-confirmed admission.
export function mountCatalogStaffing(container,{admitted=false,fetcher=(url,options)=>globalThis.fetch(url,options)}={}){
 if(admitted!==true||!container?.appendChild||typeof fetcher!=='function')return null;
 const doc=container.ownerDocument,root=doc.createElement('section');root.setAttribute('aria-label','全职业招聘独立试点');
 const title=doc.createElement('h3');title.textContent='全职业招聘独立试点';root.append(title);
 const notice=doc.createElement('p');notice.textContent='仅独立合成岗位及居民；不影响正式员工、玩家、资产。';root.append(notice);
 const summary=doc.createElement('p');summary.setAttribute('aria-live','polite');root.append(summary);
 const refresh=doc.createElement('button');refresh.type='button';refresh.textContent='刷新招聘市场';root.append(refresh);
 const list=doc.createElement('div');root.append(list);
 const applicants=doc.createElement('div');root.append(applicants);
 let busy=false;
 function line(parent,tag,content){const e=doc.createElement(tag);e.textContent=content;parent.append(e);return e;}
 function render(v){
  list.replaceChildren();applicants.replaceChildren();
  if(!v?.ok||v.formal!==false||v.synthetic!==true){summary.textContent='独立招聘试点暂不可用（独立数据核验未通过）';return}
  const result=v.result,reason={'hired':'录用成功','replayed':'重复请求：保留既有结果','already-employed':'已有任职','no-eligible-improving-vacancy':'无具备资格且有预算的空缺','request-conflict':'请求与先前结果冲突'};
  summary.textContent='可搜索职业 '+v.searchableRoles+'；本独立试点获准岗位类别 '+v.approvedDemoRoles+'；任职 '+v.assigned+'；已付工资 '+v.wagesPaid+' 联邦币'+(result?'；'+(reason[result.reason]??'未通过，请刷新'):'');
  line(list,'h4','已批准的岗位和报价');
  for(const j of v.jobs)line(list,'p',j.sectorName+' · '+j.unit+' · '+j.title+'：每班 '+j.wage+' 联邦币；空位 '+j.vacancies+'；可预算班次 '+j.affordableShifts+'；已录用 '+j.assignments);
  line(applicants,'h4','试点居民');
  for(const a of v.applicants){const p=line(applicants,'p',a.label+' · '+(a.licensedFor.join('、')||'无此试点资格')+(a.assignment?'；已任职 '+a.assignment.title+'；排班 '+(a.assignment.shift?format(a.assignment.shift.startMinute)+' '+a.assignment.shift.durationMinutes+'分钟':'未知')+'；报价 '+a.assignment.wage+' 联邦币':'；未任职'));
   if(a.mayApply){const b=line(p,'button','申请岗位');b.type='button';b.onclick=()=>run(a.selector)}
  }
 }
 const format=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 let pending=null;
 async function run(selection){
  if(busy)return;busy=true;refresh.disabled=true;
  for(const b of applicants.querySelectorAll('button'))b.disabled=true;
  let stage='network',status=null;
  try{let options={credentials:'same-origin',headers:{'X-Xile-Map-Mode':'national-63'}};
   if(selection){if(pending?.selection!==selection)pending={action:'apply',selection,requestId:globalThis.crypto.randomUUID()};
    options={...options,method:'POST',headers:{...options.headers,'Content-Type':'application/json'},body:JSON.stringify(pending)}}
   const res=await fetcher('/api/world/world63/pop-catalog-staffing',options);
   stage='http';status=res.status;if(!res.ok)throw Error();
   stage='decode';const result=await res.json();
   stage='render';render(result.pilot);if(selection)pending=null;
  }catch{
   const detail=stage==='http'&&Number.isSafeInteger(status)&&status>=100&&status<=599?'HTTP '+status:
    {network:'网络未响应',http:'响应未确认',decode:'响应格式错误',render:'界面读取异常'}[stage]??'请求异常';
   summary.textContent='请求未确认（'+detail+'）；请刷新核对任职或重试。'
  }
  finally{busy=false;refresh.disabled=false;for(const b of applicants.querySelectorAll('button'))b.disabled=false}
 }
 refresh.onclick=()=>run();container.append(root);run();return{refresh:()=>run(),remove:()=>root.remove()};
}

