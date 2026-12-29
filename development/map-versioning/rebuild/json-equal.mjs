// Structural equality for scene snapshots and transport records. This
// contract only admits JSON trees. No node:util flag is needed in Workers.
export function sameRecord(a,b) {
 if(Object.is(a,b))return true;
 if(a===null||b===null||typeof a!=='object'||typeof b!=='object')return false;
 const p=Object.getPrototypeOf(a);
 if(p!==Object.getPrototypeOf(b))return false;
 if(Array.isArray(a)){
  if(!Array.isArray(b)||a.length!==b.length)return false;
 }else if(p!==Object.prototype&&p!==null)return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameRecord(a[k],b[k]));
}
