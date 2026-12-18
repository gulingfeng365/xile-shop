const validScope=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const prefix='xile.world63.visual-return.v1:';
const coord=n=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;

// Until both pieces of the first authoritative view exist, the initial
// camera is only a placeholder. A later network miss does not move it.
export function streetReentryStatus({painted,clockReady,pending,scope,locked}){
 if(locked)return 'identity-changed';
 return painted||clockReady&&!pending&&validScope(scope)?'ready':'waiting';
}

// Scope must come from the authenticated national view. The browser stores
// only its own last walkable street camera position, not authority or identity.
export function visualReturnMemory({storage,walkable,now=()=>performance.now()}){
 let first=null,active=null,changed=false,lastAt=-Infinity,lastPoint='';
 const validPoint=p=>p?.version===1&&p.mode==='national-63'&&p.scene==='street'&&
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
    const p=JSON.parse(storage().getItem(prefix+scope));
    if(validPoint(p)){lastPoint=p.x+'/'+p.y;return {x:p.x,y:p.y}}
   }catch{/* Storage unavailable or invalid. Do not guess. */}
   return null
  },
  locked:()=>changed,
  remember(x,y,force=false){
   if(!active||changed)return false;
   const key=x+'/'+y,at=now();
   if(key===lastPoint||!force&&at-lastAt<250)return false;
   const p={version:1,mode:'national-63',scene:'street',x,y};
   if(!validPoint(p))return false;
   try{
    storage().setItem(prefix+active,JSON.stringify(p));
    lastPoint=key;lastAt=at;return true
   }catch{return false}
  }
 }
}

/* Same-tab resume of a pedestrian intent only. Never store a route, position,
 * vehicle, queue, boarding proof, or authority. A read is one-shot. */
export function pedestrianIntentMemory({storage,now=()=>Date.now(),maxAgeMs=15*60*1000}){
 const legacy='xile.world63.pedestrian-intent.v1',key='xile.world63.pedestrian-intent.v2';
 const identityOK=i=>validScope(i?.scope)&&typeof i.cid==='string'&&i.cid.length>0&&i.cid.length<=128&&i.cid===i.cid.trim();
 const validGoal=p=>typeof p?.name==='string'&&p.name.trim()&&p.name.length<=160&&coord(p.x)&&coord(p.y);
 function clear(){
  try{const s=storage();s.removeItem(key);s.removeItem(legacy)}catch{/* No storage, no resume. */}
 }
 return {
  clear,
  save(identity,goal){
   clear();
   if(!identityOK(identity)||!validGoal(goal))return false;
   try{
    storage().setItem(key,JSON.stringify({version:2,mode:'walk',scope:identity.scope,cid:identity.cid,at:now(),name:goal.name,x:goal.x,y:goal.y}));
    return true
   }catch{return false}
  },
  take(identity){
   try{
    const s=storage(),raw=s.getItem(key);
    s.removeItem(key);s.removeItem(legacy); // failure to consume means no restore
    if(!raw||!identityOK(identity))return null;
    const p=JSON.parse(raw),elapsed=now()-p?.at;
    if(p?.version!==2||p.mode!=='walk'||p.scope!==identity.scope||p.cid!==identity.cid||!validGoal(p)||
       !Number.isFinite(p.at)||!(elapsed>=0&&elapsed<=maxAgeMs))return null;
    return {name:p.name,x:p.x,y:p.y}
   }catch{return null}
  }
 }
}
