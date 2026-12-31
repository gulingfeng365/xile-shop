// Read-only commercial comparison panel. Mount in a future authenticated
// storefront host; no fetch, writing, payment or auto-selection here.
export function mountCommercialCompare(root,{read,roleScope,choose}){
 const doc=root.ownerDocument,identity=roleScope();let serial=0,disposed=false;
 // roleScope returns a unique generation for each authenticated session.
 function dispose(){
   if(disposed)return;
   disposed=true;++serial;
   if(root.children[0]===title)root.replaceChildren();
 }
 function alive(){
   if(disposed)return false;
   if(typeof identity==='string'&&identity.trim()&&roleScope()===identity)return true;
   dispose();return false;
 }
 const el=(tag,text='')=>{const n=doc.createElement(tag);n.textContent=text;return n;};
 const title=el('h3','商铺选择与租金比较'),note=el('p'),table=el('div'),controls=el('div');
 note.setAttribute('aria-live','polite');
 const sort=el('select');
 for(const [id,label] of [['rent-rate','租金成本低优先'],['area','面积大优先'],['deposit','押金低优先'],['self','自主选择（原编号）']]){
   const option=el('option',label);option.value=id;sort.append(option);
 }
 sort.value='rent-rate';const sortLabel=el('label','排序方式 ');sortLabel.append(sort);controls.append(sortLabel);
 const defs=[['maxRent30','最高参考租金／30个游戏日'],['minArea','最低使用面积（平方米）'],['maxDeposit','最高押金']];
 const inputs=defs.map(([key,desc])=>{const x=el('input');x.type='number';x.min='0';x.step=key==='minArea'?'any':'1';
   const l=el('label',desc+' ');l.append(x);controls.append(l);return x;});
 const search=el('button','筛选并刷新');search.type='button';controls.append(search);
 root.replaceChildren(title,controls,note,table);
 async function refresh(){
   if(!alive())return;
   const n=++serial,filter=Object.fromEntries(defs.map(([key],i)=>[key,inputs[i].value.trim()===''?null:Number(inputs[i].value)]));
   table.replaceChildren();note.textContent='正在查询同一区域、同一版本的挂牌…';let result;
   try{result=await read({sort:sort.value,filter});}catch{result=null;}
   if(!alive()||n!==serial)return;
   if(!result?.ok){note.textContent='挂牌来源、区域、地图版本或筛选条件尚未核实。';return;}
   note.textContent=result.minimum?'本区符合筛选条件的最低参考租金 '+result.minimum.normalizedRent30+' 联邦币／30个游戏日。':
     '覆盖不完整、未核房源或无匹配报价；不宣称全区最低价。';
   for(const r of result.rows){
     const row=el('section');
     row.append(el('h4',r.unitId),el('p',r.letM2+' 平方米 · '+r.rent+' 联邦币／'+(r.periodMs/3600000)+' 游戏小时 · 押金 '+r.deposit),
       el('p','折算30个游戏日 '+r.normalizedRent30+' 联邦币（仅便于比较，实际应付以原租约为准）'),
       el('p',r.businessArea?'位置：'+r.businessArea.label+'；'+r.businessArea.radiusM+'米内规划商务工位 '+r.businessArea.plannedWorkstations+'，地图零售建筑 '+r.businessArea.mappedRetailBuildings+'（不等于实际在岗/客流）':'商办区位置未核实'),
       el('p','实际进店客流：未知；营业收入：未知；人员到岗：未知'));
     const btn=el('button','选择此店面并查看租约');btn.type='button';
     btn.addEventListener('click',()=>{if(alive()&&n===serial)choose({listingId:r.id,unitId:r.unitId,revision:r.revision});});
     row.append(btn);table.append(row);
   }
 }
 search.addEventListener('click',refresh);
 return {ready:refresh(),refresh,dispose};
}
