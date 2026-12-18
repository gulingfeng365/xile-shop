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

// This optional tab-local hint is not a ride record. It never carries the
// bus, stop, path, coordinates, payment, or anything a resume could use.
export function busReloadNotice({storage}){
 const key=scope=>'xile.world63.bus-reload-notice.v1:'+scope;
 return {
  set(scope,active){
   if(!validScope(scope))return;
   try{
    const current=storage();
    if(active)current.setItem(key(scope),'1');
    else current.removeItem(key(scope));
   }catch{/* Optional hint; inability to save it must not interrupt a ride. */}
  },
  take(scope){
   if(!validScope(scope))return false;
   try{
    const current=storage(),k=key(scope);
    if(current.getItem(k)!=='1')return false;
    current.removeItem(k);return true;
   }catch{return false}
  }
 }
}
