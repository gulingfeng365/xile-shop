// Read-only actual R855 asset composer (not deployable: owner and migration absent).
export default async()=>{const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');const unpack=async s=>new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();async function pack(s){const bytes=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=8192)b+=String.fromCharCode(...bytes.slice(i,i+8192));return btoa(b)}
const p='/accounts/'+accountId+'/workers/scripts/xile-world63-official';const x=await cloudflare.request({method:'GET',path:p+'/content/v2'}),s=typeof x==='string'?x:new TextDecoder().decode(x),boundary=s.slice(0,s.indexOf('\r\n'));const modules=s.split(boundary).filter(p=>/name="[^"]+"/.test(p)).map(p=>{const at=p.indexOf('\r\n\r\n');return {name:p.slice(0,at).match(/name="([^"]+)"/)[1],code:p.slice(at+4,-2)}});const main=modules.find(p=>p.code.includes('"/city2d.js":"H4sI'));if(modules.length!==43||!main||await sha(main.code)!=='cbaaab0ec5923204c0538088864e55256cef62c04e1ae382957b7a9cdbd232a6')throw Error('unexpected R855 baseline');
const re=/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g;const entries=[...main.code.matchAll(re)];const original=new Map(entries.map(e=>[e[1],e]));if(original.size!==267||entries.length!==267)throw Error('inventory');const names=['/city2d.js','/city2d-society.js','/city2d-online.js','/open-world.html'];const values=new Map(await Promise.all(names.map(async n=>[n,await unpack(original.get(n)[2])])));
const clientSource={"/world63-family-mobility-runtime-panel.mjs":"// Private signed-session host. No cookies, account data or pose cache.\nimport {mountFamilyVehicles,unmountFamilyVehicles} from './world63-family-mobility-gateway-client.mjs';\nimport {mountFamilyFinance,unmountFamilyFinance} from './world63-family-mobility-loans-panel.mjs';\nimport {mountFamilyHandoff,unmountFamilyHandoff} from './world63-family-mobility-handoff-client.mjs';\nimport {renderFamilyDrive} from './world63-family-mobility-driving-panel.mjs';\nconst screens=new WeakMap();\n\nexport function mountFamilyConsole(root,{onRecovery,onChange,road}={}){\n if(!root?.ownerDocument)return null;\n screens.get(root)?.dispose();\n const doc=root.ownerDocument;\n const create=(tag,text,css)=>{\n  const node=doc.createElement(tag);node.textContent=text;node.style.cssText=css;return node;\n };\n const shell=create('div','','width:100%;min-width:0;box-sizing:border-box;line-height:1.5;text-align:left');\n const toolbar=create('div','','display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:4px;'+\n  'margin:0 0 8px;background:#e4eeea;border-radius:12px;box-sizing:border-box;width:100%');\n toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','家庭车辆');\n const panel=create('div','','min-width:0;overflow-wrap:anywhere');\n shell.append(toolbar,panel);\n let page=null,child=null,revision=0,closed=false,handoff=null;\n const detach=()=>{\n  if(!child)return;\n  [unmountFamilyVehicles,unmountFamilyFinance,unmountFamilyHandoff][page](child);\n  child=null;handoff=null;\n };\n const buttons=['车籍','车款','用车'].map((label,i)=>{\n  const button=create('button',label,'box-sizing:border-box;font:600 15px/1.3 system-ui,sans-serif;padding:5px 2px;'+\n   'margin:0;border:0;border-radius:8px;min-width:0;width:100%;min-height:44px;cursor:pointer;white-space:normal');\n  button.type='button';button.onclick=()=>open(i);toolbar.append(button);return button;\n });\n async function open(index){\n  if(closed||!buttons[index])return false;\n  const turn=++revision;\n  detach();page=index;\n  const host=child=doc.createElement('div');\n  panel.replaceChildren(host);panel.setAttribute('aria-busy','true');\n  buttons.forEach((b,i)=>{\n   b.setAttribute('aria-pressed',String(index===i));\n   b.style.background=index===i?'#115644':'transparent';b.style.color=index===i?'white':'#193e36';\n  });\n  const current=()=>!closed&&turn===revision;\n  try{\n   if(index===0)return await mountFamilyVehicles(host);\n   if(index===1)return await mountFamilyFinance(host,{road,onChange:()=>{if(current())onChange?.()}});\n   const result=await mountFamilyHandoff(host,{renderFamilyDrive,road,onRecovery:v=>{if(current())onRecovery?.(v)}});\n   if(!current()){result?.dispose();return false}\n   handoff=result;\n   return !!result;\n  }finally{\n   if(current())panel.setAttribute('aria-busy','false');\n  }\n }\n const api={\n  refresh:()=>open(page),\n  afterPresence:stopped=>handoff?.afterPresence(stopped)??Promise.resolve(false),\n  walk:op=>handoff?.walk(op)??Promise.resolve(false),\n  dispose(){\n   if(closed)return;\n   closed=true;revision++;detach();screens.delete(root);root.replaceChildren();\n   onRecovery?.({drive:null,walk:null});\n  }\n };\n screens.set(root,api);root.replaceChildren(shell);\n void open(0);\n return api;\n}\n","/world63-family-mobility-loans-panel.mjs":"// Mount only in the authenticated map. Unmount on logout or character\n// change. An interrupted POST is reconciled by its original opaque reference.\nconst path='/api/world/world63/society/family-vehicles/finance';\nconst screens=new WeakMap();\nconst valid=n=>Number.isSafeInteger(n)&&n>=0;\nconst amount=n=>{if(!valid(n))throw Error();return n.toLocaleString('zh-CN')+' 联邦币'};\nconst requireValue=v=>{if(!v)throw Error()};\nconst choice={advance:'预还一期',due:'补缴到期款',payoff:'提前结清'};\nconst duration=ms=>{\n requireValue(valid(ms)&&ms>0);\n const minutes=Math.floor(ms/60000),days=Math.floor(minutes/1440),hours=Math.floor(minutes/60)%24;\n return [days&&days+' 天',hours&&hours+' 小时',minutes%60&&minutes%60+' 分钟'].filter(Boolean).join(' ')||'不足一分钟';\n};\nexport function unmountFamilyFinance(root){\n screens.get(root)?.abort();screens.delete(root);root.replaceChildren();\n}\nexport async function mountFamilyFinance(root,{onChange,road}={}){\n if(!root?.ownerDocument)return false;\n unmountFamilyFinance(root);\n const controller=new AbortController(),{signal}=controller;\n screens.set(root,controller);\n const active=()=>!signal.aborted&&screens.get(root)===controller;\n const load=async actionRef=>{\n  requireValue(active());\n  const headers={'X-Xile-Map-Mode':'national-63'};\n  if(actionRef)headers['Content-Type']='application/json';\n  const response=await fetch(path,{method:actionRef?'POST':'GET',headers,credentials:'same-origin',mode:'same-origin',\n   redirect:'error',cache:'no-store',signal,body:actionRef?JSON.stringify({actionRef}):undefined});\n  const v=await response.json();\n  requireValue(active()&&(response.ok||!actionRef&&response.status===409&&v.offer===null&&v.bill===null&&\n   v.withdrawal&&!v.parking));\n  return v;\n };\n const paint=({offer,bill,withdrawal,parking=[]},message='')=>{\n  requireValue(active()&&!(offer&&bill)&&Array.isArray(parking)&&parking.length<=8);\n  const doc=root.ownerDocument,box=doc.createElement('section');\n  box.lang='zh-CN';box.setAttribute('aria-label','车款与还款');\n  box.style.cssText='box-sizing:border-box;width:100%;min-width:0;padding:1rem;color:#143d35;background:#f3f8f5;'+\n   'font:1rem/1.55 system-ui,sans-serif;overflow-wrap:anywhere;border-radius:12px;font-variant-numeric:tabular-nums';\n  const add=(tag,text,css='')=>{\n   const n=doc.createElement(tag);n.textContent=text;\n   n.style.cssText='margin:0 0 .65rem;'+css;box.append(n);return n;\n  };\n  const status=add('p',message,'font-weight:600');\n  status.setAttribute('role','status');\n  const buttons=[];\n  let check=null,pending=false;\n  const waitingForFoot=!!(road&&offer?.footing===null);\n  const enable=()=>buttons.forEach(({b,gate,foot})=>{\n   b.disabled=pending||foot&&waitingForFoot||!!gate&&!gate.checked;b.style.opacity=b.disabled?'.55':'1';\n  });\n  const action=(text,ref,done,gate=check,foot=!!offer)=>{\n   requireValue(typeof ref==='string'&&/^[a-f0-9]{64}$/.test(ref));\n   const button=add('button',text,'display:block;width:100%;min-height:46px;padding:.65rem;border-radius:8px;'+\n    'border:1px solid #145e50;font:inherit;background:#145e50;color:white;white-space:normal;cursor:pointer');\n   buttons.push({b:button,gate,foot});button.type='button';\n   button.addEventListener('click',async()=>{\n    if(!active()||pending||button.disabled||box.parentNode!==root)return;\n    pending=true;enable();\n    let atCounter=!!(foot&&offer?.footing&&road);\n    status.textContent=atCounter?'正在原地核对到店位置…':'正在核对本次交易…';\n    try{\n     if(atCounter){\n      await road.confirmPosition(offer.footing,load);\n      requireValue(active()&&box.parentNode===root&&(!gate||gate.checked));\n      atCounter=false;status.textContent='位置已核对，正在办理购车…';\n     }\n     const response=await load(ref);requireValue(response.ok===true);\n     requireValue(response.stationary!==true);\n     try{paint(await load(),done)}\n     catch{\n      if(active()&&box.parentNode===root)status.textContent=done+' 其他账单请刷新后核验。';\n     }\n     if(active()&&typeof onChange==='function')onChange();\n    }catch{\n     if(active()&&box.parentNode===root){\n      pending=false;enable();\n      status.textContent=atCounter?'到店位置未确认，本次未提交购车。请在车行重新打开车款。':\n       '结果待核对。请刷新账单，或用原订单重试。';\n     }\n    }\n   });\n   return button;\n  };\n  if(offer){\n   const {name,total,monthlyCost,loan,actionRef}=offer;\n   requireValue(typeof name==='string'&&name&&valid(total)&&total>0);\n   add('h3',name);\n   add('p','含税费与保险 '+amount(total),'font-size:1.25rem;font-weight:700');\n   add('p','预计每月用车 '+amount(monthlyCost)+'。车辆交付后停在车行，须本人到店确认。');\n   if(road&&Object.hasOwn(offer,'footing')){\n    add('p',waitingForFoot?'请先沿地图步行至车行，在正式步行位置核验后重新打开车款。':\n     '可先阅读条款。点击确认后，将核对原地步行位置再提交这笔订单。');\n   }\n   if(loan){\n    const {principal,down,termWeeks,periods,aprBps,totalDue,installment,lastInstallment}=loan;\n    requireValue(loan.kind==='bank'&&[4,8,12].includes(termWeeks)&&aprBps===1200&&\n     valid(principal)&&principal>=20&&principal<=1000&&down+principal===total&&\n     valid(periods)&&periods>0&&periods<=termWeeks&&totalDue===(periods-1)*installment+lastInstallment);\n    add('p','首付 '+amount(down)+' · 银行贷款 '+amount(principal));\n    add('p','年利率 12% · '+termWeeks+' 个自然周。每周 '+amount(installment)+'，末期 '+amount(lastInstallment)+\n     '。按期共还 '+amount(totalDue)+'，含利息 '+amount(totalDue-principal)+'。');\n    const label=add('label','我同意银行放款并转存支付车款，结清前车辆不可转让。','display:block;padding:.5rem 0');\n    check=doc.createElement('input');check.type='checkbox';check.style.cssText='width:1.2rem;height:1.2rem;vertical-align:middle;margin-right:.5rem';\n    check.addEventListener('change',enable);label.prepend(check);\n   }\n   action(loan?'原地确认贷款购车':'原地确认全款购车',actionRef,'已完成购车，请在车行提车。');\n  }else if(bill){\n   requireValue(valid(bill.outstanding)&&bill.outstanding>0&&Array.isArray(bill.options)&&bill.options.length>0&&bill.options.length<=2);\n   add('h3','购车贷款');\n   add('p','当前结清金额 '+amount(bill.outstanding),'font-size:1.25rem;font-weight:700');\n   add('p','本金 '+amount(bill.principal)+' · 已还 '+amount(bill.paid));\n   const date=new Date(bill.nextDueAt);requireValue(Number.isFinite(+date));\n   add('p',bill.dueNow?'已到期 '+amount(bill.dueNow):'下次到期 '+date.toLocaleString('zh-CN',{hour12:false})+'（本地时间）');\n   add('p','确认后从本人存款还款，结清后解除车辆转让限制。');\n   for(const o of bill.options){\n    requireValue(Object.hasOwn(choice,o.kind)&&o.amount>0&&o.amount<=bill.outstanding);\n    action((o.kind==='payoff'&&bill.dueNow>=bill.outstanding?'结清':choice[o.kind])+' '+amount(o.amount),\n     o.actionRef,o.kind==='payoff'?'贷款已结清。':'还款已入账。');\n   }\n  }else{\n   requireValue(offer===null&&bill===null);\n   if(withdrawal)add('p','购车条件有变，暂时无法成交。可以稍后刷新，也可以撤回申请。');\n   else if(!parking.length)add('p','暂无待确认车款或未结清的购车贷款。');\n  }\n  for(const {actionRef,town,publicCode,amount:fee,payWithin,remaining} of parking){\n   requireValue(typeof town==='string'&&town&&/^[A-Z0-9][A-Z0-9-]{1,15}$/.test(publicCode)&&\n    fee>0&&remaining>=payWithin);\n   add('h3',town+' · 市政标线位 '+publicCode,'margin-top:1rem;padding-top:.85rem;border-top:1px solid #accac0');\n   add('p','本期 '+amount(fee)+' · 计入公库','font-size:1.15rem;font-weight:700');\n   add('p','按本次读取的游戏时间，缴费期限还剩 '+duration(payWithin)+'，许可还剩 '+duration(remaining)+\n    '。期限固定，不自动续费。实际停放仍需自行驶入空位。');\n   const label=add('label','我同意从本人存款单独支付这笔车位费。','display:block;padding:.5rem 0');\n   const gate=doc.createElement('input');gate.type='checkbox';\n   gate.style.cssText='width:1.2rem;height:1.2rem;vertical-align:middle;margin-right:.5rem';\n   gate.addEventListener('change',enable);label.prepend(gate);\n   action('缴纳车位费 '+amount(fee),actionRef,'车位费已入账。',gate,false);\n  }\n  if(withdrawal){\n   requireValue(typeof withdrawal.name==='string'&&withdrawal.name&&withdrawal.actionRef!==offer?.actionRef);\n   const details=add('details','','margin-top:1rem;border-top:1px solid #accac0');\n   const open=add('summary','撤回购车申请','box-sizing:border-box;min-height:46px;padding:.75rem 0;cursor:pointer');\n   const note=add('p',withdrawal.name+'。撤回后需重新申请，不会产生车款，也不会退还已付的车位费。');\n   const cancel=action('确定撤回',withdrawal.actionRef,'购车申请已撤回，未扣车款。',null,false);\n   cancel.style.cssText+=';color:#83392e;border-color:#b39083;background:white';\n   details.append(open,note,cancel);\n  }\n  enable();root.replaceChildren(box);\n };\n root.textContent='正在核对车款…';\n try{paint(await load());return true}\n catch{if(active())root.textContent='车款待核验，请稍后刷新。';return false}\n}\n","/world63-family-mobility-gateway-client.mjs":"import {renderFamilyCheckout} from './world63-family-mobility-checkout-panel.mjs';\n\n// Mount inside the authenticated national map only. One endpoint, no\n// identity/asset fields, credentials in the existing site cookie only.\nconst endpoint='/api/world/world63/society/family-vehicles';\nconst views=new WeakMap();\nconst active=(root,view)=>views.get(root)===view&&!view.controller.signal.aborted;\nconst requireActive=(root,view)=>{if(!active(root,view))throw Error('家庭车辆视图已失效');};\nasync function request(root,view,token){\n requireActive(root,view);\n const headers={'X-Xile-Map-Mode':'national-63'};\n if(token)headers['Content-Type']='application/json';\n const response=await fetch(endpoint,{method:token?'POST':'GET',headers,credentials:'same-origin',\n  mode:'same-origin',redirect:'error',cache:'no-store',signal:view.controller.signal,\n  body:token?JSON.stringify(token):undefined});\n requireActive(root,view);\n if(!response.ok)throw Error('家庭车辆暂不可用');\n const result=await response.json();\n requireActive(root,view);\n return result;\n}\n\n// The authenticated host must call this before changing session/character\n// or destroying its panel. Aborting fetch is not a server rollback: a POST\n// already committed stays committed, and this client never retries it itself.\nexport function unmountFamilyVehicles(root){\n const previous=views.get(root);\n if(previous){\n  views.delete(root);\n  previous.controller.abort();\n }\n root.replaceChildren();\n}\n\nexport async function mountFamilyVehicles(root){\n if(!root?.ownerDocument)return false;\n unmountFamilyVehicles(root);\n const view={controller:new AbortController()};\n views.set(root,view);\n root.textContent='正在核对家庭车辆…';\n try{\n  const {summary,decision}=await request(root,view);\n  requireActive(root,view);\n  renderFamilyCheckout(root,summary,decision,async token=>{\n   requireActive(root,view);\n   const result=await request(root,view,token);\n   requireActive(root,view);\n   if(!result.ok)throw Error();\n   const latest=await request(root,view);\n   requireActive(root,view);\n   return latest.summary;\n  });\n  return true;\n }catch{\n  if(active(root,view))root.textContent='家庭车辆待核验，请稍后重新打开。';\n  return false;\n }\n}\n","/world63-family-mobility-checkout-panel.mjs":"import {renderFamilyMobility} from './world63-family-mobility-panel.mjs';\n\n// No purchase parameters are derived from DOM text. Retries use the\n// original opaque quote reference until a fresh summary is received.\nexport function renderFamilyCheckout(root,summary,decision,post){\n const q=decision?.quote;\n const eligible=decision?.type==='purchase-candidate'&&typeof post==='function'&&typeof q?.name==='string'&&\n  typeof q.ref==='string'&&/^[a-f0-9]{64}$/.test(q.ref)&&Number.isSafeInteger(q.total)&&q.total>0&&\n  Number.isSafeInteger(q.monthlyCost)&&q.monthlyCost>=0;\n const ref=eligible?q.ref:null;\n renderFamilyMobility(root,{...summary,quote:eligible?{name:q.name,total:q.total}:null},\n  ref?()=>post({quoteRef:ref}):null);\n const info=root.ownerDocument.createElement('p');\n info.style.cssText='margin:.75rem 0;font-size:.95rem;line-height:1.6;overflow-wrap:anywhere';\n const section=root.firstElementChild;\n if(eligible){\n  info.textContent='预计每月用车 '+q.monthlyCost.toLocaleString('zh-CN')+\n   ' 联邦币，含停车、能源和保险保养预留。确认后一次付清车款，车辆留在车行交车位。';\n  section.insertBefore(info,section.querySelector('button'));\n }else if(decision?.type==='no-purchase'){\n  const reason=decision.reason;\n  info.textContent=reason==='existing-travel-alternatives'?'公共交通等现有方式已能满足出行，全年费用不高于购车和用车成本。':\n   reason==='existing-fleet-covers-need'?'现有车辆已满足这次出行需求。':\n   reason==='already-settled'?'该项购车授权已经使用，请查看原订单。':'当前没有可确认的家庭购车报价。';\n  section.append(info);\n }\n}\n","/world63-family-mobility-panel.mjs":"// The authenticated host supplies only a redacted summary. No titles or account IDs.\nexport function renderFamilyMobility(root,{registered,rentals,parked,mapVehicles,modes,quote,licenceRemainingMs},confirmPurchase){\n const doc=root.ownerDocument;\n const section=doc.createElement('section');\n section.lang='zh-CN';\n section.style.cssText='padding:1rem;overflow-wrap:anywhere;color:#173f38;background:#f3f8f5;border-radius:12px';\n const add=(tag,text)=>{\n  const node=doc.createElement(tag);\n  node.textContent=text;section.append(node);\n  return node;\n };\n add('h2','家庭出行');\n const count=n=>Number.isSafeInteger(n)&&n>=0?n+' 辆':'待核验';\n add('p','自有 '+count(registered)+' · 租用 '+count(rentals));\n add('p','已核验停放 '+count(parked));\n add('p','地图实车 '+count(mapVehicles));\n if(licenceRemainingMs!==undefined){\n  const status=add('div','');\n  status.style.cssText='padding:.75rem;background:white;border-radius:8px;line-height:1.65';\n  if(Number.isSafeInteger(licenceRemainingMs)&&licenceRemainingMs>0){\n   const minutes=Math.floor(licenceRemainingMs/60000),days=Math.floor(minutes/1440),hours=Math.floor(minutes/60)%24;\n   const left=[days&&days+' 天',hours&&hours+' 小时',minutes%60&&minutes%60+' 分钟'].filter(Boolean).join(' ')||'不足一分钟';\n   status.textContent='本人驾驶资格已核验。按当前游戏时间，剩余 '+left+'。'+\n    (modes.includes('car')?'本次用车已获授权，详情见“用车”。':'暂无可用的车辆授权，详情见“用车”。');\n  }else status.textContent='本人驾驶资格待核验，暂时不能驾驶。';\n }\n const labels={walk:'步行',cycle:'骑行',bus:'公交',taxi:'出租车',car:'驾车'};\n add('p',modes.length?modes.map(m=>labels[m]).join(' · '):'暂无已核验的出行方式');\n if(quote&&typeof confirmPurchase==='function'&&typeof quote.name==='string'&&\n  Number.isSafeInteger(quote.total)&&quote.total>0){\n  const label=add('p',quote.name+' · 含税费与保险 '+quote.total.toLocaleString('zh-CN')+' 联邦币');\n  label.style.fontWeight='bold';\n  const buy=add('button','确认购车');\n  buy.type='button';\n  buy.style.cssText='min-height:44px;padding:.6rem 1rem;background:#136051;color:white;border:0;border-radius:8px;font:inherit;cursor:pointer';\n  const message=add('p','请先到车行或交车位');\n  message.setAttribute('role','status');\n  buy.addEventListener('click',async()=>{\n   if(buy.disabled)return;\n   buy.disabled=true;\n   message.textContent='正在核验车位和付款结果…';\n   try{\n    const next=await confirmPurchase();\n    if(!Number.isSafeInteger(next?.registered)||next.registered<=registered)throw Error();\n    if(section.parentNode===root)renderFamilyMobility(root,next);\n   }catch{\n    message.textContent='未能确认成交。请核对账单，重试将使用原订单。';\n    buy.disabled=false;\n   }\n  });\n }\n root.replaceChildren(section);\n}\n","/world63-family-mobility-handoff-client.mjs":"// The authenticated map supplies #1007's renderFamilyDrive and a local\n// consumer for the driver's own verified position. No storage, timer,\n// automatic departure, grant, replay or new HTTP coordinates.\nconst path='/api/world/world63/society/family-vehicles/use';\nconst windows=new WeakMap();\nexport async function requestFamilyUse(actionRef,signal){\n const headers={'X-Xile-Map-Mode':'national-63'};\n if(actionRef)headers['Content-Type']='application/json';\n const r=await fetch(path,{method:actionRef?'POST':'GET',headers,mode:'same-origin',credentials:'same-origin',\n  cache:'no-store',redirect:'error',signal,body:actionRef?JSON.stringify({actionRef}):undefined});\n if(!r.ok)throw Error('当前用车状态须重新核验');\n return r.json();\n}\nexport async function mountFamilyHandoff(root,{renderFamilyDrive,onRecovery,road}={}){\n if(!root?.ownerDocument||typeof renderFamilyDrive!=='function')return null;\n windows.get(root)?.dispose();\n const signal=new AbortController();\n let view=null,busy=false,moving=false,revision=0;\n const active=()=>!signal.signal.aborted;\n const read=actionRef=>{\n  if(!active())throw Error('页面已关闭');\n  // An already-submitted seat or stop operation still needs its receipt\n  // when the user closes this disposable panel.\n  return requestFamilyUse(actionRef,road&&actionRef?undefined:signal.signal);\n };\n const card=()=>({phase:view.phase,footing:road?view.footing:undefined,\n  actions:moving?[]:Object.keys(view.actions).filter(op=>op!=='preparePickup'||!road||view.footing!==null)});\n function render(){\n  const snapshot=view;\n  renderFamilyDrive(root,card(),async op=>{\n   if(!active()||snapshot!==view||busy||moving)throw Error('请重新核对');\n   await submit(op);\n   return view?card():{phase:'unavailable',actions:[]};\n  },view.labels??{});\n }\n async function refresh(){\n  if(!active())return false;\n  const step=++revision;\n  try{\n   const next=await read();\n   if(!active()||step!==revision)return false;\n   view=next;moving=false;\n   road?.show(next);\n   render();\n   onRecovery?.({drive:next.drive,walk:next.walk});\n   return true;\n  }catch{\n   if(active()&&step===revision){\n    view=null;moving=false;root.textContent='家庭用车待核验，请重新打开。';\n    onRecovery?.({drive:null,walk:null});\n   }\n   return false;\n  }\n }\n async function submit(op,stopped=false){\n  if(!active()||busy||!view?.actions[op])return false;\n  busy=true;\n  const step=revision,action=view.actions[op];\n  try{\n   const result=road?await road.submit(op,view,read):await read(action);\n   if(!active()||step!==revision||!result.ok)return false;\n   if(op==='sample'&&!stopped&&result.next){\n    view.actions.sample=result.next;\n    // A movement invalidates any visible stop token. Read the current\n    // action list at rest; never repost an old parking confirmation.\n    if(!moving){moving=true;render()}\n    return true;\n   }\n   return await refresh();\n  }catch{\n   // The original operation might already have committed. Re-read its\n   // state once, never repeat consent for the user after connection loss.\n   if(active()&&step===revision&&await refresh()&&(view?.actions[op]===action||op==='park'&&view?.phase==='driving')){\n    const status=root.querySelector('[role=status]');\n    if(status)status.textContent='操作未确认，请在原处核对。';\n   }\n   return false;\n  }finally{busy=false}\n }\n const api={\n  refresh,\n  afterPresence:stopped=>submit('sample',stopped===true),\n  walk:op=>['hold','advance','handoff'].includes(op)?submit(op):Promise.resolve(false),\n  dispose(){\n   if(!active())return;\n   signal.abort();view=null;revision++;\n   windows.delete(root);root.replaceChildren();\n   onRecovery?.({drive:null,walk:null});\n  }\n };\n windows.set(root,api);\n root.textContent='正在核验家庭用车…';\n await refresh();\n return api;\n}\n\n// Detach synchronously, even during the first authenticated read.\nexport function unmountFamilyHandoff(root){\n windows.get(root)?.dispose();\n}\n","/world63-family-mobility-driving-panel.mjs":"// The authenticated host resolves the selected family member, expiry and\n// order nonce. The UI sends one operation only, never street coordinates.\nconst phases={\n available:['等候车主确认','仅限本次使用，车辆仍登记在原车主名下。'],\n waiting:['等候授权','获准后，请步行到车辆停放处。'],\n offered:['已获一次用车授权','到达原车位后，在车门一侧提车。'],\n reserved:['已核验车门','请在车旁上车。提车许可过期后可取消。'],\n pending:['已预留','出发前可以取消提车，车辆留在原处。'],\n driving:['行驶中','请使用地图驾驶，进入合法车位并停稳。'],\n parked:['已停好','车辆将保留在当前车位。请沿步行路线前往入口。'],\n entrance:['已到入口','请按场所提示进入。'],\n returning:['步行返回','请沿原路回到下车处。'],\n door:['已回到下车处','返程需重新核验车辆位置和用车授权。'],\n expired:['授权已过期','车辆已保留原位置，请由车主确认续期。'],\n unavailable:['暂不可用','请核对家庭授权和车辆状态。']\n};\nconst actions={turnBack:'步行返回下车处',renew:'同意续期',grant:'同意本次用车',revoke:'撤回授权',preparePickup:'在车门提车',cancel:'取消提车',depart:'上车出发',park:'确认停放'};\nexport function renderFamilyDrive(root,summary,submit,{memberLabel,expiryLabel,purposeLabel}={}){\n const doc=root.ownerDocument;\n const panel=doc.createElement('section');\n panel.lang='zh-CN';\n panel.style.cssText='box-sizing:border-box;padding:18px;max-width:384px;background:#f4f8f5;color:#123a31;overflow-wrap:anywhere;border:1px solid #c9dbd2;border-radius:16px;font:16px/1.55 system-ui';\n const add=(node,text,style='')=>{\n  const el=doc.createElement(node);\n  el.textContent=text;\n  el.style.cssText=style;\n  panel.append(el);\n  return el;\n };\n const [title,copy]=phases[summary.phase]??phases.unavailable;\n add('span','家庭用车','color:#376356;font-size:14px');\n add('h2',title,'font-size:22px;margin:6px 0');\n if(['available','expired'].includes(summary.phase)&&memberLabel&&expiryLabel)\n  add('strong',[memberLabel,purposeLabel,expiryLabel].filter(Boolean).join(' · '));\n add('p',copy,'margin:8px 0 16px');\n if(summary.phase==='offered'&&summary.footing!==undefined){\n  add('p',summary.footing?'确认提车时将原地核对步行位置。':'请在实际车门一侧完成正式步行核验，再重新打开用车。');\n }\n const status=add('div','','color:#8a301b');\n status.setAttribute('role','status');\n const buttons=[];\n for(const op of summary.actions){\n  if(!Object.hasOwn(actions,op)||['grant','renew'].includes(op)&&(!memberLabel||!expiryLabel))continue;\n  const button=add('button',actions[op],'box-sizing:border-box;width:100%;min-height:44px;border-radius:9px;border:1px solid #17614e;font:inherit;margin-top:6px;cursor:pointer;'+\n   (['cancel','revoke'].includes(op)?'background:white;color:#154937':'background:#115644;color:white'));\n  buttons.push(button);\n  button.type='button';\n  button.onclick=async()=>{\n   if(button.disabled)return;\n   for(const b of buttons)b.disabled=true;\n   status.textContent='正在核验…';\n   try{\n    const next=await submit(op);\n    if(panel.parentNode===root)renderFamilyDrive(root,next,submit,{memberLabel,expiryLabel,purposeLabel});\n   }catch{\n    status.textContent='操作未确认，请在当前位置核对车辆状态。';\n    for(const b of buttons)b.disabled=false;\n   }\n  };\n }\n root.replaceChildren(panel);\n}\n","/world63-family-mobility-maplink-client.mjs":"// Only the national owner's composed entry binds a road. The browser may\n// remember that a driver needs a check, never a plate, token or pose.\nimport {requestFamilyUse} from './world63-family-mobility-handoff-client.mjs';\nconst marker='xile.world63.family-resume.v1';\nconst check=ok=>{if(!ok)throw Error('请在原处重新核验家庭车辆')};\nconst sameSpot=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y&&\n Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<.011;\nlet road=null;\nexport function familyRoad(){return road}\nexport function bindFamilyRoad(host){\n if(road)throw Error('家庭车辆地图重复挂接');\n return road=createFamilyRoad(host);\n}\n\nexport function createFamilyRoad(host,request=requestFamilyUse){\n let trip=null,checked=false;\n const current=t=>trip===t&&!!t&&host.scope()===t.scope;\n const remember=active=>{\n  try{\n   if(active)sessionStorage.setItem(marker,'1');\n   else sessionStorage.removeItem(marker);\n  }catch{/* Signed server state is the only source of truth. */}\n };\n function block(t){\n  if(!t||trip!==t||t.state==='blocked')return;\n  t.state='blocked';t.next=null;\n  host.hold(true);\n  host.tell('家庭用车尚未核验，已停车。请在原处刷新地图核对。');\n }\n function leave(t,position){\n  if(!current(t)||!host.exit(position)){block(t);return false}\n  trip=null;remember(false);\n  return true;\n }\n function enter(view,restoring){\n  const {journey,seat,model}=view.cabin;\n  const scope=host.scope(),pose=restoring?view.drive.pose:seat;\n  check(!trip&&scope&&journey&&pose&&host.enter(pose,model,restoring));\n  checked=true;\n  const t=trip={journey,scope,model,state:'boarding',sequence:-1,next:null};\n  remember(true);host.hold(true);\n  return t;\n }\n function show(view,restoring=false){\n  if(!trip&&restoring&&view.phase==='driving'&&view.drive&&view.cabin&&view.actions.sample)enter(view,true);\n  const t=trip;\n  if(!t)return;\n  if(!current(t))return block(t);\n  if(view.walk?.journey===t.journey&&view.walk.atDoor)return leave(t,view.walk.position);\n  if(view.cabin?.journey!==t.journey||view.cabin.model!==t.model)return block(t);\n  if(view.phase==='reserved'&&t.state==='boarding')return leave(t,null);\n  if(!view.drive||!view.actions.sample||view.phase!=='driving')return block(t);\n  if(t.state!=='boarding')return; // An older UI read must never replace a newer movement receipt.\n  if(!sameSpot(view.drive.pose,host.pose()))return block(t);\n  Object.assign(t,{state:'driving',sequence:view.drive.sequence,next:view.actions.sample,pose:view.drive.pose,last:0});\n  host.hold(false);\n }\n // Run inside the original serialized position chain. Never report a\n // walking position on the roadway while the signed seat is restoring.\n async function beforeSample(){\n  if(trip){\n   if(host.scope()&&!current(trip))block(trip);\n   return current(trip)&&trip.state!=='blocked'&&trip.state!=='committing';\n  }\n  if(checked)return true;\n  try{checked=sessionStorage.getItem(marker)!=='1'}catch{checked=true}\n  if(checked)return true;\n  const scope=host.scope();\n  if(!scope)return false;\n  checked=true;\n  try{\n   const view=await request();\n   if(trip||scope!==host.scope())return false;\n   show(view,true);\n   if(!trip&&view.phase!=='driving'&&view.phase!=='expired')remember(false);\n   return !trip||current(trip)&&trip.state==='driving';\n  }catch{\n   host.tell('上次家庭驾驶状态待核验，请在车队查看用车记录。');\n   return false;\n  }\n }\n async function reconcile(t){\n  // Never replay a failed or interrupted command. Re-read the committed\n  // state while the map, not the disposable dialog, still owns the seat.\n  if(!current(t))return block(t);\n  try{show(await request())}catch{block(t)}\n }\n async function ack(sample,result){\n  if(!trip)return;\n  const t=trip;\n  if(!current(t)||result.paused)return block(t);\n  if(!['driving','parking'].includes(t.state))return;\n  if(!sample.vehicle||!sample.driving||sample.room!=='street')return block(t);\n  const stationary=sameSpot(t.pose,sample);\n  if(t.state==='driving'&&stationary&&performance.now()-t.last<1200)return;\n  try{\n   const seq=t.sequence;\n   const r=await request(t.next);\n   check(current(t)&&r.ok&&r.sequence===seq+1&&r.next&&t.state!=='blocked');\n   Object.assign(t,{sequence:r.sequence,next:r.next,last:performance.now(),\n    pose:{x:sample.x,y:sample.y,angle:sample.angle}});\n   host.accept();\n  }catch{block(t)}\n }\n async function park(view,read){\n  const t=trip;\n  check(current(t)&&t.state==='driving'&&view.cabin?.journey===t.journey&&host.stopped());\n  const spot=host.pose();\n  t.state='parking';host.hold(true);\n  try{\n   check(await host.refresh());\n   await new Promise(resolve=>setTimeout(resolve,300));\n   // Keep the last acknowledged position and the parking CAS on one\n   // heartbeat chain. A stop receipt for another place is never reused.\n   return await host.withSample(async()=>{\n    check(current(t)&&t.state==='parking'&&sameSpot(spot,host.pose()));\n    const live=await read();\n    check(current(t)&&live.cabin?.journey===t.journey&&live.drive?.sequence===t.sequence&&\n     sameSpot(spot,live.drive.pose)&&live.actions.park);\n    // Stop the next queued heartbeat until the post-commit read decides\n    // whether to seat the driver or to leave through the verified door.\n    t.state='committing';\n    return read(live.actions.park);\n   });\n  }finally{\n   await reconcile(t);\n   if(current(t)&&['parking','committing'].includes(t.state)){t.state='driving';host.hold(false)}\n  }\n }\n async function confirmPosition(ref,read){\n  const scope=host.scope();\n  check(!trip&&scope&&ref&&await host.refresh()&&host.scope()===scope);\n  const held=await read(ref);\n  check(held.ok&&held.stationary===true&&!trip&&host.scope()===scope);\n  return scope;\n }\n async function submit(op,view,read){\n  const action=view.actions[op];\n  check(action);\n  if(op==='preparePickup'){\n   const scope=Object.hasOwn(view,'footing')?await confirmPosition(view.footing,read):host.scope();\n   check(!trip&&scope);\n   return host.withSample(()=>{\n    check(!trip&&host.scope()===scope);\n    return read(action);\n   });\n  }\n  if(op==='park')return park(view,read);\n  if(op!=='depart')return read(action);\n  const t=enter(view,false);\n  try{\n   return await host.withSample(()=>{\n    check(current(t)&&t.state==='boarding'&&sameSpot(view.cabin.seat,host.pose()));\n    return read(action);\n   });\n  }finally{await reconcile(t)}\n }\n return {show,ack,submit,confirmPosition,beforeSample,active:()=>current(trip)&&trip.state==='driving'};\n}\n"};const mapLinkSource="// Pure owner-build adapter. Does not edit site/, install an endpoint,\n// change the original registry, or write any player's vehicle book.\nconst host=`\nconst familyLink=bindFamilyRoad({\n scope(){\n  const data=society?.tradeSnapshot(),scope=society?.visualReturnScope();\n  return world63OwnerPlay&&national&&mapEntryPainted&&!document.hidden&&!motionModalActive()&&\n   society?.live()&&!society.sessionRejected()&&scope&&scope===visualScope&&data?.visualReturnScope===scope&&\n   data?.me&&!data.preview&&!data.paused&&!data.me.deceased&&!data.me.suspended?scope:null;\n },\n enter(p,model,restoring){\n  if(!this.scope()||familyMounted||!stableStreetView(society.tradeSnapshot())||busWait||autoTrip||trainRide||\n    streetTramRide||roadTrip||nextRegisteredRoad||registeredPickupPending||registeredParkingPending||\n    drivingRegistered||registeredFootPending||parking||path.length||walkingMarch||perspective||\n    !Number.isSafeInteger(model)||!cars[model]||specialPermit(model)||hijackedCar&&!hijackedCar.parked)return false;\n  const style=cars[model][4],dims=models[style],anchor={x:p.x,y:p.y,heading:p.angle};\n  if(!dims||!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||!Number.isFinite(p.angle)||\n   !world.at(p.x,p.y)||!clearDriveHull(world,dims,p.x,p.y,p.angle))return false;\n  if(!restoring&&!vehicleDoor(anchor,x,y,pickupGuard(model)))return false;\n  const hull=localRoadBody({...p,style});\n  if(!hull||roadBodies.some(b=>b&&b.level===hull.level&&stationaryRoadOverlap(hull,b)))return false;\n  familyMounted={book:garage,from:restoring?null:[x,y]};\n  garage={selected:model,paint:paintFor(garage,model),distance:0,parked:null};\n  familyHold=true;registeredFootMode=false;setWaypoint(null);\n  x=p.x;y=p.y;heading=bodyYaw=p.angle;laneYaw=0;\n  destinations();applyVehicleDashboard(true,false);\n  canvas.dataset.familyDrive='checking';\n  $('operate').hidden=true;\n  $('vehicle').textContent='家庭用车';\n  tell(restoring?'已核对家庭车辆，正在恢复驾驶。':'正在核对驾驶位置。');\n  return true;\n },\n exit(point){\n  if(!familyMounted)return false;\n  const foot=point??familyMounted.from;\n  if(!foot||!foot.every(Number.isFinite)||Math.hypot(foot[0]-x,foot[1]-y)>96||\n   !walkable(foot[0],foot[1],0))return false;\n  garage=familyMounted.book;familyMounted=null;familyHold=false;\n  [x,y]=foot;lastSafeStreet={x,y};visualChanged=true;\n  destinations();applyVehicleDashboard(false,false);delete canvas.dataset.familyDrive;\n  tell(point?'家庭车辆已在当前车位停好。':'尚未出发，已回到原车门。');\n  void online.refresh();\n  return true;\n },\n pose:()=>({x:Math.round(x),y:Math.round(y),angle:bodyYaw}),\n stopped:()=>car&&!!familyMounted&&!parking&&Math.abs(throttle)<.5,\n accept(){if(familyMounted)familyAckAt=performance.now()},\n hold(frozen){\n  if(!familyMounted)return;\n  familyHold=frozen;\n  if(frozen){stopParking();clearInput()}else this.accept();\n  canvas.dataset.familyDrive=frozen?'checking':'driving';\n },\n refresh:()=>online.refresh(),withSample:run=>online.withFamilySample(run),tell:m=>tell(m)\n});\n`;\nconst serial=`\n function withFamilySample(action){\n  const run=chain.then(async()=>{\n   if(!await refreshOnce())throw Error('当前位置尚未核验');\n   return action();\n  });\n  chain=run.catch(()=>{});\n  return run;\n }\n`;\nconst required=(v,label)=>{if(!v)throw Error('家庭驾驶入口未组装 '+label)};\nexport function mapLinkAssets(next,tag,replace){\n const city='/city2d.js',soc='/city2d-society.js',online='/city2d-online.js';\n let src=next.get(city),ui=next.get(soc),network=next.get(online);\n required(src&&ui&&network,'地图依赖不完整');\n const path='./world63-family-mobility-maplink-client.mjs?v='+tag;\n ui=\"import {familyRoad} from '\"+path+\"';\\n\"+replace(ui,'mountFamilyConsole(node,{onChange:',\n  'mountFamilyConsole(node,{road:familyRoad(),onChange:');\n network=replace(network,'onTraffic,observeCrop,currentScope=()=>null){',\n  'onTraffic,observeCrop,currentScope=()=>null,beforeSample=null){');\n network=replace(network,'  const sample=position(),sent=performance.now(),scope=currentScope();',\n  '  if(beforeSample&&!(await beforeSample()))return false;\\n  const sample=position(),sent=performance.now(),scope=currentScope();');\n network=replace(network,'   onTraffic?.(result);',\n  '   await onTraffic?.(result,sample);\\n   if(ticket!==sequence||document.hidden||currentScope()!==scope)return false;');\n network=replace(network,' function walkingFresh(maxAge=4000){',serial+' function walkingFresh(maxAge=4000){');\n network=replace(network,'  refresh,walkingFresh,confirmedFooting,','  refresh,withFamilySample,walkingFresh,confirmedFooting,');\n const onlineImport=src.match(/\\.\\/city2d-online\\.js\\?v=[^'\"\\s<>]+/g);\n required(onlineImport?.length===1,'位置接口');\n src=\"import {bindFamilyRoad} from '\"+path+\"';\\n\"+replace(src,onlineImport[0],onlineImport[0]+'-'+tag);\n const edit=(old,code)=>{src=replace(src,old,code)};\n const after=(old,code)=>edit(old,old+'\\n'+code);\n const before=(old,code)=>edit(old,code+'\\n'+old);\n before('let car=false,throttle=0,heading=0,wheelTurn=0,running=false,air=-1000,trail=[],friend=null,job=null;',\n  'let familyMounted=null,familyHold=false,familyAckAt=0;');\n edit('const garage=book.garage??=', 'let garage=book.garage??=');\n // Use exactly the original controls on both paths. The shared path keeps\n // its own title, parking, highway transitions and saveBook() unchanged.\n const begin='  streetTransmission.reset();streetControlBrake=false;resetRamp();bodyYaw=heading;reverse=false;wheelTurn=0;';\n const end='  if(!on){registeredParkingReady=null;registeredPickupPermit=null;void online?.refresh?.()}';\n required(src.split(begin).length===2&&src.split(end).length===2&&src.indexOf(begin)<src.indexOf(end),'原车控');\n const dashboard=src.slice(src.indexOf(begin),src.indexOf(end));\n edit(dashboard,'  applyVehicleDashboard(on,legacyParkingUnverified);\\n');\n before('function setCar(on,direction=0,revoked=false,confirmed=false){',\n  'function applyVehicleDashboard(on,legacyParkingUnverified){\\n'+dashboard+'}');\n after('function setCar(on,direction=0,revoked=false,confirmed=false){',\n  \" if(familyMounted){tell('请停稳后进入车队 → 家庭车辆 → 用车，确认停放。');return}\");\n after('async function beginRoad(destination,finish=null,expressId=null){',\n  \" if(familyMounted){tell('请沿地图道路驾驶家庭车辆。');return}\");\n after('function markRegisteredPickup(model){',\n  \" if(familyMounted){tell('请先停好家庭车辆。');return false}\");\n edit('    if(registeredParkingPending){throttle=0;return}',\n  '    if(registeredParkingPending||familyMounted&&(familyHold||performance.now()-familyAckAt>2000||!familyLink.active())){throttle=0;return}');\n edit('  if(car&&!society.canDrive(garage.selected)){','  if(car&&!familyMounted&&!society.canDrive(garage.selected)){');\n edit('driving:car&&!roadTrip&&!parking&&!reverse,parkingDriving:!!parkingTitle()',\n  'driving:car&&!roadTrip&&(!!familyMounted||!parking&&!reverse),parkingDriving:!!parkingTitle()');\n edit('},result=>{\\n dutyOrders=result.trafficOrders||[];',\n  '},async(result,sample)=>{\\n await familyLink.ack(sample,result);\\n dutyOrders=result.trafficOrders||[];');\n edit('!!farmPresenceSite(sample),()=>society?.visualReturnScope());',\n  '!!farmPresenceSite(sample),()=>society?.visualReturnScope(),()=>familyLink.beforeSample());');\n before(\"void online.refresh();\\ndocument.addEventListener('visibilitychange',()=>{if(!document.hidden)void online.refresh()});\",host);\n next.set(soc,ui);next.set(online,network);next.set(city,src);\n}\n";
// Pure owner-build adapter. Does not edit site/, install an endpoint,
// change the original registry, or write any player's vehicle book.
const host=`
const familyLink=bindFamilyRoad({
 scope(){
  const data=society?.tradeSnapshot(),scope=society?.visualReturnScope();
  return world63OwnerPlay&&national&&mapEntryPainted&&!document.hidden&&!motionModalActive()&&
   society?.live()&&!society.sessionRejected()&&scope&&scope===visualScope&&data?.visualReturnScope===scope&&
   data?.me&&!data.preview&&!data.paused&&!data.me.deceased&&!data.me.suspended?scope:null;
 },
 enter(p,model,restoring){
  if(!this.scope()||familyMounted||!stableStreetView(society.tradeSnapshot())||busWait||autoTrip||trainRide||
    streetTramRide||roadTrip||nextRegisteredRoad||registeredPickupPending||registeredParkingPending||
    drivingRegistered||registeredFootPending||parking||path.length||walkingMarch||perspective||
    !Number.isSafeInteger(model)||!cars[model]||specialPermit(model)||hijackedCar&&!hijackedCar.parked)return false;
  const style=cars[model][4],dims=models[style],anchor={x:p.x,y:p.y,heading:p.angle};
  if(!dims||!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||!Number.isFinite(p.angle)||
   !world.at(p.x,p.y)||!clearDriveHull(world,dims,p.x,p.y,p.angle))return false;
  if(!restoring&&!vehicleDoor(anchor,x,y,pickupGuard(model)))return false;
  const hull=localRoadBody({...p,style});
  if(!hull||roadBodies.some(b=>b&&b.level===hull.level&&stationaryRoadOverlap(hull,b)))return false;
  familyMounted={book:garage,from:restoring?null:[x,y]};
  garage={selected:model,paint:paintFor(garage,model),distance:0,parked:null};
  familyHold=true;registeredFootMode=false;setWaypoint(null);
  x=p.x;y=p.y;heading=bodyYaw=p.angle;laneYaw=0;
  destinations();applyVehicleDashboard(true,false);
  canvas.dataset.familyDrive='checking';
  $('operate').hidden=true;
  $('vehicle').textContent='家庭用车';
  tell(restoring?'已核对家庭车辆，正在恢复驾驶。':'正在核对驾驶位置。');
  return true;
 },
 exit(point){
  if(!familyMounted)return false;
  const foot=point??familyMounted.from;
  if(!foot||!foot.every(Number.isFinite)||Math.hypot(foot[0]-x,foot[1]-y)>96||
   !walkable(foot[0],foot[1],0))return false;
  garage=familyMounted.book;familyMounted=null;familyHold=false;
  [x,y]=foot;lastSafeStreet={x,y};visualChanged=true;
  destinations();applyVehicleDashboard(false,false);delete canvas.dataset.familyDrive;
  tell(point?'家庭车辆已在当前车位停好。':'尚未出发，已回到原车门。');
  void online.refresh();
  return true;
 },
 pose:()=>({x:Math.round(x),y:Math.round(y),angle:bodyYaw}),
 stopped:()=>car&&!!familyMounted&&!parking&&Math.abs(throttle)<.5,
 accept(){if(familyMounted)familyAckAt=performance.now()},
 hold(frozen){
  if(!familyMounted)return;
  familyHold=frozen;
  if(frozen){stopParking();clearInput()}else this.accept();
  canvas.dataset.familyDrive=frozen?'checking':'driving';
 },
 refresh:()=>online.refresh(),withSample:run=>online.withFamilySample(run),tell:m=>tell(m)
});
`;
const serial=`
 function withFamilySample(action){
  const run=chain.then(async()=>{
   if(!await refreshOnce())throw Error('当前位置尚未核验');
   return action();
  });
  chain=run.catch(()=>{});
  return run;
 }
`;
const required=(v,label)=>{if(!v)throw Error('家庭驾驶入口未组装 '+label)};
function mapLinkAssets(next,tag,replace){
 const city='/city2d.js',soc='/city2d-society.js',online='/city2d-online.js';
 let src=next.get(city),ui=next.get(soc),network=next.get(online);
 required(src&&ui&&network,'地图依赖不完整');
 const path='./world63-family-mobility-maplink-client.mjs?v='+tag;
 ui="import {familyRoad} from '"+path+"';\n"+replace(ui,'mountFamilyConsole(node,{onChange:',
  'mountFamilyConsole(node,{road:familyRoad(),onChange:');
 network=replace(network,'onTraffic,observeCrop,currentScope=()=>null){',
  'onTraffic,observeCrop,currentScope=()=>null,beforeSample=null){');
 network=replace(network,'  const sample=position(),sent=performance.now(),scope=currentScope();',
  '  if(beforeSample&&!(await beforeSample()))return false;\n  const sample=position(),sent=performance.now(),scope=currentScope();');
 network=replace(network,'   onTraffic?.(result);',
  '   await onTraffic?.(result,sample);\n   if(ticket!==sequence||document.hidden||currentScope()!==scope)return false;');
 network=replace(network,' function walkingFresh(maxAge=4000){',serial+' function walkingFresh(maxAge=4000){');
 network=replace(network,'  refresh,walkingFresh,confirmedFooting,','  refresh,withFamilySample,walkingFresh,confirmedFooting,');
 const onlineImport=src.match(/\.\/city2d-online\.js\?v=[^'"\s<>]+/g);
 required(onlineImport?.length===1,'位置接口');
 src="import {bindFamilyRoad} from '"+path+"';\n"+replace(src,onlineImport[0],onlineImport[0]+'-'+tag);
 const edit=(old,code)=>{src=replace(src,old,code)};
 const after=(old,code)=>edit(old,old+'\n'+code);
 const before=(old,code)=>edit(old,code+'\n'+old);
 before('let car=false,throttle=0,heading=0,wheelTurn=0,running=false,air=-1000,trail=[],friend=null,job=null;',
  'let familyMounted=null,familyHold=false,familyAckAt=0;');
 edit('const garage=book.garage??=', 'let garage=book.garage??=');
 // Use exactly the original controls on both paths. The shared path keeps
 // its own title, parking, highway transitions and saveBook() unchanged.
 const begin='  streetTransmission.reset();streetControlBrake=false;resetRamp();bodyYaw=heading;reverse=false;wheelTurn=0;';
 const end='  if(!on){registeredParkingReady=null;registeredPickupPermit=null;void online?.refresh?.()}';
 required(src.split(begin).length===2&&src.split(end).length===2&&src.indexOf(begin)<src.indexOf(end),'原车控');
 const dashboard=src.slice(src.indexOf(begin),src.indexOf(end));
 edit(dashboard,'  applyVehicleDashboard(on,legacyParkingUnverified);\n');
 before('function setCar(on,direction=0,revoked=false,confirmed=false){',
  'function applyVehicleDashboard(on,legacyParkingUnverified){\n'+dashboard+'}');
 after('function setCar(on,direction=0,revoked=false,confirmed=false){',
  " if(familyMounted){tell('请停稳后进入车队 → 家庭车辆 → 用车，确认停放。');return}");
 after('async function beginRoad(destination,finish=null,expressId=null){',
  " if(familyMounted){tell('请沿地图道路驾驶家庭车辆。');return}");
 after('function markRegisteredPickup(model){',
  " if(familyMounted){tell('请先停好家庭车辆。');return false}");
 edit('    if(registeredParkingPending){throttle=0;return}',
  '    if(registeredParkingPending||familyMounted&&(familyHold||performance.now()-familyAckAt>2000||!familyLink.active())){throttle=0;return}');
 edit('  if(car&&!society.canDrive(garage.selected)){','  if(car&&!familyMounted&&!society.canDrive(garage.selected)){');
 edit('driving:car&&!roadTrip&&!parking&&!reverse,parkingDriving:!!parkingTitle()',
  'driving:car&&!roadTrip&&(!!familyMounted||!parking&&!reverse),parkingDriving:!!parkingTitle()');
 edit('},result=>{\n dutyOrders=result.trafficOrders||[];',
  '},async(result,sample)=>{\n await familyLink.ack(sample,result);\n dutyOrders=result.trafficOrders||[];');
 edit('!!farmPresenceSite(sample),()=>society?.visualReturnScope());',
  '!!farmPresenceSite(sample),()=>society?.visualReturnScope(),()=>familyLink.beforeSample());');
 before("void online.refresh();\ndocument.addEventListener('visibilitychange',()=>{if(!document.hidden)void online.refresh()});",host);
 next.set(soc,ui);next.set(online,network);next.set(city,src);
}

// National owner source composition. Pass already namespaced text assets.
// Throws on an unexpected anchor. No writes to the shared entry or bundle.
const parts=['runtime-panel','loans-panel','gateway-client','checkout-panel','panel','handoff-client','driving-panel'];
const text=name=>clientSource['/'+name];
const need=(v,m)=>{if(!v)throw Error('家庭车辆入口未组装 '+m)};
function replace(src,old,addition){
 need(src?.split(old).length===2,old);
 const next=src.replace(old,()=>addition);
 need(next.split(addition).length===2&&next.replace(addition,()=>old)===src,'无法精确回退');
 return next;
}
function update(src,identifier,tag){
 const matches=[...src.matchAll(/city2d(?:-society)?\.js\?v=[^'"\s<>]+/g)].filter(m=>m[0].startsWith(identifier+'?'));
 need(matches.length===1,identifier);
 return replace(src,matches[0][0],matches[0][0]+'-'+tag);
}
const controls=`
 let familySlot=null;
 function familyScope(){
  if(!world63OwnerPlay||world63ReadOnly||!dialog.open||tab!==9||sessionRejected||document.hidden||
    !visualReturnScope||data?.visualReturnScope!==visualReturnScope||!data.me?.cid||data.me.deceased||
    data.paused||data.preview||!Number.isSafeInteger(roleGeneration(data)))return null;
  return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null]);
 }
 function clearFamilySlot(){
  if(!familySlot)return;
  const slot=familySlot;familySlot=null;
  slot.ui?.dispose();slot.box.remove();
 }
 function attachFamilySlot(){
  const scope=familyScope();
  if(!scope)return clearFamilySlot();
  if(familySlot?.scope===scope){body.append(familySlot.box);return}
  clearFamilySlot();
  const box=el(body,'div'),node=document.createElement('div');
  const slot=familySlot={box,scope,ui:null};
  const toggle=button(box,'家庭车辆',()=>{
   if(slot!==familySlot||slot.scope!==familyScope()||!box.isConnected)return;
   if(slot.ui){slot.ui.dispose();slot.ui=null;node.hidden=true}
   else{
    node.hidden=false;
    slot.ui=mountFamilyConsole(node,{onChange:()=>{if(familySlot===slot&&slot.scope===familyScope()&&!busy)void sync()}});
   }
   toggle.setAttribute('aria-expanded',String(!!slot.ui));
  });
  box.setAttribute('data-family-vehicles','');
  toggle.type='button';toggle.setAttribute('aria-expanded','false');
  toggle.style.cssText='width:100%;min-height:44px;margin:0 0 8px';
  node.hidden=true;box.append(node);
 }
 dialog.addEventListener('close',clearFamilySlot);
 window.addEventListener('pagehide',clearFamilySlot);
`;
async function composeFamilyVehicleAssets(assets,{mapLink=false}={}){
 const next=new Map(assets),original=new Map(),client=new Map();
 const soc='/city2d-society.js',city='/city2d.js',page='/open-world.html';
 for(const part of mapLink?[...parts,'maplink-client']:parts){
  const name='world63-family-mobility-'+part+'.mjs';
  need(!next.has('/'+name),name);
  client.set('/'+name,text(name));
 }
 const host=mapLink?mapLinkSource:'';
 const tag='family-'+(await sha([...client.values()].join('\n')+controls+host)).slice(0,12);
 for(const [name,source] of client){
  const revised=source.replace(/from '(\.\/world63-family-mobility-[a-z-]+\.mjs)'/g,(_,id)=>{
   need(client.has(id.slice(1)),id);return "from '"+id+'?v='+tag+"'";
  });
  next.set(name,revised);
 }
 let src=next.get(soc);
 need(src?.includes("const endpoint='/api/world/world63/society';")&&src.includes("'X-Xile-Map-Mode':'national-63'")&&
  !src.includes('mountFamilyConsole('),'非全国入口或已装配');
 const importCode="import {mountFamilyConsole} from './world63-family-mobility-runtime-panel.mjs?v="+tag+"';\n";
 need(src.includes('const roleGeneration='),'角色代际');
 src=importCode+replace(src,' function resetPersonalView(){',controls+' function resetPersonalView(){\n  clearFamilySlot();');
 src=replace(src,'  if(tab===9){','  if(tab===9){\n   attachFamilySlot();');
 src=replace(src,'  if(tab!==0)lifecyclePilotHost.detach();',
  '  if(tab!==9||!data)clearFamilySlot();\n  if(tab!==0)lifecyclePilotHost.detach();');
 for(const name of [soc,city,page])original.set(name,assets.get(name));
 next.set(soc,src);
 next.set(city,update(next.get(city),'city2d-society.js',tag));
 next.set(page,update(next.get(page),'city2d.js',tag));
 if(mapLink){
  original.set('/city2d-online.js',assets.get('/city2d-online.js'));
  mapLinkAssets(next,tag,replace);
 }
 const changes=new Map([...original.keys(),...client.keys()].map(k=>[k,next.get(k)]));
 function undo(current){
  const result=new Map(current);
  for(const [name,expected] of changes){
   need(result.get(name)===expected,'文件已变更 '+name);
   if(original.has(name))result.set(name,original.get(name));else result.delete(name);
  }
  return result;
 }
 return {next,tag,undo};
}

const signedHousing66=[
  "/city2d-alignment.js",
  "/city2d-associations.js",
  "/city2d-atlas.js",
  "/city2d-boulevard.js",
  "/city2d-catalog.js",
  "/city2d-cities.js",
  "/city2d-coachwork.js",
  "/city2d-corridors.js",
  "/city2d-depot-title.js",
  "/city2d-development.js",
  "/city2d-district-infill-geography.js",
  "/city2d-district-infill-manifest.js",
  "/city2d-district-infill-polygons.js",
  "/city2d-district-infill.js",
  "/city2d-drive-ground.js",
  "/city2d-engine.mjs",
  "/city2d-farm-sites.js",
  "/city2d-fleet.js",
  "/city2d-g102-cabin.js",
  "/city2d-geometry.js",
  "/city2d-grid.js",
  "/city2d-hubs.js",
  "/city2d-institutions.js",
  "/city2d-jobs.js",
  "/city2d-junction.js",
  "/city2d-landscape.js",
  "/city2d-law.js",
  "/city2d-market.js",
  "/city2d-nation-data.js",
  "/city2d-nation.js",
  "/city2d-national-cover.js",
  "/city2d-network.js",
  "/city2d-parcels.js",
  "/city2d-projection.js",
  "/city2d-rail-cover.js",
  "/city2d-rail-land.js",
  "/city2d-rail-resume.js",
  "/city2d-rail-time.js",
  "/city2d-reading.js",
  "/city2d-region.js",
  "/city2d-residential-units.js",
  "/city2d-roam.js",
  "/city2d-rural-district-shard-loader.js",
  "/city2d-rural-existing-manifest.js",
  "/city2d-rural-existing.js",
  "/city2d-rural-family-interior.js",
  "/city2d-rural-feeder-manifest.js",
  "/city2d-rural-feeder-mount.js",
  "/city2d-rural-feeder.js",
  "/city2d-rural-housing-manifest.js",
  "/city2d-rural-housing-mount.js",
  "/city2d-rural-housing.js",
  "/city2d-rural-interior.js",
  "/city2d-rural-parcel-mount.js",
  "/city2d-rural-shard-index.js",
  "/city2d-rural-terrain-gate.js",
  "/city2d-schools.js",
  "/city2d-service.js",
  "/city2d-streets.js",
  "/city2d-territories.js",
  "/city2d-towers.js",
  "/city2d-traffic-panic.js",
  "/city2d-traffic.js",
  "/city2d-vehicle-lights.js",
  "/city2d-vehicles.js",
  "/city2d-works.js"
];

const {next,tag,undo}=await composeFamilyVehicleAssets(values,{mapLink:true});const inverse=undo(next);if(inverse.size!==values.size||[...values].some(([k,v])=>inverse.get(k)!==v))throw Error('source inverse failed');const changed=[...next.keys()];const added=changed.filter(k=>!original.has(k));if(added.length!==8||changed.length!==12||signedHousing66.length!==66||signedHousing66.some(k=>changed.includes(k)||!original.has(k)))throw Error('protected inventory');const allSource=new Map(await Promise.all([...original].map(async ([k,e])=>[k,next.get(k)??await unpack(e[2])])));for(const k of added)allSource.set(k,next.get(k));
const refs=new Set(),strict=['/city2d.js','/city2d-society.js','/city2d-online.js','/open-world.html'];const family='/world63-family-mobility-';for(const [name,t] of allSource){for(const[,file,version]of t.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|src\s*=\s*)['"](?:\.\/|\/world63-assets\/)([^'"?]+)(?:\?v=([^'"]+))?['"]/g)){const key='/'+file;if(!strict.includes(key)&&!key.startsWith(family))continue;if(!allSource.has(key)||!version?.endsWith(tag))throw Error('cache closure '+name+'→'+key+' '+version);refs.add(key)}}for(const k of [...strict,...added])if(k!=='/open-world.html'&&!refs.has(k))throw Error('missing incoming '+k);
const one=(t,a,b)=>{if(t.split(a).length!==2)throw Error('nonunique packed anchor');return t.replace(a,()=>b)};const gz=Object.fromEntries(await Promise.all(changed.map(async k=>[k,await pack(next.get(k))])));for(const k of changed)if(await unpack(gz[k])!==next.get(k))throw Error('gzip mismatch');
const edits=[];let candidate=main.code;for(const k of strict){const old=original.get(k)[0];const n=old.replace(original.get(k)[2],gz[k])+(k==='/open-world.html'?added.map(a=>','+JSON.stringify(a)+':"'+gz[a]+'"').join(''):'');candidate=one(candidate,old,n);edits.push([old,n])}let back=candidate;for(const [a,b]of edits.slice().reverse())back=one(back,b,a);if(back!==main.code)throw Error('exact inverse failed');const nowEntries=[...candidate.matchAll(re)],now=new Map(nowEntries.map(e=>[e[1],e]));if(now.size!==275||nowEntries.length!==275||[...original].some(([k,e])=>!strict.includes(k)&&now.get(k)?.[2]!==e[2]))throw Error('unexpected changes');const signedProof=[];for(const k of signedHousing66){const e=original.get(k),n=now.get(k);if(e[2]!==n[2])throw Error('static gzip mismatch');const old=await unpack(e[2]),latest=await unpack(n[2]);if(old!==latest)throw Error('static raw mismatch');signedProof.push({path:k,rawSha:await sha(old),gzipBase64Sha:await sha(e[2])})}
const modulesBefore=await Promise.all(modules.map(async p=>({name:p.name,sha:await sha(p.code)})));const mainAfter=await sha(candidate);const modulesAfter=modulesBefore.map(p=>p.name===main.name?{...p,sha:mainAfter}:p);return {status:'asset-only-closed-candidate',notReleaseReady:true,notPublication:true,mainBefore:await sha(main.code),mainAfter,tag,originalAssets:original.size,candidateAssets:now.size,unchangedAssets:263,changed:await Promise.all(changed.map(async k=>({path:k,old:values.has(k)?await sha(values.get(k)):null,next:await sha(next.get(k)),chars:next.get(k).length,gzipBase64Length:gz[k].length}))),moduleCount:modules.length,unchangedModules:42,modulesBefore,modulesAfter,signed66:{count:66,byteIdentical:true,digest:await sha(JSON.stringify(signedProof)),entries:signedProof},cacheClosure:true,sourceInverse:true,packedInverse:true,dbWrites:0};};
