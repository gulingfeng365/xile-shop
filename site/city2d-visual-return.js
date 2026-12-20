const validScope=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const prefix='xile.world63.visual-return.v1:';
const coord=n=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;
const indoorScene=value=>typeof value==='string'&&value.length>0&&value!=='street';

// Until both pieces of the first authoritative view exist, the initial
// camera is only a placeholder. A later network miss does not move it.
export function streetReentryStatus({painted,clockReady,pending,scope,locked}){
 if(locked)return 'identity-changed';
 return painted||clockReady&&!pending&&validScope(scope)?'ready':'waiting';
}

export function originPose(coreX,coreY){
 return {x:coreX+160,y:coreY+200};
}

// A restored local pose wins over a later origin/stale hydration sample.
export function preferLocalPose(local,incoming,origin=null){
 const usable=p=>p&&coord(p.x)&&coord(p.y);
 if(usable(local)){
  if(!usable(incoming))return local;
  if(origin&&incoming.x===origin.x&&incoming.y===origin.y&&(local.x!==origin.x||local.y!==origin.y))return local;
  if(Number.isFinite(local.at)&&Number.isFinite(incoming.at)&&incoming.at<local.at)return local;
  return local;
 }
 return usable(incoming)?incoming:usable(origin)?origin:null;
}

function normalizePose(p,walkable){
 if(!p||p.mode!=='national-63'||!coord(p.x)||!coord(p.y))return null;
 if(p.version===1&&p.scene==='street'){
  return walkable(p.x,p.y)?{version:1,mode:'national-63',scene:'street',x:p.x,y:p.y}:null;
 }
 if(p.version!==2)return null;
 if(p.scene==='indoor'){
  if(!indoorScene(p.locationId)||!Number.isFinite(p.floor)||p.floor<1)return null;
  return {version:2,mode:'national-63',scene:'indoor',x:p.x,y:p.y,locationId:p.locationId,floor:p.floor,
   streetX:coord(p.streetX)?p.streetX:undefined,streetY:coord(p.streetY)?p.streetY:undefined,at:p.at};
 }
 if(p.scene==='drive'||p.scene==='auto'||p.scene==='street'){
  if(p.scene==='street'&&!walkable(p.x,p.y))return null;
  return {version:2,mode:'national-63',scene:p.scene,x:p.x,y:p.y,
   heading:Number.isFinite(p.heading)?p.heading:undefined,at:p.at};
 }
 return null;
}

// Scope must come from the authenticated national view. The browser stores
// only its own last camera pose, not authority or identity.
export function visualReturnMemory({storage,walkable,now=()=>performance.now()}){
 let first=null,active=null,changed=false,lastAt=-Infinity,lastPoint='',restored=null;
 const validStreet=p=>p?.version===1&&p.mode==='national-63'&&p.scene==='street'&&
   coord(p.x)&&coord(p.y)&&walkable(p.x,p.y);
 return {
  observe(scope){
   if(!validScope(scope)){active=null;return null}
   if(first&&scope!==first){active=null;changed=true;return null}
   if(changed)return null; // Another account/world appeared in this tab. Reload first.
   active=scope;
   if(first)return null;
   first=scope;
   try{
    const saved=normalizePose(JSON.parse(storage().getItem(prefix+scope)),walkable);
    if(saved){restored=saved;lastPoint=saved.x+'/'+saved.y;return {x:saved.x,y:saved.y}}
   }catch{/* Storage unavailable or invalid. Do not guess. */}
   return null
  },
  pose:()=>restored,
  locked:()=>changed,
  remember(x,y,force=false){
   if(!active||changed)return false;
   const key=x+'/'+y,at=now();
   if(key===lastPoint||!force&&at-lastAt<250)return false;
   const p={version:1,mode:'national-63',scene:'street',x,y};
   if(!validStreet(p))return false;
   try{
    storage().setItem(prefix+active,JSON.stringify(p));
    lastPoint=key;lastAt=at;return true
   }catch{return false}
  },
  rememberPose(pose,force=false){
   if(!active||changed||!pose)return false;
   const next=normalizePose({version:2,mode:'national-63',at:Date.now(),...pose},walkable);
   if(!next)return false;
   const key=[next.scene,next.locationId||'',next.floor||'',next.x,next.y].join('/');
   const at=now();
   if(key===lastPoint||!force&&at-lastAt<250)return false;
   try{
    storage().setItem(prefix+active,JSON.stringify(next));
    lastPoint=key;lastAt=at;restored=next;return true
   }catch{return false}
  }
 }
}

// Single-tab walking intent. Never restore an old path, arrival callback,
// transport leg or position. The current street pose must match independently.
const walkKey='xile.world63.walk-intent.v1';
export function saveWalkIntent(storage,scope,pose,marker){
 try{
  storage().removeItem(walkKey);
  if(!validScope(scope)||pose?.scene!=='auto'||!coord(pose.x)||!coord(pose.y)||
     !marker?.station?.point?.personalWalk||marker.mode!=='步行'||!marker.transit)return;
  const {x,y,name}=marker;
  storage().setItem(walkKey,JSON.stringify({scope,at:pose.at,px:pose.x,py:pose.y,x,y,name}));
 }catch{}
}
export function takeWalkIntent(storage,scope,pose){
 try{
  const raw=storage().getItem(walkKey);
  storage().removeItem(walkKey);
  if(!raw||!validScope(scope)||pose?.scene!=='auto')return null;
  const p=JSON.parse(raw);
  if(p?.scope!==scope||p.px!==pose.x||p.py!==pose.y||!Number.isFinite(p.at)||p.at!==pose.at||
     !coord(p.x)||!coord(p.y)||typeof p.name!=='string'||!p.name||p.name.length>160)return null;
  return {x:p.x,y:p.y,name:p.name}
 }catch{return null}
}
