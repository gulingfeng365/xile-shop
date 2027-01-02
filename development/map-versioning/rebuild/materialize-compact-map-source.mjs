// Reconstruct exact unsigned source bytes for the future compact pedestrian
// retention format. This is not a game-readable manifest, native runtime
// decoder, policy authority, signature, owner receipt or deployable map.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
const sha=b=>createHash('sha256').update(b).digest('hex');
const enc=v=>Buffer.from(JSON.stringify(v)+'\n');
const check=(condition,message)=>{if(!condition)throw Error(message)};
const exact=(b,d,name)=>{check(sha(b)===d,'wrong exact '+name);return JSON.parse(b)};
const pins=Object.freeze({
  base:'53278610b6835e4f11baf17dac7d458520d32084d5c0d5e002f1305869aecb48',
  prospective:'df21d7383b182599386cdc1410b055ef4bb3ff0661d20515e4c14bd9e77b87a2',
  compact:'b81cbc2b88f3422925a2983f810a528881ec48ae29ad0ee7693a5f4afbdc0864',
  inventory:'94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4',
  directory:'a1b4c3f20c7db8ea4c0f5ca9523a349791af9be25c7e887693cec1447ed3e117',
  prospectiveRows:'1f31daa6d174e0e2baad4f47bc71da85dfd77e98ee991dd2fdfa87044287f719',
});
const id=s=>typeof s==='string'&&/^YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+$/.test(s);
const readOnly=(v,sign)=>v.sourceOnly===true&&v.mayActivate===false&&v.signedMap===sign;
export function materializeCompactMapSource({baseDirectory,prospectiveBytes,compactBytes,output}){
  check(typeof output==='string'&&output&&!existsSync(resolve(output)),'source output already exists or invalid');
  const base=exact(readFileSync(join(baseDirectory,'unsigned-resource-inventory.json')),pins.base,'base resource index');
  const prospect=exact(prospectiveBytes,pins.prospective,'prospective review');
  const compact=exact(compactBytes,pins.compact,'compact mask source');
  const address=readFileSync(join(baseDirectory,'original-address-directory.raw.json'));
  check(sha(address)===pins.directory&&base.originalAddressDirectorySHA===pins.directory&&
    readOnly(base,false)&&base.formalWriteAuthorized===false&&base.authorizesWrite===false&&base.noGameManifestOrPinWritten===true&&
    readOnly(prospect,null)&&readOnly(compact,null)&&prospect.actualRoadAuthority===null&&compact.actualRoadAuthority===null&&
    ['manifestDigest','directoryDigest','bundleDigest','releaseDigest'].every(k=>prospect[k]===null)&&
    [prospect.inventorySHA,compact.inventorySHA,base.sourceInventorySHA].every(v=>v===pins.inventory)&&
    prospect.compactPackageSHA===pins.compact&&prospect.resourcesDigest===pins.prospectiveRows&&
    sha(enc(prospect.resources))===pins.prospectiveRows&&base.rows.length===296&&prospect.resources.length===296&&compact.rows.length===137,
    'unverified unsigned source scope');
  const masks=new Map();
  for(const m of compact.rows){
    const v=m.mask,b=enc(v);
    check(id(m.district)&&!masks.has(m.district)&&v.district===m.district&&
      v.sourceOnly===true&&v.mayActivate===false&&v.fullCertificateDigest===m.fullCertificateDigest&&
      b.length===m.compactMaskBytes&&sha(b)===m.compactMaskDigest,'invalid compact district mask');
    masks.set(m.district,m);
  }
  const files=[],rows=[],seen=new Set();let oldBytes=0,newBytes=0,changed=0;
  for(let i=0;i<296;i++){
    const b=base.rows[i],r=prospect.resources[i],m=masks.get(b.district);
    check(id(b.district)&&b.district===r.district&&!seen.has(b.district)&&b.path==='raw-districts/'+b.district+'.json'&&
      b.rawCandidateSHA===r.baseDigest&&b.rawCandidateBytes===r.baseBytes,'base and prospective source mismatch');
    seen.add(b.district);
    const raw=readFileSync(join(baseDirectory,b.path)),doc=exact(raw,r.baseDigest,'district '+b.district);
    check(raw.length===r.baseBytes&&doc.district===b.district&&!Object.hasOwn(doc,'originalStreetRetentionCompact'),'bad base district');
    let next=raw;
    if(m){
      check(m.mask.candidateBaseDigest===r.baseDigest&&m.mask.originalDistrictDigest===b.sourceOriginalSHA&&
        m.compactMaskDigest===r.compactMaskDigest&&m.fullCertificateDigest===r.fullCertificateDigest,'mask base mismatch');
      next=enc({...doc,originalStreetRetentionCompact:m.mask});changed++;masks.delete(b.district);
    }else check(r.compactMaskDigest===null&&r.fullCertificateDigest===null,'unexpected compact mask');
    check(sha(next)===r.hypotheticalFullDigest&&next.length===r.hypotheticalFullBytes&&
      next.length<16*1024*1024,'compact raw byte mismatch');
    oldBytes+=raw.length;newBytes+=next.length;
    files.push([b.path,next]);rows.push({district:b.district,path:b.path,baseSHA:r.baseDigest,rawCandidateSHA:r.hypotheticalFullDigest,
      rawCandidateBytes:next.length,draftMaskSHA:r.compactMaskDigest,originalDirectoryUnchanged:true});
  }
  check(masks.size===0&&changed===137&&seen.size===296&&oldBytes===90233381&&newBytes===95914398&&
    newBytes===prospect.hypotheticalTotalBytes&&Math.max(...rows.map(r=>r.rawCandidateBytes))===1627628,
    'national resource completeness mismatch');
  const index={format:'xl-unsigned-compact-map-source-resources-v1',sourceOnly:true,signedMap:false,mayActivate:false,
    authorizesWrite:false,formalWriteAuthorized:false,actualRoadAuthority:null,actualMapMigration:null,
    actualPrivateOwnerInventory:null,officialWebsiteAcceptance:null,pin:null,bundleDigest:null,releaseDigest:null,
    baseIndexSHA:pins.base,prospectiveSHA:pins.prospective,compactSourceSHA:pins.compact,originalAddressDirectorySHA:pins.directory,
    resourceCount:296,withDraftMask:137,unchanged:159,baseBytes:oldBytes,rawCandidateBytes:newBytes,maxRawDistrictBytes:1627628,
    rows,noGameManifestOrPinWritten:true};
  const indexBytes=enc(index),dest=resolve(output);
  check(!existsSync(dest),'output existence changed');
  mkdirSync(dest,{mode:0o700});mkdirSync(join(dest,'raw-districts'),{mode:0o700});
  for(const [path,raw] of files)writeFileSync(join(dest,path),raw,{flag:'wx',mode:0o600});
  writeFileSync(join(dest,'original-address-directory.raw.json'),address,{flag:'wx',mode:0o600});
  writeFileSync(join(dest,'unsigned-compact-source-inventory.json'),indexBytes,{flag:'wx',mode:0o600});
  check(rows.every(r=>sha(readFileSync(join(dest,r.path)))===r.rawCandidateSHA)&&
    sha(readFileSync(join(dest,'original-address-directory.raw.json')))===pins.directory&&
    !existsSync(join(dest,'manifest.json'))&&!existsSync(join(dest,'pin.json')),'source readback failure');
  return {index,indexSHA:sha(indexBytes),rawDistrictReadbacks:296,originalAddressReadback:true,noGameManifestOrPin:true};
}
