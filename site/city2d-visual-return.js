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
 let first=null,active=null,changed=false,lastAt=-Infinity,lastPoint='',damaged=null;
 const point=(x,y)=>({version:1,mode:'national-63',scene:'street',x,y});
 const canChooseDefault=scope=>!changed&&!!damaged&&active===scope&&damaged.scope===scope;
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
    const raw=storage().getItem(prefix+scope),p=JSON.parse(raw);
    if(validPoint(p)){lastPoint=p.x+'/'+p.y;return {x:p.x,y:p.y}}
    // A same-scope legacy record with only the scene missing is not a new account.
    // Keep its bytes and don't guess whether its old coordinates were outdoors.
    if(p?.version===1&&p.mode==='national-63'&&!Object.hasOwn(p,'scene')&&coord(p.x)&&coord(p.y))
     damaged={scope,raw};
   }catch{/* Storage unavailable or invalid. Do not guess. */}
   return null
  },
  locked:()=>changed,
  needsDefaultEntry:canChooseDefault,
  enterDefault(scope,x,y){
   if(!canChooseDefault(scope))return false;
   const p=point(x,y);
   if(!validPoint(p))return false;
   try{
    const s=storage(),key=prefix+scope;
    if(s.getItem(key)!==damaged.raw)return false;
    s.setItem(key,JSON.stringify(p));
    damaged=null;lastPoint=x+'/'+y;lastAt=now();return true;
   }catch{return false}
  },
  remember(x,y,force=false){
   if(!active||changed||damaged)return false;
   const key=x+'/'+y,at=now();
   if(key===lastPoint||!force&&at-lastAt<250)return false;
   const p=point(x,y);
   if(!validPoint(p))return false;
   try{
    storage().setItem(prefix+active,JSON.stringify(p));
    lastPoint=key;lastAt=at;return true
   }catch{return false}
  }
 }
}
