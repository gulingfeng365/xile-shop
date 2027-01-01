// Read-only artifact verification and reconstruction. Writes nothing unless
// the caller redirects stdout. This is not a game or signed map producer.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const manifest=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url)));
const sha=(v,kind='sha256')=>createHash(kind).update(v).digest('hex');
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const id=process.argv[2],verifyOnly=process.argv[3]==='--verify';
const report=manifest.reports.find(x=>x.id===id);
check(report&&manifest.formalWriteAuthorized===false&&manifest.mayActivate===false,'unknown report or authority mismatch');
const parts=report.chunks.map((p,i)=>{
 check(p.index===i&&p.file===id+'/part-'+String(i).padStart(3,'0')+'.gz.bin','unexpected chunk location');
 const b=readFileSync(new URL('./'+p.file,import.meta.url));
 check(b.length===p.bytes&&sha(b)===p.sha256&&createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')===p.gitBlob,'chunk integrity failed '+p.file);
 return b;
});
const gz=Buffer.concat(parts);
check(gz.length===report.gzipBytes&&sha(gz)===report.gzipSha256,'gzip integrity failed');
const raw=gunzipSync(gz);
check(raw.length===report.rawBytes&&sha(raw)===report.rawSha256,'raw integrity failed');
if(verifyOnly)console.log(JSON.stringify({id,bytes:raw.length,sha256:report.rawSha256,chunks:parts.length,inverse:true}));
else process.stdout.write(raw);
