// Minimal change to the existing authenticated Worker route. The two original
// trial permits are not copied into source. Existing receipts remain readable.
export async function installBirth348(out,moduleSource,since,digest){
 if(!Number.isFinite(Date.parse(since))||new Date(since).toISOString()!==since)throw Error('cutover');
 const prefix='return handleBirthTrial(req,env,auth,';
 const start=out.indexOf('// Scoped QA flow'),sep=out.indexOf(prefix,start);
 if(start<0||sep<0||await digest(out.slice(start,sep).trim())!=='8ccf478d2e7816d7e53bd760f163692d26cd81b561b7bcf94af2c8c1003240e0')throw Error('registration conflict');
 const tail=out.slice(sep+prefix.length),catalog=tail.slice(0,tail.indexOf(']]')+2),layouts=tail.slice(tail.indexOf('{"index":'),-3);
 if(!tail.endsWith(')\n}')||await digest(catalog)!=='b4f7771fafffe3de2bf8a870d9c4516406e330e0be449d1115b1740053b2af18'||
  await digest(layouts)!=='f88fe476fa54a220ecff7ec6e606873ef0ce43e274437fcc8cc8e1af019c01a5')throw Error('housing catalog conflict');
 const body=moduleSource.trim().replace(/^export /gm,'');
 return out.slice(0,start)+body+'\n'+prefix+catalog+',null,'+layouts+','+JSON.stringify(since)+')\n}'
}
