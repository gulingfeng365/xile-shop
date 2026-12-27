// Read-only ordinary-game physical apartment address UI. Uses current
// actual map object directly; no network request, player movement, rental,
// asset, title, room registration or world mutation.
import {blockCoords} from './city2d-grid.js';
import {parseUrbanInteriorKey} from './city2d-urban-independent-interiors.js';
import {readUrbanApartmentFloor,readUrbanApartmentTileShard,urbanApartmentCatalogueAuthority as A} from './city2d-urban-apartment-catalogue.js';
export function mountUrbanApartmentCataloguePanel(container,{getMap,getWorldPoint,cityNames=[]}={}){
 if(!container?.ownerDocument||typeof getMap!=='function'||typeof getWorldPoint!=='function')return null;
 const doc=container.ownerDocument,el=(tag,txt)=>{const e=doc.createElement(tag);if(txt)e.textContent=txt;return e},wrap=el('section');wrap.dataset.urbanApartmentReadOnly='true';
 const note=el('p','仅查询当前地图真实楼栋和物理户型。正式独立登记、产权、空置、租赁及入住权均未核验；这里不会出租、分配住房或进入房间。');
 const controls=el('div'),label=el('label','输入门牌与楼层/房号'),search=el('input');search.type='search';search.maxLength=40;search.placeholder='road-…:楼层 或 road-…#房号';search.setAttribute('aria-label','住宅门牌或房号');search.style.maxWidth='100%';search.style.boxSizing='border-box';label.append(search);
 // input controls are deliberately not the finder route buttons. This
 // lookup remains read-only indoors without altering its route guard.
 const query=el('input'),near=el('input'),next=el('input');for(const x of [query,near,next])x.type='button';query.value='核对房号';near.value='查看所在街区';next.value='更多本街区楼层';next.hidden=true;
 controls.style.display='flex';controls.style.flexWrap='wrap';controls.style.gap='6px';controls.append(query,near,next);
 const status=el('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.style.overflowWrap='anywhere';
 const result=el('div');result.style.overflowWrap='anywhere';wrap.append(note,label,controls,status,result);container.append(wrap);
 let generation=0,continuation=null;
 const fresh=()=>{const seq=++generation;continuation=null;next.hidden=true;result.replaceChildren();status.textContent='正在核对当前地图物理户型…';return seq};
 const render=(p,requested=null)=>{
  const d=el('details'),summary=el('summary',p.floorKey+' · '+(cityNames[p.city]??'第'+(p.city+1)+'市')+' · '+p.alternatives.length+'种互斥户型');summary.style.overflowWrap='anywhere';d.append(summary);
  const text=el('p','同一楼层互斥：以下不同布局不能同时分配；原旧楼层键 '+p.floorKey+' 保留不变。现有产权、租约及正式入住权从这里无法判断。');d.append(text);
  for(const a of p.alternatives){
   const h=el('h4',a.kind==='independent-studios'?'独立小户型 · '+a.unitCount+' 套（每套1床）':'整层家庭户型 · '+a.householdBedCapacity+' 床位');d.append(h);
   const ul=el('ul');for(const u of a.units){const li=el('li',u.homeId+' · '+u.verifiedIndependentBeds+' 个可核验物理床位'+(u.newIndependentRoom?' · 独立房号候选':' · 原房号保留')+(requested===u.homeId?' · 所查房号':'')+' · 正式独立登记与入住权未核验');li.style.overflowWrap='anywhere';li.dataset.apartmentHomeId=u.homeId;li.dataset.apartmentLayout=a.kind;li.dataset.apartmentGroup=p.floorKey;ul.append(li)}d.append(ul);
  }
  if(requested)d.open=true;result.append(d)
 };
 async function searchAddress(){
  const id=search.value.trim(),a=parseUrbanInteriorKey(id),seq=fresh();
  if(!a){status.textContent='请输入完整实际门牌与楼层或房号，例如 road-…:1 或 road-…#101。';return}
  try{const map=getMap(),p=await readUrbanApartmentFloor(map,{door:a.door,floor:a.floor},A);if(seq!==generation)return;if(map!==getMap()){status.textContent='地图已更新，请重新查询。';return}
   if(!p){status.textContent='当前地图没有核对到该门牌楼层的独立户型；可能没有该地址、实际空间不足或入口不可达。';return}
   const requested=a.kind==='independent-room'?a.homeId:null,match=!requested||p.alternatives.some(x=>x.units.some(u=>u.homeId===requested));
   status.textContent=match?'已核对实际楼栋和互斥物理户型。并非正式空房或租赁信息。':'所查房号未核验为独立户型；以下仅显示同层实际候选，不代表此房号存在独立屋内空间。';
   render(p,requested);result.firstElementChild.open=true;
  }catch{if(seq===generation)status.textContent='暂无法核对当前地图物理地址，请稍后重试。'}
 }
 async function browseCell(resume=false){
  const map=getMap();let c,after=null;if(resume){c=continuation?.cell;after=continuation?.afterFloorKey;if(!c)return}else{const point=getWorldPoint();const tile=point?.length>=2&&map?.at?.(point[0],point[1]);c=tile&&blockCoords(tile.key)}
  const seq=fresh();if(!c){status.textContent='当前位置没有可核验的全国城市街区。';return}
  try{const p=await readUrbanApartmentTileShard(map,c,A,{maxGroups:8,afterFloorKey:after});if(seq!==generation)return;if(map!==getMap()){status.textContent='地图已更新，请重新查询。';return}
   if(!p||!p.coveredUrban){status.textContent='当前街区没有纳入实际城市住宅目录。';return}
   status.textContent=p.groups.length?'本街区 '+p.groups.length+' 个已核物理楼层组（本页），并非空置或可租住房。':'本街区暂未核对到符合条件的实际独立户型。';
   for(const g of p.groups)render(g);if(!p.complete&&p.nextAfterFloorKey){continuation={cell:c,afterFloorKey:p.nextAfterFloorKey};next.hidden=false}
  }catch{if(seq===generation)status.textContent='当前街区物理住宅目录暂不可用。'}
 }
 query.addEventListener('click',searchAddress);near.addEventListener('click',()=>browseCell(false));next.addEventListener('click',()=>browseCell(true));search.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchAddress()}});
 status.textContent='可输入真实房号，也可核对当前位置街区。';return wrap
}
