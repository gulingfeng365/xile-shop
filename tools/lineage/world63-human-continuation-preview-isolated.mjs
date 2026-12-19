// Isolated read-only view. No network, selection handler, confirmation,
// reservation, actor switch, mutation endpoint or production wiring.
const viewTag='human-continuation-preview-isolated-v1';
const knownId=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
const readable=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=64;
const sameContext=(p,c)=>p?.tag===viewTag&&p.readOnly===true&&p.ownerId===c.ownerId&&p.eventId===c.eventId&&
 p.fromCid===c.fromCid&&p.worldId===c.worldId&&p.generation===c.generation;
const usable=c=>knownId(c?.ownerId)&&knownId(c.eventId)&&knownId(c.fromCid)&&knownId(c.worldId)&&
 Number.isSafeInteger(c.generation)&&c.generation>=1&&c.generation<Number.MAX_SAFE_INTEGER;
export function paintIsolatedHumanContinuationPreview(mount,context,proof){
 const page=mount?.ownerDocument;
 if(!page||page.location?.protocol!=='http:'||page.location?.hostname!=='127.0.0.1')return null;
 const node=(tag,label)=>{const x=page.createElement(tag);if(label)x.textContent=label;return x};
 const header=node('h3','角色接续 · 隔离只读预览');
 const boundary=node('p','官网接续未接通。此处只查看资格，不提交、不绑定角色、不转移资产。');
 const root=node('section');root.setAttribute('aria-label','角色接续资格预览');
 root.append(header,boundary);
 const approved=usable(context)&&sameContext(proof,context)&&Array.isArray(proof.rows)&&proof.rows.length<=64;
 const known=[],unmanaged=[],seen=new Set();
 if(approved){
  for(const row of proof.rows){
   if(row?.status!=='preview-eligible'||row.ownerId!==context.ownerId||row.eventId!==context.eventId||
      row.fromCid!==context.fromCid||row.worldId!==context.worldId||row.generation!==context.generation+1||
      !knownId(row.nextCid)||row.nextCid===context.fromCid||!readable(row.label)||seen.has(row.nextCid))continue;
   const method=row.source;
   const mine=['create-own','select-own'].includes(method)&&row.registrar==='owned-role-register'&&row.registeredOwnerId===context.ownerId;
   const free=method==='select-unmanaged'&&row.registrar==='permitted-unattended-register'&&row.registeredOwnerId===null&&
    row.controllerUid===null&&row.custody==='unassigned'&&row.allowsContinuation===true;
   if(!mine&&!free)continue;
   seen.add(row.nextCid);
   (mine?known:unmanaged).push([row.label,method]);
  }
 }
 function describe(title,note,group,empty){
  const area=node('section');
  area.append(node('h4',title),node('p',note));
  if(!group.length)area.append(node('p',empty));
  else{
   const list=node('ul');
   for(const [label,method] of group)
    list.append(node('li',(method==='create-own'?'本账号自定义候选：':method==='select-own'?'本账号已登记：':'无人托管且准许接续：')+label));
   area.append(list);
  }
  root.append(area);
 }
 describe('自己的角色','自定义或选已有角色，都只能使用本人账号登记的候选。',known,'当前没有可核实的本人候选。');
 describe('获准的无人托管虚拟人物','只有原名录明确无人托管、允许接续的 NPC 才会在这里出现。',unmanaged,'当前没有可核实的接续名录来源。');
 mount.replaceChildren(root);
 return root;
}
