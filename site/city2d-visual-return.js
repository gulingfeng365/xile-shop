const validScope=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const prefix='xile.world63.visual-return.v1:';
const terminalId=id=>typeof id==='string'&&/^metro-[a-z0-9-]{1,80}$/i.test(id);
const coord=n=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;

// This resolves the physical exterior threshold only. A foyer, ticket gate,
// train cabin, ordinary building or current UI route is not an entrance grant.
export function publicTerminalThreshold(world,id,x,y,walkable,maxDistance=29){
 if(!terminalId(id)||!coord(x)||!coord(y)||typeof walkable!=='function')return null;
 const tile=world?.at(x,y),station=tile?.terminal,p=tile?.stops?.[id];
 if(id!=='metro-'+tile?.key||!['高铁','航空'].includes(station?.mode)||
   typeof station.name!=='string'||!Array.isArray(p)||!coord(p[0])||!coord(p[1])||
   Math.hypot(x-p[0],y-p[1])>=maxDistance||!walkable(p[0],p[1]))return null;
 return {x:p[0],y:p[1],terminal:id,name:station.name};
}

// Until both pieces of the first authoritative view exist, the initial
// camera is only a placeholder. A later network miss does not move it.
export function streetReentryStatus({painted,clockReady,pending,scope,locked}){
 if(locked)return 'identity-changed';
 return painted||clockReady&&!pending&&validScope(scope)?'ready':'waiting';
}

// Scope must come from the authenticated national view. The browser stores
// only its own last walkable street camera position, not authority or identity.
export function visualReturnMemory({storage,walkable,terminalAt,now=()=>performance.now()}){
 let first=null,active=null,changed=false,lastAt=-Infinity,lastPoint='';
 const restore=p=>{
  if(p?.version!==1||p.mode!=='national-63'||!coord(p.x)||!coord(p.y)||!walkable(p.x,p.y))return null;
  if(p.scene==='street')return {x:p.x,y:p.y};
  if(p.scene!=='terminal-threshold'||p.floor!==1||!terminalId(p.terminal)||typeof terminalAt!=='function')return null;
  const door=terminalAt(p.terminal,p.x,p.y);
  return door?.terminal===p.terminal&&door.x===p.x&&door.y===p.y?door:null;
 };
 const signature=p=>[p.scene,p.x,p.y,p.terminal??''].join('/');
 const save=(p,force)=>{
  if(!active||changed)return false;
  const key=signature(p),at=now();
  if(key===lastPoint||!force&&at-lastAt<250||!restore(p))return false;
  try{
    storage().setItem(prefix+active,JSON.stringify(p));
    lastPoint=key;lastAt=at;return true
  }catch{return false}
 };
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
    const point=restore(p);
    if(point){lastPoint=signature(p);return point}
   }catch{/* Storage unavailable or invalid. Do not guess. */}
   return null
  },
  locked:()=>changed,
  remember:(x,y,force=false)=>save({version:1,mode:'national-63',scene:'street',x,y},force),
  rememberTerminal:({x,y,terminal})=>save({version:1,mode:'national-63',scene:'terminal-threshold',floor:1,x,y,terminal},true)
 }
}
