import {renderFamilyCheckout} from './world63-family-mobility-checkout-panel.mjs';

// Mount inside the authenticated national map only. One endpoint, no
// identity/asset fields, credentials in the existing site cookie only.
const endpoint='/api/world/world63/society/family-vehicles';
const views=new WeakMap();
const active=(root,view)=>views.get(root)===view&&!view.controller.signal.aborted;
const requireActive=(root,view)=>{if(!active(root,view))throw Error('家庭车辆视图已失效');};
async function request(root,view,token){
 requireActive(root,view);
 const headers={'X-Xile-Map-Mode':'national-63'};
 if(token)headers['Content-Type']='application/json';
 const response=await fetch(endpoint,{method:token?'POST':'GET',headers,credentials:'same-origin',
  mode:'same-origin',redirect:'error',cache:'no-store',signal:view.controller.signal,
  body:token?JSON.stringify(token):undefined});
 requireActive(root,view);
 if(!response.ok)throw Error('家庭车辆暂不可用');
 const result=await response.json();
 requireActive(root,view);
 return result;
}

// The authenticated host must call this before changing session/character
// or destroying its panel. Aborting fetch is not a server rollback: a POST
// already committed stays committed, and this client never retries it itself.
export function unmountFamilyVehicles(root){
 const previous=views.get(root);
 if(previous){
  views.delete(root);
  previous.controller.abort();
 }
 root.replaceChildren();
}

export async function mountFamilyVehicles(root){
 if(!root?.ownerDocument)return false;
 unmountFamilyVehicles(root);
 const view={controller:new AbortController()};
 views.set(root,view);
 root.textContent='正在核对家庭车辆…';
 try{
  const {summary,decision}=await request(root,view);
  requireActive(root,view);
  renderFamilyCheckout(root,summary,decision,async token=>{
   requireActive(root,view);
   const result=await request(root,view,token);
   requireActive(root,view);
   if(!result.ok)throw Error();
   const latest=await request(root,view);
   requireActive(root,view);
   return latest.summary;
  });
  return true;
 }catch{
  if(active(root,view))root.textContent='家庭车辆待核验，请稍后重新打开。';
  return false;
 }
}
