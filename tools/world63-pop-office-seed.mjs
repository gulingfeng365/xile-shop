// OFFLINE ONLY. Nothing here opens Cloudflare, mutates a deployed database, or grants a role.
import {DatabaseSync} from 'node:sqlite';import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import {verifyBindings} from './world63-pop-multi-service-patch.mjs';
const specs=Object.freeze({
 utility:['utility-maintenance','utilitySchema','municipalUtilityPilot','utility_pilot_marker','utility_pilot_head','isolated-nonplayer-v1'],
 admin:['admin-counter','adminSchema','adminCounter','admin_pilot_marker','admin_pilot_session','isolated-nonplayer'],
 judicial:['judicial-case','judicialSchema','judicialPilot','judicial_seed','judicial_head','isolated-nonplayer'],
 finance:['finance-reconcile','financeSchema','financePilot','finance_pilot_marker','finance_pilot_head','isolated-nonplayer-v1'],
 construction:['construction-floor','constructionSchema','maintenancePilot','construction_pilot_marker','construction_pilot_head','isolated-nonplayer-v1']
});
const empty=o=>o!=null && typeof o==='object' && !Object.keys(o).length;
export function unopened(sector,v){
 const roles=Object.values(v?.people??{});if(v?.ok!==true||v.synthetic!==true||v.formal!==false||v.seq!==0||!v.site||roles.length!==(['judicial','utility'].includes(sector)?3:2)||!roles.every(p=>p.cid&&p.phase==='home-interior'&&p.walkedMetres===0&&p.doors===0)||new Set(roles.map(p=>p.cid)).size!==roles.length)return false;
 switch(sector){case 'utility':return empty(v.duties)&&empty(v.cases)&&empty(v.events)&&v.stock===1&&v.cost===0&&v.actualUtilityNetwork===false&&v.formalJobsCreated===0;case 'admin':return v.attendance===null&&empty(v.queue)&&empty(v.receipts);case 'judicial':return empty(v.onDuty)&&empty(v.docket)&&empty(v.events);case 'finance':return v.attendance===null&&v.officeFees===0&&v.staffMinutes===0&&empty(v.cases)&&v.accountEntries.length===3;case 'construction':return empty(v.onDuty)&&empty(v.records)&&v.materialsUsedCost===0&&v.staffMinutes===0&&Object.values(v.jobs).length>0&&Object.values(v.jobs).every(j=>j.stage==='unassigned'&&empty(j.receipts));default:return false;}
}
export async function officeSeed(sector,observed,approved){
 if(!Object.hasOwn(specs,sector)||!approved||Object.keys(approved).length!==1||!Object.hasOwn(approved,sector))throw Error('one approved, selected physical industry D1 required');verifyBindings(observed,approved);
 const [file,schemaKey,factoryKey,marker,head,mode]=specs[sector],m=await import('../development/society/world63-pop-'+file+'.mjs'),db=new DatabaseSync(':memory:'),schema=m[schemaKey];
 try{
  db.exec(schema);db.prepare('INSERT INTO '+marker+' VALUES(?,?)').run(m.realm,mode);
  const wrapper={prepare:s=>({bind:(...v)=>({first:async()=>db.prepare(s).get(...v)||null,run:async()=>({meta:{changes:db.prepare(s).run(...v).changes}})})})};
  const initial=await m[factoryKey](wrapper).initialize();if(!unopened(sector,initial))throw Error('unverified start state: '+sector);
  const row=db.prepare('SELECT rev,body FROM '+head+' WHERE realm=?').get(m.realm);if(row?.rev!==0||!row.body)throw Error('no seed head');
  const lit=v=>"'"+String(v).replaceAll("'","''")+"'";const statements=[...schema.split(';').map(x=>x.trim()).filter(Boolean),'INSERT INTO '+marker+' VALUES('+lit(m.realm)+','+lit(mode)+')','INSERT INTO '+head+' VALUES('+lit(m.realm)+',0,'+lit(row.body)+')'];
  return {statements,rendered:statements.map(x=>x+';').join('\n')+'\n',meta:{sector,realm:m.realm,site:initial.site,roles:Object.keys(initial.people),revision:initial.seq,target:approved[sector],formal:false}};
 }finally{db.close()}
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [sector,observed,approved,out]=process.argv.slice(2),s=await officeSeed(sector,JSON.parse(readFileSync(observed)),JSON.parse(readFileSync(approved)));writeFileSync(out,s.rendered,{flag:'wx',mode:0o600});console.log(JSON.stringify({...s.meta,sha256:createHash('sha256').update(s.rendered).digest('hex'),writesToCloud:0}));
}
