// The authenticated host supplies only a redacted summary. No titles or account IDs.
export function renderFamilyMobility(root,{registered,rentals,parked,mapVehicles,modes}){
 const doc=root.ownerDocument;
 const section=doc.createElement('section');
 section.lang='zh-CN';
 section.style.cssText='padding:1rem;overflow-wrap:anywhere;color:#173f38;background:#f3f8f5;border-radius:12px';
 const add=(tag,text)=>{
  const node=doc.createElement(tag);
  node.textContent=text;section.append(node);
  return node;
 };
 add('h2','家庭出行');
 const count=n=>Number.isSafeInteger(n)&&n>=0?n+' 辆':'待核验';
 add('p','自有 '+count(registered)+' · 租用 '+count(rentals));
 add('p','已核验停放 '+count(parked));
 add('p','地图实车 '+count(mapVehicles));
 const labels={walk:'步行',cycle:'骑行',bus:'公交',taxi:'出租车',car:'驾车'};
 add('p',modes.length?modes.map(m=>labels[m]).join(' · '):'暂无已核验的出行方式');
 root.replaceChildren(section);
}
