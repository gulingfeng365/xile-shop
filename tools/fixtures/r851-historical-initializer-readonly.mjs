// Read-only exact completed initializer receipt verification.
// This verifies historical completed initialization only, never renews its
// expired authorization or authorizes any further activity/identity write.
export default async()=>{
const p='/accounts/'+accountId+'/workers/scripts/xile-world63-official';
const oldVersion='ffbbbe03-2db4-4bce-b1d8-7abb3d5199e1';
const old=(await cloudflare.request({method:'GET',path:p+'/versions/'+oldVersion})).result.resources.bindings;
const cur=(await cloudflare.request({method:'GET',path:p+'/settings'})).result.bindings;
const oldDb=old.find(b=>b.name==='XILE_DB'),curDb=cur.find(b=>b.name==='XILE_DB');
const w=JSON.parse(old.find(b=>b.name==='WORLD63_POP_INITIAL_SIMULATION_SCOPE').text);
const run=async(sql,params=[])=>{const r=await cloudflare.request({method:'POST',path:'/accounts/'+accountId+'/d1/database/'+curDb.id+'/query',body:{sql,params}});return r.result[0].results};
const job=(await run('SELECT * FROM world63_pop_initial_simulation_job_v1 WHERE job_id=?',[w.jobId]))[0],manifest=JSON.parse(job.manifest_json);
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,"0")).join("");
const shared=['mode','jobId','formalDatabaseHash','migrationApprovalReceipt','initializationApprovalReceipt','issuedRealMs','expiresRealMs','epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','approvedCount','scopeDigest'];
const unresolved=(await run("SELECT COUNT(*) n FROM world63_pop_initial_simulation_wave_v1 w LEFT JOIN world63_pop_initial_simulation_wave_outcome_v1 o ON o.wave_id=w.wave_id WHERE w.job_id=? AND (o.wave_id IS NULL OR o.state='blocked')",[w.jobId]))[0].n;
const revoked=(await run("SELECT COUNT(*) n FROM world63_pop_initial_simulation_revocation_v1 WHERE initialization_approval_id=?",[w.jobId]))[0].n;
return {historicalVersion:oldVersion,samePhysicalBinding:oldDb.id===curDb.id,allHistoricalWireLogicalFieldsMatch:shared.every(k=>w[k]===manifest[k]),matchingFields:shared.length,jobScopeEqual:job.scope_digest===w.scopeDigest,jobCreatedWithinApprovedWindow:job.created_real_ms>=w.issuedRealMs&&job.created_real_ms<w.expiresRealMs,manifestSha:await sha(job.manifest_json),scopeDigest:w.scopeDigest,approvedCount:job.approved_count,unresolved,revoked,expiredNow:Date.now()>=w.expiresRealMs,formalDbHashMatchesDirect:await sha(curDb.id)===w.formalDatabaseHash,productionWrites:0,authorizesNewActivity:false};
};
