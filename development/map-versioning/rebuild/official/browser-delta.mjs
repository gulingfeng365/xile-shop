// Transform only a verified copy of the matching browser module. Production
// imports can carry newer cache keys than the integration branch. Normalize
// them for matching and retain the actual key when changing import names.
export function applyBrowserDelta(file,source,changes){
 const check=(ok,where)=>{if(!ok)throw Error('unresolved patch '+file+' '+where)};
 const canon=s=>s.replace(/\?v=[A-Za-z0-9_.:+-]+/g,'').trimEnd();
 const lines=source.split('\n'),base=lines.map(canon),patches=[];
 for(const [number,before,old,after,right] of changes){
  const candidates=[];
  // This one-line insertion sits amid newer R912 readout counters. The
  // entire live readout and its cache stay intact, including new fields.
  if(file==='/city2d.js'&&old.length===1&&old[0].includes('if(formalSceneReadout){const enabled=')){
   const anchor='if(formalSceneReadout){const enabled=world63OwnerPlay&&national';
   const changed='if(formalSceneReadout){const enabled=!rebuilt?.managed&&world63OwnerPlay&&national';
   check(old[0].replace(anchor,changed)===after[0]&&source.split(anchor).length===2,number);
   const key=lines.findIndex(s=>s.includes(anchor));
   patches.push({at:key,old:[lines[key]],next:[lines[key].replace(anchor,changed)]});
   continue;
  }
  const previous=before.map(canon),target=old.map(canon),following=right.map(canon);
  for(let i=0;i<lines.length;i++){
   if(target.some((s,n)=>s!==base[i+n]))continue;
   let left=0,r=0;
   while(left<previous.length&&previous.at(-1-left)===base[i-1-left])left++;
   while(r<following.length&&following[r]===base[i+old.length+r])r++;
   if(left+r>=3)candidates.push([left+r,i]);
  }
  candidates.sort((a,b)=>b[0]-a[0]);
  check(candidates.length&&candidates[0][0]!==candidates[1]?.[0],number);
  const at=candidates[0][1],removed=lines.slice(at,at+old.length);
  let next=after;
  if(old.length===1&&old[0].includes('?v=')){
   const insert='rosterPeople,person as streetPerson}';
   check(after[0]===old[0].replace('rosterPeople}',insert)&&removed[0].includes('rosterPeople}'),number);
   next=[removed[0].replace('rosterPeople}',insert)];
  }
  patches.push({at,old:removed,next});
 }
 let end=lines.length+1;
 patches.sort((a,b)=>b.at-a.at);
 for(const p of patches){
  check(p.at+p.old.length<=end&&p.at<end,p.at);
  end=p.at;
  lines.splice(p.at,p.old.length,...p.next);
 }
 const output=lines.join('\n');
 for(const p of [...patches].reverse())lines.splice(p.at,p.next.length,...p.old);
 check(lines.join('\n')===source&&output!==source,'undo');
 return output;
}

// Absolute imports resolve outside a versioned script's directory. Keep
// cache suffixes, shared loaders and their index in the same namespace.
export function relocateBrowserReferences(file,source,prefix){
 const root='/world63-assets/';
 if(!/^\/world63-assets\/national\/xl-map-02-[0-9a-f]{24}\/$/.test(prefix)||
    !/\.(?:m?js|css)$/.test(file)||source.includes(root+'national/'))
  throw Error('mixed browser revisions '+file);
 const count=source.split(root).length-1;
 const code=source.replaceAll(root,prefix);
 if(code.replaceAll(prefix,'').includes(root)||code.replaceAll(prefix,root)!==source)
  throw Error('unreversible browser relocation '+file);
 return {code,count};
}
