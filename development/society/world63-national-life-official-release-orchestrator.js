async function nationalLifeRelease(config={}){
 // Root-only orchestration. No writes in default phase. No billing subscription call,
 // no main-site update, no identity/asset/database mutation.
 const ROOT='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',
 CORE='33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1',
 HOST='b7d04a3e4e3178b557d2ccd942c19de62dbd278cf983c3e11ede0024e60df21b',
 IMPORT='7ffdee678007130cf1ab564562e7e407f35d1985d8443695769378565ee48db9';
 const names={input:'xile-national-life-v17-input-a3bdaddd',archive:'xile-national-life-v17-archive-a3bdaddd',importer:'xile-national-life-import-a3bdaddd',owner:'xile-national-life-owner-v17'};
 const phase=config.phase??'preflight',dir=config.dir??'/tmp/xile-national-life-input-package',hostDir=config.hostDir??'/tmp/xile-national-life-build-v3',
 bodyPath=config.bodyPath??'/tmp/xile-life-host/development/society/world63-national-life-official-cf-release-body.js';
 const writes=['create-buckets','bootstrap-importer','bootstrap-owner','stage-import','activate-import','trigger-import','retire-import','stage-owner','activate-owner','trigger-owner','stop-owner','disable-owner','prepare-all-disabled','start-importer-approved','publish-owner-unscheduled'];
 if(writes.includes(phase)&&(config.approvedScope!=='approved-original-model-two-buckets-only'||!/^[0-9a-f-]{36}$/.test(config.expectedOfficialVersion??'')||!Number.isSafeInteger(config.expectedEpochAt)))throw Error('explicit root-approved scope and exact official version/epoch required');
 if(!['preflight','verify-import','verify-owner',...writes].includes(phase))throw Error('invalid phase');
 const safe=p=>typeof p==='string'&&/^\/[a-zA-Z0-9_./-]+$/.test(p)&&!p.includes('..');
 if(![dir,hostDir,bodyPath].every(safe))throw Error('artifact paths not safe');
 async function read(p){if(!safe(p))throw Error('path');const r=await tools.exec_command({cmd:'cat '+p,max_output_tokens:65000});if(r.exit_code!==0)throw Error('artifact manifest/body missing');return r.output}
 const im=JSON.parse(await read(dir+'/import-manifest.json')),hm=JSON.parse(await read(hostDir+'/official-host-manifest.json'));
 if(im.root!==ROOT||im.objects!==297||im.modules.length!==20||im.modules[0].sha!==IMPORT||im.objectDigests.length!==297||hm.root!==ROOT||hm.sha256!==CORE||hm.officialOwnerSha256!==HOST)throw Error('exact artifact pin mismatch');
 const P={im,hm,names};
 if(phase==='prepare-all-disabled'){
  const evidence=[];
  for(const p of ['create-buckets','bootstrap-importer','bootstrap-owner']){
   const r=await nationalLifeRelease({...config,phase:p});evidence.push(r);
   if(r.isError)break;
   let out;try{out=JSON.parse(r.content[0].text)}catch{break}
   if(out.r2Ready===false||out.phase!==p)break;
  }
  return {phase,evidence};
 }
 if(['start-importer-approved','publish-owner-unscheduled'].includes(phase)){
  const kind=phase==='start-importer-approved'?'import':'owner',evidence=[];
  if(kind==='import'&&config.approvedTemporaryTrigger!==true)throw Error('explicit temporary importer trigger approval required');
  let r=await nationalLifeRelease({...config,phase:'stage-'+kind});evidence.push(r);
  let st;try{st=JSON.parse(r.content[0].text)}catch{return {phase,evidence}};
  if(r.isError||st.phase!=='stage-'+kind||!st.stagedVersion)return {phase,evidence};
  r=await nationalLifeRelease({...config,phase:'activate-'+kind,version:st.stagedVersion,stagedReceipt:st});evidence.push(r);
  let ac;try{ac=JSON.parse(r.content[0].text)}catch{return {phase,evidence}};
  if(r.isError||ac.phase!=='activate-'+kind||ac.version!==st.stagedVersion)return {phase,evidence};
  if(kind==='import')evidence.push(await nationalLifeRelease({...config,phase:'trigger-import'}));
  return {phase,evidence};
 }
 const needImporter=['bootstrap-importer','stage-import'].includes(phase),needOwner=['bootstrap-owner','stage-owner'].includes(phase);
 const pins=needImporter?im.modules:needOwner?[{name:'national-life-official-owner.mjs',sha:HOST,bytes:hm.officialOwnerBytes},{name:'national-life.mjs',sha:CORE,bytes:hm.bytes}]:[];
 async function readModule(p,expected){
  if(!safe(p)||!Number.isSafeInteger(expected)||expected<1)throw Error('module path/size invalid');
  const size=98304,blocks=[];
  for(let off=0;off<expected;off+=size){
   const n=Math.min(size,expected-off);
   const r=await tools.exec_command({cmd:"python3 -c 'import sys,base64; f=open(sys.argv[1],\"rb\"); f.seek(int(sys.argv[2])); print(base64.b64encode(f.read(int(sys.argv[3]))).decode())' "+p+' '+off+' '+n,max_output_tokens:90000});
   const v=r.output.trim();
   if(r.exit_code!==0||v.length!==Math.ceil(n/3)*4||!/^[A-Za-z0-9+/=]+$/.test(v))throw Error('module chunk truncated');
   blocks.push(v);
  }
  return blocks.join('');
 }
 const LOCAL=[];
 // Never print bytes, only send SHA-pinned anonymous model modules to authorized connector.
 for(const q of pins)LOCAL.push({...q,b64:await readModule((needImporter?dir:hostDir)+'/'+q.name,q.bytes)});
 const body=await read(bodyPath),serialized='async()=>{const C='+JSON.stringify(config)+',P='+JSON.stringify(P)+',LOCAL='+JSON.stringify(LOCAL)+';'+body+'}';
 if(config.dryRun===true)return {phase,dryRun:true,root:ROOT,modules:LOCAL.map(q=>({name:q.name,sha:q.sha,bytes:q.bytes})),connectorCodeBytes:serialized.length,productionWrites:0};
 return tools.mcp__codex_apps__cloudflare_execute({code:serialized,truncate:true});
}

