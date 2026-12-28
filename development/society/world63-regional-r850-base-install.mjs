// Read-only preparer for dormant original #1016 regional core and registered-park DDL.
// Only a separately authorized migration owner may execute returned statements.
// Does not install missing physical source writers, read person rows, create frames/leases or confer authority.
export const regionalBaseReview=Symbol('reviewed regional base schema');
const H=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const pinned=[
  [
    "society_entities",
    "table",
    "a3a252835a1b29d7e4b1155c979d5ddb0cf361d73729deec42f262a936218912"
  ],
  [
    "society_outfits",
    "table",
    "037a2aab7ae767e59efc0a4ea7bafacb7b95c5707ca99c3e238ed655347433ec"
  ],
  [
    "society_presence",
    "table",
    "fa3deee09ea5da34e2ce9f1d808ed92788f66d8377b1e6fa07c5f22bc1221848"
  ],
  [
    "society_receipts",
    "table",
    "1e57d1fcb29f39a838795fbb1a0ebe19810e7566dbd930355b3813092f82d01b"
  ],
  [
    "society_world",
    "table",
    "807a958860473bb0bc648b3024c1597d5989036f40090c0f0cd24e5026e8a43b"
  ],
  [
    "world63_formal_motion_apply",
    "trigger",
    "d8d4afd1c66c9cc03d343eda92f709160ef3e2508d7a6a3ce2e6bbe821337500"
  ],
  [
    "world63_formal_motion_guard",
    "trigger",
    "3c6e89d6fa3737344dd2f4ab7068dc68535ba062fa46e1171b4e8e58895d6771"
  ],
  [
    "world63_formal_motion_head_insert_guard",
    "trigger",
    "5b41cdca5d19c2866995682049c48880e6282eaa77492f71aa249faafb6ef8cd"
  ],
  [
    "world63_formal_motion_head_no_delete",
    "trigger",
    "02bf93ec1480a29319ec8c679637ae5fa3609d489db78ee5632767408186c0c2"
  ],
  [
    "world63_formal_motion_head_update_guard",
    "trigger",
    "07e5d46a4217234bda832d18ab431962605ce0bd00847981d021a6d8aa696d2e"
  ],
  [
    "world63_formal_motion_heads",
    "table",
    "9ca69f8f70763d128017cbe199f3d9a4668630d814de0319cfc8ad014f38de13"
  ],
  [
    "world63_formal_motion_receipt_no_delete",
    "trigger",
    "fae12847044a4296445e32f2ac8e114764240705f54c16fa54452b5ae61dca7c"
  ],
  [
    "world63_formal_motion_receipt_no_update",
    "trigger",
    "2bed8e83691197f55f1aa2cf35a1530e1296f3c1ec65bc23637253035f7a62b9"
  ],
  [
    "world63_formal_motion_receipts",
    "table",
    "b521bad226db2427aa3b0a7036456d714fdf165b77c9f29f841196b7306779d0"
  ],
  [
    "world63_formal_motion_scene_index",
    "index",
    "f959a44b27cea40b890241d0f4bf0a04d49d5ea7083c800ce53a7223b09369b6"
  ],
  [
    "world63_formal_motion_static_activation_chain_v1",
    "trigger",
    "a485c043876ff0823fa1f204b743aa0ae3e30255ab2e49be0d74a5559322d682"
  ],
  [
    "world63_formal_motion_static_fence_v1",
    "trigger",
    "8f4bc938b2dd3a6e4d83c1c09d441b1b898ea880fd0197a6e47f7e5f523cee87"
  ],
  [
    "world63_formal_motion_static_reanchor_intent_v1",
    "table",
    "42db2f6855242894b13df03bf9e4d9717837d8c50d5bef3e0bce2dfecf169229"
  ],
  [
    "world63_formal_motion_static_reanchor_intent_v1_no_delete",
    "trigger",
    "9b08456d7f0cfd2fe947573c60e5211db5bc2519609f57a2c9adbca2366b48e2"
  ],
  [
    "world63_formal_motion_static_reanchor_intent_v1_no_update",
    "trigger",
    "764a8e56348d40c0aa3ca0f978e8eb86d783eb032a30cf702728ec2e743bbb79"
  ],
  [
    "world63_formal_motion_static_revision_v1",
    "table",
    "fb6048bf7058a2034b39888b204400befe94ebba850beade334655efb904bc06"
  ],
  [
    "world63_formal_motion_static_revision_v1_no_delete",
    "trigger",
    "75251db3ff38f19b3eb5feb54bfb47082bdd7fac9b8d881dfdf9e10112688694"
  ],
  [
    "world63_formal_motion_static_revision_v1_no_update",
    "trigger",
    "18d34fdb1b1c523e981a36baafedcfe09af3653fa24a54ceb99f830f0c0eb95a"
  ]
];
const sourcePins=["e2afdd59fd75c7d8d88302b44bc4540fb230728445a7741b783343ce64c4a8e9","e5568abbd2df7ec939abe6fdbcc5b638380e9a3a550c985b9a152b89b3c9e7cc"];
const requiredFamily=Object.freeze(["world63_region_source_watermark_v1","world63_region_frame_head_v1","world63_region_lease_v1","world63_region_lease_cell_v1","world63_region_lease_outcome_v1","world63_region_source_watermark_update_guard_v1","world63_region_source_watermark_invalidate_update_v1","world63_region_park_insert_fence_v1","world63_region_park_update_fence_v1","world63_region_park_delete_fence_v1"]);
export const regionalFamilyPrerequisites=requiredFamily;
const selectBase="SELECT name,type,sql FROM sqlite_schema WHERE name IN (SELECT value FROM json_each(?)) ORDER BY name";
const selectRegion="SELECT name,type,sql FROM sqlite_schema WHERE name GLOB 'world63_region_*' ORDER BY name";
const selectMissingTransit="SELECT name FROM sqlite_schema WHERE name IN ('world63_bus_motion','world63_bus_vehicle_frames') ORDER BY name";
async function read(db,sql,...args){const q=db.prepare(sql);return (await (args.length?q.bind(...args):q).all())?.results}
function split(source){
 const s=source.replace(/^\s*--.*$/gm,''),starts=[...s.matchAll(/^CREATE (?:TABLE|INDEX|TRIGGER) /gm)].map(x=>x.index);
 if(!starts.length||s.slice(0,starts[0]).trim())throw Error('unexpected regional DDL prefix');
 return starts.map((i,j)=>s.slice(i,starts[j+1]??s.length).trim());
}
const namesOf=rows=>rows.map(q=>q.name);
async function statements(core,parked){
 if(typeof core!=='string'||typeof parked!=='string'||await H(core)!==sourcePins[0]||await H(parked)!==sourcePins[1])return null;
 const parts=[...split(core),...split(parked)],objects=parts.map(sql=>{
  const m=sql.match(/^CREATE (TABLE|INDEX|TRIGGER) (world63_region_[a-z_0-9]+)/);
  if(!m)throw Error('not a fixed regional object');
  return {type:m[1].toLowerCase(),name:m[2],sql:sql.replace(/;\s*$/,'')};
 });
 if(parts.length!==43||new Set(namesOf(objects)).size!==43||requiredFamily.some(n=>!namesOf(objects).includes(n)))throw Error('unexpected regional object set');
 return {parts,objects};
}
const deny=(code,missing=[])=>Object.freeze({ok:false,code,missing,writes:0,activeCoverage:false});
async function inspectBase(db){
 const rows=await read(db,selectBase,JSON.stringify(pinned.map(x=>x[0])));
 if(!Array.isArray(rows))return null;const actual=new Map(rows.map(r=>[r.name,r]));
 for(const [n,type,digest] of pinned){const a=actual.get(n);if(a?.type!==type||typeof a.sql!=='string'||await H(a.sql)!==digest)return null}
 return rows;
}
// Exact expected post-install objects, not authority to claim that any source covers all cells.
async function expectedDigest(objects){return H(JSON.stringify(objects.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(x=>[x.name,x.type,x.sql])))}
export async function prepareRegionalBaseInstall(db,core,parked,authority){
 if(authority!==regionalBaseReview||!db?.prepare)return null;
 const source=await statements(core,parked);if(!source)return deny('source-version');
 const original=await inspectBase(db);if(!original)return deny('original-motion-version');
 const existing=await read(db,selectRegion),transit=await read(db,selectMissingTransit);
 if(!Array.isArray(existing)||!Array.isArray(transit))return deny('schema-unavailable');
 if(existing.length)return deny('regional-already-present',namesOf(existing));
 const missingTransit=['world63_bus_motion','world63_bus_vehicle_frames'].filter(n=>!namesOf(transit).includes(n));
 // The same future D1 batch must run checks and new DDL atomically; checks
 // fail on a changed original byte or any concurrent regional installation.
 // Never replace, drop or write any pre-existing data/owner table.
 const check='world63_region_base_install_check_v1';
 const preflight=[
  ["CREATE TABLE "+check+"(n INTEGER NOT NULL CHECK(n=1))"],
  ...original.map(x=>["INSERT INTO "+check+" SELECT count(*) FROM sqlite_schema WHERE name=? AND type=? AND sql=?",x.name,x.type,x.sql]),
  ["INSERT INTO "+check+" SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM sqlite_schema WHERE name GLOB 'world63_region_*' AND name<>?) THEN 1 ELSE 0 END",check],
  ["DROP TABLE "+check]
 ];
 const expected={objects:source.objects.length,sha256:await expectedDigest(source.objects)};
 return Object.freeze({ok:true,writes:0,dormantOnly:true,activationAuthorized:false,activeCoverage:false,missingTransit,formalOwnerProof:'not-proven',expected,statements:Object.freeze([...preflight,...source.parts.map(s=>[s])].map(x=>Object.freeze(x)))});
}
export async function verifyRegionalBaseInstallation(db,core,parked,expected,authority){
 if(authority!==regionalBaseReview||!db?.prepare)return false;
 const source=await statements(core,parked),original=await inspectBase(db);if(!source||!original)return false;
 const found=await read(db,selectRegion);return Array.isArray(found)&&found.length===43&&expected?.objects===43&&expected.sha256===await expectedDigest(source.objects)&&await expectedDigest(found)===expected.sha256;
}
