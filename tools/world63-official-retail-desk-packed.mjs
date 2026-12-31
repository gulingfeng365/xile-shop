// Official retail desk: only the confirmed same-door food source.
// All packed bytes except two UI/cache slots remain identical; no route, DB or state change.
const cache='retail-exact-door-v1';
const check=(yes,msg)=>{if(!yes)throw Error(msg)};
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const replace=(s,old,next)=>{check(typeof s==='string'&&s.split(old).length===2,'non-unique anchor');const out=s.replace(old,()=>next);check(out.split(next).length===2&&out.replace(next,()=>old)===s,'non reversible');return out};
const unique=(s,re,name)=>{const m=[...s.matchAll(re)];check(m.length===1&&!m[0][0].includes(cache),'cache-anchor '+name);return m[0][0]};
const pat=/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g;
const dec=async s=>await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const enc=async t=>{const b=new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
const pairs=[["function desk(){\n  const lot=world.venues.get(here());","// Only same-door verified business data may replace a map catalogue display.\nfunction officialRetailDesk(lot,floor,owner,development,snapshot,notice){\n if(!owner||floor!==1||lot?.use!=='retail'||lot.site)return null;\n const id=lot.plotId;\n if(lot.id===240&&id==='plot-ginkgo-241'&&lot.name==='东湖花市'&&lot.sector==null&&lot.firm==null&&!lot.closed)\n  return {mode:'flowers',id};\n const record=development?.[id];\n if(record?.phase==='open'&&record.kind===1&&!lot.closed)\n  return {mode:'licensed-food',id,body:'本址食品经营柜台入口。实际登记、营业、库存及报价以营业执照与柜台中已同步的账目为准。'};\n if(!lot.closed&&snapshot?.me&&lot.sector===6&&Array.isArray(snapshot.firms)){\n  const q=notice(lot,id,snapshot.firms);\n  if(q&&q.id===id&&q.sector===6&&q.city===lot.city&&Number.isSafeInteger(q.index)&&q.index>=0){\n   const stock=Number.isSafeInteger(q.stock)&&q.stock>=0?'库存 '+q.stock+' 份':'库存待核实';\n   const price=Number.isSafeInteger(q.price)&&q.price>0?'报价 '+q.price+' 联邦币/份':'报价待核实';\n   const state=q.open===true?'营业':q.sealed?'查封中':'停业';\n   return {mode:'firm-food',id,index:q.index,city:q.city,body:'本址正式营养餐供应点 · 最近同步：'+state+' · '+stock+' · '+price+'。请在对应正式企业记录核对，未提交交易。'};\n  }\n }\n return {mode:'display',id,body:'当前仅能确认本址地图陈列或导览；尚未核实本址正式经营柜台、商品库存和报价，不能在此购买或出售商品。'};\n}\nfunction desk(){\n  const lot=world.venues.get(here());"],["  dialogAt('service');\n  const add=(title,fn)=>$('rides').append(button(title,fn));","  dialogAt('service');\n  const add=(title,fn)=>$('rides').append(button(title,fn));\n  const retailScope=world63OwnerPlay&&floor===1&&lot.use==='retail'&&society?.live()&&!society.sessionRejected()&&!document.hidden?society.visualReturnScope():null;\n  const retailSnapshot=()=>retailScope&&retailScope===society.visualReturnScope()&&society.live()&&!society.sessionRejected()&&!document.hidden?society.tradeSnapshot():null;\n  const retail=officialRetailDesk(lot,floor,world63OwnerPlay,development,retailSnapshot(),shopDoorNotice);\n  if(retail&&retail.mode!=='flowers'){\n   $('title').textContent=lot.name+' · '+(retail.mode==='licensed-food'?'食品经营柜台入口':retail.mode==='firm-food'?'正式食品供货点':'一楼导览');\n   $('body').textContent=retail.body;\n   if(retail.mode==='firm-food'){\n    const origin=roomKey();\n    add('查看本店正式经营记录',()=>{\n     const currentLot=world.venues.get(here());\n     const current=officialRetailDesk(currentLot,floor,world63OwnerPlay,development,retailSnapshot(),shopDoorNotice);\n     if(!modal.open||!indoor()||inStore()||near()!=='service'||path.length||roomKey()!==origin||\n        current?.mode!=='firm-food'||current.id!==retail.id||current.index!==retail.index){\n      $('body').textContent='本址位置、连接或企业登记已变化，请回到本址服务台重新查看。';return\n     }\n     modal.close();society.open(current.city,6,current.index,2);\n    })\n   }\n  }"],["  if(lot.sector!=null)add('岗位与企业',()=>{modal.close();society.open(lot.city,lot.sector,lot.firm)});","  if(lot.sector!=null&&(!retail||lot.sector!==6))add('岗位与企业',()=>{modal.close();society.open(lot.city,lot.sector,lot.firm)});"],["  if(lot.use==='retail'){\n    add('买花","  if(lot.use==='retail'&&(!world63OwnerPlay||retail?.mode==='flowers')){\n    add('买花"],["  add('上楼帮忙',()=>{modal.close();plan('stairs')})\n}","  if(!retail||retail.mode==='flowers')add('上楼帮忙',()=>{modal.close();plan('stairs')})\n}"]];
export function patchOfficialRetailDesk(city,shell){
 let next=city;for(const [old,value]of pairs)next=replace(next,old,value);
 const sh=unique(shell,/\/world63-assets\/city2d\.js\?v=[^"']+/g,'shell');
 return {city:next,shell:replace(shell,sh,sh+'-'+cache)};
}
export function undoOfficialRetailDeskArtifact(parts,rollback){
 const m=new Map(parts);let main=m.get('worker.js');for(const p of [...rollback].reverse())main=replace(main,p.next,p.old);m.set('worker.js',main);return m;
}
export async function composeOfficialRetailDeskArtifact(parts,pin){
 check(parts?.size===pin.moduleCount,'module-count');const old=parts.get('worker.js');check(await sha(old)===pin.main,'main-parent');
 const assets=new Map();for(const m of old.matchAll(pat)){check(!assets.has(m[1]),'duplicate-asset');assets.set(m[1],{slot:m[0],gzip:m[2]})}
 check(assets.size===pin.assetCount,'asset-count');
 const city=await dec(assets.get('/city2d.js').gzip),shell=await dec(assets.get('/open-world.html').gzip);
 check(await sha(city)===pin.city&&await sha(shell)===pin.shell,'asset-parent');
 const patched=patchOfficialRetailDesk(city,shell);
 // Explicit narrow inverse of five uniquely matched source anchors.
 let restoredCity=patched.city;for(const [before,after]of [...pairs].reverse())restoredCity=replace(restoredCity,after,before);check(restoredCity===city,'city-anchor-inverse');
 const rollback=[],changes=[];let main=old;
 for(const [path,body]of [['/city2d.js',patched.city],['/open-world.html',patched.shell]]){
  const a=assets.get(path),gzip=await enc(body),next='"'+path+'":"'+gzip+'"';check(await dec(gzip)===body,'gzip-roundtrip');
  main=replace(main,a.slot,next);rollback.push({old:a.slot,next});changes.push({path,before:await sha(await dec(a.gzip)),after:await sha(body)});
 }
 const next=new Map(parts);next.set('worker.js',main);const restored=undoOfficialRetailDeskArtifact(next,rollback);check(restored.size===parts.size&&[...parts].every(([k,v])=>restored.get(k)===v),'full-inverse');
 const newAssets=new Map([...main.matchAll(pat)].map(m=>[m[1],m[2]]));check(newAssets.size===assets.size,'new-asset-count');
 for(const [path,a]of assets)if(!changes.some(c=>c.path===path))check(newAssets.get(path)===a.gzip,'other-asset-drift:'+path);
 return {next,rollback,proof:{before:pin.main,after:await sha(main),inverse:await sha(restored.get('worker.js')),changes,unchangedAssets:assets.size-2,unchangedModules:parts.size-1,noNewNetwork:true,formalWrites:0,serverStateChanged:false,staticMapChanged:false}};
}
