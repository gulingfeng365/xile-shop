// Empty commercial listing is not "0 vacancies". Keep original registered
// premises visible for place exploration while the commercial owner source
// is missing. No lease button, price or operator-private information.
const labels=Object.freeze({
 'registered-firm-open':'已有企业场址登记 · 营业',
 'registered-firm-closed':'已有企业场址登记 · 停业（不等于空置）',
 'licensed-counter-open':'已有同址经营许可 · 营业',
 'licensed-counter-closed':'已有同址经营许可 · 停业（不等于空置）',
 'counter-registration-unverified':'经营许可来源未核实',
 'development-record-no-lease-right':'有建设记录，未核商业出租权',
 'conflicting-registration':'场址登记冲突，需核实',
 'no-verified-operator':'未核经营登记，并非空铺',
 'geometry-unverified':'地图门点或建筑用途未核'
});
export function mountCommercialSiteStatus(root,{read,roleScope,onInspectDoor}){
 const d=root.ownerDocument,role=roleScope();let generation=0,disposed=false;
 const current=()=>!disposed&&roleScope()===role;
 function hideStale(){list.replaceChildren();note.textContent='角色已切换，请从当前角色重新打开查询。';}
 const make=(tag,text)=>{const n=d.createElement(tag);n.textContent=text;return n;};
 const note=make('p','正在核实现有经营场址…'),list=make('div','');note.setAttribute('aria-live','polite');
 root.replaceChildren(make('h3','本区商铺实际登记情况'),note,list);
 async function refresh(){
  if(!current()){if(!disposed)hideStale();return;}
  const n=++generation;list.replaceChildren();let r;try{r=await read();}catch{}
  if(!current()){if(!disposed)hideStale();return;}
  if(n!==generation)return;
  if(r?.ok!==true||r.source!=='original-commercial-location-evidence-v1'||r.commercialListingSource!=='unavailable'||
     !Array.isArray(r.rows)||r.rows.length>128){note.textContent='正式经营场址来源或地图版本未核实，请重新查询。';return;}
  note.textContent='实际空置数量未知，正式商业出租挂牌尚无可核来源。以下仅为地图及经营登记情况，不能据此签约。';
  for(const row of r.rows){
   const box=make('section','');box.append(make('h4',row.buildingId),make('p',labels[row.registration]??'场址未核实'));
   if(row.registration!=='geometry-unverified'&&Number.isFinite(row.usableM2)&&Array.isArray(row.door)){
    box.append(make('p','建筑可使用面积 '+row.usableM2+' 平方米（未核实际可出租面积）'));
    if(typeof onInspectDoor==='function'){
      const inspect=make('button','查看原门址');inspect.type='button';
      inspect.addEventListener('click',()=>{
       if(!current()){if(!disposed)hideStale();return;}
       if(n===generation)onInspectDoor({district:row.district,buildingId:row.buildingId});
      });
      box.append(inspect);
    }
   }
   box.append(make('p','租金未知 · 商业出租权未知'));list.append(box);
  }
 }
 return {ready:refresh(),refresh,dispose(){disposed=true;++generation;root.replaceChildren();}};
}
