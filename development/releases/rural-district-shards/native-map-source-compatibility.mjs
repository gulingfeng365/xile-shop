// Explicit native/server map-source compatibility for compilers which need
// deterministic surveyed rural addresses without browser network I/O.
// Caller imports the exact published monolithic source and the SAME mount
// module instance as its map factory. Do not import this in browser code.
export async function prepareNativeRuralMap({rows,mountModule,all=true,districts=[]}){
 if(!Array.isArray(rows)||!mountModule?.configureRuralParcelShards||!mountModule?.prepareRuralParcelDistrict)throw Error('invalid native map preparation');
 const grouped=new Map();for(const r of rows){const d=r?.spec?.district;if(typeof d!=='string'||r.rightsAssigned!==false)throw Error('invalid physical row');if(!grouped.has(d))grouped.set(d,[]);grouped.get(d).push(r)}
 const resident=new Map(),loader=Object.freeze({knownDistrict:d=>grouped.has(d),ready:d=>!grouped.has(d)||resident.has(d),metrics:()=>({resident:[...resident.keys()]}),async load(d){const rows=grouped.get(d);if(!rows)return{district:d,knownEmpty:true,rows:[],homes:0};const x={district:d,knownEmpty:false,rows,homes:rows.flatMap(z=>z.parcels).flatMap(p=>p[2]).length};resident.set(d,x);return x}});
 mountModule.configureRuralParcelShards(loader);const requested=all?[...grouped.keys()]:districts;for(const d of requested)await mountModule.prepareRuralParcelDistrict(d);return Object.freeze({prepared:[...resident.keys()],prepare:d=>mountModule.prepareRuralParcelDistrict(d),actualHomes:()=>[...resident.values()].reduce((n,x)=>n+x.homes,0)})
}