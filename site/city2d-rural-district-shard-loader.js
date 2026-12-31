// District-scoped physically surveyed rural geometry loader.
// No ownership, rental, occupancy or player state is accepted or returned.
export function createRuralDistrictShardLoader(index,{fetchImpl=globalThis.fetch,origin=globalThis.location?.origin,maxResident=6}={}){
 if(!Array.isArray(index)||typeof fetchImpl!=='function'||typeof origin!=='string'||!Number.isSafeInteger(maxResident)||maxResident<1||maxResident>64)throw Error('invalid rural shard loader configuration');
 const catalogue=new Map(),resident=new Map(),pending=new Map(),pins=new Map();let bytes=0,requests=0;
 const validDistrict=d=>typeof d==='string'&&/^YD-(?:[A-Z0-9]+-){2,4}[A-Z0-9]+$/.test(d);
 const validDigest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 for(const d of index){if(!validDistrict(d.district)||catalogue.has(d.district)||d.asset!=='/world63-assets/rural-parcel-shard-'+d.district+'.js'||!validDigest(d.sha256)||!Number.isSafeInteger(d.bytes)||d.bytes<2||!Number.isSafeInteger(d.settlements)||d.settlements<1||!Number.isSafeInteger(d.parcels)||d.parcels<1||!Number.isSafeInteger(d.homes)||d.homes<1)throw Error('invalid rural shard descriptor');catalogue.set(d.district,Object.freeze({...d}))}
 const trim=()=>{for(const k of resident.keys()){if(resident.size<=maxResident)break;if(!pins.has(k))resident.delete(k)}};
 const get=d=>{if(!resident.has(d))return null;const x=resident.get(d);resident.delete(d);resident.set(d,x);return x};
 const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
 const validate=(rows,descriptor)=>{
   if(!Array.isArray(rows)||rows.length!==descriptor.settlements)throw Error('invalid shard settlement count');
   const sources=new Set(),keys=new Set();let homes=0;
   for(const z of rows){
    if(z?.spec?.district!==descriptor.district||typeof z.spec.source!=='string'||sources.has(z.spec.source)||!Array.isArray(z.parcels)||!Array.isArray(z.tree)||!Array.isArray(z.rootPath)||z.rightsAssigned!==false||z.actualTitles!==null||z.actualOccupants!==null)throw Error('rural shard source/rights mismatch');
    sources.add(z.spec.source);
    for(const p of z.parcels){const[k,profile,proof]=p;if(!Number.isSafeInteger(k)||k<10000||keys.has(k)||!['compact','family','spacious'].includes(profile)||!Array.isArray(proof)||proof.length<1||proof.length>4)throw Error('invalid rural shard parcel');keys.add(k);const slots=new Set();for(const sig of proof){const n=z.format===2?sig[0]:Number(String(sig[0]).slice(5))-k*4;if(!Number.isInteger(n)||n<0||n>3||slots.has(n))throw Error('invalid rural shard address slot');slots.add(n);homes++}}
   }
   if(keys.size!==descriptor.parcels||homes!==descriptor.homes)throw Error('rural shard geometry count mismatch');
   return rows;
 };
 async function load(d){const descriptor=catalogue.get(d);if(!descriptor)return Object.freeze({district:d,knownEmpty:true,rows:[],homes:0});const cached=get(d);if(cached)return cached;if(pending.has(d))return pending.get(d);
  const task=(async()=>{requests++;const u=new URL(descriptor.asset,origin);if(u.origin!==new URL(origin).origin||u.pathname!==descriptor.asset)throw Error('invalid district shard origin');u.searchParams.set('v',descriptor.sha256.slice(0,20));const r=await fetchImpl(u,{credentials:'same-origin',cache:'force-cache',redirect:'error'});if(!r.ok||r.redirected)throw Error('rural shard HTTP '+r.status);const raw=await r.arrayBuffer();bytes+=raw.byteLength;if(raw.byteLength!==descriptor.bytes||await hash(raw)!==descriptor.sha256)throw Error('rural shard digest mismatch');const src=new TextDecoder().decode(raw),prefix='export const ruralParcelSettlements=';if(!src.startsWith(prefix)||!src.endsWith(';\n'))throw Error('invalid rural shard data format');const rows=validate(JSON.parse(src.slice(prefix.length,-2)),descriptor);const x=Object.freeze({district:d,knownEmpty:false,rows,homes:descriptor.homes,verifiedDigest:descriptor.sha256});resident.set(d,x);trim();return x})();
  pending.set(d,task);try{return await task}finally{pending.delete(d)}
 }
 const pin=d=>{if(!catalogue.has(d))return()=>{};pins.set(d,(pins.get(d)||0)+1);let done=false;return()=>{if(done)return;done=true;const n=pins.get(d)-1;if(n>0)pins.set(d,n);else pins.delete(d);trim()}};
 return Object.freeze({load,get,pin,knownDistrict:d=>catalogue.has(d),ready:d=>!catalogue.has(d)||resident.has(d),metrics:()=>({requests,bytes,resident:[...resident.keys()],pending:[...pending.keys()],pinned:[...pins.keys()]})})
}