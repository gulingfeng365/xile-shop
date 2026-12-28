import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const edits=[
  [
    " const action=(root,label,type,args={},disabled=false)=>{",
    " function clinicCareReadout(f,city){\n  const known=f&&f.city===city&&f.sector===4&&typeof f.open==='boolean'&&Number.isSafeInteger(f.stock)&&f.stock>=0;\n  if(!known)return {blocked:true,note:'护理资料尚未核实，暂不可提交。'};\n  if(f.sealed)return {blocked:true,note:'医院查封中，暂不可办理护理。'};\n  if(!f.open)return {blocked:true,note:'医院已停业，暂不可办理护理。'};\n  if(!f.stock)return {blocked:true,note:'护理物资暂缺，暂不可办理护理。'};\n  return {blocked:false,note:'本院现有护理物资 '+f.stock+' 份；物资数量不代表候诊人数、医生接诊容量或住院床位。'};\n }\n const action=(root,label,type,args={},disabled=false)=>{"
  ],
  [
    "   action(row,'医院护理 12','clinic',{firm:city*12+4},(me.energy??70)>60&&!(me.health<100)&&!data.life?.meters?.length);",
    "   const careStatus=world63OwnerPlay?clinicCareReadout(data.firms?.[city*12+4],city):null;\n   if(careStatus)el(row,'p',careStatus.note);\n   action(row,'医院护理 12','clinic',{firm:city*12+4},!!careStatus?.blocked||((me.energy??70)>60&&!(me.health<100)&&!data.life?.meters?.length));"
  ],
  [
    "    if(meters.length)action(habit,'医院护理 · 12 联邦币 · 各项瘾力 −45','clinic',{firm:city*12+4});",
    "    if(meters.length){\n     const careStatus=world63OwnerPlay?clinicCareReadout(data.firms?.[city*12+4],city):null;\n     if(careStatus)el(habit,'p',careStatus.note);\n     action(habit,'医院护理 · 12 联邦币 · 各项瘾力 −45','clinic',{firm:city*12+4},!!careStatus?.blocked);\n    }"
  ]
];
const paths=['/city2d-society.js','/city2d.js','/open-world.html'];
const suffix='-clinic-availability-v1';
const pin={"main":"e5653ce278e84f4159760518b87ccf43121f7132812f81ecf77f281d9cca9a01","/open-world.html":"5e13aef5a4b863af9baef387e2b24f33205200a4b23ce120abc9d0570facfafa","/city2d.js":"c60e5af6ed9a14280de15bf677865e7e611ca4e0d441bf8afdcbe55afe19e314","/city2d-society.js":"ba3cb910c23dce25fde9cc4d12345f069022590a4838978ce14f8fcb1fea5356"};
const sha=x=>createHash('sha256').update(x).digest('hex');
const once=(s,a,b)=>{assert.equal(s.split(a).length,2,'splice requires exactly one anchor');return s.replace(a,b)};
const unpack=x=>gunzipSync(Buffer.from(x,'base64')).toString();
const pack=x=>gzipSync(x,{level:9}).toString('base64');
export {edits,pin,paths,sha,unpack};
export function patchAssets(assets,{exact=true}={}){
 const before=Object.fromEntries(paths.map(p=>[p,unpack(assets[p])]));
 for(const p of paths)if(exact)assert.equal(sha(before[p]),pin[p],p);
 const next={...before};
 for(const [a,b] of edits)next[paths[0]]=once(next[paths[0]],a,b);
 for(const [p,re] of [[paths[1],/from '\.\/city2d-society\.js\?v=[^']+'/g],[paths[2],/src="\/world63-assets\/city2d\.js\?v=[^"]+"/g]]){
  const m=[...next[p].matchAll(re)];assert.equal(m.length,1,'cache reference');assert(!m[0][0].includes(suffix));const a=m[0][0];next[p]=once(next[p],a,a.slice(0,-1)+suffix+a.slice(-1));
 }
 const result={...assets,...Object.fromEntries(paths.map(p=>[p,pack(next[p])]))};
 for(const p of paths)assert.equal(unpack(result[p]),next[p]);
 return {result,before,next,hashes:Object.fromEntries(paths.map(p=>[p,[sha(before[p]),sha(next[p])]]))};
}
export function compose(main){
 assert.equal(sha(main),pin.main,'exact R827 main expected');
 const packed=Object.fromEntries([...main.matchAll(/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
 const {result,hashes}=patchAssets(packed);let candidate=main;
 for(const p of paths)candidate=once(candidate,JSON.stringify(p)+':'+JSON.stringify(packed[p]),JSON.stringify(p)+':'+JSON.stringify(result[p]));
 let undo=candidate;
 for(const p of paths)undo=once(undo,JSON.stringify(p)+':'+JSON.stringify(result[p]),JSON.stringify(p)+':'+JSON.stringify(packed[p]));
 assert.equal(undo,main,'inverse exact');
 return {candidate,hashes,mainBefore:sha(main),mainAfter:sha(candidate),assets:Object.keys(packed).length,changed:paths,inverseExact:true};
}
