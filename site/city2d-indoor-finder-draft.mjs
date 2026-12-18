// WIP: pure model; not imported by the official client.
// Bind to an authenticated current-page owner scope and character generation.
// No coordinates, callbacks, identity from storage, or route side effects.
export function createIndoorFinderDraft(){
 let draft=null;
 const matching=identity=>{
  const {scope,generation}=identity??{};
  if(draft&&(draft.scope!==scope||draft.generation!==generation))draft=null;
  return draft;
 };
 const valid=identity=>typeof identity?.scope==='string'&&/^[a-f0-9]{64}$/.test(identity.scope)&&
  Number.isSafeInteger(identity.generation)&&identity.generation>0;
 return {
  remember(identity,{indoor=false,explicitSelection=false,term='',key=''}={}){
   matching(identity);
   if(!indoor||!explicitSelection||!valid(identity)||typeof term!=='string'||typeof key!=='string')return false;
   const query=term.trim(),target=key.trim();
   if(!query||query.length>80||!target||target.length>256)return false;
   draft={scope:identity.scope,generation:identity.generation,term:query,key:target};
   return true;
  },
  reopen(identity,{explicitFinderOpen=false,atStreet=false}={}){
   const current=matching(identity);
   if(!current||!explicitFinderOpen||!atStreet)return null;
   return {term:current.term,key:current.key};
  },
  clearAfterManualSelection(identity,{atStreet=false,explicitSelection=false,revalidatedKey}={}){
   const current=matching(identity);
   if(!current||!atStreet||!explicitSelection||current.key!==revalidatedKey)return false;
   draft=null;
   return true;
  },
  revoke(){draft=null}
 };
}
