
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const base=process.argv[2],out=process.argv[3];
if(!base||!out)throw Error('usage: apply-pages.mjs production-worker.js candidate-worker.mjs');
let s=readFileSync(base,'utf8');
const patch=(before,after)=>{
 if(s.split(before).length!==2)throw Error('worker base changed, do not proceed: '+before.slice(0,100));
 s=s.replace(before,after);
};
const helper=readFileSync(resolve(here,'civic-policy.mjs'),'utf8').replace(/^export /gm,'');
s=helper+'\n'+s;
patch('    await db.batch([\n      db.prepare("INSERT INTO users ', '    const identityEnabled=env.XILE_CIVIC_IDENTITY_NUMBERS==="enabled";\n    const numberBasis=identityEnabled?await readNpcIdentityFloor(env.XILE_WORLD_DB):null;\n    await db.batch([\n      db.prepare("INSERT INTO users ');
patch('      db.prepare(`INSERT INTO wallet_ledger (id, user_id, amount, kind, reference_id, description, created_at)\n        VALUES (?, ?, ?, \'welcome\'', '      ...(identityEnabled?[prepareIdentityAssignment(db,{userId:id,npcFloor:numberBasis,assignedAt:createdAt,ownerId:env.XILE_OWNER_UID})]:[]),\n      db.prepare(`INSERT INTO wallet_ledger (id, user_id, amount, kind, reference_id, description, created_at)\n        VALUES (?, ?, ?, \'welcome\'');
patch('async function telecomSnapshot(db,id,now){','async function telecomSnapshot(db,id,now,env){');
patch(" const idCard=self.identity_at?'ID-'+self.uid:null,sim=self.sim_at?'G-'+self.uid:null;",
` const owner=env.XILE_OWNER_UID===id;
 const assigned=env.XILE_CIVIC_IDENTITY_NUMBERS==='enabled'&&!owner
  ?await db.prepare('SELECT number FROM xile_player_identity_number WHERE user_id=?').bind(id).first():null;
 const idCard=identityDisplay({identityIssued:!!self.identity_at,number:assigned?.number,publicUid:self.uid,isOwner:owner}),sim=self.sim_at?'G-'+self.uid:null;`);
patch(' const snapshot=()=>telecomSnapshot(db,id,now);',' const snapshot=()=>telecomSnapshot(db,id,now,env);');
patch("  await db.prepare(`INSERT INTO telecom_profiles(user_id,identity_at) VALUES (?,?) ON CONFLICT(user_id) DO NOTHING`).bind(id,now).run();",
`  const statements=[];
  if(env.XILE_CIVIC_IDENTITY_NUMBERS==='enabled'&&id!==env.XILE_OWNER_UID){
   const existing=await db.prepare('SELECT 1 FROM xile_player_identity_number WHERE user_id=?').bind(id).first();
   if(!existing)statements.push(prepareIdentityAssignment(db,{userId:id,npcFloor:await readNpcIdentityFloor(env.XILE_WORLD_DB),assignedAt:now,ownerId:env.XILE_OWNER_UID}));
  }
  statements.push(db.prepare('INSERT INTO telecom_profiles(user_id,identity_at) VALUES (?,?) ON CONFLICT(user_id) DO NOTHING').bind(id,now));
  await db.batch(statements);`);
writeFileSync(out,s);
