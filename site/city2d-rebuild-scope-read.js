// Only read-side identity availability. A temporary overview failure never
// grants a previous role's authority; map physics must pause until the same
// authenticated scope returns.
const scopeBound=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export function overviewScopeReadState(status,decoded,scope,hasRole){
 if(status===401||status===403)return 'rejected';
 if(status==null||[408,409,429].includes(status)||status>=500||status>=200&&status<300&&!decoded)
  return 'transient';
 if(status<200||status>=300)return 'unavailable';
 return scopeBound(scope)&&hasRole?'confirmed':'unavailable';
}
export function reviewedScopeStatus(expected,current,state,rejected){
 if(rejected||state==='rejected'||state==='unavailable'||!scopeBound(expected)||
    scopeBound(current)&&current!==expected)return 'denied';
 if(state==='transient'&&(current==null||current===expected))return 'wait';
 return current===expected?'ready':'denied';
}

// Do not miss a genuine account/role change just because another response
// arrived before the next animation frame. A temporarily missing read does
// not overwrite the remembered authenticated scope.
export function createOverviewScopeGuard(){
 let known=null,denied=false,epoch=0,prior='initial';
 const observe=(status,decoded,scope,hasRole)=>{
  const result=overviewScopeReadState(status,decoded,scope,hasRole);
  if(result==='rejected'||result==='unavailable'&&known)denied=true;
  if(result==='confirmed'){
   if(known&&known!==scope)denied=true;
   known=scope;
  }
  const next=denied?'rejected':result;
  if(next!==prior&&(next==='transient'||next==='rejected'))epoch++;
  prior=next;
  return next;
 };
 observe.epoch=()=>epoch;
 return observe;
}
