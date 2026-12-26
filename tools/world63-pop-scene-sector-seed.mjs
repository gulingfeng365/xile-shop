// Local bootstrap plus exact recorded seed SQL; never contacts Cloudflare.
import {Miniflare} from 'miniflare';import {readFileSync,writeFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {pathToFileURL} from 'node:url';import {verifyBindings} from './world63-pop-multi-service-patch.mjs';
const specs={hospitality:['hospitalityScope','bootstrapHospitalityScene','approvedHospitalitySceneBootstrap','createHospitalityOwner',6,['baker','cashier']],research:['researchScope','bootstrapResearchScene','approvedResearchSceneBootstrap','createResearchOwner',5,['researcher','reviewer']]};
const schemas=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-pilot-scene-v2.sql'];
export const split=s=>{const p=spawnSync('python3',['-c',"import sys,sqlite3,json\ns=sys.stdin.read();a=0;rows=[]\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[a:i+1]):rows.append(s[a:i+1].strip());a=i+1\nassert not s[a:].strip() or s[a:].lstrip().startswith('--')\nprint(json.dumps(rows))"],{input:s,encoding:'utf8'});if(p.status!==0)throw Error(p.stderr);return JSON.parse(p.stdout)};
const lit=v=>v===null?'NULL':typeof v==='number'&&Number.isFinite(v)?String(v):typeof v==='string'?"'"+v.replaceAll("'","''")+"'":(()=>{throw Error('unsupported seed scalar')})();
export function form(s,args){let i=0;const q=s.replace(/'(?:''|[^'])*'|"(?:[^"]|"")*"|\?(\d+)?/g,(m,n)=>{if(m[0]!=='?')return m;const j=n?Number(n):i+1;i=Math.max(i,j);return lit(args[j-1])});if(i!==args.length)throw Error('bind count mismatch');return q}
const writes=q=>/^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(q);
function recorder(db,list){
 const item=new WeakMap(),wrap=(sql,args=[])=>{
 const actual=db.prepare(sql).bind(...args),o={bind:(...a)=>wrap(sql,a),first:async(...a)=>{const r=await actual.first(...a);if(writes(sql))list.push(form(sql,args));return r},all:async(...a)=>{const r=await actual.all(...a);if(writes(sql))list.push(form(sql,args));return r},run:async()=>{const r=await actual.run();list.push(form(sql,args));return r}};item.set(o,{actual,sql,args});return o;};
 return {prepare:wrap,batch:async entries=>{const data=entries.map(o=>item.get(o));if(data.some(v=>!v))throw Error('unexpected D1 statement');const r=await db.batch(data.map(v=>v.actual));list.push(...data.map(v=>form(v.sql,v.args)));return r}};
}
export async function sceneSeed(sector,observed,approved){
 if(!Object.hasOwn(specs,sector)||!approved||Object.keys(approved).length!==1||!Object.hasOwn(approved,sector))throw Error('exact one-sector approval required');verifyBindings(observed,approved);
 const [scopeKey,bootstrapKey,approvalKey,ownerKey,n,roles]=specs[sector],prefix='../development/society/world63-pop-'+sector,ledger=await import(prefix+'-ledger.mjs'),bootstrap=await import(prefix+'-bootstrap.mjs'),owner=await import(prefix+'-owner.mjs'),scope=ledger[scopeKey];
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},modules:true,script:'export default {fetch:()=>new Response(null,{status:404})}',d1Databases:{SOURCE:'local-source',REPLAY:'local-replay'},compatibilityDate:'2025-04-01'});
 const statements=[];
 try{
  const original=await mf.getD1Database('SOURCE'),db=recorder(original,statements),replay=await mf.getD1Database('REPLAY');
  await db.prepare('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)').run();await db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(scope.pilotId,scope.epoch,scope.mode).run();
  for(const f of [...schemas,'world63-pop-'+sector+'-ledger.sql'])await db.batch(split(readFileSync(new URL('../development/society/'+f,import.meta.url),'utf8')).map(s=>db.prepare(s)));
  const b=await bootstrap[bootstrapKey](db,n,bootstrap[approvalKey]);if(!b.ok||b.formal!==false||b.actors!==roles.length||b.commuteRecords!==0||b.attendanceRecords!==0||b.wagesPaid!==0)throw Error('bootstrap not verified: '+JSON.stringify(b));
  await replay.batch(statements.map(s=>replay.prepare(s)));
  let expected=null;
  for(const r of roles){const a=await owner[ownerKey](original).get(r),v=await owner[ownerKey](replay).get(r);if(a?.ok!==true||a.formal!==false||a.scene!==null||JSON.stringify(a)!==JSON.stringify(v))throw Error('replayed scene differs');expected=a.stage}
  if(!['waiting','awaiting-order'].includes(expected))throw Error('unexpected initial business state');
  return {statements,rendered:statements.map(s=>s.replace(/;\s*$/,'')+';').join('\n')+'\n',meta:{sector,target:approved[sector],scope,roles,formal:false,attendance:0,initialBusiness:expected,remoteWrites:0}};
 }finally{await mf.dispose()}
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){const [sector,observed,approved,out]=process.argv.slice(2),r=await sceneSeed(sector,JSON.parse(readFileSync(observed)),JSON.parse(readFileSync(approved)));writeFileSync(out,r.rendered,{flag:'wx',mode:0o600});console.log(JSON.stringify(r.meta));}
