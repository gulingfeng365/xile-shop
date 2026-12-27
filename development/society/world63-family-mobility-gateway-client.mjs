import {renderFamilyCheckout} from './world63-family-mobility-checkout-panel.mjs';

// Mount inside the authenticated national map only. One endpoint, no
// identity/asset fields, credentials in the existing site cookie only.
const endpoint='/api/world/world63/society/family-vehicles';
const views=new WeakMap();
async function request(token){
 const headers={'X-Xile-Map-Mode':'national-63'};
 if(token)headers['Content-Type']='application/json';
 const response=await fetch(endpoint,{method:token?'POST':'GET',headers,credentials:'same-origin',
  mode:'same-origin',redirect:'error',cache:'no-store',body:token?JSON.stringify(token):undefined});
 if(!response.ok)throw Error('家庭车辆暂不可用');
 return response.json();
}

export async function mountFamilyVehicles(root){
 const run=Symbol();
 views.set(root,run);
 root.textContent='正在核对家庭车辆…';
 try{
  const {summary,decision}=await request();
  if(views.get(root)!==run)return false;
  renderFamilyCheckout(root,summary,decision,async token=>{
   if(views.get(root)!==run)throw Error();
   const result=await request(token);
   if(!result.ok)throw Error();
   const latest=await request();
   return latest.summary;
  });
  return true;
 }catch{
  if(views.get(root)===run)root.textContent='家庭车辆待核验，请稍后重新打开。';
  return false;
 }
}
