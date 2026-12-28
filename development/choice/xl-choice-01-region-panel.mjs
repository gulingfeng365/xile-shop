// Optional existing choice-panel region picker. Uses the original public
// hierarchy supplied by an authorized reader; never invents districts,
// authorizes private business, or triggers a search/confirmation by itself.
export function mountChoiceRegionPicker(root,{readRegions,onChoose}={}){
 if(typeof readRegions!=='function'||typeof onChoose!=='function')throw Error('original public administrative directory required');
 const doc=root.ownerDocument,el=(tag,text,attrs={})=>{const x=doc.createElement(tag);if(text!=null)x.textContent=String(text);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x};
 let serial=0,disabled=false,focus=null,path=[],rows=[],message='可逐级选择州、市、区；由原业务重新授权';
 const key=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
 function render(){
  const old=doc.activeElement?.dataset?.choiceFocus;
  const box=el('div',null,{class:'choice-actions'}),button=(name,id,fn,off=false)=>{const b=el('button',name,{type:'button'});b.dataset.choiceFocus=id;b.disabled=disabled||off;b.addEventListener('click',fn);return b};
  box.append(button('选择全国行政区','region-start',()=>load('YD',[])),button('恢复原业务默认范围','region-default',()=>{if(onChoose(null)!==false){focus=null;path=[];rows=[];message='已恢复原业务默认范围';render()}}));
  if(path.length)box.append(button('返回上一级','region-back',()=>load(path.length>1?path[path.length-2].id:'YD',path.slice(0,-1))));
  const list=el('div',null,{class:'choice-grid','aria-label':'原公开行政区域'});
  for(const r of rows){
   list.append(button(r.name,'region-'+r.id,()=>{if(r.tier==='district'){if(onChoose(r.id)!==false){focus=r.id;rows=[];message='已选 '+r.name+'；等待原业务重新授权检索';render()}}else load(r.id,[...path,r])}));
  }
  root.replaceChildren(el('h3','关注行政范围'),el('p','当前偏好：'+(focus??'原业务默认')+'；'+path.map(x=>x.name).join(' / ')),box,el('p',message,{role:'status','aria-live':'polite'}),list);
  if(old)for(const x of root.querySelectorAll('[data-choice-focus]'))if(x.dataset.choiceFocus===old&&!x.disabled){x.focus({preventScroll:true});break}
 }
 async function load(parent,nextPath){
  if(disabled)return false;
  const n=++serial;rows=[];message='读取原公开行政目录…';render();
  try{
   const r=await readRegions(parent);if(n!==serial||disabled)return false;
   const expected=nextPath.length===0?'state':nextPath.length===1?'city':'district';
   if(r?.ok!==true||r.region?.id!==parent||r.authorizesBusiness!==false||!Array.isArray(r.rows)||r.rows.length>100||
      r.rows.some(x=>!key(x.id)||x.parentId!==parent||x.tier!==expected||typeof x.name!=='string'||!x.name.length||x.name.length>180)||
      new Set(r.rows.map(x=>x.id)).size!==r.rows.length){message='原行政目录不可核验';render();return false}
   path=nextPath;rows=r.rows;message='请选择'+({state:'州',city:'市',district:'区'})[expected];render();return true;
  }catch{if(n===serial){message='原行政目录读取失败';render()}return false}
 }
 render();
 return {setState({disabled:off,focusRegionId}){if(disabled!==!!off){disabled=!!off;if(disabled)serial++}focus=focusRegionId;render()}};
}
