// The existing municipal owner mounts this only in its own dedicated slot
// and wires its real read-only world lifecycle. No new route, global store,
// simulated login, automatic polling, or permission granted by local UI.
import {governmentPublicSafetyPanel} from './city2d-g10-government-safety-panel.js';

const nat=v=>Number.isSafeInteger(v)&&v>=0,cityValid=v=>nat(v)&&v<63;
const validScope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export function governmentSafetyContext(view){
 const {data,city,signedIn,live}=view??{},p=data?.me,w=p?.work;
 if(signedIn!==true||live!==true||data?.readOnly!==true||data.preview!==false||data.paused!==false||
    !cityValid(city)||data.municipal?.available!==true||data.municipal.mayReview!==city||
    ![1,2].includes(p?.role)||p.firm!==city*12||p.suspended||p.incident||p.deceased||
    ['incapacitated','deceased'].includes(p.lifeStatus)||['custody','criminalHold','sentence'].includes(p.armory?.case?.stage)||
    !w||w.done||w.offSite!==false||!validScope(data.visualReturnScope)||
    typeof p.cid!=='string'||!p.cid||p.cid.trim()!==p.cid||p.cid.length>128||
    !nat(p.generation??1)||(p.generation??1)===0||!nat(data.worldVersion)||data.worldVersion===0||!nat(data.now))
  return null;
 return {signedIn:true,live:true,city,mayReview:city,role:p.role,visualReturnScope:data.visualReturnScope,
  characterCid:p.cid,generation:p.generation??1,worldVersion:data.worldVersion,processedWorldMs:data.now};
}

export function mountMunicipalSafetySlot({root,ownerEnabled=false,readWorld,subscribeWorld,fetchImpl=globalThis.fetch}={}){
 if(!root?.ownerDocument)throw new TypeError('dedicated municipal slot required');
 if(!ownerEnabled){root.replaceChildren();return Object.freeze({sync(){},close(){},dispose(){}})}
 if(typeof readWorld!=='function'||typeof subscribeWorld!=='function')throw new TypeError('actual municipal lifecycle required');
 const doc=root.ownerDocument,controls=doc.createElement('div'),result=doc.createElement('div'),
  query=doc.createElement('button'),hide=doc.createElement('button');
 query.type='button';query.textContent='核对本市治安统计';hide.type='button';hide.textContent='关闭治安统计';hide.hidden=true;
 controls.append(query,hide);
 let mounted=false,opened=false,disposed=false,unsubscribe=null,requestNo=0,contextKey=null;
 const context=()=>{try{return governmentSafetyContext(readWorld())}catch{return null}};
 const panel=governmentPublicSafetyPanel({root:result,currentContext:context,fetchImpl});
 function close(){
  requestNo++;opened=false;query.disabled=false;hide.hidden=true;panel.close();
 }
 function sync(){
  if(disposed)return;
  const c=context();
  if(!c){contextKey=null;
   if(mounted){close();root.replaceChildren();mounted=false}
   return;
  }
  const next=JSON.stringify([c.visualReturnScope,c.characterCid,c.generation,c.city,c.role,c.worldVersion,c.processedWorldMs]);
  if(contextKey!==next){contextKey=next;requestNo++;query.disabled=false}
  if(!mounted){root.replaceChildren(controls,result);mounted=true}
  panel.sync();
 }
 query.onclick=async()=>{
  if(disposed||!mounted||!context()||query.disabled)return false;
  const req=++requestNo;query.disabled=true;hide.hidden=false;
  const newPanel=!opened;opened=true;
  try{return await (newPanel?panel.open():panel.refresh())}
  finally{if(!disposed&&req===requestNo)query.disabled=false}
 };
 hide.onclick=()=>{if(!disposed)close()};
 sync();
 try{
  unsubscribe=subscribeWorld(sync);
  if(typeof unsubscribe!=='function')throw new TypeError('unsubscribe contract required');
 }catch(e){disposed=true;close();panel.dispose();root.replaceChildren();throw e}
 return Object.freeze({sync,close,dispose(){
  if(disposed)return;
  disposed=true;try{unsubscribe()}finally{close();panel.dispose();root.replaceChildren()}
 }});
}
