// Client-only reference namespace adapter, #1129. Not mounted in the map.
// A drawing label never becomes an interaction ID and no raw owner UID is
// accepted. The server must independently validate the existing operation.
const draw=x=>typeof x==='string'&&/^w63-draw-[0-9a-f]{64}$/.test(x);
const lookup=x=>typeof x==='string'&&/^w63-ref-[0-9a-f]{64}$/.test(x);
const name=x=>typeof x==='string'&&/^[A-Za-z0-9_.:/-]{1,128}$/.test(x);
export function createPoliceDisplayReferenceIndex(fragment,bindings,operation){
 if(fragment?.ok!==true||fragment.displayOnly!==true||!Array.isArray(fragment.publicUnits)||fragment.publicUnits.length>128||
  !name(operation)||bindings?.ok!==true||bindings.operation!==operation||!Array.isArray(bindings.references)||bindings.references.length>128)return null;
 const sceneIds=new Set(),own=fragment.ownChildren;
 for(const unit of fragment.publicUnits){
  if(!draw(unit?.id)||sceneIds.has(unit.id))return null;
  sceneIds.add(unit.id);
 }
 if(own!==null){
  if(!own||typeof own!=='object'||Array.isArray(own)||own.units!==undefined&&(!Array.isArray(own.units)||own.units.length>128))return null;
  if(own.leadOfficer!==undefined&&(!draw(own.leadOfficer?.id)||own.leadId!==own.leadOfficer.id))return null;
  if(own.leadId!==undefined&&own.leadId!==own.leadOfficer?.id)return null;
  const ownIds=new Set();
  for(const unit of [...(own.units??[]),...(own.leadOfficer?[own.leadOfficer]:[])]){
   if(!draw(unit?.id)||ownIds.has(unit.id))return null;
   ownIds.add(unit.id);sceneIds.add(unit.id);
  }
 }
 const interactive=new Map(),handles=new Set();
 for(const row of bindings.references){
  if(!draw(row?.displayId)||!sceneIds.has(row.displayId)||!lookup(row.lookupRef)||
   interactive.has(row.displayId)||handles.has(row.lookupRef))return null;
  interactive.set(row.displayId,row.lookupRef);handles.add(row.lookupRef);
 }
 return Object.freeze({
  containsDisplayId:id=>draw(id)&&sceneIds.has(id),
  // The existing caller sends only this opaque reference through a future
  // coordinated server adapter; it does not use it as an authorization proof.
  referenceForExistingOperation:id=>draw(id)?interactive.get(id)??null:null
 });
}
