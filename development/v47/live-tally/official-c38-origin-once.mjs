const root='4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274';
const manifest='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e';
const authorization='xile-c38-genesis:approved-c38-activation-no-backfill-v1:';
export default {
 async fetch(){return new Response(null,{status:403,headers:{'cache-control':'no-store'}});},
 async scheduled(event,env){
 const start=Number(env?.C38_TRIGGER_AT_UTC_MS),now=Date.now();
 if(env?.ENVIRONMENT!=='production'||!Number.isSafeInteger(start)||start%60000!==0||
  event?.scheduledTime!==start||now<start||now>=start+90000||
  env.C38_GENESIS_AUTHORIZATION!==authorization+start+':'+manifest||typeof env.C38_ACTIVATOR?.activate!=='function')return;
 const t=new Date(start),only=t.getUTCMinutes()+' '+t.getUTCHours()+' '+t.getUTCDate()+' '+(t.getUTCMonth()+1)+' *';
 if(event.cron!==only)return;
 const r=await env.C38_ACTIVATOR.activate();
 if(r?.catalogIdentityRoot!==root||r.censusManifest!==manifest||r.basePopulation!==25000000||
    !Number.isSafeInteger(r.genesisWorldMs)||!Number.isSafeInteger(r.genesisServerMs)||
    !Number.isSafeInteger(r.genesisRevision)||r.genesisRevision<1||
    !/^[0-9a-f]{64}$/.test(r.genesisRoot)||r.sourceHighWater!==r.appliedHighWater)
  throw Error('C38 activation receipt unavailable');
 }
};
