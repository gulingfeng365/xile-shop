// Static source review only. Never imported by Worker/browser; never a pickup selector.
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {join} from "node:path";
const sha=b=>createHash("sha256").update(b).digest("hex");
export const pin=Object.freeze({revision:"xl-map-02-05f56dbbb7a3b6f9ac5af2f9",manifestDigest:"306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27",district:"YD-XL-XLC-YX",districtRaw:"6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7",city:0,door:"district-0-8",model:1});
const sources=[
  {
    "path": "site/city2d-rebuild-district.js",
    "rawSHA": "006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942",
    "bytes": 9363
  },
  {
    "path": "site/city2d-rebuild-block.js",
    "rawSHA": "8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98",
    "bytes": 5614
  },
  {
    "path": "site/city2d-grid.js",
    "rawSHA": "0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb",
    "bytes": 2866
  },
  {
    "path": "site/city2d-map-contract.js",
    "rawSHA": "b5fb659b3b19babed9d2c2d8f9157244ae706a1ff4eb75c83070b2645509bebe",
    "bytes": 8469
  },
  {
    "path": "site/city2d-rebuild-services.js",
    "rawSHA": "1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d",
    "bytes": 24326
  },
  {
    "path": "site/city2d-nation-data.js",
    "rawSHA": "f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604",
    "bytes": 202163
  },
  {
    "path": "site/city2d-rebuild-area.js",
    "rawSHA": "3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed",
    "bytes": 2876
  }
];
const ownerPrerequisites=Object.freeze([
 "private original active signed map owner must open exact current district and original stable freight door; bind actual release/pin, epoch and actor life",
 "original vehicle title/lease/model/condition and eligibility must be resolved by existing authorized owner, not from client or static artifact",
 "same current native street geometry for original hull and legal side-door/approach checks; old 3x3 horizontal selector not interchangeable",
 "private authoritative occupancy, reserved allocation and unlocated-car coverage under same transactional revision; missing record is not vacant",
 "original prepare/pickup/depart/park and position CAS/receipt owners must consume the same native geometry and revalidate before durable commitment"
]);
function unpack(s,imports,exports){
 const names=[...s.matchAll(/^import \{([^}]+)\} from .*;$/gm)].flatMap(m=>m[1].split(",").map(x=>x.trim()));
 if(!names.every(k=>Object.hasOwn(imports,k)))throw Error("unverified static dependency");
 return new Function(...names,s.replace(/^import .*;\s*$/gm,"").replace(/^export /gm,"")+"\nreturn {"+exports.join(",")+"}")(...names.map(k=>imports[k]));
}
export function reviewFreightGeometry(raw,input,rows){
 if(!(raw instanceof Uint8Array)||sha(raw)!==pin.districtRaw || !input||Object.keys(pin).some(k=>input[k]!==pin[k]))throw Error("wrong original signed freight scope");
 const files=new Map;
 for(const p of sources){const row=rows.find(x=>x.path===p.path); if(!row||typeof row.content!=="string"||Buffer.byteLength(row.content)!==p.bytes||sha(row.content)!==p.rawSHA)throw Error("wrong original static source");files.set(p.path,row.content);}
 const get=n=>files.get("site/"+n+".js"),seats=JSON.parse(get("city2d-nation-data").match(/^export const seats=(.*)$/m)[1].replace(/;$/,""));
 const before=process.env.CITY_NATIONAL;
 try {
 process.env.CITY_NATIONAL="1";
 const g=unpack(get("city2d-grid"),{seats},["metre","pixelsPerKm","across","deep","streetRow","streetTop","streetInset","blockKey","localLane","coreJ"]);
 const b=unpack(get("city2d-rebuild-block"),g,["layoutBlock","streetRect","contains","overlaps","directions","lane","parkingDepth","parkingLength","walkLine","verge","frontSetback","fromFloor","streetX","streetY","pavement","crossingWidth"]);
 const a=unpack(get("city2d-rebuild-area"),g,["measureFloor"]),s=unpack(get("city2d-rebuild-services"),{...g,...a},["verifyInstitutionalEnvelope"]);
 const c=unpack(get("city2d-map-contract"),{...g,...b,...s},["mapFormat","buildingPrefix","requireId","verifySpec","rectangle","segmentId","streetSegment","routeMetres","parkingSpaces","bayId","verifyLot"]);
 const d=unpack(get("city2d-rebuild-district"),{...g,...b,...c},["openDistrict"]);
 const lot=c.verifyLot(d.openDistrict(JSON.parse(Buffer.from(raw).toString("utf8"))).locate(pin.door));
 if(lot.id!==pin.door||lot.district!==pin.district||lot.source.city!==pin.city||lot.source.sector!==8||lot.facing!=="E"||g.metre!==24)throw Error("not current freight geometry");
 // Model-1 compact original R1263 half length 34, half width 17, old 8-unit longitudinal fit margin; purely dimensional.
 const candidates=c.parkingSpaces(lot).map(o=>{
 if(o.occupied!==null||o.assignedTo!==null||o.buildingId!==pin.door||o.district!==pin.district)throw Error("static parking must not assert occupancy/allocation");
 const [,,w,h]=o.rect;
 if(w!==60||h!==132||w<2*17||h<2*34+8)throw Error("unexpected compact bay dimensions");
 return {...o,vertical:true,heading:Math.PI/2,dimensionalFit:true,clearDriveHullVerified:false,legalSideDoorVerified:false,formalPickup:false};
 });
 if(candidates.length!==6||new Set(candidates.map(x=>x.id)).size!==6)throw Error("unexpected original bay roster");
 return {kind:"current-signed-freight-static-geometry-review",pin:{...pin},door:{point:lot.point,threshold:lot.threshold,sidewalk:lot.sidewalk,rect:lot.rect,parcel:lot.parcel,approach:lot.approach},candidates,ownerPrerequisites:[...ownerPrerequisites],originalOwnerInstalledForNativePickup:false,occupancyVerified:false,committable:false,locationAssignment:null,formalPickup:null,writes:0};
 } finally {if(before===undefined)delete process.env.CITY_NATIONAL;else process.env.CITY_NATIONAL=before;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [rawPath,sourceRoot]=process.argv.slice(2);
 if(!rawPath||!sourceRoot)throw Error("usage: node review ... <exact original district JSON> <exact archival source root>");
 const rows=await Promise.all(sources.map(async q=>({...q,content:await readFile(join(sourceRoot,q.path),"utf8")})));
 console.log(JSON.stringify(reviewFreightGeometry(await readFile(rawPath),pin,rows),null,2));
}
