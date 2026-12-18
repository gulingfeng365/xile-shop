const labels=Object.freeze({helmet:'头盔',vest:'防弹衣'}),keys=Object.keys(labels);
const pos=n=>Number.isSafeInteger(n)&&n>0;
const scope=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);

// Read-only renderer for a future existing cabinet panel; no fetch or action.
export function bindWorld63ProtectionCounterView(panel){
 if(!panel)return ()=>false;
 const rows=Object.fromEntries(keys.map(k=>[k,panel.querySelector('[data-protection-counter-slot="'+k+'"]')]));
 const note=panel.querySelector('[data-protection-counter-note]');
 const set=(e,t)=>{if(e&&e.textContent!==t)e.textContent=t};
 return (view,{capturedScope,activeScope,hidden=true}={})=>{
  const list=view?.groups,valid=hidden===false&&scope(capturedScope)&&capturedScope===activeScope&&
   view?.schema==='world63-protection-counter-view-v1'&&view.readOnly===true&&Array.isArray(list)&&
   list.length===keys.length&&list.every(g=>Object.hasOwn(labels,g?.slot)&&g.gradeCount===5)&&
   new Set(list.map(g=>g.slot)).size===keys.length;
  panel.hidden=!valid;
  for(const slot of keys){
   const row=valid?list.find(x=>x.slot===slot):null,p=row?.mine;
   const show=p&&pos(p.grade)&&p.grade<=5&&typeof p.worn==='boolean'&&pos(p.capacity)&&p.capacity<=100&&
    Number.isSafeInteger(p.remaining)&&p.remaining>=0&&p.remaining<=p.capacity;
   set(rows[slot],!row?'':labels[slot]+' · 游戏等级 1–5'+(show
    ?' · '+(p.worn?'已穿戴':'已领用')+' '+p.grade+' 级 · 耐久 '+p.remaining+'/'+p.capacity+(p.remaining===0?' · 已耗尽':'')
    :' · 无本人领用记录'));
  }
  set(note,valid?'仅查看本人领用，不显示柜台库存。':'');
  return valid;
 };
}
