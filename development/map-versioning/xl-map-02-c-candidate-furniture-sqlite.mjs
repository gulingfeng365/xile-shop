// Explicit private temporary candidate transaction journal, not the public A
// object journal. Encrypted snapshots, opaque keyed scope IDs and SQLite CAS;
// no formal owner data, rights, save, published layer or map asset is touched.
import {DatabaseSync} from 'node:sqlite';
import {createHmac,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {realpathSync,lstatSync,openSync,closeSync,existsSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
const auth={candidateOnly:true,formalWriteAuthorized:false,mayActivate:false};
const validKey=k=>typeof k?.scopeDigest==='string'&&typeof k.sourcePinDigest==='string'&&typeof k.graphDigest==='string'&&/^road-\d+$/.test(k.building??'')&&Number.isSafeInteger(k.floor)&&k.floor>0;
const validSession=(k,s)=>s?.scope==='candidate-floor-furniture-session-v1'&&s.sourcePinDigest===k.sourcePinDigest&&s.building===k.building&&s.floor===k.floor&&typeof s.sessionDigest==='string'&&s.formalWriteAuthorized===false&&s.mayActivate===false;
export function openPrivateCandidateFurnitureJournal({directory,secret,expectedJournalPin,maxActive=32}={}){
 if(typeof directory!=='string'||!Buffer.isBuffer(secret)||secret.length!==32||!Number.isSafeInteger(maxActive)||maxActive<1||maxActive>128)throw Error('private candidate journal input required');
 const root=realpathSync(tmpdir()),dir=realpathSync(directory),st=lstatSync(directory);
 if(!dir.startsWith(root+sep)||resolve(directory)!==dir||!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0||st.uid!==process.getuid())throw Error('private temporary directory required');
 const file=join(dir,'candidate-furniture.sqlite'),existing=existsSync(file);
 if(existing){const f=lstatSync(file);if(!f.isFile()||f.isSymbolicLink()||(f.mode&0o077)!==0||f.uid!==process.getuid()||typeof expectedJournalPin!=='string')throw Error('private journal reopen pin required');}
 else{if(expectedJournalPin!==undefined)throw Error('candidate journal missing');closeSync(openSync(file,'wx',0o600));}
 const db=new DatabaseSync(file);let closed=false,reads=0,applied=0,conflicts=0;
 const mac=s=>createHmac('sha256',secret).update(s).digest('hex');
 let pin;
 try{
  db.exec('PRAGMA busy_timeout=2000; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL;');
  db.exec('CREATE TABLE IF NOT EXISTS meta (pin TEXT NOT NULL, proof TEXT NOT NULL, cap INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY,digest TEXT NOT NULL, revision INTEGER NOT NULL, payload BLOB NOT NULL);');
  const m=db.prepare('SELECT pin,proof,cap FROM meta').all();
  if(existing){if(m.length!==1||m[0].pin!==expectedJournalPin||m[0].proof!==mac('private-candidate-journal:'+m[0].pin)||m[0].cap!==maxActive)throw Error('candidate journal pin or secret mismatch');pin=m[0].pin;}
  else{pin=randomBytes(24).toString('hex');db.prepare('INSERT INTO meta VALUES (?,?,?)').run(pin,mac('private-candidate-journal:'+pin),maxActive);}
 }catch(e){db.close();throw e;}
 const keyOf=k=>mac(JSON.stringify([pin,k.scopeDigest,k.sourcePinDigest,k.graphDigest,k.building,k.floor]));
 const key=Buffer.from(mac('candidate-furniture-encryption:'+pin),'hex');
 function encode(k,value){const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,nonce);cipher.setAAD(Buffer.from(k));const data=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return Buffer.concat([nonce,cipher.getAuthTag(),data]);}
 function decode(k,raw){const b=Buffer.from(raw),dec=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));dec.setAAD(Buffer.from(k));dec.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([dec.update(b.subarray(28)),dec.final()]).toString('utf8'));}
 const select=db.prepare('SELECT digest,revision,payload FROM sessions WHERE key=?');
 return {
  scope:'private-candidate-furniture-journal-v1',journalPin:pin,
  async read(k){if(closed||!validKey(k))return null;reads++;const id=keyOf(k),r=select.get(id);if(!r)return null;const session=decode(id,r.payload);if(!validSession(k,session)||session.sessionDigest!==r.digest||session.revision!==r.revision)throw Error('candidate journal encrypted readback mismatch');return session;},
  async compareAndSwap(k,expectedDigest,next){
   if(closed||!validKey(k)||!validSession(k,next))return {status:'blocked',reason:'private-candidate-journal-key-invalid',...auth};
   const id=keyOf(k);db.exec('BEGIN IMMEDIATE');
   try{
    const prior=select.get(id),digest=prior?.digest??null;
    if(digest!==expectedDigest){db.exec('ROLLBACK');conflicts++;return {status:'conflict',currentDigest:digest,...auth};}
    if(prior&&next.revision!==prior.revision+1||!prior&&next.revision!==1||!prior&&db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n>=maxActive){db.exec('ROLLBACK');return {status:'blocked',reason:'candidate-journal-revision-or-capacity',...auth};}
    db.prepare('INSERT INTO sessions VALUES (?,?,?,?) ON CONFLICT(key) DO UPDATE SET digest=excluded.digest,revision=excluded.revision,payload=excluded.payload').run(id,next.sessionDigest,next.revision,encode(id,next));
    db.exec('COMMIT');applied++;return {status:'applied',sessionDigest:next.sessionDigest,...auth};
   }catch(e){db.exec('ROLLBACK');throw e;}
  },
  metrics:()=>({reads,applied,conflicts,residentSessions:closed?null:db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,maxActive,durable:true,privateTempOnly:true}),
  close(){if(!closed){db.close();closed=true;key.fill(0);}}
 };
}
