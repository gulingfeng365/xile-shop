// Optional display of the ORIGINAL authenticated current role's actual
// receipt evidence. Not a route, ETA, ticket or attendance confirmation.
export function mountFormalActualSection(root,{readActualEvidence}={}){
 if(typeof readActualEvidence!=='function')throw Error('original own-role receipt reader required');
 const doc=root.ownerDocument,el=(tag,text,attrs={})=>{const x=doc.createElement(tag);if(text!=null)x.textContent=String(text);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x};
 const stages={'boarded-awaiting-departure':'已核原乘车回执，待发车','in-transit':'已核原乘车回执，原时钟处于行程窗口','awaiting-actual-arrival-confirmation':'原时间已到，仍待实际到站回执'};
 let busy=false,disabled=false,active=false,serial=0,ab=null,value=null,context=null,message='只读查询本人原正式角色回执，不代表当前物理位置。';
 const reset=()=>{serial++;ab?.abort();ab=null;busy=false;value=null;message='只读查询本人原正式角色回执，不代表当前物理位置。'};
 function render(){
  const b=el('button','只读查询本人原行程与到岗回执',{type:'button'});b.dataset.choiceFocus='formal-actual-receipts';b.disabled=disabled||busy||!active;b.addEventListener('click',read);
  const list=el('div',null,{'aria-label':'原本人回执审阅'});
  if(value){
   if(value.activeRideConflict)list.append(el('p','原在途证据冲突，不能判断现行行程。'));
   for(const [label,r] of [['铁路',value.rail],['地铁',value.metro]])list.append(el('p',label+'：'+(r?String(r.line??r.service)+' · '+r.from+' → '+r.to+'；'+(stages[r.stage]??'未知'):'未证实当前原回执，不能据此断言没有行程。')));
   for(const [label,r] of [['铁路',value.railArrival],['地铁',value.metroArrival]])if(r?.historicalReceipt===true&&r.subsequentStationExitUnverified===true)list.append(el('p',label+'历史到站回执：'+r.station+'；后续出站和当前所在位置未知。'));
   const w=value.workplace;list.append(el('p','原到岗：'+(w?w.stage==='work-started-currently-offsite'?'曾核原到岗回执，当前标为离岗。':'曾核原到岗回执，当前物理在岗未知。':'未核原到岗回执，不等于未就业。')));
   list.append(el('p','实际当前位置、乘车权限、座位、票价、实际出发及ETA、现时出勤及工资未知；不产生任何业务确认。'));
   list.append(el('small','此为本次只读审阅，角色／时钟改变须重新查询。'));
  }
  root.replaceChildren(el('h3','本人原行程与到岗回执（只读）'),b,el('p',message,{role:'status','aria-live':'polite'}),list);
 }
 async function read(){
  if(!active||disabled||busy)return;const n=++serial;ab=new AbortController();busy=true;value=null;message='读取本人原回执…';render();
  try{const r=await readActualEvidence({signal:ab.signal});if(n!==serial)return;
   if(r?.ok!==true||r.source!=='original-own-role-actual-receipt-review-v1'||r.complete!==false||r.physicalPosition!==null||r.authorizesWrite!==false||r.authorizesMovement!==false||r.authorizesSeat!==false||r.authorizesAttendance!==false||r.authorizesPay!==false){message='原正式角色或回执未知；不会借用预览角色或估算到场。';return}
   if(r.rail&&!Object.hasOwn(stages,r.rail.stage)||r.metro&&!Object.hasOwn(stages,r.metro.stage)){message='原回执未核。';return}
   value=r;message='已完成本次本人原回执审阅（无交易）。';
  }catch{if(n===serial)message='原回执读取失败；不自动重试或推断到场。'}finally{if(n===serial){busy=false;ab=null;render()}}
 }
 render();return {update({visible,blocked,scopeKey=null}){const next=!!visible;if(next!==active||scopeKey!==context||blocked&&!disabled)reset();active=next;disabled=!!blocked;context=scopeKey;render()}};
}
